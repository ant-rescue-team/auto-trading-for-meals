package com.atm.domain.broker.dto.response;

public record BrokerKeyStatusResponse(
        boolean isConnected,
        String lastConnected,
        String accountNumber,
        String tokenStatus,
        String tokenExpiresAt,
        boolean marketOpen,
        String marketStatus
) {
}
