"""
seed_dart_per_share.py
───────────────────────────────────────────
DART 주당지표 API(fnlttCmpnyIndx)에서
EPS, BPS, CPS, SPS, DPS, 배당수익률, 배당성향을 가져와
fundamentals_annual 테이블에 UPSERT 합니다.

실행 방법:
    python seed_dart_per_share.py             # 최근 5개 연도
    python seed_dart_per_share.py 2019 2023   # 연도 범위 지정

주의:
    - dart_corp_codes.py 먼저 실행 후 dart_corp_map.json 필요
    - seed_dart_annual.py 먼저 실행 권장 (해당 row가 있어야 UPDATE 가능)
"""

import itertools
import json
import logging
import os
import sys
import time
from datetime import datetime

import psycopg2
import psycopg2.extras
import requests
from dotenv import load_dotenv

# ───────────────────────────────────────────
# 로깅 설정
# ───────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
log = logging.getLogger(__name__)

CORP_MAP_FILE = "dart_corp_map.json"


# ───────────────────────────────────────────
# DB 연결
# ───────────────────────────────────────────
def get_connection():
    load_dotenv()
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", 5432)),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
    )


# ───────────────────────────────────────────
# symbols 조회
# ───────────────────────────────────────────
def fetch_symbols(conn) -> list[dict]:
    with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cur:
        cur.execute(
            "SELECT id, code FROM symbols WHERE is_active = true ORDER BY code"
        )
        return [dict(row) for row in cur.fetchall()]


# ───────────────────────────────────────────
# DART 주당지표 API 호출
# ───────────────────────────────────────────
def call_dart_per_share(api_key: str, corp_code: str, year: int) -> list[dict]:
    """
    DART API: fnlttCmpnyIndx (주요 재무지표)
    reprt_code:
        11011 = 사업보고서 (연간)
    idx_cl_code:
        M210000 = 주당지표 (EPS, BPS, DPS, CPS, SPS)
        M220000 = 배당 (배당수익률, 배당성향)
    """
    url = "https://opendart.fss.or.kr/api/fnlttCmpnyIndx.json"
    results = []

    for idx_cl_code in ("M210000", "M220000"):
        params = {
            "crtfc_key":  api_key,
            "corp_code":  corp_code,
            "bsns_year":  str(year),
            "reprt_code": "11011",
            "idx_cl_code": idx_cl_code,
        }
        try:
            resp = requests.get(url, params=params, timeout=10)
            resp.raise_for_status()
            data = resp.json()
            if data.get("status") == "000":
                results.extend(data.get("list", []))
        except Exception as e:
            log.warning(
                f"DART 주당지표 오류 (corp={corp_code}, year={year}, "
                f"idx={idx_cl_code}): {e}"
            )
        time.sleep(0.1)

    return results


def load_api_keys() -> list[str]:
    """DART API 키를 아래 우선순위로 로드합니다.
    1. DART_API_KEYS=key1,key2,key3  (쉼표 구분)
    2. DART_API_KEY1, DART_API_KEY2, DART_API_KEY3  (번호 방식)
    3. DART_API_KEY  (단일 키 하위 호환)
    """
    load_dotenv()

    raw = os.getenv("DART_API_KEYS", "").strip()
    if raw:
        keys = [k.strip() for k in raw.split(",") if k.strip()]
        if keys:
            log.info(f"DART API 키 {len(keys)}개 로드 (DART_API_KEYS)")
            return keys

    numbered = []
    for i in range(1, 10):
        k = os.getenv(f"DART_API_KEY{i}", "").strip()
        if k:
            numbered.append(k)
        else:
            break
    if numbered:
        log.info(f"DART API 키 {len(numbered)}개 로드 (DART_API_KEY1~{len(numbered)})")
        return numbered

    single = os.getenv("DART_API_KEY", "").strip()
    if single:
        log.info("DART API 키 1개 로드 (DART_API_KEY)")
        return [single]

    log.error("DART API 키를 찾을 수 없습니다. .env에 DART_API_KEY1/2/3 또는 DART_API_KEYS를 설정하세요.")
    sys.exit(1)


# ───────────────────────────────────────────
# 응답 파싱
# ───────────────────────────────────────────
# DART idx_nm 값과 DB 컬럼 매핑
IDX_NAME_MAP = {
    "주당순이익":    "eps",
    "주당순자산":    "bps",
    "주당현금흐름":  "cps",
    "주당매출액":    "sps",
    "주당배당금":    "dps",
    "배당수익률":    "dividend_yield_pct",
    "배당성향":      "payout_ratio_pct",
}


def parse_per_share(items: list[dict]) -> dict:
    """
    DART 응답 리스트 → {eps, bps, cps, sps, dps, dividend_yield_pct, payout_ratio_pct}
    """
    result = {col: None for col in IDX_NAME_MAP.values()}

    for item in items:
        idx_nm = item.get("idx_nm", "").strip()
        col    = IDX_NAME_MAP.get(idx_nm)
        if not col:
            continue

        raw = item.get("idx_val", "").replace(",", "").strip()
        if not raw or raw == "-":
            continue
        try:
            result[col] = float(raw)
        except ValueError:
            pass

    return result


# ───────────────────────────────────────────
# UPSERT (주당지표 컬럼만 업데이트)
# ───────────────────────────────────────────
UPSERT_SQL = """
INSERT INTO fundamentals_annual (
    symbol_id, fiscal_year, is_estimate,
    eps, bps, cps, sps,
    dps, dividend_yield_pct, payout_ratio_pct,
    source, updated_at
) VALUES (
    %(symbol_id)s, %(fiscal_year)s, false,
    %(eps)s, %(bps)s, %(cps)s, %(sps)s,
    %(dps)s, %(dividend_yield_pct)s, %(payout_ratio_pct)s,
    'DART', now()
)
ON CONFLICT (symbol_id, fiscal_year, is_estimate) DO UPDATE
    SET eps                = EXCLUDED.eps,
        bps                = EXCLUDED.bps,
        cps                = EXCLUDED.cps,
        sps                = EXCLUDED.sps,
        dps                = EXCLUDED.dps,
        dividend_yield_pct = EXCLUDED.dividend_yield_pct,
        payout_ratio_pct   = EXCLUDED.payout_ratio_pct,
        updated_at         = now()
WHERE
    fundamentals_annual.eps IS DISTINCT FROM EXCLUDED.eps
    OR fundamentals_annual.bps IS DISTINCT FROM EXCLUDED.bps
    OR fundamentals_annual.dps IS DISTINCT FROM EXCLUDED.dps;
"""


def upsert_batch(conn, rows: list[dict]):
    with conn.cursor() as cur:
        psycopg2.extras.execute_batch(cur, UPSERT_SQL, rows, page_size=500)
    conn.commit()


# ───────────────────────────────────────────
# 메인
# ───────────────────────────────────────────
def main():
    current_year = datetime.today().year
    if len(sys.argv) == 3:
        start_year = int(sys.argv[1])
        end_year   = int(sys.argv[2])
    else:
        start_year = current_year - 5
        end_year   = current_year - 1

    years = list(range(start_year, end_year + 1))
    log.info(f"=== 주당지표 적재 시작 | 대상 연도: {years} ===")

    # 다중 API 키 로드 및 라운드 로빈 설정
    api_keys = load_api_keys()
    key_cycle = itertools.cycle(api_keys)
    CALLS_PER_MIN_PER_KEY = 967
    sleep_sec = round(60.0 / (CALLS_PER_MIN_PER_KEY * len(api_keys)), 3)
    log.info(f"API 호출 간격: {sleep_sec:.3f}초 (키 {len(api_keys)}개 × {CALLS_PER_MIN_PER_KEY}회/분, 총 {CALLS_PER_MIN_PER_KEY * len(api_keys)}회/분)")

    if not os.path.exists(CORP_MAP_FILE):
        log.error(f"{CORP_MAP_FILE} 없음 → dart_corp_codes.py 먼저 실행하세요.")
        sys.exit(1)
    with open(CORP_MAP_FILE, encoding="utf-8") as f:
        corp_map: dict = json.load(f)

    conn = get_connection()
    symbols = fetch_symbols(conn)
    log.info(f"대상 종목 수: {len(symbols)}개")

    total, skipped, failed = 0, 0, 0

    for idx, symbol in enumerate(symbols, 1):
        code      = symbol["code"]
        symbol_id = symbol["id"]
        log.info(f"[{idx}/{len(symbols)}] {code} 처리 중...")
        corp_code = corp_map.get(code)

        if not corp_code:
            skipped += 1
            continue

        rows_to_insert = []
        for year in years:
            api_key   = next(key_cycle)  # 라운드 로빈으로 키 선택
            items     = call_dart_per_share(api_key, corp_code, year)
            per_share = parse_per_share(items)

            # 데이터가 하나도 없으면 스킵
            if all(v is None for v in per_share.values()):
                log.debug(f"[{code}] {year}년 주당지표 없음 스킵")
                continue

            rows_to_insert.append({
                "symbol_id":  symbol_id,
                "fiscal_year": year,
                **per_share,
            })
            time.sleep(sleep_sec)

        if rows_to_insert:
            try:
                upsert_batch(conn, rows_to_insert)
                total += len(rows_to_insert)
                log.info(f"[{code}] {len(rows_to_insert)}건 저장")
            except Exception as e:
                conn.rollback()
                log.error(f"[{code}] DB 오류: {e}")
                failed += 1

    conn.close()
    log.info(
        f"=== 완료 | 저장: {total}건 | 스킵: {skipped}건 | 실패: {failed}건 ==="
    )


if __name__ == "__main__":
    main()