"""
seed_dart_annual.py
───────────────────────────────────────────
DART API에서 연간 재무지표를 가져와
fundamentals_annual 테이블에 UPSERT 합니다.

가져오는 지표:
  Per-Share : EPS, BPS, CPS, SPS
  Dividend  : DPS, 배당수익률, 배당성향
  EBITDA용  : 영업이익, D&A, 순부채
  손익계산서 : 매출액, 당기순이익
  재무상태표 : 자산총계, 부채총계, 자본총계, 현금성자산

실행 방법:
    python seed_dart_annual.py              # 최근 5개 연도
    python seed_dart_annual.py 2019 2023    # 연도 범위 지정

주의:
  - dart_corp_codes.py 먼저 실행 후 dart_corp_map.json 필요
  - DART API 하루 10,000건 제한
    KOSPI+KOSDAQ 약 2,500종목 × 1건 = 2,500건 → 하루 1회 실행 문제없음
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

# DART 주요 계정명 매핑
# DART는 회사마다 계정과목명이 미세하게 다를 수 있어 후보 목록으로 처리
ACCOUNT_MAP = {
    "revenue":          ["매출액", "수익(매출액)", "영업수익"],
    "operating_income": ["영업이익", "영업이익(손실)"],
    "net_income":       ["당기순이익", "당기순이익(손실)"],
    "depreciation":     ["감가상각비", "감가상각 및 상각비"],
    "total_assets":     ["자산총계"],
    "total_liabilities":["부채총계"],
    "total_equity":     ["자본총계"],
    "cash":             ["현금및현금성자산"],
    "total_debt":       ["단기차입금", "장기차입금", "사채"],
    # 주당지표 (연간 재무제표에 포함)
    "eps":              ["기본주당이익(손실)", "주당순이익(손실)", "기본주당순이익"],
    "bps":              ["주당순자산", "1주당 순자산가치"],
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
# symbols 테이블 조회
# ───────────────────────────────────────────
def fetch_symbols(conn) -> list[dict]:
    with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cur:
        cur.execute("SELECT id, code FROM symbols WHERE is_active = true ORDER BY code")
        return [dict(row) for row in cur.fetchall()]


# ───────────────────────────────────────────
# DART API 호출
# ───────────────────────────────────────────
def call_dart_financial(api_key: str, corp_code: str, year: int) -> list[dict]:
    """
    단일 기업 · 단일 연도 재무제표 조회
    reprt_code: 11011 = 사업보고서(연간)
    fs_div    : CFS = 연결, OFS = 별도
    """
    url = "https://opendart.fss.or.kr/api/fnlttSinglAcntAll.json"
    params = {
        "crtfc_key": api_key,
        "corp_code": corp_code,
        "bsns_year": str(year),
        "reprt_code": "11011",   # 사업보고서
        "fs_div": "CFS",         # 연결재무제표 우선
    }
    try:
        resp = requests.get(url, params=params, timeout=10)
        resp.raise_for_status()
        data = resp.json()

        if data.get("status") == "000":
            return data.get("list", [])
        else:
            # 연결 없으면 별도 재무제표로 재시도
            if data.get("status") == "013":
                params["fs_div"] = "OFS"
                resp = requests.get(url, params=params, timeout=10)
                data = resp.json()
                if data.get("status") == "000":
                    return data.get("list", [])
            return []
    except Exception as e:
        log.warning(f"DART API 오류 (corp_code={corp_code}, year={year}): {e}")
        return []


def load_api_keys() -> list[str]:
    """DART API 키를 아래 우선순위로 로드합니다.
    1. DART_API_KEYS=key1,key2,key3  (쉼표 구분)
    2. DART_API_KEY1, DART_API_KEY2, DART_API_KEY3  (번호 방식)
    3. DART_API_KEY  (단일 키 하위 호환)
    """
    load_dotenv()

    # 1순위: 쉼표 구분
    raw = os.getenv("DART_API_KEYS", "").strip()
    if raw:
        keys = [k.strip() for k in raw.split(",") if k.strip()]
        if keys:
            log.info(f"DART API 키 {len(keys)}개 로드 (DART_API_KEYS)")
            return keys

    # 2순위: DART_API_KEY1/2/3/... (있는 것만 수집)
    numbered = []
    for i in range(1, 10):
        k = os.getenv(f"DART_API_KEY{i}", "").strip()
        if k:
            numbered.append(k)
        else:
            break  # 번호가 연속해야 함
    if numbered:
        log.info(f"DART API 키 {len(numbered)}개 로드 (DART_API_KEY1~{len(numbered)})")
        return numbered

    # 3순위: 단일 키
    single = os.getenv("DART_API_KEY", "").strip()
    if single:
        log.info("DART API 키 1개 로드 (DART_API_KEY)")
        return [single]

    log.error("DART API 키를 찾을 수 없습니다. .env에 DART_API_KEY1/2/3 또는 DART_API_KEYS를 설정하세요.")
    sys.exit(1)


def extract_value(items: list[dict], candidates: list[str]) -> float | None:
    """계정과목명 후보 목록 중 첫 번째 매칭 값 반환"""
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
# 재무데이터 → fundamentals_annual row 변환
# ───────────────────────────────────────────
def parse_financials(symbol_id: int, year: int, items: list[dict]) -> dict | None:
    if not items:
        return None

    eps              = extract_value(items, ACCOUNT_MAP["eps"])
    bps              = extract_value(items, ACCOUNT_MAP["bps"])
    revenue          = extract_value(items, ACCOUNT_MAP["revenue"])
    operating_income = extract_value(items, ACCOUNT_MAP["operating_income"])
    net_income       = extract_value(items, ACCOUNT_MAP["net_income"])
    total_assets     = extract_value(items, ACCOUNT_MAP["total_assets"])
    total_liabilities= extract_value(items, ACCOUNT_MAP["total_liabilities"])
    total_equity     = extract_value(items, ACCOUNT_MAP["total_equity"])
    cash             = extract_value(items, ACCOUNT_MAP["cash"])
    depreciation     = extract_value(items, ACCOUNT_MAP["depreciation"])

    # 순부채 = 총부채 - 현금 (근사값)
    net_debt = None
    if total_liabilities is not None and cash is not None:
        net_debt = total_liabilities - cash

    return {
        "symbol_id":                  symbol_id,
        "fiscal_year":                year,
        "is_estimate":                False,
        "eps":                        eps,
        "bps":                        bps,
        "cps":                        None,
        "sps":                        None,
        # 손익계산서
        "revenue":                    revenue,
        "operating_income":           operating_income,
        "net_income":                 net_income,
        # EBITDA 원천
        "depreciation_amortization":  depreciation,
        "net_debt":                   net_debt,
        # 재무상태표
        "total_assets":               total_assets,
        "total_liabilities":          total_liabilities,
        "total_equity":               total_equity,
        "cash":                       cash,
        # Dividend: 별도 배당 API 보완 필요 (현재는 None)
        "dps":                        None,
        "dividend_yield_pct":         None,
        "payout_ratio_pct":           None,
        "source":                     "DART",
    }


# ───────────────────────────────────────────
# UPSERT
# ───────────────────────────────────────────
UPSERT_SQL = """
INSERT INTO fundamentals_annual (
    symbol_id, fiscal_year, is_estimate,
    eps, bps, cps, sps,
    revenue, operating_income, net_income,
    depreciation_amortization, net_debt,
    total_assets, total_liabilities, total_equity, cash,
    dps, dividend_yield_pct, payout_ratio_pct,
    source, updated_at
) VALUES (
    %(symbol_id)s, %(fiscal_year)s, %(is_estimate)s,
    %(eps)s, %(bps)s, %(cps)s, %(sps)s,
    %(revenue)s, %(operating_income)s, %(net_income)s,
    %(depreciation_amortization)s, %(net_debt)s,
    %(total_assets)s, %(total_liabilities)s, %(total_equity)s, %(cash)s,
    %(dps)s, %(dividend_yield_pct)s, %(payout_ratio_pct)s,
    %(source)s, now()
)
ON CONFLICT (symbol_id, fiscal_year, is_estimate) DO UPDATE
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
    # 연도 범위 인자 처리 (기본: 최근 5년)
    current_year = datetime.today().year
    if len(sys.argv) == 3:
        start_year = int(sys.argv[1])
        end_year   = int(sys.argv[2])
    else:
        start_year = current_year - 5
        end_year   = current_year - 1  # 당해연도는 미확정

    years = list(range(start_year, end_year + 1))
    log.info(f"=== 연간 재무지표 적재 시작 | 대상 연도: {years} ===")

    # 다중 API 키 로드 및 라운드 로빈 설정
    api_keys = load_api_keys()
    key_cycle = itertools.cycle(api_keys)
    # 키당 900회/분 기준 → N개 키 라운드 로빈 시 호출 간격
    # 예) 1개 키: 60/900 ≈ 0.067초, 3개 키: 60/900/3 ≈ 0.022초
    CALLS_PER_MIN_PER_KEY = 967
    sleep_sec = round(60.0 / (CALLS_PER_MIN_PER_KEY * len(api_keys)), 3)
    log.info(f"API 호출 간격: {sleep_sec:.3f}초 (키 {len(api_keys)}개 × {CALLS_PER_MIN_PER_KEY}회/분, 총 {CALLS_PER_MIN_PER_KEY * len(api_keys)}회/분)")

    # corp_code 매핑 로드
    if not os.path.exists(CORP_MAP_FILE):
        log.error(f"{CORP_MAP_FILE} 없음 → dart_corp_codes.py 먼저 실행하세요.")
        sys.exit(1)
    with open(CORP_MAP_FILE, encoding="utf-8") as f:
        corp_map: dict = json.load(f)  # {stock_code: corp_code}

    conn = get_connection()
    symbols = fetch_symbols(conn)
    log.info(f"대상 종목 수: {len(symbols)}개")

    total, skipped, failed = 0, 0, 0

    for symbol in symbols:
        code      = symbol["code"]
        symbol_id = symbol["id"]
        corp_code = corp_map.get(code)

        if not corp_code:
            log.debug(f"corp_code 없음 스킵: {code}")
            skipped += 1
            continue

        rows_to_insert = []
        for year in years:
            api_key = next(key_cycle)  # 라운드 로빈으로 키 선택
            items = call_dart_financial(api_key, corp_code, year)
            row   = parse_financials(symbol_id, year, items)
            if row:
                rows_to_insert.append(row)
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