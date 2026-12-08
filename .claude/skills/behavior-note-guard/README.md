# behavior-note-guard

행동노트를 Claude Code로 고칠 때 쓰는 플러그인입니다. 배포된 앱에는 들어가지 않습니다. `.claude/skills` 안에 두어, 이 저장소를 Claude Code로 열고 폴더를 신뢰하면 따로 설치하지 않아도 켜집니다.

| 구성 | 하는 일 |
|---|---|
| 훅 [hooks.json](hooks/hooks.json), [guard.mjs](scripts/guard.mjs) | `.env` 읽기, 키가 든 글 저장, 문제가 있는 커밋을 막고, 저장한 파일을 다시 검사합니다 |
| 스킬 [add-evidence](skills/add-evidence/SKILL.md) | 직접 확인한 문헌만 중재 근거에 추가합니다 |
| 스킬 [team-review](skills/team-review/SKILL.md) | 세 검토자를 동시에 실행하고 의견을 종합합니다(멀티에이전트) |
| 에이전트 [aba-privacy-reviewer](agents/aba-privacy-reviewer.md) | 개인정보와 응용행동분석(ABA) 타당성 |
| 에이전트 [data-reviewer](agents/data-reviewer.md) | 통계와 저장 자료의 정확성 |
| 에이전트 [teacher-reviewer](agents/teacher-reviewer.md) | 바쁜 교사의 사용성 |

세 에이전트는 읽기 도구만 쓸 수 있습니다.

```bash
claude plugin validate .claude/skills/behavior-note-guard   # 구성 확인
npm run guard                                               # 저장소 전체 검사
```

**한계**: 훅은 정해 둔 모양의 키와 번호만 찾습니다. 이름은 찾지 못하고, 스크립트를 거쳐 `.env`를 읽는 것까지 막지는 못합니다.
