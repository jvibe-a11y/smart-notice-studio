# 스마트 안내문 스튜디오 (Netlify + Gemini 안전 연동 배포판)

초등학교 교직원을 위한 맞춤형 AI 안내문 작성기입니다.  
기존 `index.html`의 모든 UI와 기능을 그대로 유지하면서, **Netlify Functions 서버리스 프록시**를 통해 **Gemini API 키를 브라우저에 노출하지 않고 안전하게** 사용할 수 있도록 구성했습니다.

---

## 📁 프로젝트 구조

```text
smart-notice-studio-netlify/
├── index.html                        # 프런트엔드 (기본: /api/generate 서버 연동)
├── netlify.toml                      # Netlify 빌드·함수 경로·리다이렉트 설정
├── netlify/
│   └── functions/
│       └── generate.mjs              # Gemini API 서버리스 프록시 (API 키 보호)
└── README.md                         # 실행 및 배포 안내서
```

---

## ⚠️ 꼭 알아두세요: 폴더 드래그 앤 드롭 불가

Netlify 대시보드에 폴더를 단순히 **드래그 앤 드롭(Drop)** 해서 올리는 방식은 정적 파일만 배포되므로 **Netlify Functions(`netlify/functions/generate.mjs`)가 작동하지 않습니다.**  
반드시 아래 **방법 1 (GitHub 저장소 연결)** 또는 **방법 2 (Netlify CLI)** 중 하나로 배포하세요.

---

## 🚀 배포 방법 1: GitHub 저장소 연결 배포 (초보자 추천)

1. **GitHub 저장소 만들기**
   - [GitHub](https://github.com)에 로그인하고 새 저장소(예: `smart-notice-studio`)를 만듭니다.
   - 압축을 푼 폴더 안의 파일 4개(`index.html`, `netlify.toml`, `netlify/functions/generate.mjs`, `README.md`)를 모두 저장소 최상위(루트)에 업로드(push)합니다.

2. **Netlify에서 저장소 연결하기**
   - [Netlify](https://app.netlify.com)에 로그인합니다.
   - **Add new site** → **Import an existing project** → **GitHub**를 선택합니다.
   - 방금 만든 저장소를 선택합니다.
   - `netlify.toml`이 자동으로 인식되므로 **Build command**는 비워 두고, **Publish directory**는 `.`으로 둔 채 **Deploy site**를 클릭합니다.

3. **Gemini API 키 환경 변수 등록**
   - Netlify 사이트 대시보드에서 **Site configuration** → **Environment variables** → **Add a variable**을 클릭합니다.
   - 아래 값을 입력합니다.
     - **Key**: `GEMINI_API_KEY`
     - **Value**: [Google AI Studio](https://aistudio.google.com/api-keys)에서 발급받은 본인 API 키
   - *(선택)* 기본 모델을 바꾸고 싶다면 변수를 하나 더 추가합니다.
     - **Key**: `GEMINI_MODEL`
     - **Value**: 예) `gemini-2.5-flash` (미설정 시 기본값: `gemini-2.5-flash`)

4. **재배포 (Trigger deploy) — 필수!**
   - 환경 변수는 **등록 후 재배포해야 반영**됩니다.
   - Netlify 상단 메뉴 **Deploys** → **Trigger deploy** → **Deploy site**를 클릭합니다.
   - 배포가 끝나면 사이트 URL에 접속해 API 키 입력 없이 바로 **Gemini로 안내문 생성** 버튼을 눌러 사용해 보세요!

---

## 💻 배포 방법 2: Netlify CLI로 직접 배포

Node.js(18 이상)가 설치되어 있는 PC에서 터미널로 배포하는 방법입니다.

```bash
# 1. Netlify CLI 전역 설치
npm install -g netlify-cli

# 2. 프로젝트 폴더로 이동
cd smart-notice-studio-netlify

# 3. Netlify 로그인
netlify login

# 4. 최초 사이트 연결 및 배포 (질문에 따라 새 사이트 생성 선택)
netlify init

# 5. 환경 변수 등록 (터미널에서 바로 등록 가능)
netlify env:set GEMINI_API_KEY "여기에_발급받은_API_키_입력"
# (선택) 모델 변경
netlify env:set GEMINI_MODEL "gemini-2.5-flash"

# 6. 프로덕션 배포 (함수 포함)
netlify deploy --prod
```

로컬 PC에서 Netlify 함수까지 함께 테스트하고 싶다면 아래 명령어를 실행하세요.

```bash
netlify dev
```

---

## 🔧 모델 변경 방법

기본 모델은 `gemini-2.5-flash`입니다.
- **Netlify 환경 변수로 변경(권장)**: `Site configuration` → `Environment variables`에서 `GEMINI_MODEL` 값을 원하는 Gemini 모델 이름(예: `gemini-2.5-flash`, `gemini-2.5-pro`)으로 등록/수정한 뒤 **Trigger deploy** 하세요.
- 보안상 `gemini-`로 시작하는 영문/숫자/`._-` 형식의 모델 이름만 허용됩니다.

---

## 🔒 보안 및 개인정보 안내

- `GEMINI_API_KEY`는 `netlify/functions/generate.mjs` 서버 환경 변수에서만 읽으며, 브라우저 응답·로그·프런트엔드 코드에 절대 노출되지 않습니다.
- `generate.mjs`는 `POST` 요청만 허용하며, 프롬프트 길이(최대 12,000자)·모델 이름 검증 및 400/401/403/404/429/500 에러의 한국어 안내 메시지를 제공합니다.
- 학생 이름, 연락처, 건강 정보 등 **개인정보는 입력하지 말고**, 생성된 안내문의 날짜·사실·학교 정책을 반드시 확인한 뒤 발송하세요.

---

© 2027 Jeong Seong Hun. All rights reserved.
