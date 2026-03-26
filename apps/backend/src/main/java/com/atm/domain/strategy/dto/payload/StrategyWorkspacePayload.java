package com.atm.domain.strategy.dto.payload;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.ArrayList;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
public class StrategyWorkspacePayload {

    private int schemaVersion;
    private BacktestDefaultsPayload backtestDefaults;
    private List<StrategyDraftPayload> strategies = new ArrayList<>();

    @Getter
    @Setter
    @NoArgsConstructor
    public static class BacktestDefaultsPayload {
        private String startDate;
        private String endDate;
        private String backtestRangeMode;
        private String fee;
        private String slippage;
        private String capital;
        private String rebalanceCycle;
        private String maxHoldings;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class StrategyDraftPayload {
        private Long id;
        private String clientId;
        private String name;
        private String description;
        private String status;
        private ScopePayload scope;
        private BuyPriorityPayload buyPriority;
        private Map<String, List<RulePayload>> rulesBySection = new LinkedHashMap<>();
        private String backtestState;
        private UiPayload ui;
        private KpiPayload kpis;
        private ConfigPayload config;
        private List<EquityPointPayload> equityData = new ArrayList<>();
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class KpiPayload {
        private String totalAsset;
        private String dailyReturn;
        private double dailyReturnPercent;
        private String totalReturn;
        private boolean returnPositive;
        private String mdd;
        private String winRate;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class ConfigPayload {
        private String maxLeverage;
        private String rebalancePeriod;
        private String targetVolatility;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class EquityPointPayload {
        private String date;
        private BigDecimal value;
    }


    @Getter
    @Setter
    @NoArgsConstructor
    public static class BuyPriorityPayload {
        private String primaryCode;
        private String primaryDirection;
        private String secondaryCode;
        private String secondaryDirection;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class ScopePayload {
        private String targetMode;
        private List<String> universeMarkets = new ArrayList<>();
        private List<SymbolTargetPayload> symbols = new ArrayList<>();
        private List<String> sectorMajors = new ArrayList<>();
        @JsonAlias("sectorMinors")
        private List<SectorPayload> sectors = new ArrayList<>();
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class SymbolTargetPayload {
        private Long symbolId;
        private String code;
        private String name;
        private String market;
        private String sectorMajor;
        @JsonAlias("sectorMinor")
        private String sector;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class SectorPayload {
        private String sectorMajor;
        @JsonAlias("sectorMinor")
        private String sector;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class RulePayload {
        private String id;
        private String section;
        private int order;
        private String templateCode;
        private String expression;
        private List<RuleParamPayload> params = new ArrayList<>();
        private boolean enabled;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class RuleParamPayload {
        private int order;
        private String key;
        private String type;
        private Object value;
        private String unit;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class UiPayload {
        private String mode;
        @JsonProperty("isCompleted")
        private boolean completed;
        @JsonProperty("hasCompletedOnce")
        private boolean completedOnce;
        private String editingSection;
        private String savedStrategyId;
    }
}
