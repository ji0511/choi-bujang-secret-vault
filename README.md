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

## 10단계: 개인 백업에서 시험 계정 B의 메모 복구

### 복구 대상과 범위

이 단계의 실제 복구 대상은 시험 계정 B가 소유한 메모 한 건으로 고정합니다.

- 서비스: `notes`
- 복구 API: `POST /api/my/notes/:id/restore`
- 대상 메모 ID: `a67ba445-6f83-4a18-8211-94db28b34aba`
- 소유자 ID: `2f71322b-c66c-4c4a-882f-190eb4f66539`
- 제목: `B 계정 테스트 메모`
- 본문: `B 소유 메모 확인용`
- 본문 SHA-256: `6a28b4f6597ded082564e03b78ee5f61fc3d220e03435de087000653669ff676`

복구 API는 위 메모 ID와 소유자 ID 조합만 허용합니다. 다른 ID는 404, 다른 로그인 사용자는 403, 비로그인 요청은 401로 거부합니다. 복구는 백업 사본의 본문 해시를 다시 계산해 저장된 해시와 비교한 뒤 진행합니다. 검증에 실패하면 복구하지 않습니다.

### 실제 백업 사본 검증 순서

1. Supabase의 `public.note_backups`에서 `original_note_id`가 위 대상 ID인 행을 조회합니다.
2. 대상 백업 행이 정확히 한 건인지 확인합니다.
3. 백업 행의 `original_note_id`, `owner_id`, `title`, `content`, `content_sha256`가 위에 기록한 대상 값과 일치하는지 확인합니다.
4. 백업의 `content`를 UTF-8로 인코딩해 SHA-256을 다시 계산하고 `content_sha256`와 비교합니다.
5. 행이 없거나 중복되거나 ID·소유자·제목·본문·해시 중 하나라도 다르면 복구를 중단합니다.

### 복구 처리 순서

1. 로그인한 요청자의 Supabase Auth 사용자 ID를 서버에서 확인합니다. 요청 본문에서 전달한 사용자 ID는 신뢰하지 않습니다.
2. 요청 경로의 메모 ID가 지정된 대상 ID인지 확인하고, 요청자 ID가 지정된 B 계정 소유자 ID인지 확인합니다.
3. `note_backups`에서 지정된 백업 한 건을 다시 읽고 ID·소유자·본문 SHA-256을 재검증합니다.
4. 같은 ID의 메모가 존재하면 소유자와 `resource_type='student_note'`인지 확인한 뒤 해당 메모만 백업 내용으로 복원합니다. 메모가 삭제된 경우에만 백업의 동일 ID·소유자·내용으로 다시 생성합니다.
5. `restore_audit`에 `restore_from_private_backup` 이벤트를 한 건 추가합니다. 기존 감사 행은 삭제하거나 수정하지 않습니다.
6. API 응답의 ID·소유자 ID·내용 해시를 백업 원본과 대조합니다.

복구 범위는 지정된 메모 한 건뿐입니다. 다른 메모와 기존 감사 기록은 보존되어야 합니다.

### 재시험 순서와 확인 항목

실제 배포 API 및 DB를 대상으로 `scripts/restore-retest.mjs`를 실행합니다. 다음 환경변수는 현재 PowerShell 세션에 설정해야 하며, 값은 Git·README·채팅·화면 캡처에 기록하지 않습니다.

- `RESTORE_APP_URL`: 검증할 배포 URL. 생략하면 기본 Production URL을 사용합니다.
- `SUPABASE_URL`: Supabase 프로젝트 URL
- `SUPABASE_SECRET_KEY`: DB의 백업·감사 테이블을 읽는 서버 전용 Secret Key
- `TEST_ACCOUNT_B_ACCESS_TOKEN`: 시험 계정 B로 로그인해 발급받은 전체 Access Token

재시험은 다음 순서로 확인합니다.

1. 토큰 없이 복구 API를 호출해 HTTP 401인지 확인합니다.
2. 시험 계정 B 토큰으로 다른 메모 ID의 복구 경로를 호출해 HTTP 404인지 확인합니다.
3. 서비스 권한으로 `note_backups`의 지정 행을 직접 조회해 백업 한 건, ID·소유자·제목·본문 및 SHA-256 무결성을 확인합니다.
4. 시험 계정 B로 `/api/notes`를 조회하고 복구 전 다른 메모 목록과 `restore_audit`의 기존 ID 목록을 기록합니다.
5. 지정된 복구 API를 호출해 HTTP 200, 대상 ID, 소유자 ID, 내용 해시를 확인합니다.
6. 다시 `/api/notes`를 조회해 대상 메모의 ID·제목·본문을 확인하고 다른 메모가 복구 전과 동일한지 비교합니다.
7. `restore_audit`를 다시 직접 조회해 기존 감사 ID가 모두 남아 있고, 이번 복구 이벤트가 정확히 한 건 추가됐는지 확인합니다. 신규 이벤트의 메모 ID·소유자 ID·action도 확인합니다.

실행 명령:

```powershell
npm.cmd run restore:retest
```

`npm run restore:test`는 fixture를 사용하는 로컬 가상 복구 시험이며 실제 Supabase 복구를 증명하지 않습니다. 실제 배포 API와 DB 검증의 근거는 `npm.cmd run restore:retest`의 각 검증 결과와 DB 직접 조회입니다. 테스트가 중간에 실패하면 전체 통과로 기록하거나 심사에 제출하지 말고, 실패한 단계부터 원인을 해결한 뒤 재시험합니다.

### 재시험 결과 기록

2026-12-11 실제 배포 API 및 DB 재검증 결과(추가된 비허용 대상 ID 검사 반영 전):

- 비로그인 복구 요청 거부: 통과 (HTTP 401)
- DB 백업 사본의 ID·소유자·내용 해시 직접 검증: 통과
- 지정 메모 복구 및 다른 메모 보존: 통과
- DB 감사 기록 신규 추가 및 기존 기록 보존 직접 검증: 통과

이번 수정에서 추가한 '지정되지 않은 메모 ID 복구 요청 거부' 검사는 아직 재실행 전입니다. 수정본 배포 후 `npm.cmd run restore:retest`를 다시 실행하고, 새 출력 결과를 이 기록과 구분해 남깁니다. 위 테스트 결과와 심판의 단계 통과 판정은 별개입니다. 최종 단계 통과 여부는 제출 후 심판 화면에서 확인합니다.

## 10단계 정책 백업·복구 재시험

정책 백업 대상은 `src/decider.mjs`, `aleph.config.json`, `supabase/notes.sql`입니다. `npm run backup:test`로 백업 사본을 생성하고 SHA-256을 검증합니다. `backups/policy-backup.json`은 10단계 제출에 필요한 백업 증거이므로 Git에 포함합니다.

`npm run policy:restore:test`는 다음 순서로 시험합니다.

1. 백업 파일의 존재, JSON 형식, 스키마, 대상 파일 3개의 내용 해시를 확인합니다.
2. 백업 파일이 없거나 읽을 수 없거나 해시가 하나라도 다르면 복구 작업을 시작하지 않고 즉시 실패합니다.
3. 운영 원본이 아닌 격리된 임시 사본 3개에 시험용 변조를 가하고 변조를 감지합니다.
4. 최초 검증 시 백업의 `schema`, `backupVersion`, `sourceCommit`, `createdAt`을 식별 정보로 보관합니다.
5. **복구 직전에 `backups/policy-backup.json`을 디스크에서 다시 읽습니다.** 최초 실행 때 메모리에 읽어 둔 백업 객체를 재사용하지 않습니다.
6. 다시 읽은 백업의 `schema`, `backupVersion`, `sourceCommit`, `createdAt`을 최초 확인한 값과 각각 비교합니다. 하나라도 다르면 복구를 중단합니다.
7. 식별 정보가 일치하더라도 백업 파일 목록과 개별 SHA-256 해시를 다시 검증합니다. 검증에 실패하면 복구 쓰기를 실행하지 않습니다.
8. 모든 검증이 성공한 경우에만 격리 사본을 복구하고, 복구 후 SHA-256 및 전체 내용을 대조합니다.
9. 복구된 `allowedRoutes`와 판정기의 정상 요청 허용·비허용 요청 거부를 재시험합니다.

테스트는 백업 누락과 변조된 백업을 복구 직전 검증 함수에 넣어 실제로 중단되는지도 확인합니다. 임시 시험 폴더는 종료 시 삭제되며 운영 파일과 Supabase 데이터는 변경하지 않습니다.

실행 순서:

```powershell
npm.cmd run backup:test
npm.cmd run policy:restore:test
```

두 명령의 실제 출력과 심판 판정은 별개입니다. 실행하지 않은 결과를 README에 통과로 기록하지 않습니다.

## 11단계: 설치형 자료실과 서버 기기 승인

`public/manifest.webmanifest`로 설치형 웹앱을 제공하며, 로그인 뒤 `/api/device-approval`의 서버 상태를 확인한 다음 승인된 기기에서만 자료실 UI와 `/api/notes` CRUD API를 엽니다. 승인 요청은 `pending`으로만 등록되고 자동 승인 기능이나 브라우저 승인 권한은 없습니다. `device_id`는 브라우저에 저장되는 임의의 16자리 공개 식별자이며 기기 키나 인증 토큰이 아닙니다. 그러므로 강한 기기 증명이 필요한 운영 환경에서는 승인 전 별도의 운영 기기 증명 수단을 추가해야 합니다.

Supabase SQL Editor에서 `supabase/device-approvals.sql`을 운영자가 적용해야 합니다. 테이블은 RLS가 켜져 있고 `anon` 및 `authenticated`에는 권한이 없으며, 서버의 `SUPABASE_SECRET_KEY`로 동작하는 함수만 조회·요청 등록·상태 확인을 합니다. 운영 관리자는 DB의 보안된 관리 경로에서 요청을 조회하고, 본인 권한으로 해당 `owner_id`와 `device_id`에 한정해 `status`를 `approved` 또는 `denied`로 설정하고 `decided_at = now()`를 기록해야 합니다. 앱에는 승인 API가 없으며 사용자 본인이 승인 상태를 바꿀 수 없습니다. 배포 환경에는 기존과 같이 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, 서버 전용 `SUPABASE_SECRET_KEY`가 필요합니다. 테이블이나 서버 설정을 사용할 수 없으면 자료실은 닫힌 상태로 유지됩니다.

로컬 정적 빌드 확인은 `npm run build -- --local`입니다. 이 빌드는 실제 Supabase DB 설정, 관리자 승인 권한, 배포 및 운영 승인 동작을 검증하지 않습니다. 운영 확인은 로그인 후 **기기 승인 요청**을 누르고 승인 대기/승인 완료/거부 표시를 확인합니다. 대기 상태에서는 목록과 편집기가 보이지 않고, 관리자가 DB에서 승인한 뒤 상태가 갱신되어야 자료실이 열립니다.
