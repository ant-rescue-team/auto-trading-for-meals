package com.atm.domain.broker.dto.request;

import com.atm.domain.broker.enums.TradingMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record BrokerKeyRegisterRequest(
        @NotBlank(message = "App Key는 필수입니다.")
        String appKey,

        @NotBlank(message = "App Secret은 필수입니다.")
        String appSecret,

        @NotBlank(message = "계좌번호는 필수입니다.")
        String accountNumber,

        @NotNull(message = "거래 모드는 필수입니다.")
        TradingMode tradingMode
) {
}
