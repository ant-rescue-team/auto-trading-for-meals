package com.atm.domain.strategy.service;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.portfolio.entity.PortfolioHistoryDaily;
import com.atm.domain.portfolio.repository.PortfolioAccountRepository;
import com.atm.domain.portfolio.repository.PortfolioHistoryDailyRepository;
import com.atm.domain.strategy.dto.payload.StrategyWorkspacePayload;
import com.atm.domain.strategy.dto.StrategyBacktestRangeMode;
import com.atm.domain.strategy.entity.*;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyBacktestDefaultsRepository;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.domain.trading.entity.LiveTradingSession;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.global.exception.BusinessException;
import org.springframework.dao.DataIntegrityViolationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;


@Service
@Slf4j
@RequiredArgsConstructor
@Transactional
public class StrategyWorkspaceService {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";
    private static final List<String> SECTION_ORDER = List.of("universe", "entry", "regime", "sizing", "exit");

    private static final String DEFAULT_START_DATE = "2015-01-01";
    private static final String DEFAULT_END_DATE = "2026-03-01";
    private static final String DEFAULT_BACKTEST_RANGE_MODE = "FIVE_YEARS";
    private static final String DEFAULT_FEE = "0.1%";
    private static final String DEFAULT_SLIPPAGE = "0.05%";
    private static final String DEFAULT_CAPITAL = "50000000";
    private static final String DEFAULT_REBALANCE_CYCLE = "WEEKLY";
    private static final String DEFAULT_MAX_HOLDINGS = "10";
    private static final String IMPLICIT_TRADABLE_STATUS_TEMPLATE_CODE = "entry-tradable-status";
    private static final String IMPLICIT_TRADABLE_STATUS_EXPRESSION = "관리종목제외=1AND거래정지제외=1";
    private static final List<String> ACTIVE_SESSION_STATUSES = List.of("RUNNING", "PAUSED");

    private final StrategyBacktestDefaultsRepository strategyBacktestDefaultsRepository;
    private final StrategyDraftRepository strategyDraftRepository;
    private final LiveTradingSessionRepository liveTradingSessionRepository;
    private final UserRepository userRepository;
    private final PortfolioAccountRepository portfolioAccountRepository;
    private final PortfolioHistoryDailyRepository portfolioHistoryDailyRepository;

    public StrategyWorkspacePayload getWorkspace(Long userId) {
        User user = resolveOrCreateUser(userId);
        StrategyBacktestDefaults backtestDefaults = strategyBacktestDefaultsRepository.findByUserId(user.getId())
                .orElse(null);
        List<StrategyDraft> drafts = strategyDraftRepository.findByUserIdOrderByDisplayOrderAsc(user.getId()).stream()
                .filter(draft -> !isLegacySeedDraft(user, draft))
                .filter(draft -> !isArchived(draft))
                .toList();

        StrategyWorkspacePayload payload = new StrategyWorkspacePayload();
        payload.setSchemaVersion(1);
        payload.setBacktestDefaults(toBacktestDefaultsPayload(backtestDefaults));
        payload.setStrategies(drafts.stream().map(this::toDraftPayload).toList());
        return payload;
    }

    @Transactional
    public StrategyWorkspacePayload saveWorkspace(Long userId, StrategyWorkspacePayload workspace) {
        if (workspace == null) {
            throw new BusinessException(StrategyErrorCode.INVALID_WORKSPACE_PAYLOAD);
        }
        validateWorkspacePayload(workspace);

        User user = resolveOrCreateUser(userId);
        user = userRepository.findByIdForUpdate(user.getId())
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));
        validateActiveSessionStrategyMutation(user.getId(), workspace.getStrategies());
        upsertBacktestDefaults(user, workspace.getBacktestDefaults());
        saveDrafts(user, workspace.getStrategies());
        return getWorkspace(user.getId());
    }

    @Transactional
    public void deleteStrategy(Long userId, Long strategyId) {
        if (strategyId == null) {
            throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND);
        }

        User user = resolveOrCreateUser(userId);
        user = userRepository.findByIdForUpdate(user.getId())
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));

        StrategyDraft draft = strategyDraftRepository.findByUserIdAndId(user.getId(), strategyId)
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));
        if (isArchived(draft)) {
            throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND);
        }

        List<LiveTradingSession> activeSessions =
                liveTradingSessionRepository.findByUserIdAndStatusIn(user.getId(), ACTIVE_SESSION_STATUSES);
        boolean isActiveStrategy = activeSessions.stream()
                .anyMatch(session -> Objects.equals(session.getStrategyId(), strategyId));
        if (isActiveStrategy) {
            throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_IN_USE);
        }

        try {
            if (shouldArchiveInsteadOfDelete(user.getId(), draft)) {
                strategyDraftRepository.save(markArchived(draft));
            } else {
                strategyDraftRepository.delete(draft);
                strategyDraftRepository.flush();
            }
        } catch (DataIntegrityViolationException exception) {
            log.info("[StrategyWorkspace] delete blocked by FK. archive fallback - userId={}, strategyId={}, clientId={}",
                    user.getId(), draft.getId(), draft.getClientId());
            strategyDraftRepository.save(markArchived(draft));
        }

        normalizeActiveDraftDisplayOrder(user.getId());
    }

    private void validateActiveSessionStrategyMutation(
            Long userId,
            List<StrategyWorkspacePayload.StrategyDraftPayload> incomingDrafts
    ) {
        List<LiveTradingSession> activeSessions =
                liveTradingSessionRepository.findByUserIdAndStatusIn(userId, ACTIVE_SESSION_STATUSES);
        if (activeSessions.isEmpty()) {
            return;
        }

        Map<Long, List<String>> modesByStrategyId = activeSessions.stream()
                .filter(session -> session.getStrategyId() != null)
                .collect(Collectors.groupingBy(
                        LiveTradingSession::getStrategyId,
                        LinkedHashMap::new,
                        Collectors.collectingAndThen(
                                Collectors.mapping(LiveTradingSession::getTradingMode, Collectors.toCollection(TreeSet::new)),
                                ArrayList::new
                        )
                ));
        if (modesByStrategyId.isEmpty()) {
            return;
        }

        Map<Long, StrategyDraft> existingById = strategyDraftRepository.findByUserIdOrderByDisplayOrderAsc(userId)
                .stream()
                .filter(draft -> draft.getId() != null)
                .collect(Collectors.toMap(StrategyDraft::getId, draft -> draft, (left, right) -> left, LinkedHashMap::new));

        Map<Long, StrategyWorkspacePayload.StrategyDraftPayload> incomingById = safeList(incomingDrafts).stream()
                .filter(draft -> draft.getId() != null)
                .collect(Collectors.toMap(
                        StrategyWorkspacePayload.StrategyDraftPayload::getId,
                        draft -> draft,
                        (left, right) -> left,
                        LinkedHashMap::new
                ));

        for (Map.Entry<Long, List<String>> entry : modesByStrategyId.entrySet()) {
            Long strategyId = entry.getKey();
            StrategyDraft existingDraft = existingById.get(strategyId);
            if (existingDraft == null) {
                continue;
            }

            StrategyWorkspacePayload.StrategyDraftPayload incomingDraft = incomingById.get(strategyId);
            if (incomingDraft == null) {
                log.warn("[StrategyWorkspace] blocked mutation for active strategy - userId={}, strategyId={}, modes={}, reason=deleted-from-payload",
                        userId, strategyId, entry.getValue());
                throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_IN_USE);
            }

            LockedStrategySignature before = toLockedStrategySignature(toDraftPayload(existingDraft));
            LockedStrategySignature after = toLockedStrategySignature(incomingDraft);
            if (!before.equals(after)) {
                log.warn("[StrategyWorkspace] blocked mutation for active strategy - userId={}, strategyId={}, modes={}",
                        userId, strategyId, entry.getValue());
                throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_IN_USE);
            }
        }
    }

    private void saveDrafts(User user, List<StrategyWorkspacePayload.StrategyDraftPayload> incomingDrafts) {
        List<StrategyWorkspacePayload.StrategyDraftPayload> safeDrafts = incomingDrafts == null
                ? List.of()
                : incomingDrafts;

        List<StrategyDraft> existingDrafts = strategyDraftRepository.findByUserIdOrderByDisplayOrderAsc(user.getId());
        Map<String, StrategyDraft> existingByClientId = existingDrafts.stream()
                .collect(Collectors.toMap(StrategyDraft::getClientId, draft -> draft, (left, right) -> left, LinkedHashMap::new));

        Set<String> incomingClientIds = new LinkedHashSet<>();
        List<StrategyDraft> toSave = new ArrayList<>();

        int displayOrder = 1;
        for (StrategyWorkspacePayload.StrategyDraftPayload incomingDraft : safeDrafts) {
            String clientId = normalizeClientId(incomingDraft.getClientId());
            incomingClientIds.add(clientId);

            StrategyDraft draft = existingByClientId.getOrDefault(clientId, StrategyDraft.builder()
                    .user(user)
                    .clientId(clientId)
                    .build());

            applyDraftPayload(draft, incomingDraft, displayOrder++);
            toSave.add(draft);
        }

        List<StrategyDraft> toDelete = existingDrafts.stream()
                .filter(draft -> !isArchived(draft))
                .filter(draft -> !incomingClientIds.contains(draft.getClientId()))
                .toList();

        List<StrategyDraft> toArchive = new ArrayList<>();
        for (StrategyDraft draft : toDelete) {
            if (shouldArchiveInsteadOfDelete(user.getId(), draft)) {
                toArchive.add(markArchived(draft));
                continue;
            }
            try {
                strategyDraftRepository.delete(draft);
                strategyDraftRepository.flush();
            } catch (DataIntegrityViolationException exception) {
                log.info("[StrategyWorkspace] delete blocked by FK. archive fallback - userId={}, strategyId={}, clientId={}",
                        user.getId(), draft.getId(), draft.getClientId());
                toArchive.add(markArchived(draft));
            }
        }

        if (!toSave.isEmpty()) {
            strategyDraftRepository.saveAll(toSave);
        }
        if (!toArchive.isEmpty()) {
            strategyDraftRepository.saveAll(toArchive);
        }
    }

    private boolean shouldArchiveInsteadOfDelete(Long userId, StrategyDraft draft) {
        return draft != null
                && draft.getId() != null
                && liveTradingSessionRepository.existsByUserIdAndStrategyId(userId, draft.getId());
    }

    private StrategyDraft markArchived(StrategyDraft draft) {
        draft.updateCore(
                draft.getName(),
                draft.getDescription(),
                "archived",
                draft.getTargetMode(),
                draft.getBacktestState(),
                draft.getUiMode(),
                draft.isCompleted(),
                draft.isHasCompletedOnce(),
                draft.getEditingSection(),
                draft.getSavedStrategyId(),
                draft.getPrimaryBuyPriorityCode(),
                draft.getPrimaryBuyPriorityDirection(),
                draft.getSecondaryBuyPriorityCode(),
                draft.getSecondaryBuyPriorityDirection(),
                draft.getDisplayOrder()
        );
        return draft;
    }

    private void normalizeActiveDraftDisplayOrder(Long userId) {
        List<StrategyDraft> activeDrafts = strategyDraftRepository.findByUserIdOrderByDisplayOrderAsc(userId).stream()
                .filter(draft -> !isArchived(draft))
                .toList();

        List<StrategyDraft> reorderTargets = new ArrayList<>();
        int expectedOrder = 1;
        for (StrategyDraft draft : activeDrafts) {
            if (draft.getDisplayOrder() != expectedOrder) {
                updateDisplayOrder(draft, expectedOrder);
                reorderTargets.add(draft);
            }
            expectedOrder += 1;
        }

        if (!reorderTargets.isEmpty()) {
            strategyDraftRepository.saveAll(reorderTargets);
        }
    }

    private void updateDisplayOrder(StrategyDraft draft, int displayOrder) {
        draft.updateCore(
                draft.getName(),
                draft.getDescription(),
                draft.getStatus(),
                draft.getTargetMode(),
                draft.getBacktestState(),
                draft.getUiMode(),
                draft.isCompleted(),
                draft.isHasCompletedOnce(),
                draft.getEditingSection(),
                draft.getSavedStrategyId(),
                draft.getPrimaryBuyPriorityCode(),
                draft.getPrimaryBuyPriorityDirection(),
                draft.getSecondaryBuyPriorityCode(),
                draft.getSecondaryBuyPriorityDirection(),
                displayOrder
        );
    }

    private void applyDraftPayload(
            StrategyDraft draft,
            StrategyWorkspacePayload.StrategyDraftPayload payload,
            int displayOrder
    ) {
        StrategyWorkspacePayload.ScopePayload scope = payload.getScope() != null
                ? payload.getScope()
                : new StrategyWorkspacePayload.ScopePayload();
        StrategyWorkspacePayload.BuyPriorityPayload buyPriority = payload.getBuyPriority() != null
                ? payload.getBuyPriority()
                : new StrategyWorkspacePayload.BuyPriorityPayload();
        StrategyWorkspacePayload.UiPayload ui = payload.getUi() != null
                ? payload.getUi()
                : new StrategyWorkspacePayload.UiPayload();

        draft.updateCore(
                normalize(payload.getName(), draft.getClientId()),
                normalize(payload.getDescription(), ""),
                normalize(payload.getStatus(), "draft"),
                normalize(scope.getTargetMode(), "universe"),
                normalize(payload.getBacktestState(), "none"),
                normalize(ui.getMode(), "custom"),
                ui.isCompleted(),
                ui.isCompletedOnce(),
                toNullableText(normalizeEditingSection(ui.getEditingSection())),
                toNullableText(ui.getSavedStrategyId()),
                toNullableText(buyPriority.getPrimaryCode()),
                toNullableText(buyPriority.getPrimaryDirection()),
                toNullableText(buyPriority.getSecondaryCode()),
                toNullableText(buyPriority.getSecondaryDirection()),
                displayOrder
        );

        // orphanRemoval 삭제와 재삽입이 같은 flush 사이클에 섞이면 unique 제약에 걸릴 수 있어
        // 기존 자식 레코드를 먼저 비우고 flush 후 새 값을 채운다.
        if (draft.getId() != null) {
            draft.replaceScope(List.of(), List.of(), List.of(), List.of());
            draft.replaceRules(List.of());
            strategyDraftRepository.saveAndFlush(draft);
        }

        List<StrategyScopeMarket> markets = distinct(scope.getUniverseMarkets()).stream()
                .map(market -> new StrategyScopeMarket(draft, market))
                .toList();
        List<StrategyScopeSymbol> symbols = safeList(scope.getSymbols()).stream()
                .map(symbol -> new StrategyScopeSymbol(
                        draft,
                        symbol.getSymbolId(),
                        toNullableText(symbol.getCode()),
                        toNullableText(symbol.getName()),
                        toNullableText(symbol.getMarket()),
                        toNullableText(symbol.getSectorMajor()),
                        toNullableText(symbol.getSector())
                ))
                .toList();
        List<StrategyScopeSectorMajor> sectorMajors = distinct(scope.getSectorMajors()).stream()
                .map(major -> new StrategyScopeSectorMajor(draft, major))
                .toList();
        List<StrategyScopeSector> sectors = safeList(scope.getSectors()).stream()
                .filter(item -> hasText(item.getSectorMajor()) && hasText(item.getSector()))
                .collect(Collectors.toMap(
                        item -> item.getSectorMajor().trim() + "::" + item.getSector().trim(),
                        item -> new StrategyScopeSector(draft, item.getSectorMajor().trim(), item.getSector().trim()),
                        (left, right) -> left,
                        LinkedHashMap::new
                ))
                .values()
                .stream()
                .toList();

        draft.replaceScope(markets, symbols, sectorMajors, sectors);
        draft.replaceRules(buildRuleEntities(draft, payload.getRulesBySection()));
    }

    private List<StrategyRule> buildRuleEntities(
            StrategyDraft draft,
            Map<String, List<StrategyWorkspacePayload.RulePayload>> rulesBySection
    ) {
        Map<String, List<StrategyWorkspacePayload.RulePayload>> safeRules = rulesBySection == null
                ? Map.of()
                : rulesBySection;
        List<StrategyRule> rules = new ArrayList<>();

        for (String section : SECTION_ORDER) {
            List<StrategyWorkspacePayload.RulePayload> sectionRules = safeList(safeRules.get(section));
            int fallbackOrder = 1;
            for (StrategyWorkspacePayload.RulePayload rulePayload : sectionRules) {
                if (isImplicitSystemRule(rulePayload)) {
                    continue;
                }
                int ruleOrder = rulePayload.getOrder() > 0 ? rulePayload.getOrder() : fallbackOrder;
                fallbackOrder = ruleOrder + 1;

                StrategyRule rule = new StrategyRule(
                        draft,
                        section,
                        ruleOrder,
                        toNullableText(rulePayload.getTemplateCode()),
                        normalize(rulePayload.getExpression(), ""),
                        rulePayload.isEnabled()
                );

                List<StrategyWorkspacePayload.RuleParamPayload> params = safeList(rulePayload.getParams());
                int fallbackParamOrder = 1;
                for (StrategyWorkspacePayload.RuleParamPayload paramPayload : params) {
                    int paramOrder = paramPayload.getOrder() > 0 ? paramPayload.getOrder() : fallbackParamOrder;
                    fallbackParamOrder = paramOrder + 1;

                    StrategyRuleParam param = new StrategyRuleParam(
                            rule,
                            paramOrder,
                            normalize(paramPayload.getKey(), ""),
                            normalize(paramPayload.getType(), "string"),
                            stringifyValue(paramPayload.getValue()),
                            toNullableText(paramPayload.getUnit())
                    );
                    rule.addParam(param);
                }
                rules.add(rule);
            }
        }

        return rules;
    }

    private LockedStrategySignature toLockedStrategySignature(StrategyWorkspacePayload.StrategyDraftPayload payload) {
        StrategyWorkspacePayload.ScopePayload scope = payload.getScope() != null
                ? payload.getScope()
                : new StrategyWorkspacePayload.ScopePayload();
        StrategyWorkspacePayload.BuyPriorityPayload buyPriority = payload.getBuyPriority() != null
                ? payload.getBuyPriority()
                : new StrategyWorkspacePayload.BuyPriorityPayload();

        List<String> markets = distinct(scope.getUniverseMarkets()).stream()
                .sorted()
                .toList();
        List<String> symbols = safeList(scope.getSymbols()).stream()
                .map(symbol -> String.join("|",
                        String.valueOf(symbol.getSymbolId()),
                        normalize(symbol.getCode(), ""),
                        normalize(symbol.getName(), ""),
                        normalize(symbol.getMarket(), ""),
                        normalize(symbol.getSectorMajor(), ""),
                        normalize(symbol.getSector(), "")
                ))
                .sorted()
                .toList();
        List<String> sectorMajors = distinct(scope.getSectorMajors()).stream()
                .sorted()
                .toList();
        List<String> sectors = safeList(scope.getSectors()).stream()
                .filter(item -> hasText(item.getSectorMajor()) && hasText(item.getSector()))
                .map(item -> item.getSectorMajor().trim() + "|" + item.getSector().trim())
                .distinct()
                .sorted()
                .toList();

        Map<String, List<StrategyWorkspacePayload.RulePayload>> safeRules = payload.getRulesBySection() == null
                ? Map.of()
                : payload.getRulesBySection();
        List<LockedRuleSignature> ruleSignatures = new ArrayList<>();
        for (String section : SECTION_ORDER) {
            List<StrategyWorkspacePayload.RulePayload> sectionRules = safeList(safeRules.get(section));
            int fallbackOrder = 1;
            for (StrategyWorkspacePayload.RulePayload rulePayload : sectionRules) {
                if (isImplicitSystemRule(rulePayload)) {
                    continue;
                }
                int ruleOrder = rulePayload.getOrder() > 0 ? rulePayload.getOrder() : fallbackOrder;
                fallbackOrder = ruleOrder + 1;

                List<LockedRuleParamSignature> params = new ArrayList<>();
                int fallbackParamOrder = 1;
                for (StrategyWorkspacePayload.RuleParamPayload paramPayload : safeList(rulePayload.getParams())) {
                    int paramOrder = paramPayload.getOrder() > 0 ? paramPayload.getOrder() : fallbackParamOrder;
                    fallbackParamOrder = paramOrder + 1;
                    params.add(new LockedRuleParamSignature(
                            paramOrder,
                            normalize(paramPayload.getKey(), ""),
                            normalize(paramPayload.getType(), "string"),
                            stringifyValue(paramPayload.getValue()),
                            normalize(paramPayload.getUnit(), "")
                    ));
                }

                ruleSignatures.add(new LockedRuleSignature(
                        section,
                        ruleOrder,
                        normalize(rulePayload.getTemplateCode(), ""),
                        normalize(rulePayload.getExpression(), ""),
                        rulePayload.isEnabled(),
                        params
                ));
            }
        }

        return new LockedStrategySignature(
                normalize(payload.getName(), ""),
                normalize(payload.getDescription(), ""),
                normalize(scope.getTargetMode(), "universe"),
                normalize(buyPriority.getPrimaryCode(), ""),
                normalize(buyPriority.getPrimaryDirection(), ""),
                normalize(buyPriority.getSecondaryCode(), ""),
                normalize(buyPriority.getSecondaryDirection(), ""),
                markets,
                symbols,
                sectorMajors,
                sectors,
                ruleSignatures
        );
    }

    private StrategyWorkspacePayload.StrategyDraftPayload toDraftPayload(StrategyDraft draft) {
        StrategyWorkspacePayload.StrategyDraftPayload payload = new StrategyWorkspacePayload.StrategyDraftPayload();
        payload.setId(draft.getId());
        payload.setClientId(draft.getClientId());
        payload.setName(draft.getName());
        payload.setDescription(draft.getDescription());
        payload.setStatus(draft.getStatus());
        payload.setBacktestState(draft.getBacktestState());

        StrategyWorkspacePayload.ScopePayload scopePayload = new StrategyWorkspacePayload.ScopePayload();
        scopePayload.setTargetMode(draft.getTargetMode());
        scopePayload.setUniverseMarkets(
                draft.getScopeMarkets().stream().map(StrategyScopeMarket::getMarket).toList()
        );
        scopePayload.setSymbols(draft.getScopeSymbols().stream().map(symbol -> {
            StrategyWorkspacePayload.SymbolTargetPayload symbolPayload = new StrategyWorkspacePayload.SymbolTargetPayload();
            symbolPayload.setSymbolId(symbol.getSymbolId());
            symbolPayload.setCode(symbol.getCode());
            symbolPayload.setName(symbol.getName());
            symbolPayload.setMarket(symbol.getMarket());
            symbolPayload.setSectorMajor(symbol.getSectorMajor());
            symbolPayload.setSector(symbol.getSector());
            return symbolPayload;
        }).toList());
        scopePayload.setSectorMajors(
                draft.getScopeSectorMajors().stream().map(StrategyScopeSectorMajor::getSectorMajor).toList()
        );
        scopePayload.setSectors(draft.getScopeSectors().stream().map(sector -> {
            StrategyWorkspacePayload.SectorPayload sectorPayload = new StrategyWorkspacePayload.SectorPayload();
            sectorPayload.setSectorMajor(sector.getSectorMajor());
            sectorPayload.setSector(sector.getSector());
            return sectorPayload;
        }).toList());
        payload.setScope(scopePayload);

        StrategyWorkspacePayload.BuyPriorityPayload buyPriorityPayload = new StrategyWorkspacePayload.BuyPriorityPayload();
        buyPriorityPayload.setPrimaryCode(draft.getPrimaryBuyPriorityCode());
        buyPriorityPayload.setPrimaryDirection(draft.getPrimaryBuyPriorityDirection());
        buyPriorityPayload.setSecondaryCode(draft.getSecondaryBuyPriorityCode());
        buyPriorityPayload.setSecondaryDirection(draft.getSecondaryBuyPriorityDirection());
        payload.setBuyPriority(buyPriorityPayload);

        Map<String, List<StrategyWorkspacePayload.RulePayload>> rulesBySection = new LinkedHashMap<>();
        Map<String, List<StrategyRule>> grouped = draft.getRules().stream()
                .collect(Collectors.groupingBy(this::canonicalSection, LinkedHashMap::new, Collectors.toList()));

        for (String section : SECTION_ORDER) {
            List<StrategyWorkspacePayload.RulePayload> sectionPayloads = safeList(grouped.get(section)).stream()
                    .sorted(Comparator.comparingInt(StrategyRule::getRuleOrder))
                    .filter(rule -> !isImplicitSystemRule(rule))
                    .map(rule -> {
                        StrategyWorkspacePayload.RulePayload rulePayload = new StrategyWorkspacePayload.RulePayload();
                        rulePayload.setId(rule.getId() != null ? rule.getId().toString() : null);
                        rulePayload.setSection(canonicalSection(rule));
                        rulePayload.setOrder(rule.getRuleOrder());
                        rulePayload.setTemplateCode(rule.getTemplateCode());
                        rulePayload.setExpression(rule.getExpression());
                        rulePayload.setEnabled(rule.isEnabled());
                        rulePayload.setParams(rule.getParams().stream()
                                .sorted(Comparator.comparingInt(StrategyRuleParam::getParamOrder))
                                .map(param -> {
                                    StrategyWorkspacePayload.RuleParamPayload paramPayload = new StrategyWorkspacePayload.RuleParamPayload();
                                    paramPayload.setOrder(param.getParamOrder());
                                    paramPayload.setKey(param.getKey());
                                    paramPayload.setType(param.getType());
                                    paramPayload.setValue(parseValue(param.getType(), param.getValue()));
                                    paramPayload.setUnit(param.getUnit());
                                    return paramPayload;
                                }).toList());
                        return rulePayload;
                    })
                    .toList();
            rulesBySection.put(section, sectionPayloads);
        }
        payload.setRulesBySection(rulesBySection);

        StrategyWorkspacePayload.UiPayload uiPayload = new StrategyWorkspacePayload.UiPayload();
        uiPayload.setMode(draft.getUiMode());
        uiPayload.setCompleted(draft.isCompleted());
        uiPayload.setCompletedOnce(draft.isHasCompletedOnce());
        uiPayload.setEditingSection(normalizeEditingSection(draft.getEditingSection()));
        uiPayload.setSavedStrategyId(draft.getSavedStrategyId());
        payload.setUi(uiPayload);

        // 연동된 PortfolioAccount 정보 조회 (실시간 성과 반영)
        // 1. 전략 전용 계좌 조회 -> 2. 없으면 해당 모드(PAPER/LIVE)의 전체 계좌 조회 (폴백)
        Optional<PortfolioAccount> accountOpt = portfolioAccountRepository.findFirstByStrategyDraftIdOrderByUpdatedAtDesc(draft.getId());
        if (accountOpt.isEmpty()) {
            accountOpt = portfolioAccountRepository.findFirstByUser_IdAndTradingModeOrderByUpdatedAtDesc(
                    draft.getUser().getId(), 
                    draft.getTargetMode().equalsIgnoreCase("live") ? "LIVE" : "PAPER"
            );
        }

        accountOpt.ifPresent(account -> {
            // KPI 설정
            StrategyWorkspacePayload.KpiPayload kpis = new StrategyWorkspacePayload.KpiPayload();
            BigDecimal totalAsset = resolveRealtimeTotalAsset(account);
            BigDecimal todayPnl = account.getTodayPnl() != null ? account.getTodayPnl() : BigDecimal.ZERO;
            BigDecimal todayPnlRate = account.getTodayPnlRate() != null ? account.getTodayPnlRate() : BigDecimal.ZERO;
            BigDecimal cumReturn = account.getCumulativeReturn() != null ? account.getCumulativeReturn() : BigDecimal.ZERO;
            BigDecimal mdd = account.getMdd() != null ? account.getMdd() : BigDecimal.ZERO;
            BigDecimal winRate = account.getWinRate() != null ? account.getWinRate() : BigDecimal.ZERO;

            java.text.DecimalFormat df = new java.text.DecimalFormat("#,##0");
            java.text.DecimalFormat dfRate = new java.text.DecimalFormat("#,##0.00");

            kpis.setTotalAsset(df.format(totalAsset));
            kpis.setDailyReturn(df.format(todayPnl)); 
            kpis.setDailyReturnPercent(todayPnlRate.doubleValue());
            kpis.setTotalReturn(dfRate.format(cumReturn) + "%");
            kpis.setReturnPositive(cumReturn.compareTo(BigDecimal.ZERO) >= 0);
            kpis.setMdd(dfRate.format(mdd) + "%");
            kpis.setWinRate(dfRate.format(winRate) + "%");
            payload.setKpis(kpis);

            // 설정 정보 (전략 속성 반영)
            StrategyWorkspacePayload.ConfigPayload config = new StrategyWorkspacePayload.ConfigPayload();
            config.setMaxLeverage("1.0x");
            config.setRebalancePeriod(draft.getTargetMode().equalsIgnoreCase("live") ? "실시간" : "매주");
            config.setTargetVolatility("15%");
            payload.setConfig(config);

            // 차트 데이터 (자산 추이)
            List<PortfolioHistoryDaily> history = portfolioHistoryDailyRepository.findByPortfolioIdOrderByTradeDateAsc(account.getId());
            DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/dd");
            LocalDate today = LocalDate.now();
            List<StrategyWorkspacePayload.EquityPointPayload> equityPoints = history.stream()
                    .filter(h -> h.getTradeDate() != null && !h.getTradeDate().isEqual(today))
                    .map(h -> {
                        StrategyWorkspacePayload.EquityPointPayload point = new StrategyWorkspacePayload.EquityPointPayload();
                        point.setDate(h.getTradeDate().format(formatter));
                        point.setValue(h.getTotalAsset() != null ? h.getTotalAsset() : BigDecimal.ZERO);
                        return point;
                    })
                    .collect(Collectors.toCollection(ArrayList::new));

            StrategyWorkspacePayload.EquityPointPayload todayPoint = new StrategyWorkspacePayload.EquityPointPayload();
            todayPoint.setDate(today.format(formatter));
            todayPoint.setValue(totalAsset);
            equityPoints.add(todayPoint);
            payload.setEquityData(equityPoints);
        });

        return payload;
    }

    private BigDecimal resolveRealtimeTotalAsset(PortfolioAccount account) {
        if (account == null) {
            return BigDecimal.ZERO;
        }
        // 차트/총자산 표시는 브로커 요약 totalAsset을 우선 사용한다.
        // deposit 값은 주문가능현금이 아닌 항목일 수 있어 단순 합산 시 과대계상될 수 있다.
        if (account.getTotalAsset() != null && account.getTotalAsset().compareTo(BigDecimal.ZERO) > 0) {
            return account.getTotalAsset().setScale(4, RoundingMode.HALF_UP);
        }
        BigDecimal deposit = account.getDeposit() != null ? account.getDeposit() : BigDecimal.ZERO;
        BigDecimal stockValue = account.getStockValue() != null ? account.getStockValue() : BigDecimal.ZERO;
        BigDecimal realtimeTotalAsset = deposit.add(stockValue).setScale(4, RoundingMode.HALF_UP);
        if (realtimeTotalAsset.compareTo(BigDecimal.ZERO) > 0) {
            return realtimeTotalAsset;
        }
        return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
    }





    private StrategyWorkspacePayload.BacktestDefaultsPayload toBacktestDefaultsPayload(StrategyBacktestDefaults defaults) {
        StrategyWorkspacePayload.BacktestDefaultsPayload payload = new StrategyWorkspacePayload.BacktestDefaultsPayload();
        payload.setStartDate(defaults != null ? defaults.getStartDate() : DEFAULT_START_DATE);
        payload.setEndDate(defaults != null ? defaults.getEndDate() : DEFAULT_END_DATE);
        payload.setBacktestRangeMode(defaults != null ? defaults.getBacktestRangeMode() : DEFAULT_BACKTEST_RANGE_MODE);
        payload.setFee(defaults != null ? defaults.getFee() : DEFAULT_FEE);
        payload.setSlippage(defaults != null ? defaults.getSlippage() : DEFAULT_SLIPPAGE);
        payload.setCapital(defaults != null ? defaults.getCapital() : DEFAULT_CAPITAL);
        payload.setRebalanceCycle(defaults != null ? defaults.getRebalanceCycle() : DEFAULT_REBALANCE_CYCLE);
        payload.setMaxHoldings(defaults != null ? defaults.getMaxHoldings() : DEFAULT_MAX_HOLDINGS);
        return payload;
    }

    private void upsertBacktestDefaults(User user, StrategyWorkspacePayload.BacktestDefaultsPayload payload) {
        StrategyWorkspacePayload.BacktestDefaultsPayload safePayload = payload != null
                ? payload
                : new StrategyWorkspacePayload.BacktestDefaultsPayload();

        StrategyBacktestDefaults defaults = strategyBacktestDefaultsRepository.findByUserId(user.getId())
                .orElseGet(() -> StrategyBacktestDefaults.builder()
                        .user(user)
                        .startDate(DEFAULT_START_DATE)
                        .endDate(DEFAULT_END_DATE)
                        .backtestRangeMode(DEFAULT_BACKTEST_RANGE_MODE)
                        .fee(DEFAULT_FEE)
                        .slippage(DEFAULT_SLIPPAGE)
                        .capital(DEFAULT_CAPITAL)
                        .rebalanceCycle(DEFAULT_REBALANCE_CYCLE)
                        .maxHoldings(DEFAULT_MAX_HOLDINGS)
                        .build());

        defaults.update(
                normalize(safePayload.getStartDate(), DEFAULT_START_DATE),
                normalize(safePayload.getEndDate(), DEFAULT_END_DATE),
                normalizeBacktestRangeMode(safePayload.getBacktestRangeMode()),
                normalize(safePayload.getFee(), DEFAULT_FEE),
                normalize(safePayload.getSlippage(), DEFAULT_SLIPPAGE),
                normalize(safePayload.getCapital(), DEFAULT_CAPITAL),
                normalize(safePayload.getRebalanceCycle(), DEFAULT_REBALANCE_CYCLE),
                normalize(safePayload.getMaxHoldings(), DEFAULT_MAX_HOLDINGS)
        );
        strategyBacktestDefaultsRepository.save(defaults);
    }

    private String normalizeBacktestRangeMode(String value) {
        String normalized = normalize(value, DEFAULT_BACKTEST_RANGE_MODE).toUpperCase(Locale.ROOT);
        if ("TO_TODAY".equals(normalized)) {
            return StrategyBacktestRangeMode.FIVE_YEARS.name();
        }
        try {
            StrategyBacktestRangeMode parsed = StrategyBacktestRangeMode.valueOf(normalized);
            return parsed == StrategyBacktestRangeMode.TO_TODAY
                    ? StrategyBacktestRangeMode.FIVE_YEARS.name()
                    : parsed.name();
        } catch (IllegalArgumentException exception) {
            return DEFAULT_BACKTEST_RANGE_MODE;
        }
    }

    private User resolveOrCreateUser(Long userId) {
        if (userId != null) {
            var byId = userRepository.findById(userId);
            if (byId.isPresent()) {
                return byId.get();
            }
        }

        return userRepository.findByProviderAndSocialId(DEFAULT_PROVIDER, DEFAULT_SOCIAL_ID)
                .orElseGet(this::createDefaultUser);
    }

    private User createDefaultUser() {
        return userRepository.save(User.builder()
                .provider(DEFAULT_PROVIDER)
                .socialId(DEFAULT_SOCIAL_ID)
                .build());
    }

    private String normalizeClientId(String value) {
        if (hasText(value)) {
            return value.trim();
        }
        return "strategy-" + UUID.randomUUID();
    }

    private String normalize(String value, String defaultValue) {
        return hasText(value) ? value.trim() : defaultValue;
    }

    private String normalizeEditingSection(String section) {
        if (!hasText(section)) {
            return null;
        }
        String normalized = section.trim().toLowerCase(Locale.ROOT);
        if (!SECTION_ORDER.contains(normalized)) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid editing section: " + section
            );
        }
        return normalized;
    }

    private String canonicalSection(StrategyRule rule) {
        if (rule == null) {
            return "";
        }
        String section = hasText(rule.getSection()) ? rule.getSection().trim().toLowerCase(Locale.ROOT) : "";
        if (!SECTION_ORDER.contains(section)) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid persisted section: " + rule.getSection()
            );
        }
        return section;
    }

    private void validateWorkspacePayload(StrategyWorkspacePayload workspace) {
        for (StrategyWorkspacePayload.StrategyDraftPayload draft : safeList(workspace.getStrategies())) {
            validateRulesBySection(draft.getRulesBySection());
        }
    }

    private void validateRulesBySection(Map<String, List<StrategyWorkspacePayload.RulePayload>> rulesBySection) {
        if (rulesBySection == null) {
            return;
        }
        for (String sectionKey : rulesBySection.keySet()) {
            String normalized = sectionKey == null ? "" : sectionKey.trim().toLowerCase(Locale.ROOT);
            if (!SECTION_ORDER.contains(normalized)) {
                throw new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "invalid section key: " + sectionKey
                );
            }
        }
        for (String section : SECTION_ORDER) {
            for (StrategyWorkspacePayload.RulePayload rule : safeList(rulesBySection.get(section))) {
                validateRulePayload(section, rule);
            }
        }
    }

    private void validateRulePayload(String section, StrategyWorkspacePayload.RulePayload rule) {
        if (rule == null) {
            throw new BusinessException(StrategyErrorCode.INVALID_RULE_CONFIGURATION, "rule payload is null");
        }
        if (hasText(rule.getSection()) && !section.equals(rule.getSection().trim().toLowerCase(Locale.ROOT))) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "section mismatch for template " + rule.getTemplateCode()
            );
        }
        String templateCode = normalize(rule.getTemplateCode(), "");
        if (!hasText(templateCode)) {
            throw new BusinessException(StrategyErrorCode.INVALID_RULE_CONFIGURATION, "template code is required");
        }
        validateTemplateCodeBySection(section, templateCode);
        for (StrategyWorkspacePayload.RuleParamPayload param : safeList(rule.getParams())) {
            if (param.getOrder() <= 0) {
                throw new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "param order must be positive: " + templateCode
                );
            }
            if (!hasText(param.getType())) {
                throw new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "param type is required: " + templateCode
                );
            }
            if (!hasText(param.getKey())) {
                throw new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "param key is required: " + templateCode
                );
            }
            if (param.getValue() == null) {
                throw new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "param value is required: " + templateCode
                );
            }
        }
    }

    private void validateTemplateCodeBySection(String section, String templateCode) {
        String lower = templateCode.trim().toLowerCase(Locale.ROOT);
        boolean valid = switch (section) {
            case "universe" -> lower.startsWith("entry-");
            case "entry" -> lower.startsWith("ranking-");
            case "regime" -> lower.startsWith("risk-");
            case "sizing" -> lower.startsWith("execution-");
            case "exit" -> lower.startsWith("exit-");
            default -> false;
        };
        if (!valid) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid template for section: " + section + " -> " + templateCode
            );
        }
    }

    private boolean isImplicitSystemRule(StrategyWorkspacePayload.RulePayload rulePayload) {
        if (rulePayload == null) {
            return false;
        }
        if (IMPLICIT_TRADABLE_STATUS_TEMPLATE_CODE.equals(normalize(rulePayload.getTemplateCode(), ""))) {
            return true;
        }
        return IMPLICIT_TRADABLE_STATUS_EXPRESSION.equals(normalizeExpression(rulePayload.getExpression()));
    }

    private boolean isImplicitSystemRule(StrategyRule rule) {
        if (rule == null) {
            return false;
        }
        if (IMPLICIT_TRADABLE_STATUS_TEMPLATE_CODE.equals(normalize(rule.getTemplateCode(), ""))) {
            return true;
        }
        return IMPLICIT_TRADABLE_STATUS_EXPRESSION.equals(normalizeExpression(rule.getExpression()));
    }

    private String normalizeExpression(String expression) {
        if (!hasText(expression)) {
            return "";
        }
        return expression.replaceAll("\\s+", "").trim();
    }

    private String stringifyValue(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private Object parseValue(String type, String value) {
        if (type == null) {
            return value;
        }
        String normalizedType = type.trim().toLowerCase(Locale.ROOT);
        if ("number".equals(normalizedType)) {
            try {
                return new BigDecimal(value);
            } catch (Exception ignored) {
                return value;
            }
        }
        if ("boolean".equals(normalizedType)) {
            return Boolean.parseBoolean(value);
        }
        return value;
    }

    private String toNullableText(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private boolean isLegacySeedDraft(User user, StrategyDraft draft) {
        if (user == null || draft == null) {
            return false;
        }
        if (!DEFAULT_PROVIDER.equals(user.getProvider()) || !DEFAULT_SOCIAL_ID.equals(user.getSocialId())) {
            return false;
        }
        return "추세 기본형".equals(draft.getName()) || "모멘텀 실험형".equals(draft.getName());
    }

    private boolean isArchived(StrategyDraft draft) {
        return draft != null && "archived".equalsIgnoreCase(normalize(draft.getStatus(), ""));
    }

    private List<String> distinct(List<String> values) {
        if (values == null) {
            return List.of();
        }
        return values.stream()
                .filter(this::hasText)
                .map(String::trim)
                .distinct()
                .toList();
    }

    private <T> List<T> safeList(List<T> values) {
        return values == null ? List.of() : values;
    }

    private record LockedStrategySignature(
            String name,
            String description,
            String targetMode,
            String primaryBuyPriorityCode,
            String primaryBuyPriorityDirection,
            String secondaryBuyPriorityCode,
            String secondaryBuyPriorityDirection,
            List<String> universeMarkets,
            List<String> symbols,
            List<String> sectorMajors,
            List<String> sectors,
            List<LockedRuleSignature> rules
    ) {}

    private record LockedRuleSignature(
            String section,
            int order,
            String templateCode,
            String expression,
            boolean enabled,
            List<LockedRuleParamSignature> params
    ) {}

    private record LockedRuleParamSignature(
            int order,
            String key,
            String type,
            String value,
            String unit
    ) {}
}
