
-- 1. 자료 테이블 생성
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- 2. RLS 활성화
alter table public.notes enable row level security;

-- 3. 일반 사용자 역할의 테이블 권한 제거
revoke all on table public.notes from anon, authenticated;

-- 4. 기존 가상 메모 4건 입력
insert into public.notes (title, content)
select v.title, v.content
from (
  values
    ('과제', '실습용 가상 과제 기록'),
    ('포트폴리오', '실습용 가상 포트폴리오 기록'),
    ('아침 리추얼', '실습용 가상 리추얼 기록'),
    ('훈련 행정 자료', '실습용 가상 행정 기록')
) as v(title, content)
where not exists (
  select 1
  from public.notes n
  where n.title = v.title
    and n.content = v.content
);
