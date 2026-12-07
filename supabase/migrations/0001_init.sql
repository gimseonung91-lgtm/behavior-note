-- 행동노트 초기 스키마. Supabase > SQL Editor 에 전체를 붙여 넣고 한 번 실행합니다.
-- 원칙: 실명 컬럼이 없다. 모든 행은 user_id 로 소유자를 가지며 RLS 로 본인만 접근한다.

create table public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  alias text not null check (char_length(alias) between 1 and 20),
  disability text not null check (disability in ('asd', 'id', 'ebd', 'adhd')),
  school_level text not null check (school_level in ('kinder', 'elementary', 'middle', 'high')),
  communication text not null check (communication in ('verbal', 'limited', 'aac', 'nonverbal')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, alias),
  unique (id, user_id)
);

create table public.abc_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  student_id uuid not null,
  occurred_at timestamptz not null,
  place text not null default '' check (char_length(place) <= 40),
  raw_text text not null default '' check (char_length(raw_text) <= 1000),
  setting_event text not null default '' check (char_length(setting_event) <= 500),
  antecedent text not null check (char_length(antecedent) between 1 and 500),
  behavior text not null check (char_length(behavior) between 1 and 500),
  consequence text not null check (char_length(consequence) between 1 and 500),
  frequency int not null default 1 check (frequency between 1 and 200),
  duration_min numeric(5, 1) check (duration_min between 0 and 600),
  intensity int not null default 1 check (intensity between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- 남의 학생에게 기록을 붙일 수 없도록 소유자까지 함께 참조한다.
  foreign key (student_id, user_id) references public.students (id, user_id) on delete cascade
);
create index abc_records_student_time on public.abc_records (student_id, occurred_at desc);

create table public.analyses (
  record_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('ai', 'manual', 'sample')),
  ai_draft jsonb, -- AI 원본 초안. 교사가 무엇을 고쳤는지 비교하기 위해 보존한다.
  function text not null check (function in ('attention', 'escape', 'tangible', 'sensory', 'physical', 'unclear')),
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  rationale text not null default '' check (char_length(rationale) <= 1000),
  replacement_behaviors jsonb not null default '[]',
  strategy_ids text[] not null default '{}',
  needs_check jsonb not null default '[]',
  teacher_note text not null default '' check (char_length(teacher_note) <= 1000),
  updated_at timestamptz not null default now(),
  foreign key (record_id, user_id) references public.abc_records (id, user_id) on delete cascade
);

create table public.monthly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  student_id uuid not null,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  stats jsonb not null,
  narrative text not null check (char_length(narrative) <= 5000),
  source text not null check (source in ('ai', 'template', 'edited')),
  updated_at timestamptz not null default now(),
  unique (student_id, month),
  foreign key (student_id, user_id) references public.students (id, user_id) on delete cascade
);

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  calls int not null default 0,
  primary key (user_id, day)
);

alter table public.students enable row level security;
alter table public.abc_records enable row level security;
alter table public.analyses enable row level security;
alter table public.monthly_reports enable row level security;
alter table public.ai_usage enable row level security;

create policy own_students on public.students for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_records on public.abc_records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_analyses on public.analyses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_reports on public.monthly_reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- 사용량은 조회만 허용한다. 증가는 아래 함수로만 가능하다.
create policy read_own_usage on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.students, public.abc_records, public.analyses,
  public.monthly_reports, public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.students, public.abc_records,
  public.analyses, public.monthly_reports to authenticated;
grant select on public.ai_usage to authenticated;

-- 기록과 확정 분석을 한 줄로 읽는 뷰. security_invoker 로 RLS 를 그대로 적용한다.
create view public.record_details with (security_invoker = true) as
select r.*, s.alias, s.disability, s.communication,
  a.source, a.ai_draft, a.function, a.confidence, a.rationale,
  a.replacement_behaviors, a.strategy_ids, a.needs_check, a.teacher_note
from public.abc_records r
join public.students s on s.id = r.student_id
join public.analyses a on a.record_id = r.id;
revoke all on public.record_details from anon, authenticated;
grant select on public.record_details to authenticated;

-- 하루 AI 호출 한도(한국 날짜 기준 30회). 동시에 눌러도 한도를 넘지 않게 한 문장으로 처리한다.
create function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_calls int;
begin
  if v_user is null then return false; end if;
  insert into public.ai_usage as u (user_id, day, calls)
  values (v_user, (now() at time zone 'Asia/Seoul')::date, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1 where u.calls < 30
  returning calls into v_calls;
  return v_calls is not null;
end $$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;

-- 기록과 분석을 한 트랜잭션으로 저장한다(p_id 가 있으면 수정). 권한은 호출자 RLS 를 따른다.
create function public.save_record(p_id uuid, p_record jsonb, p_analysis jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into public.abc_records (student_id, occurred_at, place, raw_text, setting_event,
      antecedent, behavior, consequence, frequency, duration_min, intensity)
    values ((p_record->>'student_id')::uuid, (p_record->>'occurred_at')::timestamptz,
      p_record->>'place', p_record->>'raw_text', p_record->>'setting_event',
      p_record->>'antecedent', p_record->>'behavior', p_record->>'consequence',
      (p_record->>'frequency')::int, (p_record->>'duration_min')::numeric, (p_record->>'intensity')::int)
    returning id into v_id;
  else
    update public.abc_records set
      student_id = (p_record->>'student_id')::uuid, occurred_at = (p_record->>'occurred_at')::timestamptz,
      place = p_record->>'place', raw_text = p_record->>'raw_text',
      setting_event = p_record->>'setting_event', antecedent = p_record->>'antecedent',
      behavior = p_record->>'behavior', consequence = p_record->>'consequence',
      frequency = (p_record->>'frequency')::int, duration_min = (p_record->>'duration_min')::numeric,
      intensity = (p_record->>'intensity')::int, updated_at = now()
    where id = p_id returning id into v_id;
    if v_id is null then return null; end if;
  end if;

  insert into public.analyses as a (record_id, source, ai_draft, function, confidence, rationale,
    replacement_behaviors, strategy_ids, needs_check, teacher_note)
  values (v_id, p_analysis->>'source', nullif(p_analysis->'ai_draft', 'null'::jsonb),
    p_analysis->>'function', p_analysis->>'confidence', p_analysis->>'rationale',
    p_analysis->'replacement_behaviors',
    array(select jsonb_array_elements_text(p_analysis->'strategy_ids')),
    p_analysis->'needs_check', p_analysis->>'teacher_note')
  on conflict (record_id) do update set
    function = excluded.function, confidence = excluded.confidence, rationale = excluded.rationale,
    replacement_behaviors = excluded.replacement_behaviors, strategy_ids = excluded.strategy_ids,
    -- AI 초안은 바꿀 수 없고, 개인정보가 들어간 경우를 위해 지우기만 할 수 있다.
    ai_draft = case when excluded.ai_draft is null then null else a.ai_draft end,
    needs_check = excluded.needs_check, teacher_note = excluded.teacher_note, updated_at = now();
  return v_id;
end $$;
revoke all on function public.save_record(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_record(uuid, jsonb, jsonb) to authenticated;
