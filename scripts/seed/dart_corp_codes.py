"""
dart_corp_codes.py
───────────────────────────────────────────
DART에서 전체 기업 고유번호(corp_code) 목록을 다운로드하고
symbols 테이블의 종목 코드와 매핑합니다.

DART API는 종목코드(005930)가 아닌 corp_code를 사용하기 때문에
재무제표 조회 전 반드시 이 매핑이 필요합니다.

결과물: dart_corp_map.json
  {
    "005930": "00126380",   # 삼성전자 stock_code → corp_code
    "000660": "00164779",   # SK하이닉스
    ...
  }

실행 방법:
    python dart_corp_codes.py
"""

import io
import json
import logging
import os
import sys
import zipfile

import psycopg2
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

# 매핑 결과를 저장할 파일 (같은 폴더)
OUTPUT_FILE = "dart_corp_map.json"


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
# DART 전체 기업 목록 다운로드
# ───────────────────────────────────────────
def download_corp_codes(api_key: str) -> list[dict]:
    """
    DART API: corpCode.xml (zip 압축)
    반환: [{"corp_code": "00126380", "stock_code": "005930", ...}, ...]
    """
    url = "https://opendart.fss.or.kr/api/corpCode.xml"
    log.info("DART corp_code 목록 다운로드 중...")

    resp = requests.get(url, params={"crtfc_key": api_key}, timeout=30)
    resp.raise_for_status()

    # zip 압축 해제
    with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
        xml_bytes = zf.read("CORPCODE.xml")

    # XML 파싱
    import xml.etree.ElementTree as ET
    root = ET.fromstring(xml_bytes)

    results = []
    for item in root.findall("list"):
        stock_code = item.findtext("stock_code", "").strip()
        corp_code  = item.findtext("corp_code", "").strip()
        corp_name  = item.findtext("corp_name", "").strip()

        # stock_code 없는 기업(비상장)은 제외
        if not stock_code:
            continue

        results.append({
            "corp_code":  corp_code,
            "stock_code": stock_code,
            "corp_name":  corp_name,
        })

    log.info(f"DART 상장 기업 수: {len(results)}개")
    return results


# ───────────────────────────────────────────
# symbols 테이블에서 종목 코드 조회
# ───────────────────────────────────────────
def fetch_symbol_codes(conn) -> set[str]:
    with conn.cursor() as cur:
        cur.execute("SELECT code FROM symbols WHERE is_active = true")
        rows = cur.fetchall()
    codes = {row[0] for row in rows}
    log.info(f"symbols 테이블 활성 종목 수: {len(codes)}개")
    return codes


# ───────────────────────────────────────────
# 매핑 생성 및 저장
# ───────────────────────────────────────────
def build_and_save_map(dart_list: list[dict], symbol_codes: set[str]) -> dict:
    """
    symbols 테이블에 있는 종목 코드만 필터링해서
    {stock_code: corp_code} 딕셔너리 생성 후 JSON 저장
    """
    corp_map = {}
    for item in dart_list:
        stock_code = item["stock_code"]
        if stock_code in symbol_codes:
            corp_map[stock_code] = item["corp_code"]

    log.info(f"매핑 완료: {len(corp_map)}개 (symbols 기준)")

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(corp_map, f, ensure_ascii=False, indent=2)

    log.info(f"저장 완료: {OUTPUT_FILE}")
    return corp_map


# ───────────────────────────────────────────
# 메인
# ───────────────────────────────────────────
def main():
    log.info("=== DART corp_code 매핑 시작 ===")

    load_dotenv()
    api_key = os.getenv("DART_API_KEY")
    if not api_key:
        log.error("DART_API_KEY가 .env에 없습니다.")
        sys.exit(1)

    # 1. DART 전체 기업 목록 다운로드
    dart_list = download_corp_codes(api_key)

    # 2. symbols 테이블 종목 코드 조회
    conn = get_connection()
    try:
        symbol_codes = fetch_symbol_codes(conn)
    finally:
        conn.close()

    # 3. 매핑 생성 + JSON 저장
    corp_map = build_and_save_map(dart_list, symbol_codes)

    # 4. 매핑 안 된 종목 경고
    missing = symbol_codes - set(corp_map.keys())
    if missing:
        log.warning(f"DART 매핑 실패 종목 {len(missing)}개: {list(missing)[:10]} ...")

    log.info("=== DART corp_code 매핑 완료 ===")


if __name__ == "__main__":
    main()