package com.atm.domain.broker.repository;

import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.entity.UserBrokerKey;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserBrokerKeyRepository extends JpaRepository<UserBrokerKey, Long> {

    Optional<UserBrokerKey> findByUserIdAndBrokerAndTradingMode(Long userId, String broker, TradingMode tradingMode);

    void deleteByUserIdAndBrokerAndTradingMode(Long userId, String broker, TradingMode tradingMode);
}
