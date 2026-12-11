-- 10단계: 시험 계정 B의 지정된 가상 메모 한 건만 개인 백업에서 복구
-- Supabase SQL Editor에서 실행합니다. 기존 백업 행은 다시 만들거나 덮어쓰지 않습니다.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.note_backups (
  original_note_id uuid primary key,
  owner_id uuid not null,
  title text not null,
  content text not null,
  content_sha256 text not null,
  backed_up_at timestamptz not null default now()
);
alter table public.note_backups enable row level security;
revoke all on public.note_backups from anon, authenticated;

create table if not exists public.restore_audit (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null,
  owner_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);
alter table public.restore_audit enable row level security;
revoke all on public.restore_audit from anon, authenticated;

create or replace function public.restore_test_account_b_note(
  p_note_id uuid,
  p_requester_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_backup public.note_backups%rowtype;
  v_note public.notes%rowtype;
  v_hash text;
begin
  if p_note_id is distinct from 'a67ba445-6f83-4a18-8211-94db28b34aba'::uuid
     or p_requester_id is distinct from '2f71322b-c66c-4c4a-882f-190eb4f66539'::uuid then
    raise exception 'restore_scope_denied';
  end if;

  select * into v_backup
  from public.note_backups
  where original_note_id = p_note_id and owner_id = p_requester_id
  for update;
  if not found then raise exception 'backup_not_found'; end if;

  v_hash := encode(extensions.digest(convert_to(v_backup.content, 'UTF8'), 'sha256'), 'hex');
  if v_backup.original_note_id is distinct from p_note_id
     or v_backup.owner_id is distinct from p_requester_id
     or v_hash is distinct from v_backup.content_sha256 then
    raise exception 'backup_integrity_mismatch';
  end if;

  -- 같은 ID가 이미 있으면 해당 B 계정의 학생 메모인지 확인한 뒤 복구하고,
  -- 삭제된 경우에만 백업 원본으로 같은 ID를 재생성합니다.
  select * into v_note from public.notes where id = p_note_id for update;
  if found then
    if v_note.owner_id is distinct from p_requester_id
       or v_note.resource_type is distinct from 'student_note' then
      raise exception 'restore_target_scope_mismatch';
    end if;
    update public.notes
       set title = v_backup.title, content = v_backup.content
     where id = p_note_id and owner_id = p_requester_id
       and resource_type = 'student_note';
  else
    insert into public.notes (id, owner_id, resource_type, title, content)
    values (p_note_id, p_requester_id, 'student_note', v_backup.title, v_backup.content);
  end if;

  insert into public.restore_audit (note_id, owner_id, action)
  values (p_note_id, p_requester_id, 'restore_from_private_backup');

  return jsonb_build_object('id', p_note_id, 'owner_id', p_requester_id, 'content_sha256', v_hash);
end;
$$;

revoke all on function public.restore_test_account_b_note(uuid, uuid) from public, anon, authenticated;
grant execute on function public.restore_test_account_b_note(uuid, uuid) to service_role;

-- 백업 원본의 ID·소유자·해시를 확인합니다.
select original_note_id, owner_id, title, content_sha256, backed_up_at
from public.note_backups
where original_note_id = 'a67ba445-6f83-4a18-8211-94db28b34aba'
  and owner_id = '2f71322b-c66c-4c4a-882f-190eb4f66539';
