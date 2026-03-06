# 종목 시드 적재

## 개요
KOSPI / KOSDAQ 전체 종목의 기초 데이터를 DB에 적재합니다.

| 스크립트 | 데이터 소스 | 적재 테이블 |
|---|---|---|
| `seed_symbols.py` | pykrx (KRX 크롤링) | symbols |
| `dart_corp_codes.py` | DART API | 로컬 JSON 파일 |
| `seed_dart_annual.py` | DART API | fundamentals_annual |
| `seed_dart_half.py` | DART API | fundamentals_half |

---

## 실행 환경
- Python 3.10 이상

---

## 설치

```bash
cd scripts/seed
pip install -r requirements.txt
```

---

## 환경변수 설정

`.env` 파일에 아래 항목이 모두 있어야 합니다.

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=your_db_name
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DART_API_KEY=발급받은_DART_API_키
```

> DART API 키 발급: https://opendart.fss.or.kr

---

## 실행 순서 (반드시 이 순서대로)

```bash
# 0. 패키지 설치 (최초 1회)
pip install -r requirements.txt

# 1. 종목 마스터 적재 (pykrx → symbols 테이블)
python seed_symbols.py

# 2. DART corp_code 매핑 파일 생성 (dart_corp_map.json 생성됨)
python dart_corp_codes.py

# 3. 연간 재무지표 적재 - 영업이익 / D&A / 순부채
python seed_dart_annual.py
# 연도 범위 직접 지정할 경우
python seed_dart_annual.py 2019 2024

# 4. 주당지표 적재 - EPS / BPS / CPS / SPS / DPS / 배당수익률 / 배당성향
python seed_dart_per_share.py
# 연도 범위 직접 지정할 경우
python seed_dart_per_share.py 2019 2024

# 5. 반기 재무지표 적재
python seed_dart_half.py
# 연도 범위 직접 지정할 경우
python seed_dart_half.py 2019 2024
```

---

## 동작 방식

### seed_symbols.py
- pykrx에서 당일 기준 KOSPI / KOSDAQ 전체 종목 조회
- 신규 종목 INSERT / 변경된 종목 UPDATE / 변경 없으면 건드리지 않음

### dart_corp_codes.py
- DART 전체 기업 목록 zip 다운로드 후 XML 파싱
- symbols 테이블 종목 코드와 매핑 → `dart_corp_map.json` 저장
- 이후 annual / half 스크립트에서 이 파일 참조

### seed_dart_annual.py
- DART 사업보고서(연간)에서 영업이익, D&A, 순부채 추출
- EPS/BPS/DPS 등 주당지표는 현재 None (DART 주당지표 API 별도 확장 가능)

### seed_dart_half.py
- DART 반기보고서에서 상반기(H1) 데이터 추출
- 하반기(H2) = 연간 - 상반기 로 자동 계산

---

## 주의사항

- `.env` 파일은 절대 깃에 올리지 마세요 (`.gitignore` 확인)
- `dart_corp_map.json`도 깃 제외 권장 (민감 정보는 없지만 자동 생성 파일)
- DART API 하루 10,000건 제한 → KOSPI+KOSDAQ 약 2,500종목은 하루 1회 문제없음
- pykrx는 장 시작(09:00) 이전 실행 시 전일 기준 데이터 반환될 수 있음