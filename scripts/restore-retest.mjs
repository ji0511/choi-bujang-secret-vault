import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const baseUrl = (process.env.RESTORE_APP_URL
  || 'https://choi-bujang-secret-vault-chi-nine.vercel.app').replace(/\/+$/u, '');
const token = process.env.TEST_ACCOUNT_B_ACCESS_TOKEN;
const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY;
const targetId = 'a67ba445-6f83-4a18-8211-94db28b34aba';
const ownerId = '2f71322b-c66c-4c4a-882f-190eb4f66539';
const expectedHash = '6a28b4f6597ded082564e03b78ee5f61fc3d220e03435de087000653669ff676';

for (const [name, value] of Object.entries({ TEST_ACCOUNT_B_ACCESS_TOKEN: token, SUPABASE_URL: supabaseUrl, SUPABASE_SECRET_KEY: serviceKey })) {
  if (!value || /[^\x00-\xFF]/u.test(value)) throw new Error(`${name} 환경변수를 확인하세요. 값 자체는 출력하지 않습니다.`);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
async function rows(table, columns, filters = {}) {
  let query = admin.from(table).select(columns);
  for (const [key, value] of Object.entries(filters)) query = query.eq(key, value);
  const { data, error } = await query;
  if (error) throw new Error(`${table} 조회 실패: ${error.message}`);
  return data;
}
async function request(path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` },
    redirect: 'error',
  });
}

const noAuth = await fetch(`${baseUrl}/api/my/notes/${targetId}/restore`, { method: 'POST' });
assert.equal(noAuth.status, 401, '비로그인 복구 요청은 401이어야 합니다.');
console.log('통과 · 비로그인 복구 요청 거부');

// B 계정으로도 지정되지 않은 다른 메모 ID는 복구할 수 없어야 합니다.
const forbiddenTarget = await request('/api/my/notes/00000000-0000-4000-8000-000000000001/restore', { method: 'POST' });
assert.equal(forbiddenTarget.status, 404, '지정되지 않은 메모 ID 복구 요청은 404여야 합니다.');
console.log('통과 · 지정되지 않은 메모 ID 복구 요청 거부');

// 서비스 권한으로 개인 백업 원본을 직접 읽고 무결성을 검증합니다.
const backupRows = await rows('note_backups', 'original_note_id,owner_id,title,content,content_sha256,backed_up_at', { original_note_id: targetId });
assert.equal(backupRows.length, 1, '지정된 백업 사본은 정확히 한 건이어야 합니다.');
const backup = backupRows[0];
assert.equal(backup.owner_id, ownerId);
assert.equal(backup.title, 'B 계정 테스트 메모');
assert.equal(backup.content, 'B 소유 메모 확인용');
assert.equal(backup.content_sha256, expectedHash);
const actualBackupHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(backup.content));
const backupHashHex = [...new Uint8Array(actualBackupHash)].map(x => x.toString(16).padStart(2, '0')).join('');
assert.equal(backupHashHex, backup.content_sha256, '백업 사본의 내용 해시가 일치해야 합니다.');
console.log('통과 · DB 백업 사본의 ID·소유자·내용 해시 직접 검증');

const beforeResponse = await request('/api/notes');
assert.equal(beforeResponse.status, 200, 'B 계정 메모 조회 실패');
const beforeBody = await beforeResponse.json();
assert.ok(Array.isArray(beforeBody.notes), '메모 목록 형식 오류');
const otherBefore = beforeBody.notes.filter(note => note.id !== targetId);
const auditBefore = await rows('restore_audit', 'id,note_id,owner_id,action,created_at');
const auditIdsBefore = new Set(auditBefore.map(row => row.id));

const restoreResponse = await request(`/api/my/notes/${targetId}/restore`, { method: 'POST' });
assert.equal(restoreResponse.status, 200, `복구 실패: HTTP ${restoreResponse.status}`);
const restored = await restoreResponse.json();
assert.equal(restored.id, targetId);
assert.equal(restored.owner_id, ownerId);
assert.equal(restored.content_sha256, expectedHash);

const afterResponse = await request('/api/notes');
assert.equal(afterResponse.status, 200, '복구 후 메모 조회 실패');
const after = (await afterResponse.json()).notes;
const targetAfter = after.find(note => note.id === targetId);
assert.ok(targetAfter, '복구 후 대상 메모가 없습니다.');
assert.equal(targetAfter.title, backup.title);
assert.equal(targetAfter.body, backup.content);
assert.deepEqual(after.filter(note => note.id !== targetId), otherBefore, '다른 메모는 변경되면 안 됩니다.');
console.log('통과 · 지정 메모 복구 및 다른 메모 보존');

// 감사 테이블을 직접 다시 읽어 기존 행 보존과 신규 이벤트를 모두 확인합니다.
const auditAfter = await rows('restore_audit', 'id,note_id,owner_id,action,created_at');
for (const oldId of auditIdsBefore) assert.ok(auditAfter.some(row => row.id === oldId), '기존 감사 기록이 보존되어야 합니다.');
const newEvents = auditAfter.filter(row => !auditIdsBefore.has(row.id));
assert.equal(newEvents.length, 1, '복구 요청마다 감사 기록이 정확히 한 건 추가되어야 합니다.');
assert.equal(newEvents[0].note_id, targetId);
assert.equal(newEvents[0].owner_id, ownerId);
assert.equal(newEvents[0].action, 'restore_from_private_backup');
console.log('통과 · DB 감사 기록 신규 추가 및 기존 기록 보존 직접 검증');
console.log('실제 배포 API 및 DB 재검증 완료');
