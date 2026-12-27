# 스마트 안내문 스튜디오 | Netlify + Gemini
기존 화면 및 프롬프트, 복사·TXT 저장 기능을 유지했습니다. Gemini 생성은 서버에 저장한 API 키로 처리하며 접속 암호를 설정하기 전에는 생성되지 않습니다.

## Netlify 배포 (GitHub 연동)
1. 이 ZIP을 압축 해제하고 GitHub의 새 비공개 저장소에 폴더 내용을 모두 올리세요. public, netlify, netlify.toml, README.md가 루트에 있어야 합니다. 폴더 안에 API 키를 저장하지 않습니다.
2. https://app.netlify.com 에 로그인하고 Add new project → Import an existing project → GitHub로 연결합니다. Build command는 없음, Publish directory는 public. Functions 경로는 netlify.toml이 지정합니다.
3. https://aistudio.google.com/api-keys 에서 키를 발급합니다. 요금 및 사용량 한도를 확인하고 필요하면 무료 등급 사용 가능 여부를 확인하세요. Gemini 구독과 API 이용료는 별개입니다.
4. Netlify → Project configuration → Environment variables에 GEMINI_API_KEY와 APP_ACCESS_CODE를 등록합니다. 둘 다 비밀 변수로 지정하고 Functions 범위(선택 가능할 때)를 사용하세요. APP_ACCESS_CODE는 운영자가 정하는 16자 이상의 길고 무작위인 암호입니다. 선택적으로 GEMINI_MODEL (기본 gemini-3.5-flash-lite)을 설정합니다.
5. Deploys → Trigger deploy(새 배포)를 실행합니다. 완료된 사이트를 열고 접속 암호를 입력하고 가상의 주제로 생성 버튼을 눌러 확인합니다.
6. 접속 암호는 사용할 사람에게만 전달하세요. 학생 이름·연락처·건강 등 개인정보를 입력하지 말고 실제 발송 전 검토하세요.

## CLI 방식
프로젝트 루트에서 Netlify CLI를 사용하여 로그인 후 사이트를 연결하고 환경 변수를 Netlify 대시보드에서 설정하세요. `netlify deploy --prod`로 함수 포함 배포합니다. 정적 파일만 올리는 방식으로는 함수가 빠질 수 있으므로 배포 후 /api/generate를 확인하세요.

## 검증
Node.js 20 이상에서 `node --test tests/generate.test.mjs`. 테스트는 가짜 Gemini 응답 사용; 실제 계정/API 키 연동 테스트는 배포 시 수행합니다.
