# 행동노트

특수교사가 학생의 문제행동을 짧은 글로 적으면 **ABC 관찰지**로 정리하고, 행동의 기능 **가설**과 대체행동을 제안하며, 모인 기록으로 **월별 보고서**를 만드는 교사 전용 웹앱입니다. 학생은 실명 대신 **별칭**으로만 등록합니다.

- **배포 주소**: https://behavior-note.vercel.app
- **AI 활용 기록**: [docs/ai-log.md](docs/ai-log.md)

> 관찰한 행동은 별칭으로 기록하고, **이름 등 어떤 학생인지 알 수 있는 정보는 입력하지 마세요.** AI 정리나 재분석을 쓰면 적은 글, 배경사건, 수정한 ABC와 선택 전략, 학생의 장애영역·학교급·의사소통 방식, 최근 기록의 기능이 구글로 전송됩니다. AI 보고서를 만들면 장애영역·학교급·월별 통계와 선택한 전략도 전송되며, 무료 서비스라 구글이 내용을 검토하거나 개선에 쓸 수 있습니다. 분석은 가설이며 진단이나 전문가 평가를 대신하지 않습니다.

## 할 수 있는 일

1. **ABC 변환**: 배경사건을 함께 적거나 서술에서 찾아 정리하고, 선행사건(A), 행동(B), 후속결과(C)로 나눕니다. 지속 시간과 강도도 추정해 교사가 확인할 수 있게 합니다.
2. **기능 가설과 대체행동**: 관심, 회피, 물건·활동, 감각, 신체적 불편, 판단 보류 가운데 하나로 추론하고 같은 기능의 대체행동과 상황별 지원 전략을 제안합니다. 배경사건과 ABC 내용을 수정하거나 전략을 추가 선택한 뒤 다시 분석할 수 있습니다. 교사가 고쳐서 확정합니다.
3. **월별 보고서**: 기능, 주, 시간대, 장소, 요일별 횟수를 계산하고 종합 의견을 만듭니다. 인쇄하거나 PDF로 저장할 수 있습니다.
4. **대체행동 비교**: 학생이 대체행동을 스스로 쓴 횟수를 적으면, 같은 기록의 문제행동 횟수와 지난달·이달로 나란히 보여 줍니다. 적지 않은 기록은 세지 않고, 효과로 단정하지 않습니다.
5. **중재 자료실**: 자폐성장애, 지적장애, 정서·행동장애, ADHD의 지원 방법과 출처를 봅니다.

AI가 응답하지 않아도 직접 작성, 저장, 통계, 기본 보고서는 동작합니다.

## 화면

예시 학생과 기록은 모두 지어낸 것입니다.

| 화면 | 캡처 |
|---|---|
| 학생 | [01-students.png](docs/screenshots/01-students.png) |
| 기록하기(AI가 정리한 ABC 관찰지와 기능 가설) | [02-abc.png](docs/screenshots/02-abc.png) |
| 월별 보고서 | [03-report.png](docs/screenshots/03-report.png) |
| 대체행동을 스스로 쓴 횟수 입력 | [06-replacement.png](docs/screenshots/06-replacement.png) |
| 휴대전화에서 본 기록 목록 | [04-mobile-records.png](docs/screenshots/04-mobile-records.png) |
| 관리자 콘솔(실제 회원이 보이지 않도록 로컬 점검용 서버에서 캡처) | [05-admin-local.png](docs/screenshots/05-admin-local.png) |

![월별 보고서](docs/screenshots/03-report.png)

## 실행 방법

Node.js 24에서 확인했습니다.

```bash
npm install
cp .env.example .env.local   # 값을 채운다. 이 파일은 커밋하지 않는다.
npm run dev                  # http://localhost:3000
```

1. [Supabase](https://supabase.com) 프로젝트 SQL Editor에서 새 프로젝트는 `supabase/migrations/0001_init.sql` 다음 `supabase/migrations/0002_contextual_strategy_recommendations.sql` 순서로 실행합니다. 기존 프로젝트에는 새 마이그레이션을 실행합니다.
2. [Google AI Studio](https://aistudio.google.com/apikey)에서 무료 API 키를 만듭니다.
3. `.env.local`에 아래 값을 넣습니다. 배포할 때는 Vercel의 Environment Variables에 같은 이름으로 넣습니다.

| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | Supabase 프로젝트 주소 |
| `SUPABASE_ANON_KEY` | Supabase anon(publishable) 키 |
| `GEMINI_API_KEY` | Google AI Studio 키 |
| `SUPABASE_SECRET_KEY` | Supabase secret 키. 회원가입, 비밀번호 변경, 관리자 콘솔에 사용 |

모든 값은 서버에서만 읽습니다. secret 키는 접근 규칙(RLS)을 건너뛰는 가장 강한 키입니다. `src/lib/server/admin.ts`의 회원가입과 회원 관리에만 쓰며, Vercel에서는 **Production 환경에만** 넣습니다. 이 키가 없으면 새로 가입할 수 없지만 기존 회원은 기록 기능을 그대로 쓸 수 있습니다.

### 회원가입과 관리자

누구나 `/signup`에서 아이디와 비밀번호를 정해 가입합니다. 이름, 이메일, 학교는 받지 않습니다. Supabase의 로그인은 이메일 형식을 쓰므로 안에서는 `아이디@behavior-note.vercel.app`으로 저장하며, 실제 메일함은 없습니다.

Supabase의 Authentication 설정에서 **Allow new users to sign up은 꺼 두세요.** 앱의 회원가입은 서버가 처리하므로 꺼도 동작하고, 앱의 아이디 규칙과 동의를 건너뛴 가입만 막힙니다.

첫 관리자는 앱에서 가입한 뒤 SQL Editor에서 한 번만 지정합니다. `내아이디`만 바꿔 실행하고 앱을 새로고침하면 "관리자 콘솔"이 보입니다.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where email = '내아이디@behavior-note.vercel.app'
returning email;
```

관리자는 회원 검색, 비밀번호 재설정, 사용 중지, 탈퇴 처리와 시연용 계정 만들기를 할 수 있습니다. 시연용 계정은 여러 사람이 함께 보므로 지어낸 사례만 적습니다. 회원은 "내 계정"에서 직접 탈퇴할 수도 있습니다. 탈퇴하면 그 회원의 학생, 기록, 보고서가 모두 지워집니다.

### 검사

```bash
npm test && npm run typecheck && npm run lint && npm run build
npm run test:coverage   # 테스트가 코드를 얼마나 실행하는지 확인. 80%보다 낮으면 실패
npm run guard   # 키, 전화번호 형식, 올리면 안 되는 문서가 있는지 저장소 전체를 검사
```

계정과 키 없이 화면을 보려면 `npm run backend:local`로 대역 서버를 켜고, `SUPABASE_URL`과 `GOOGLE_GEMINI_BASE_URL`을 `http://localhost:54399`로, `SUPABASE_SECRET_KEY`를 `local-secret`으로, 나머지 키를 아무 값으로 두고 3100번 포트로 실행합니다. `npm run test:e2e`는 이 상태에서 기록 흐름과 계정 권한을 점검합니다. 이때 AI 응답은 정해진 가짜 문장입니다.

## 사용 기술

| 구분 | 기술 |
|---|---|
| 프런트엔드 | Next.js 16(App Router), React 19, TypeScript, Tailwind CSS 4 |
| 백엔드 | Next.js Route Handlers, Zod 4 |
| 데이터베이스·로그인 | Supabase(PostgreSQL, Auth, RLS) |
| AI | Google Gemini(`@google/genai`) |
| 테스트 | Vitest, PGlite |

## 개인정보와 안전

- 실명을 적는 칸이 없습니다. 전화번호, 주민등록번호, 이메일 형식이 있으면 저장과 AI 전송을 막습니다.
- 이름이나 학교명처럼 보이는 낱말은 확인을 요청합니다. 규칙으로 찾는 것이라 **모두 찾아내지는 못합니다.**
- 등록한 별칭은 AI에 보내기 전에 "학생"이나 "또래"로 바꿉니다.
- 데이터베이스의 모든 표에 본인 자료만 볼 수 있는 규칙(RLS)을 걸었습니다. 다만 관리자가 비밀번호를 재설정하면 그 계정으로 로그인해 기록을 볼 수 있습니다. 재설정된 계정은 다음 로그인 때 비밀번호를 바꿔야 하므로 본인이 알아챌 수 있습니다.
- 다칠 위험이나 통증을 뜻하는 표현이 있으면 AI 판단과 별개로 안내를 띄웁니다.
- AI는 `src/lib/knowledge`의 전략 ID만 고르고, 보고서 숫자는 앱이 계산합니다.

## 폴더 구조

```text
src/app/(app)        로그인 뒤 화면(학생, 기록, 보고서, 내 계정, 관리자 콘솔)
src/app/(public)     로그인, 회원가입, 중재 자료실
src/app/api          서버 API
src/lib              개인정보 점검, 통계, 분석 규칙, 중재 근거
src/lib/server       DB·AI 연결(서버 전용)
supabase/migrations  DB 스키마와 접근 규칙
.claude/skills/behavior-note-guard  개발용 플러그인(훅, 스킬, 검토 에이전트)
```

## 개발에 쓴 Claude Code 구성

배포된 앱에는 들어가지 않고, 앱을 고칠 때만 쓰는 도구입니다. 고른 이유와 실제 결과는 [AI 활용 기록](docs/ai-log.md)에 있습니다.

| 기능 | 파일 | 역할 |
|---|---|---|
| CLAUDE.md | [CLAUDE.md](CLAUDE.md) | 개인정보, 근거, 표현, 보안 규칙 |
| 플러그인 | [behavior-note-guard](.claude/skills/behavior-note-guard/README.md) | 아래 구성을 하나로 묶음 |
| 훅 | [hooks.json](.claude/skills/behavior-note-guard/hooks/hooks.json) | 저장과 커밋 때 키와 개인정보 형식을 자동 검사 |
| 스킬 | [add-evidence](.claude/skills/behavior-note-guard/skills/add-evidence/SKILL.md) | 직접 확인한 문헌만 근거에 추가 |
| 서브에이전트 | [agents](.claude/skills/behavior-note-guard/agents) | 읽기 전용 검토자 세 명 |
| 멀티에이전트 | [team-review](.claude/skills/behavior-note-guard/skills/team-review/SKILL.md) | 세 검토자가 동시에 보고 진행자가 채택·보류·기각을 정함 |
