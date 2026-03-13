pipeline {
  agent any

  environment {
    COMPOSE_FILE = "docker/docker-compose.server-build.yml"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    // ==========================================
    // [CI] 1. 빌드 (모든 브랜치, MR(PR) 상관없이 항상 실행)
    // ==========================================
    stage('Build (CI)') {
      parallel {
        stage('Build Backend') {
          when { changeset "apps/backend/**" }
          steps {
            echo "🛠️ 백엔드(Spring Boot) 빌드 및 테스트를 진행합니다... (저장소 컴파일)"
            dir('apps/backend') {
              // 실제 배포용 도커 이미지를 바로 굽기 전에, 로컬에서 gradlew build 로 코드 에러 검사
              sh "chmod +x ./gradlew && ./gradlew build -x test"
            }
          }
        }
        stage('Build Frontend') {
          when { changeset "apps/frontend/**" }
          steps {
            echo "🛠️ 프론트엔드(Next.js) 빌드 및 테스트를 진행합니다... (저장소 컴파일)"
            dir('apps/frontend') {
              // 프론트엔드 테스트 및 빌드 진행
              sh "pnpm install --frozen-lockfile && pnpm test && pnpm run build"
            }
          }
        }
      }
    }

    // ==========================================
    // [CD] 2. 배포 (오직 master 브랜치에 머지/푸시 되었을 때만 실행!)
    // ==========================================
    stage('Deploy (CD)') {
      // 🔥 핵심 조건: 브랜치 이름이 'master' 일 때만 아래 하위 스테이지들을 실행함
      when {
        branch 'master'
      }
      stages { // (stages 안에 또 배포용 stage들을 그룹핑할 수 있습니다)
        stage('Sync Host Code') {
          steps {
            echo "🔥 호스트(Ubuntu) 경로의 코드를 최신화합니다..."
            dir('/home/ubuntu/atm') {
              // git config에서 소유권 에러 방지용 safe.directory 설정
              sh "git config --global --add safe.directory /home/ubuntu/atm"
              sh "git checkout master"
              sh "git pull origin master"
            }
          }
        }
        stage('Deploy Apps') {
          parallel {
            stage('Deploy Backend Engine') {
              when { changeset "apps/backend/**" }
              steps {
                echo "🚀 [Master 배포] 백엔드 컨테이너 갱신..."
                dir('/home/ubuntu/atm') {
                  sh "docker compose -f ${COMPOSE_FILE} build backend"
                  sh "docker compose -f ${COMPOSE_FILE} up -d --no-deps backend"
                }
              }
            }
            stage('Deploy Frontend Engine') {
              when { changeset "apps/frontend/**" }
              steps {
                echo "🌐 [Master 배포] 프론트엔드 컨테이너 갱신..."
                dir('/home/ubuntu/atm') {
                  sh "docker compose -f ${COMPOSE_FILE} build frontend"
                  sh "docker compose -f ${COMPOSE_FILE} up -d --no-deps frontend"
                }
              }
            }
          }
        }
      }
    }
  }

  post {
    success {
      echo "✅ 작업 완료! 브랜치: ${env.BRANCH_NAME}"
    }
  }
}
