"""
seed_dart_half.py
───────────────────────────────────────────
DART API에서 반기 재무지표를 가져와
fundamentals_half 테이블에 UPSERT 합니다.

DART 반기보고서 코드:
  11012 = 반기보고서 (2분기 누적, 상반기)
  → fiscal_half = 1 (상반기)

하반기(fiscal_half = 2)는 DART에서 직접 제공하지 않아
  연간 - 상반기 = 하반기 로 계산합니다.

실행 방법:
    python seed_dart_half.py             # 최근 5개 연도
    python seed_dart_half.py 2019 2023   # 연도 범위 지정

주의:
  - dart_corp_codes.py 먼저 실행 후 dart_corp_map.json 필요
  - seed_dart_annual.py 먼저 실행 권장 (하반기 계산에 연간 데이터 필요)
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

ACCOUNT_MAP = {
    "revenue":          ["매출액", "수익(매출액)", "영업수익"],
    "operating_income": ["영업이익", "영업이익(손실)"],
    "net_income":       ["당기순이익", "당기순이익(손실)"],
    "depreciation":     ["감가상각비", "감가상각 및 상각비"],
    "total_assets":     ["자산총계"],
    "total_liabilities":["부채총계"],
    "total_equity":     ["자본총계"],
    "cash":             ["현금및현금성자산"],
}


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
        cur.execute("SELECT id, code FROM symbols WHERE is_active = true ORDER BY code")
        return [dict(row) for row in cur.fetchall()]


# ───────────────────────────────────────────
# DART 반기보고서 호출
# ───────────────────────────────────────────
def call_dart_half(api_key: str, corp_code: str, year: int) -> list[dict]:
    """reprt_code 11012 = 반기보고서"""
    url = "https://opendart.fss.or.kr/api/fnlttSinglAcntAll.json"
    for fs_div in ("CFS", "OFS"):
        params = {
            "crtfc_key": api_key,
            "corp_code": corp_code,
            "bsns_year": str(year),
            "reprt_code": "11012",
            "fs_div": fs_div,
        }
        try:
            resp = requests.get(url, params=params, timeout=10)
            resp.raise_for_status()
            data = resp.json()
            if data.get("status") == "000":
                return data.get("list", [])
        except Exception as e:
            log.warning(f"DART 반기 오류 (corp_code={corp_code}, year={year}): {e}")
    return []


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


def extract_value(items: list[dict], candidates: list[str]) -> float | None:
    for item in items:
        if item.get("account_nm") in candidates:
            raw = item.get("thstrm_amount", "").replace(",", "").strip()
            if raw and raw != "-":
                try:
                    return float(raw)
                except ValueError:
                    pass
    return None


# ───────────────────────────────────────────
# 연간 데이터 조회 (하반기 계산용)
# ───────────────────────────────────────────
def fetch_annual_row(conn, symbol_id: int, year: int) -> dict | None:
    with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cur:
        cur.execute(
            """
            SELECT revenue, operating_income, net_income,
                   depreciation_amortization, net_debt,
                   total_assets, total_liabilities, total_equity, cash
            FROM fundamentals_annual
            WHERE symbol_id = %s AND fiscal_year = %s AND is_estimate = false
            """,
            (symbol_id, year),
        )
        row = cur.fetchone()
        return dict(row) if row else None


# ───────────────────────────────────────────
# 파싱 및 하반기 계산
# ───────────────────────────────────────────
def parse_half_rows(
    symbol_id: int, year: int, items: list[dict], annual: dict | None
) -> list[dict]:
    """
    상반기(fiscal_half=1): DART 반기보고서에서 직접 추출
    하반기(fiscal_half=2): 손익/CF항목은 연간-상반기, BS항목은 연간값(기말잔액) 사용
    """
    if not items:
        return []

    # 손익계산서 항목 (기간 누적)
    rev_h1  = extract_value(items, ACCOUNT_MAP["revenue"])
    oi_h1   = extract_value(items, ACCOUNT_MAP["operating_income"])
    ni_h1   = extract_value(items, ACCOUNT_MAP["net_income"])
    da_h1   = extract_value(items, ACCOUNT_MAP["depreciation"])

    # 재무상태표 항목 (시점 잔액)
    ta_h1   = extract_value(items, ACCOUNT_MAP["total_assets"])
    liab_h1 = extract_value(items, ACCOUNT_MAP["total_liabilities"])
    eq_h1   = extract_value(items, ACCOUNT_MAP["total_equity"])
    cash_h1 = extract_value(items, ACCOUNT_MAP["cash"])
    nd_h1   = (liab_h1 - cash_h1) if (liab_h1 is not None and cash_h1 is not None) else None

    rows = []

    # 상반기 row
    rows.append({
        "symbol_id":                  symbol_id,
        "fiscal_year":                year,
        "fiscal_half":                1,
        "is_estimate":                False,
        "eps": None, "bps": None, "cps": None, "sps": None,
        "revenue":                    rev_h1,
        "operating_income":           oi_h1,
        "net_income":                 ni_h1,
        "depreciation_amortization":  da_h1,
        "net_debt":                   nd_h1,
        "total_assets":               ta_h1,
        "total_liabilities":          liab_h1,
        "total_equity":               eq_h1,
        "cash":                       cash_h1,
        "dps": None, "dividend_yield_pct": None, "payout_ratio_pct": None,
        "source": "DART",
    })

    # 하반기 row (연간 - 상반기)
    if annual:
        def diff(a, b):
            if a is not None and b is not None:
                return float(a) - float(b)
            return None

        rows.append({
            "symbol_id":                  symbol_id,
            "fiscal_year":                year,
            "fiscal_half":                2,
            "is_estimate":                False,
            "eps": None, "bps": None, "cps": None, "sps": None,
            # 손익/CF 항목: 연간 - 상반기
            "revenue":                    diff(annual.get("revenue"), rev_h1),
            "operating_income":           diff(annual.get("operating_income"), oi_h1),
            "net_income":                 diff(annual.get("net_income"), ni_h1),
            "depreciation_amortization":  diff(annual.get("depreciation_amortization"), da_h1),
            # BS 항목: 기말(연간) 잔액 그대로 사용
            "net_debt":                   annual.get("net_debt"),
            "total_assets":               annual.get("total_assets"),
            "total_liabilities":          annual.get("total_liabilities"),
            "total_equity":               annual.get("total_equity"),
            "cash":                       annual.get("cash"),
            "dps": None, "dividend_yield_pct": None, "payout_ratio_pct": None,
            "source": "DART",
        })

    return rows


# ───────────────────────────────────────────
# UPSERT
# ───────────────────────────────────────────
UPSERT_SQL = """
INSERT INTO fundamentals_half (
    symbol_id, fiscal_year, fiscal_half, is_estimate,
    eps, bps, cps, sps,
    revenue, operating_income, net_income,
    depreciation_amortization, net_debt,
    total_assets, total_liabilities, total_equity, cash,
    dps, dividend_yield_pct, payout_ratio_pct,
    source, updated_at
) VALUES (
    %(symbol_id)s, %(fiscal_year)s, %(fiscal_half)s, %(is_estimate)s,
    %(eps)s, %(bps)s, %(cps)s, %(sps)s,
    %(revenue)s, %(operating_income)s, %(net_income)s,
    %(depreciation_amortization)s, %(net_debt)s,
    %(total_assets)s, %(total_liabilities)s, %(total_equity)s, %(cash)s,
    %(dps)s, %(dividend_yield_pct)s, %(payout_ratio_pct)s,
    %(source)s, now()
)
ON CONFLICT (symbol_id, fiscal_year, fiscal_half, is_estimate) DO UPDATE
    SET revenue                   = EXCLUDED.revenue,
        operating_income          = EXCLUDED.operating_income,
        net_income                = EXCLUDED.net_income,
        depreciation_amortization = EXCLUDED.depreciation_amortization,
        net_debt                  = EXCLUDED.net_debt,
        total_assets              = EXCLUDED.total_assets,
        total_liabilities         = EXCLUDED.total_liabilities,
        total_equity              = EXCLUDED.total_equity,
        cash                      = EXCLUDED.cash,
        source                    = EXCLUDED.source,
        updated_at                = now();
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
    log.info(f"=== 반기 재무지표 적재 시작 | 대상 연도: {years} ===")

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

    for symbol in symbols:
        code      = symbol["code"]
        symbol_id = symbol["id"]
        corp_code = corp_map.get(code)

        if not corp_code:
            skipped += 1
            continue

        rows_to_insert = []
        for year in years:
            api_key = next(key_cycle)  # 라운드 로빈으로 키 선택
            items  = call_dart_half(api_key, corp_code, year)
            annual = fetch_annual_row(conn, symbol_id, year)
            rows   = parse_half_rows(symbol_id, year, items, annual)
            rows_to_insert.extend(rows)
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