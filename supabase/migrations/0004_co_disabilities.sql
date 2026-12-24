-- 수반장애. 학생의 disability 는 주장애로 쓰고, 함께 있는 장애를 co_disabilities 에 둔다.
-- 주장애와 같은 값은 넣을 수 없고, 정해진 네 가지 값만 넣을 수 있다.

alter table public.students
  add column co_disabilities text[] not null default '{}'
    check (co_disabilities <@ array['asd', 'id', 'ebd', 'adhd'] and not (disability = any (co_disabilities)));

create or replace view public.record_details with (security_invoker = true) as
select r.*, s.alias, s.disability, s.communication,
  a.source, a.ai_draft, a.function, a.confidence, a.rationale,
  a.replacement_behaviors, a.strategy_ids, a.needs_check, a.teacher_note,
  a.strategy_recommendations, a.inferred_fields, a.need_guidance,
  s.co_disabilities
from public.abc_records r
join public.students s on s.id = r.student_id
join public.analyses a on a.record_id = r.id;
