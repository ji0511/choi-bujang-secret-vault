# 10단계 실제 복구 경로

- 서비스: `notes`
- 복구 경로: `POST /api/my/notes/:id/restore`
- 대상 메모 ID: `a67ba445-6f83-4a18-8211-94db28b34aba`
- 시험 계정 B 소유자 ID: `2f71322b-c66c-4c4a-882f-190eb4f66539`
- 제목: `B 계정 테스트 메모`
- 내용: `B 소유 메모 확인용`
- UTF-8 내용 SHA-256: `6a28b4f6597ded082564e03b78ee5f61fc3d220e03435de087000653669ff676`

복구는 비공개 `public.note_backups` 사본에서 위 대상 한 건만 수행합니다.
복구 전 ID·소유자·내용 SHA-256을 대조하고, 기존 감사 행은 수정·삭제하지 않고
`public.restore_audit`에 새 이벤트만 추가합니다. 다른 메모는 UPDATE/DELETE하지 않습니다.

Supabase SQL Editor에서 `supabase/restore.sql`을 실행한 뒤 Vercel에 배포합니다.
실제 재검증은 시험 계정 B의 access token을 `TEST_ACCOUNT_B_ACCESS_TOKEN`에
설정하고 `npm run restore:retest`를 실행합니다. 토큰은 환경변수로만 전달하고
Git·README·로그·제출 묶음에 저장하지 않습니다.
