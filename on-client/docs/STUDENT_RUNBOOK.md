# KESHEV 학생용 실행 설명서

## 1. 목적
이 문서는 프로젝트의 작업 위치, 실행 방법, 시스템 구성 및 확인 범위를 안내한다.

## 2. 개발 환경
| 항목 | 확인 결과 |
|---|---|
| 프로젝트 버전 | 0.2.21 |
| Node.js 프로젝트 기준 | v24.19.0 |
| 현재 PC Node.js | v22.14.0 |
| 현재 PC npm | 10.9.2 |
| 기본 포트 | 5189 |

현재 PC의 Node.js 버전은 프로젝트 기준과 다르다.

## 3. 주요 폴더
| 경로 | 역할 |
|---|---|
| `src/` | 로컬 서버 기능 |
| `student/` | 학생 확장 기능 |
| `public/` | 브라우저 화면 파일 |
| `tools/` | 실행 및 패키징 도구 |
| `docs/` | 프로젝트 문서 |
| `package.json` | 버전 및 실행 스크립트 |

## 4. 작업 위치
PowerShell은 프로젝트의 `on-client` 폴더에서 실행한다.
예시: `C:\Users\Administrator\choi-bujang-secret-vault\on-client`

## 5. 실행 방법
기본 실행 명령:
`npm.cmd start`

제공 실행 도구:
`powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1`

대체 포트 5190:
`powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5190`

기본 브라우저 주소: `http://127.0.0.1:5189/`
5190 포트로 정상 실행한 경우: `http://127.0.0.1:5190/`
서버가 정상 시작된 경우에만 브라우저에 접속한다.

## 6. 시스템 구성도

실제 소스에서 확인한 화면·서버·엔진·AI 서비스의 호출 관계이다. 외부 서비스 연결은 설정과 권한이 갖춰진 경우에만 이루어지며, 구성도는 연결 성공을 의미하지 않는다.

```mermaid
flowchart TD
    B[브라우저]
    H[public/index.html]
    J[public/app.js]
    S[student/extension.mjs]
    P[src/server.mjs]
    E[src/engine.mjs]
    A[student/engine-adapter.mjs]
    X[SDP 호스트 기능]
    V[src/ai/vault-service.mjs]
    AI[src/ai/service.mjs]
    T[vendor/clco-http.mjs]
    G[설정된 AI 서버]

    B --> H
    H --> J
    J -->|동적 모듈 로드·화면 렌더링| S
    J <-->|허용된 HTTP API 요청·응답| P
    P --> E
    E -->|설정된 경우 어댑터 로드| A
    A -->|제한된 호스트 기능 호출| X
    P -->|보관소 자격정보 경유 시| V
    P -->|직접 구성 시| AI
    V --> AI
    AI --> T
    T -->|모델 조회·설명 요청| G
```

`public/app.js`는 학생 확장 모듈을 불러와 화면을 렌더링하고, 학생 모듈에는 허용된 조회 API만 제공한다. 화면의 HTTP API 요청은 `src/server.mjs`가 처리한다. 서버는 `src/engine.mjs`를 통해 설정된 엔진 어댑터를 불러오며, SDP 연결이 구성된 경우 `student/engine-adapter.mjs`에 제한된 호스트 기능을 전달한다.

AI 요청은 서버의 AI 서비스 구성을 거친다. 자격정보 보관소를 사용하는 구성에서는 `src/ai/vault-service.mjs`가 자격정보를 불러와 `src/ai/service.mjs`에 전달한다. AI 서비스는 `vendor/clco-http.mjs`의 전송 클라이언트를 통해 설정된 AI 서버에 모델 조회 또는 설명 요청을 보낸다. 설정·권한·외부 연결 상태에 따라 실제 요청은 수행되지 않거나 실패할 수 있다.

## 7. 시작, 종료 및 재실행
실행 도구가 안내하는 정상 시작 메시지:
`케셰브가 켜졌습니다. 브라우저에서 http://127.0.0.1:$Port/ 을 여세요.`

이 메시지는 로컬 서버 응답 확인이며 AI 연결 성공을 뜻하지 않는다. 종료하려면 서버를 실행한 PowerShell 창에서 `Ctrl+C`를 누른다. 재실행 전 기존 서버가 종료되었는지 확인한다.

## 8. 주요 화면 버튼
| 버튼 이름 | 기능 |
|---|---|
| 도움정보 불러오기 | 도움정보 조회 |
| 계정 연결 시작 | 계정 연결 시작 |
| 계정 연결 취소 | 계정 연결 취소 |
| AI 연결 시작 | AI 연결 시작 |
| 연결 도움정보 보기 | 연결 도움정보 확인 |
| AI 연결 점검 | AI 연결 상태 점검 |
| AI 연결 점검 취소 | 점검 취소 |
| 설치 패키지 조회 | 설치 패키지 조회 |
| 패키지 조회 취소 | 조회 취소 |

버튼 동작의 성공 여부는 실제 화면과 서버 응답으로 별도 확인해야 한다.

## 9. 점검 결과
| 확인 항목 | 결과 |
|---|---|
| `npm.cmd run check` | 통과 |
| Node.js / npm | v22.14.0 / 10.9.2 |
| 포트 5189 실행 시도 | `NATIVE_HOST_UNVERIFIED` 오류 |
| 포트 5190 실행 시도 | `NATIVE_HOST_UNVERIFIED` 오류 |
| 브라우저 화면 | 미확인 |

두 포트 모두 Native Host 검증 오류가 발생했고, 실행 도구는 앱 서버가 20초 안에 시작되지 않았다고 안내했다. 실제 서버 실행 및 브라우저 검증은 미완료다.

## 10. 오류 및 제한 사항
포트가 사용 중이면 실행 도구가 대체 포트를 안내할 수 있다. 기존 프로그램을 임의로 종료하지 않는다.

`NATIVE_HOST_UNVERIFIED`가 발생하면 Native Host 설정 및 파일 검증 오류를 확인한다. 프로젝트 기준 Node.js 버전도 확인한다. 원인이 확인되지 않은 상태에서 설정 파일이나 보안 권한을 임의로 변경하거나 초기화하지 않는다. 현재 오류의 정확한 근본 원인과 해결 여부는 미확인이다.

확인 범위는 코드 확인, 명령 점검, 실제 화면 확인으로 구분한다. 실행하지 않은 기능은 정상 동작한다고 표시하지 않는다. AI 연결, 외부 게이트웨이 통신 및 보안 조치 성공 여부는 별도 점검이 필요하다.

비밀번호, 토큰, API 키 등 비밀 정보는 문서에 기록하지 않는다. 이 문서는 학생 실행 안내서이며 제공 서버나 판정 코드를 변경하는 지침이 아니다.
