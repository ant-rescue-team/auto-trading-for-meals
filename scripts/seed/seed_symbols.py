"""
seed_symbols.py
───────────────────────────────────────────
KRX에서 직접 다운로드한 상장법인 목록 xls 파일을 읽어
symbols 테이블에 UPSERT 합니다.

사전 준비:
    아래 두 URL에서 xls 파일 다운로드 후
    이 스크립트와 같은 폴더(scripts/seed/)에 저장

    KOSPI:
    https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=stockMkt

    KOSDAQ:
    https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=kosdaqMkt

    저장 파일명:
        kospi_list.xls
        kosdaq_list.xls

실행 방법:
    py -3.11 seed_symbols.py
"""

import os
import sys
import logging
from datetime import datetime

import pandas as pd
import psycopg2
import psycopg2.extras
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

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MARKET_FILES = {
    "KOSPI":  os.path.join(BASE_DIR, "kospi_list.xls"),
    "KOSDAQ": os.path.join(BASE_DIR, "kosdaq_list.xls"),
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
# 날짜 파싱 헬퍼
# ───────────────────────────────────────────
def parse_date(value):
    if not value or str(value).strip() in ("", "nan"):
        return None
    try:
        return datetime.strptime(str(value).strip(), "%Y-%m-%d").date().isoformat()
    except ValueError:
        return None


# ───────────────────────────────────────────
# xls 파일 파싱
# ───────────────────────────────────────────
def parse_xls(market: str, filepath: str) -> list:
    if not os.path.exists(filepath):
        log.error(f"파일 없음: {filepath}")
        return []

    log.info(f"{market} xls 파일 파싱 중: {filepath}")

    try:
        df = pd.read_html(filepath, header=0, encoding="euc-kr")[0]
    except Exception as e:
        log.error(f"xls 파싱 실패: {e}")
        return []

    log.info(f"xls 컬럼 목록: {list(df.columns)}")

    rows = []
    skipped = 0
    for _, row in df.iterrows():
        code = str(row.get("종목코드", "")).strip()
        if code.isdigit():
            code = code.zfill(6)

        name = str(row.get("회사명", "")).strip()

        if not code or not name or code == "nan" or name == "nan":
            skipped += 1
            continue

        sector   = str(row.get("업종",    "") or "").strip() or None
        industry = str(row.get("주요제품", "") or "").strip() or None
        listed_at = parse_date(row.get("상장일", ""))

        rows.append({
            "code":      code,
            "name":      name,
            "market":    market,
            "type":      "STOCK",
            "currency":  "KRW",
            "is_active": True,
            "sector":    sector,
            "industry":  industry,
            "listed_at": listed_at,
        })

    log.info(f"{market} 종목 파싱 완료: {len(rows)}개 (스킵: {skipped}개)")
    return rows


# ───────────────────────────────────────────
# DB UPSERT (execute_batch로 일괄 처리)
# ───────────────────────────────────────────
UPSERT_SQL = """
INSERT INTO symbols (
    code, name, market, type, currency,
    is_active, sector, industry, listed_at, updated_at
)
VALUES (
    %(code)s, %(name)s, %(market)s, %(type)s, %(currency)s,
    %(is_active)s, %(sector)s, %(industry)s, %(listed_at)s, now()
)
ON CONFLICT (code) DO UPDATE
    SET name       = EXCLUDED.name,
        market     = EXCLUDED.market,
        type       = EXCLUDED.type,
        is_active  = EXCLUDED.is_active,
        sector     = EXCLUDED.sector,
        industry   = EXCLUDED.industry,
        listed_at  = EXCLUDED.listed_at,
        updated_at = now()
WHERE
    symbols.name        IS DISTINCT FROM EXCLUDED.name
    OR symbols.sector   IS DISTINCT FROM EXCLUDED.sector
    OR symbols.industry IS DISTINCT FROM EXCLUDED.industry;
"""


def upsert_symbols(conn, rows: list) -> int:
    """execute_batch로 500건씩 묶어서 전송 — 건별 INSERT 대비 수십 배 빠름"""
    with conn.cursor() as cur:
        psycopg2.extras.execute_batch(cur, UPSERT_SQL, rows, page_size=500)
    conn.commit()
    log.info(f"전체 {len(rows)}건 일괄 UPSERT 완료")
    return len(rows)


# ───────────────────────────────────────────
# 메인
# ───────────────────────────────────────────
def main():
    log.info("=== symbols 시드 적재 시작 ===")

    all_rows = []
    for market, filepath in MARKET_FILES.items():
        rows = parse_xls(market, filepath)
        all_rows.extend(rows)

    log.info(f"전체 종목 합계: {len(all_rows)}개")

    if not all_rows:
        log.error("파싱된 종목이 없습니다. xls 파일을 확인하세요.")
        sys.exit(1)

    conn = get_connection()
    try:
        count = upsert_symbols(conn, all_rows)
        log.info(f"UPSERT 완료 — {count}건 처리")
    except Exception as e:
        conn.rollback()
        log.error(f"DB 오류 발생, 롤백: {e}")
        raise
    finally:
        conn.close()

    log.info("=== 시드 적재 완료 ===")


if __name__ == "__main__":
    main()