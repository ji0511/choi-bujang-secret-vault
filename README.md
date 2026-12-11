# BYTE BACK 방어전 시작 틀 R5

이 저장소는 1단계에서 학생 본인이 GitHub 저장소와 Vercel 배포를 만드는 출발점입니다. 포함된 메모 네 건은 가상 자료입니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 학생이 하는 일: 세 걸음

1. GitHub 계정을 만듭니다.
2. 방어전 1단계 카드의 **Deploy** 버튼을 누릅니다. Vercel에 GitHub로 로그인하고, 새 저장소가 **본인 계정의 Public 저장소**인지 확인한 뒤 Deploy를 누릅니다.
3. 배포가 끝나면 화면에 나온 `https://…vercel.app` 주소를 방어전 1단계 카드에 붙여넣고 제출합니다. 저장소 주소나 설정 파일은 적지 않습니다.

배포가 끝나면 `/`에서 점령된 가상 자료실을 볼 수 있습니다. `/data.json`에는 같은 가상 메모가 공개됩니다. 이 공개 상태를 확인하는 것이 1단계의 출발점입니다. 1단계 접수와 심판 판정은 포털에서 확인합니다.

## 시작 틀의 자동 처리

`vercel.json`은 정적 결과물 `public`을 배포합니다. 빌드 명령 `npm run build`는 Vercel이 제공하는 GitHub 저장소 소유자·이름, 커밋 SHA, 배포 URL을 검증하고 `public/aleph.json`을 생성합니다. 이 값이 없으면 빌드가 실패하므로, 성공한 것처럼 빈 주소를 내보내지 않습니다. `aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포된 자료를 따로 대조해야 합니다.

`aleph.config.json`의 `repoUrl`과 `publicAppUrl`은 이전 제출 묶음 방식의 자리표시자입니다. 1단계에서는 학생이 편집하지 않습니다. 2단계 이후 코딩 도구가 필요한 설정과 보호 기능을 단계별로 작성합니다. `npm run bundle`과 `bundle-notes.json`도 1단계의 세 걸음에는 포함되지 않습니다.

로컬에서 가상 화면만 확인할 때는 `npm run build -- --local`을 사용합니다. 로컬 실행은 Vercel 배포나 심판 접수를 증명하지 않습니다. 저장소의 `src/attack-check.mjs`는 실제 배포가 된 뒤 `/data.json`을 비로그인으로 요청해 공개 가상 메모의 확인 표시를 읽습니다.

## 다음 단계의 코딩 도구에 전달할 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽히고 한 번에 한 제작 단위만 요청하세요. 2단계부터는 자료 보호를 구현할 때 `public/data.json`을 복사하는 1단계 빌드 흐름도 함께 바꿔야 합니다. 3단계 이후의 로그인, 허용 경로, 5단계의 원본 API 주소, 6단계 이후 정책 규칙은 해당 단계 원고와 계약에 맞춰 추가합니다. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다.

`src/decider.mjs`와 `src/detect.mjs`의 로컬 시험은 반 엔진이나 운영 심판의 결과가 아닙니다. 1단계 이후 제출 묶음 계약 `aleph.defense.submission.v2`는 `scripts/bundle.mjs`에 남아 있으며, 코딩 도구가 해당 단계의 최신 배포 주소와 Git 원격을 맞춘 뒤 사용합니다.

## 2단계: 서버 API를 통한 자료 조회

가상 메모 네 건은 Supabase의 notes 테이블에 저장합니다.
화면은 Vercel 서버 함수 `/api/notes`를 통해 자료를 조회합니다.
서버 함수는 `SUPABASE_URL`과 서버 전용 `SUPABASE_SECRET_KEY` 환경변수를 사용합니다.

현재 `/api/notes`는 별도의 로그인 인증 없이 공개 요청을 허용합니다.
따라서 주소를 아는 누구나 메모 네 건을 조회할 수 있다는 보안상 한계가 있습니다.
서버 전용 키는 브라우저 코드, 응답 및 로그에 노출하지 않습니다.

## 3단계: Supabase Auth 로그인과 사용자 메모 CRUD

로그인 UI는 Supabase 공식 `@supabase/supabase-js` SDK의 이메일·비밀번호 인증을 사용합니다. 브라우저는 로그인 세션의 access token만 `Authorization: Bearer` 헤더로 서버에 전달하며, 비밀번호나 JWT를 직접 만들지 않습니다.

`src/verify-login.mjs`가 Supabase Auth 토큰의 서명·발급자·대상·만료를 검증합니다. API는 검증된 `student` identity의 `userId`만 사용하며 브라우저가 보낸 사용자 ID나 역할은 신뢰하지 않습니다. 비로그인 또는 검증 실패 요청은 HTTP 401 JSON 오류로 거부합니다.

- `GET /api/notes`: 로그인 사용자의 메모 목록을 `{ notes: [{ id, title, body }] }`로 반환합니다.
- `POST /api/notes`: `{ id?, title, body }`를 받아 메모를 생성하고 `{ id }`를 반환합니다. `id`가 없으면 서버가 UUID를 만듭니다.
- `GET /api/notes/:id`: 한 건을 `{ id, title, body }`로 반환하고 없으면 404를 반환합니다.
- `PUT /api/notes/:id`: 제목과 본문을 수정합니다.
- `DELETE /api/notes/:id`: 메모를 삭제하고, 삭제된 메모가 없으면 404를 반환합니다.

생성 시 `owner_id`는 서버가 검증한 사용자 ID로 저장합니다. **3단계에서는 개별 메모의 GET·PUT·DELETE에 소유자 조건을 적용하지 않습니다.** 따라서 다른 로그인 사용자가 타인의 메모를 수정·삭제할 수 있는 단계상 허점이 남아 있으며, 소유자 검사는 4단계에서 추가합니다. 목록은 로그인 사용자 자신의 `owner_id`에 해당하는 메모만 반환합니다.

Vercel 환경 변수에는 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, 서버 전용 `SUPABASE_SECRET_KEY`를 설정합니다. 공개 설정 파일에는 URL과 Publishable Key만 기록합니다. Secret Key는 브라우저·Git·로그·제출 묶음에 포함하지 않습니다.

로컬 빌드는 `npm run build -- --local`입니다. 배포 후 A 계정으로 로그인해 메모 추가·수정·삭제를 확인하고, 시크릿 창에서 `/api/notes`에 로그인 없이 요청했을 때 HTTP 401 JSON 오류가 반환되는지 확인합니다.

## 9단계: 비정상 조회 폭주 탐지

`src/detect.mjs`의 `detect(events)`는 같은 사용자 식별자의 GET 요청을 10분 단위로 집계합니다.

- 120건 이하: observe
- 121건 이상: propose_revocation
- 사용자별로 요청을 분리하여 집계
- 10분을 초과한 요청은 같은 구간으로 합산하지 않음

로컬 가상 사건 검증은 `npm run detect:test`로 실행합니다.
이 테스트는 가상 사건 연습이며 실제 운영 접속 회수나 심판 판정을 증명하지 않습니다.

## 10단계: 백업과 가상 복구

- 1~9단계 정책 파일을 별도 백업으로 보존합니다.
- SHA-256 해시를 생성하고 백업 무결성을 검증합니다.
- 시험 계정 B의 가상 메모 한 건만 복구하는 절차를 검증합니다.
- 메모 ID, 소유자 ID, 내용 해시가 일치하지 않으면 복구를 거부합니다.
- 기존 감사 기록은 보존합니다.
- 가상 복구 시험은 실제 Supabase 자료를 변경하지 않습니다.

실행:

- npm run backup:test
- npm run restore:test