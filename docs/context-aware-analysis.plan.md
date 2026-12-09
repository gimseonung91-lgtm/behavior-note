# Context-aware behavior analysis plan

## Goal

Help teachers provide setting events before the first analysis, revise ABC context and student-related context, and rerun analysis so the function hypothesis, estimated duration and intensity, and strategy guidance reflect the current situation.

## User journeys

1. As a teacher creating a record, I can enter a known setting event before AI analysis so that the analysis can consider it together with the observation narrative.
2. As a teacher editing a record, I can revise the setting event and ABC fields, select strategies, and rerun analysis so that the latest analysis uses those changes.
3. As a teacher, I can read specific, context-grounded advice for each selected strategy, including strategies I selected beyond the initial recommendations, and see the advice after saving and reopening the record.

## Acceptance criteria

- The analyze request validates, privacy-checks, and alias-masks all submitted context before sending it to Gemini.
- When the narrative explicitly states an earlier background event, AI places it in `setting_event` automatically; immediate triggers remain in `antecedent`.
- The prompt treats setting event, antecedent, behavior, consequence, and teacher-selected strategies as analysis context; it does not invent facts when details are absent.
- AI fills duration when the narrative supports a usable estimate, estimates intensity against explicit observable anchors, and marks uncertain estimates for teacher confirmation.
- Strategy IDs remain limited to the vetted strategy library and the inferred function; health and safety rules remain in force.
- Each recommended or teacher-selected strategy receives Korean guidance tied to this record's context and grounded in the vetted strategy description.
- Reanalysis updates AI-derived record fields while preserving occurrence time, source narrative, and teacher notes; saved guidance is available on detail view and edit view.
- Existing records remain readable with no migration data loss; the new JSON guidance column has a safe empty default and is protected by the existing RLS policies.

## Implementation steps

1. Add red unit, API, persistence, and screen coverage for context input, selected-strategy guidance, and reanalysis.
2. Extend schemas and prompt construction, then normalize AI output against the strategy and health/safety rules.
3. Add the RLS-preserving database migration and persist/retrieve contextual strategy guidance.
4. Add the pre-analysis setting-event input and the edit/reanalyze flow; render saved guidance with each strategy.
5. Run focused tests, the full test suite, typecheck, lint, build, and repository privacy guard; review and correct any issues.

## Validation map

| Planned behavior | Test target | RED evidence | GREEN evidence |
|---|---|---|---|
| Normalize recommendations and chosen strategy IDs | `tests/lib.test.ts` | Failing expectation for selected IDs and strategy guidance | Passing unit test after refinement |
| Analyze with revised context and alias masking | `tests/api.test.ts` | Failing request/response expectations | Passing integration test with mocked Gemini |
| Persist guidance through save/read/update under RLS | `tests/db.test.ts` | Missing column/function behavior | Passing PGlite migration and save tests |
| Edit context, rerun, and retain advice | `tests/screens.test.tsx` | Missing button and changed-field expectations | Passing screen interaction test |

## Constraints

- Do not add student identity fields or send aliases to the model.
- Do not have the model invent strategies or citations; accept only IDs from `src/lib/knowledge/strategies.ts`.
- Keep clinical decisions as hypotheses and make teachers verify estimated values.
- Preserve unrelated changes already present in the working tree.
