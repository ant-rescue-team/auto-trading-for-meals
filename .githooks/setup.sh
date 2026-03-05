#!/bin/sh
# .githooks/setup.sh

echo "==========================================="
echo "⚙️ Git Hooks 설정을 시작합니다..."
echo "==========================================="

# Git 훅 디렉토리 변경
if git config core.hooksPath .githooks; then
    echo "✅ 1. Git Hooks 디렉토리 설정 완료 (.githooks)"
else
    echo "❌ 1. Git Hooks 디렉토리 설정 실패"
    exit 1
fi

# (macOS/Linux) 권한 부여 시도
# Windows 환경의 경우 이 명령어가 무시되거나 에러를 발생시키지 않도록 || true 추가
chmod -R +x .githooks 2>/dev/null || true
echo "✅ 2. 파일 실행 권한 확인 완료"

echo "==========================================="
echo "🎉 모든 설정이 완료되었습니다!"
echo "==========================================="
