package com.atm.domain.watchlist.service;

import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.watchlist.dto.WatchlistItemAddRequest;
import com.atm.domain.watchlist.dto.WatchlistItemResponse;
import com.atm.domain.watchlist.entity.Watchlist;
import com.atm.domain.watchlist.entity.WatchlistItem;
import com.atm.domain.watchlist.exception.WatchlistErrorCode;
import com.atm.domain.watchlist.repository.WatchlistItemRepository;
import com.atm.domain.watchlist.repository.WatchlistRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WatchlistService {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";
    private static final String DEFAULT_WATCHLIST_NAME = "Default Watchlist";

    private final WatchlistRepository watchlistRepository;
    private final WatchlistItemRepository watchlistItemRepository;
    private final SymbolRepository symbolRepository;
    private final UserRepository userRepository;

    private Watchlist getWatchlist(Long userId) {
        if (userId != null) {
            var byUserId = watchlistRepository.findByUserId(userId);
            if (byUserId.isPresent()) {
                return byUserId.get();
            }
        }

        User targetUser = resolveOrCreateUser(userId);

        return watchlistRepository.findByUserId(targetUser.getId())
                .orElseGet(() -> watchlistRepository.save(Watchlist.builder()
                        .user(targetUser)
                        .name(DEFAULT_WATCHLIST_NAME)
                        .build()));
    }

    private User resolveOrCreateUser(Long userId) {
        if (userId != null) {
            var byId = userRepository.findById(userId);
            if (byId.isPresent()) {
                return byId.get();
            }
        }

        return userRepository.findByProviderAndSocialId(DEFAULT_PROVIDER, DEFAULT_SOCIAL_ID)
                .orElseGet(() -> userRepository.save(User.builder()
                        .provider(DEFAULT_PROVIDER)
                        .socialId(DEFAULT_SOCIAL_ID)
                        .build()));
    }

    public List<WatchlistItemResponse> getWatchlistItems(Long userId) {
        Watchlist watchlist = getWatchlist(userId);
        return watchlistItemRepository.findItemsWithSymbol(watchlist.getId());
    }

    @Transactional
    public void addItem(Long userId, WatchlistItemAddRequest request) {
        Watchlist watchlist = getWatchlist(userId);

        Symbol symbol = symbolRepository.findById(request.getSymbolId())
                .orElseThrow(() -> new BusinessException(WatchlistErrorCode.SYMBOL_NOT_FOUND));

        if (watchlistItemRepository.existsByWatchlistIdAndSymbolId(
                watchlist.getId(), symbol.getId())) {
            throw new BusinessException(WatchlistErrorCode.ALREADY_IN_WATCHLIST);
        }

        WatchlistItem item = WatchlistItem.builder()
                .watchlist(watchlist)
                .symbol(symbol)
                .build();

        watchlistItemRepository.save(item);
    }

    @Transactional
    public void removeItem(Long userId, Long symbolId) {
        Watchlist watchlist = getWatchlist(userId);

        WatchlistItem item = watchlistItemRepository
                .findByWatchlistIdAndSymbolId(watchlist.getId(), symbolId)
                .orElseThrow(() -> new BusinessException(WatchlistErrorCode.WATCHLIST_ITEM_NOT_FOUND));

        watchlistItemRepository.delete(item);
    }
}
