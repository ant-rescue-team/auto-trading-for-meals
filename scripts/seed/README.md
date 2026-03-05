# 종목 시드 적재

## 개요
KOSPI / KOSDAQ 전체 종목의 기초 데이터를 DB에 적재합니다.

| 스크립트 | 데이터 소스 | 적재 테이블 |
|---|---|---|
| `seed_symbols.py` | KRX 상장법인목록 xls (직접 다운로드) | symbols |
| `dart_corp_codes.py` | DART API | 로컬 JSON 파일 (dart_corp_map.json) |
| `seed_dart_annual.py` | DART API | fundamentals_annual |
| `seed_dart_per_share.py` | DART API | fundamentals_annual (EPS/BPS/DPS 등) |
| `seed_dart_half.py` | DART API | fundamentals_half |

> **참고**: pykrx / FinanceDataReader는 KRX API 세션 문제로 사용하지 않습니다.
> 종목 목록은 KRX 사이트에서 직접 xls 파일을 다운로드하는 방식을 사용합니다.

---

## 실행 환경
- **Python 3.11** (3.12 이상은 일부 패키지 빌드 오류 발생)
- Docker PostgreSQL 실행 중 상태

---

## 최초 1회 세팅

### 1. Python 3.11 설치 확인
```bash
py -3.11 --version
# Python 3.11.x 가 출력되어야 함
```

### 2. 패키지 설치
```bash
cd scripts/seed
py -3.11 -m pip install -r requirements.txt
py -3.11 -m pip install xlrd
```

### 3. 환경변수 설정
`.env` 파일에 아래 항목을 모두 채워주세요.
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

### 0단계 — DDL 실행 (테이블이 없으면 모든 스크립트 실패)
Docker 컨테이너에 schema 파일을 적용합니다.
```bash
# 실행 중인 컨테이너 이름 확인
docker ps

# DDL 실행 (컨테이너명 / 유저명 / DB명은 본인 환경에 맞게 변경)
docker exec -i [컨테이너명] psql -U [유저명] -d [DB명] < ../../schema_v3.sql
```

### 1단계 — KRX xls 파일 다운로드
아래 두 URL을 브라우저에서 열어 xls 파일을 다운로드합니다.
다운로드한 파일을 `scripts/seed/` 폴더에 아래 이름으로 저장하세요.

| 시장 | 다운로드 URL | 저장 파일명 |
|---|---|---|
| KOSPI | https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=stockMkt | `kospi_list.xls` |
| KOSDAQ | https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=kosdaqMkt | `kosdaq_list.xls` |

저장 후 폴더 구조:
```
scripts/seed/
├── kospi_list.xls      ← 새로 추가
├── kosdaq_list.xls     ← 새로 추가
├── seed_symbols.py
├── dart_corp_codes.py
├── ...
```

### 2단계 — 종목 마스터 적재
xls 파일을 읽어 symbols 테이블에 넣습니다.
```bash
py -3.11 seed_symbols.py
```

### 3단계 — DART corp_code 매핑 파일 생성
DART API에서 전체 기업 고유번호를 다운로드해 dart_corp_map.json을 생성합니다.
symbols 테이블에 데이터가 있어야 실행 가능합니다.
```bash
py -3.11 dart_corp_codes.py
```

### 4단계 — 연간 재무지표 적재
영업이익 / D&A / 순부채를 fundamentals_annual 테이블에 넣습니다.
```bash
# 기본 (최근 5개 연도 자동)
py -3.11 seed_dart_annual.py

# 연도 범위 직접 지정
py -3.11 seed_dart_annual.py 2019 2024
```

### 5단계 — 주당지표 적재
EPS / BPS / CPS / SPS / DPS / 배당수익률 / 배당성향을 fundamentals_annual에 업데이트합니다.
4단계 이후 실행해야 합니다 (row가 있어야 UPDATE 가능).
```bash
# 기본 (최근 5개 연도 자동)
py -3.11 seed_dart_per_share.py

# 연도 범위 직접 지정
py -3.11 seed_dart_per_share.py 2019 2024
```

### 6단계 — 반기 재무지표 적재
상반기(H1)는 DART 반기보고서에서 추출, 하반기(H2)는 연간 - 상반기로 자동 계산합니다.
```bash
# 기본 (최근 5개 연도 자동)
py -3.11 seed_dart_half.py

# 연도 범위 직접 지정
py -3.11 seed_dart_half.py 2019 2024
```

---

## 동작 방식

### seed_symbols.py
- `kospi_list.xls`, `kosdaq_list.xls` 파일을 로컬에서 읽어 파싱
- 종목코드 / 회사명 / 업종 / 주요제품 추출
- 신규 종목 INSERT / 변경된 종목 UPDATE / 변경 없으면 건드리지 않음
- KRX API 크롤링 방식(pykrx, FinanceDataReader)은 KRX 서버의 세션 정책으로 인해 사용 불가

### dart_corp_codes.py
- DART 전체 기업 목록 zip 다운로드 후 XML 파싱
- symbols 테이블 종목 코드와 매핑 → `dart_corp_map.json` 저장
- 이후 annual / per_share / half 스크립트에서 이 파일을 참조

### seed_dart_annual.py
- DART 사업보고서(연간)에서 영업이익, D&A, 순부채 추출
- 연결재무제표(CFS) 우선, 없으면 별도재무제표(OFS) 자동 재시도

### seed_dart_per_share.py
- DART 주당지표 API(fnlttCmpnyIndx)에서 EPS / BPS / CPS / SPS / DPS 추출
- 배당수익률 / 배당성향 포함
- fundamentals_annual의 기존 row에 UPDATE 방식으로 병합

### seed_dart_half.py
- DART 반기보고서에서 상반기(H1) 데이터 추출
- 하반기(H2) = 연간 - 상반기 로 자동 계산

---

## 주의사항

- `.env` 파일은 절대 깃에 올리지 마세요 (`.gitignore` 확인)
- `dart_corp_map.json`은 자동 생성 파일이므로 깃 제외 권장
- `kospi_list.xls`, `kosdaq_list.xls`도 자동 생성 파일이므로 깃 제외 권장
- DART API 하루 10,000건 제한 → KOSPI+KOSDAQ 약 2,500종목은 하루 1회 문제없음
- 모든 스크립트는 반드시 `py -3.11`로 실행 (3.14 등 다른 버전 사용 시 패키지 오류 발생)
- xls 파일은 종목 변동 발생 시 재다운로드 후 `seed_symbols.py` 재실행하면 변경분만 UPSERT됨