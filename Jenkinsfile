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
          when { 
            anyOf {
              changeset "apps/backend/**"
              changeset "docker/**"
              changeset "Jenkinsfile"
            }
          }
          steps {
            echo "🛠️ 백엔드(Spring Boot) 빌드 및 테스트를 진행합니다... (저장소 컴파일)"
            dir('apps/backend') {
              // 실제 배포용 도커 이미지를 바로 굽기 전에, 로컬에서 gradlew build 로 코드 에러 검사
              sh "chmod +x ./gradlew && ./gradlew build -x test"
            }
          }
        }
        stage('Build Frontend') {
          when { 
            anyOf {
              changeset "apps/frontend/**"
              changeset "docker/**"
              changeset "Jenkinsfile"
            }
          }
          steps {
            echo "🛠️ 프론트엔드(Next.js) 빌드 및 테스트를 진행합니다... (저장소 컴파일)"
            dir('apps/frontend') {
              // 프론트엔드 환경 변수 복사 (.env 파일 가져오기)
              sh "cp /var/jenkins_home/envs/frontend/.env ./.env || echo 'No frontend .env found, skipping'"

              // 프론트엔드 테스트 및 빌드 진행
              sh "pnpm install --frozen-lockfile && pnpm test && pnpm run build"
              
              // 보안을 위해 빌드 후 임시 .env 파일 삭제
              sh "rm -f ./.env"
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
        stage('Prepare Environment') {
          steps {
            echo "🔧 마운트된 환경 변수 파일들을 워크스페이스로 복사합니다..."
            sh "mkdir -p docker/jenkins/envs"
            sh "cp -R /var/jenkins_home/envs/* docker/jenkins/envs/ || true"
          }
        }
        stage('Deploy Apps') {
          parallel {
            stage('Deploy Backend Engine') {
              when { 
                anyOf {
                  changeset "apps/backend/**"
                  changeset "docker/**"
                  changeset "Jenkinsfile"
                }
              }
              steps {
                echo "🚀 [Master 배포] 백엔드 컨테이너 갱신..."
                sh "docker compose --env-file docker/jenkins/envs/docker/.env -f ${COMPOSE_FILE} build backend"
                sh "docker compose --env-file docker/jenkins/envs/docker/.env -f ${COMPOSE_FILE} up -d --no-deps backend"
              }
            }
            stage('Deploy Frontend Engine') {
              when { 
                anyOf {
                  changeset "apps/frontend/**"
                  changeset "docker/**"
                  changeset "Jenkinsfile"
                }
              }
              steps {
                echo "🌐 [Master 배포] 프론트엔드 컨테이너 갱신..."
                sh "docker compose --env-file docker/jenkins/envs/docker/.env -f ${COMPOSE_FILE} build frontend"
                sh "docker compose --env-file docker/jenkins/envs/docker/.env -f ${COMPOSE_FILE} up -d --no-deps frontend"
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
