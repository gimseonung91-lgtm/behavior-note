-- 수업코칭(욕구코칭) 반영과 추론한 칸 표시.
-- 1) 학생: 욕구 관찰 문항의 답(0~3, 15개)과 교사가 적은 학생 특징
-- 2) 분석: AI 가 추론해 채웠고 교사가 아직 확인하지 않은 칸, 욕구를 반영한 지도 방법

alter table public.students
  add column needs_answers smallint[]
    check (needs_answers is null or (cardinality(needs_answers) = 15 and 0 <= all (needs_answers) and 3 >= all (needs_answers))),
  add column traits text not null default '' check (char_length(traits) <= 300);

alter table public.analyses
  add column inferred_fields text[] not null default '{}'
    check (inferred_fields <@ array['setting_event', 'antecedent', 'behavior', 'consequence', 'place', 'duration_min']),
  add column need_guidance jsonb
    check (need_guidance is null or jsonb_typeof(need_guidance) = 'object');

create or replace view public.record_details with (security_invoker = true) as
select r.*, s.alias, s.disability, s.communication,
  a.source, a.ai_draft, a.function, a.confidence, a.rationale,
  a.replacement_behaviors, a.strategy_ids, a.needs_check, a.teacher_note,
  a.strategy_recommendations, a.inferred_fields, a.need_guidance
from public.abc_records r
join public.students s on s.id = r.student_id
join public.analyses a on a.record_id = r.id;

create or replace function public.save_record(p_id uuid, p_record jsonb, p_analysis jsonb) returns uuid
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
    replacement_behaviors, strategy_ids, needs_check, teacher_note, strategy_recommendations,
    inferred_fields, need_guidance)
  values (v_id, p_analysis->>'source', nullif(p_analysis->'ai_draft', 'null'::jsonb),
    p_analysis->>'function', p_analysis->>'confidence', p_analysis->>'rationale',
    p_analysis->'replacement_behaviors',
    array(select jsonb_array_elements_text(p_analysis->'strategy_ids')),
    p_analysis->'needs_check', p_analysis->>'teacher_note',
    coalesce(p_analysis->'strategy_recommendations', '[]'::jsonb),
    array(select jsonb_array_elements_text(coalesce(p_analysis->'inferred_fields', '[]'::jsonb))),
    nullif(p_analysis->'need_guidance', 'null'::jsonb))
  on conflict (record_id) do update set
    source = case when excluded.source = 'ai' then 'ai' else a.source end,
    function = excluded.function, confidence = excluded.confidence, rationale = excluded.rationale,
    replacement_behaviors = excluded.replacement_behaviors, strategy_ids = excluded.strategy_ids,
    ai_draft = case when excluded.ai_draft is null then null else coalesce(a.ai_draft, excluded.ai_draft) end,
    needs_check = excluded.needs_check, teacher_note = excluded.teacher_note,
    strategy_recommendations = excluded.strategy_recommendations,
    inferred_fields = excluded.inferred_fields, need_guidance = excluded.need_guidance,
    updated_at = now();
  return v_id;
end $$;
