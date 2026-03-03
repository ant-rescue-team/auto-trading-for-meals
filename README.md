🔐 환경 변수 설정

프로젝트 실행 전, 아래 .env 파일을 반드시 생성해야 합니다.

backend/.env

docker/.env

환경 변수 값은 아래 문서를 참고하여 작성합니다.

👉 https://www.notion.so/Credential-30c635dba51281cb80d1da5e57219af3

.env 파일이 없으면 컨테이너가 정상적으로 기동되지 않습니다.

🐳 Docker 실행 방법

환경 변수 설정이 완료되면, docker 디렉토리로 이동하여 아래 명령어를 실행합니다.

cd docker
docker compose up -d

-d 옵션은 백그라운드 실행입니다.

최초 실행 시 이미지 빌드가 진행됩니다.

필요 시 재빌드:

docker compose up -d --build
.
.