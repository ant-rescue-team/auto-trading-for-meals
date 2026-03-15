package com.atm.domain.broker.dto.response;

public record BrokerKeyStatusResponse(
        boolean isConnected,
        String lastConnected
) {
}
