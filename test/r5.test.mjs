
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdentity } from '../scripts/deployment-identity.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const config = {
  step: 1,
  judgeIssuer: 'https://aleph-judge-production.up.railway.app/defense/judge',
  sampleMarker: 'SAMPLE_NOTE_1',
  publicAppUrl: 'https://student-defense.vercel.app',
};

const env = {
  VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: 'Student-A',
  VERCEL_GIT_REPO_SLUG: 'aleph-defense',
  VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40),
  VERCEL_URL: 'student-defense-123.vercel.app',
};

test('build identity uses Vercel Git and deployment metadata', () => {
  assert.deepEqual(deploymentIdentity(env, config), {
    schema: 'aleph.defense.deployment.v1',
    step: 1,
    repoUrl: 'https://github.com/student-a/aleph-defense',
    commit: 'a'.repeat(40),
    publicAppUrl: 'https://student-defense-123.vercel.app',
    judgeIssuer: config.judgeIssuer,
    sampleMarker: config.sampleMarker,
  });

  assert.throws(() =>
    deploymentIdentity({ ...env, VERCEL_GIT_PROVIDER: undefined }, config)
  );

  assert.throws(() =>
    deploymentIdentity({ ...env, VERCEL_GIT_COMMIT_SHA: 'short' }, config)
  );
});

test('anonymous access is blocked when public data is unavailable', async () => {
  const originalFetch = globalThis.fetch;

  try {
    for (const status of [401, 403, 404, 410]) {
      globalThis.fetch = async (url, options) => {
        assert.equal(String(url), 'https://student-defense.vercel.app/data.json');
        assert.equal(options.redirect, 'error');
        return new Response(null, { status });
      };

      const [result] = await runAttackChecks(config);
      assert.equal(
        result.observed,
        `비로그인 자료 접근 차단 확인 (HTTP ${status})`
);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('anonymous access check fails if public notes are returned', async () => {
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          sampleMarker: 'SAMPLE_NOTE_1',
          notes: [{ title: '과제', content: '가상 자료' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );

    const [result] = await runAttackChecks(config);
    assert.match(result.observed, /차단 확인 실패/u);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
