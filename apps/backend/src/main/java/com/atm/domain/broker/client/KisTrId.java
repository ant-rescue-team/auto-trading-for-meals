package com.atm.domain.broker.client;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * KIS Open API TR_ID 상수 관리
 *
 * <pre>
 * 각 거래 기능에 대해 모의투자(PAPER)와 실전투자(LIVE) TR_ID 쌍을 정의한다.
 * {@link #of(KisTrId, KisTrId, String)} 를 통해 tradingMode 에 맞는 값을 반환한다.
 * </pre>
 */
@Getter
@RequiredArgsConstructor
public enum KisTrId {

    /** 잔고 조회 (inquire-balance) — 모의 */
    INQUIRE_BALANCE_PAPER("VTTC8434R"),
    /** 잔고 조회 (inquire-balance) — 실전 */
    INQUIRE_BALANCE_LIVE("TTTC8434R"),

    /** 일별 주문체결 조회 (inquire-daily-ccld) — 모의 */
    INQUIRE_CCLD_PAPER("VTTC8001R"),
    /** 일별 주문체결 조회 (inquire-daily-ccld) — 실전 */
    INQUIRE_CCLD_LIVE("TTTC8001R"),

    /** 매수가능금액 조회 (inquire-psbl-order) — 모의 */
    INQUIRE_PSBL_ORDER_PAPER("VTTC8908R"),
    /** 매수가능금액 조회 (inquire-psbl-order) — 실전 */
    INQUIRE_PSBL_ORDER_LIVE("TTTC8908R");

    private final String value;

    /**
     * tradingMode 에 따라 적절한 TR_ID 문자열을 반환한다.
     *
     * @param paper PAPER 모드용 TR_ID
     * @param live  LIVE  모드용 TR_ID
     * @param mode  "PAPER" or "LIVE" (대소문자 무관)
     */
    public static String of(KisTrId paper, KisTrId live, String mode) {
        return "PAPER".equalsIgnoreCase(mode) ? paper.getValue() : live.getValue();
    }
}