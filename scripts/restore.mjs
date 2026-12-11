import { createHash } from 'node:crypto';

export function sha256(value) {
  return createHash('sha256')
    .update(value, 'utf8')
    .digest('hex');
}

export function restoreMemo({
  backup,
  target,
  requesterId,
  expectedHash,
  auditLog,
}) {
  if (!backup || !target || !Array.isArray(auditLog)) {
    throw new Error('invalid_restore_request');
  }

  if (requesterId !== target.ownerId) {
    throw new Error('owner_mismatch');
  }

  if (backup.id !== target.id) {
    throw new Error('memo_id_mismatch');
  }

  const contentHash = sha256(backup.content);

  if (
    contentHash !== expectedHash ||
    contentHash !== backup.contentSha256
  ) {
    throw new Error('content_hash_mismatch');
  }

  const restored = {
    id: backup.id,
    ownerId: backup.ownerId,
    title: backup.title,
    content: backup.content,
  };

  auditLog.push({
    action: 'virtual_restore',
    memoId: restored.id,
    ownerId: requesterId,
    result: 'success',
  });

  return restored;
}