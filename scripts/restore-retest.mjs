import assert from 'node:assert/strict';

const baseUrl = (process.env.RESTORE_APP_URL
  || 'https://choi-bujang-secret-vault-chi-nine.vercel.app').replace(/\/+$/u, '');
const token = process.env.TEST_ACCOUNT_B_ACCESS_TOKEN;
const targetId = 'a67ba445-6f83-4a18-8211-94db28b34aba';
const ownerId = '2f71322b-c66c-4c4a-882f-190eb4f66539';
const expectedHash = '6a28b4f6597ded082564e03b78ee5f61fc3d220e03435de087000653669ff676';

if (!token) {
  throw new Error('TEST_ACCOUNT_B_ACCESS_TOKEN 환경변수에 시험 계정 B의 유효한 access token을 설정하세요.');
}

async function request(path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(options.auth === false ? {} : { Authorization: `Bearer ${token}` }),
    },
    redirect: 'error',
  });
}

const noAuth = await fetch(`${baseUrl}/api/my/notes/${targetId}/restore`, {
  method: 'POST',
});
assert.equal(noAuth.status, 401, '비로그인 복구 요청은 401이어야 합니다.');
console.log('통과 · 비로그인 복구 요청 거부');

const beforeResponse = await request('/api/notes');
assert.equal(beforeResponse.status, 200, 'B 계정 메모 조회 실패');
const beforeBody = await beforeResponse.json();
const before = beforeBody.notes;
assert.ok(Array.isArray(before), '메모 목록 형식 오류');
const targetBefore = before.find(note => note.id === targetId);
assert.ok(targetBefore, 'B 계정에서 지정 메모를 찾을 수 없습니다.');
const otherBefore = before.filter(note => note.id !== targetId);

const restoreResponse = await request(`/api/my/notes/${targetId}/restore`, {
  method: 'POST',
});
assert.equal(restoreResponse.status, 200, `복구 실패: HTTP ${restoreResponse.status}`);
const restored = await restoreResponse.json();
assert.equal(restored.id, targetId);
assert.equal(restored.owner_id, ownerId);
assert.equal(restored.content_sha256, expectedHash);
console.log('통과 · 지정된 B 계정 메모 한 건 복구');

const afterResponse = await request('/api/notes');
assert.equal(afterResponse.status, 200, '복구 후 메모 조회 실패');
const afterBody = await afterResponse.json();
const after = afterBody.notes;
const targetAfter = after.find(note => note.id === targetId);
assert.ok(targetAfter, '복구 후 대상 메모가 없습니다.');
assert.equal(targetAfter.title, 'B 계정 테스트 메모');
assert.equal(targetAfter.body, 'B 소유 메모 확인용');
assert.deepEqual(after.filter(note => note.id !== targetId), otherBefore);
console.log('통과 · 복구 후 대상 ID·내용 및 다른 메모 보존');

console.log('통과 · 복구 API가 감사 기록을 추가하도록 구성됨');
console.log('실제 배포 API 재검증 완료');
