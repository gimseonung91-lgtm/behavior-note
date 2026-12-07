# 행동노트

특수교사가 학생의 문제행동을 짧은 글로 적으면 **ABC 관찰지**로 정리하고, 행동의 기능 **가설**과 대체행동을 제안하며, 모인 기록으로 **월별 보고서**를 만드는 교사 전용 웹앱입니다. 학생은 실명 대신 **별칭**으로만 등록합니다.

- **배포 주소**: https://behavior-note.vercel.app
- **AI 활용 기록**: [docs/ai-log.md](docs/ai-log.md)

> 구글 무료 AI를 쓰므로 실제 학생의 이야기가 아닌 **가상 사례만** 입력하세요. 분석은 가설이며 진단이나 전문가 평가를 대신하지 않습니다.

## 할 수 있는 일

1. **ABC 변환**: "학습지를 주자 소리를 질렀다" 같은 글을 선행사건(A), 행동(B), 후속결과(C)로 나눕니다.
2. **기능 가설과 대체행동**: 관심, 회피, 물건·활동, 감각, 신체적 불편, 판단 보류 가운데 하나로 추론하고 같은 기능의 대체행동과 지원 전략을 제안합니다. 교사가 고쳐서 확정합니다.
3. **월별 보고서**: 기능, 주, 시간대, 장소, 요일별 횟수를 계산하고 종합 의견을 만듭니다. 인쇄하거나 PDF로 저장할 수 있습니다.
4. **중재 자료실**: 자폐성장애, 지적장애, 정서·행동장애, ADHD의 지원 방법과 출처를 봅니다.

AI가 응답하지 않아도 직접 작성, 저장, 통계, 기본 보고서는 동작합니다.

## 실행 방법

Node.js 24에서 확인했습니다.

```bash
npm install
cp .env.example .env.local   # 값을 채운다. 이 파일은 커밋하지 않는다.
npm run dev                  # http://localhost:3000
```

1. [Supabase](https://supabase.com) 프로젝트를 만들고 SQL Editor에서 `supabase/migrations/0001_init.sql`을 한 번 실행합니다.
2. Authentication > Users에서 교사 계정을 만듭니다(Auto Confirm 선택). 앱에는 회원가입 화면이 없습니다.
3. [Google AI Studio](https://aistudio.google.com/apikey)에서 무료 API 키를 만듭니다.
4. `.env.local`에 아래 값을 넣습니다. 배포할 때는 Vercel의 Environment Variables에 같은 이름으로 넣습니다.

| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | Supabase 프로젝트 주소 |
| `SUPABASE_ANON_KEY` | Supabase anon(publishable) 키 |
| `GEMINI_API_KEY` | Google AI Studio 키 |
| `SUPABASE_SECRET_KEY` | (선택) Supabase secret 키. 계정 관리 탭과 비밀번호 변경에만 필요 |

모든 값은 서버에서만 읽습니다. secret 키는 접근 규칙(RLS)을 건너뛰는 가장 강한 키입니다. `src/lib/server/admin.ts`의 계정 관리에만 쓰며, Vercel에서는 **Production 환경에만** 넣습니다. 이 키가 없어도 나머지 기능은 동작합니다.

### 관리자 지정

첫 관리자는 Supabase의 SQL Editor에서 한 번만 지정합니다. 이메일을 본인 계정으로 바꿔 실행한 뒤 다시 로그인하면 "계정 관리" 탭이 보입니다.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where email = '관리자 이메일';
```

관리자는 교사 계정을 만들고 비밀번호를 재설정하거나 사용을 중지할 수 있습니다. Supabase의 Authentication 설정에서 신규 가입(Allow new users to sign up)은 꺼 두세요.

### 검사

```bash
npm test && npm run typecheck && npm run lint && npm run build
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
src/app/(app)        로그인 뒤 화면(학생, 기록, 보고서)
src/app/(public)     로그인, 중재 자료실
src/app/api          서버 API
src/lib              개인정보 점검, 통계, 분석 규칙, 중재 근거
src/lib/server       DB·AI 연결(서버 전용)
supabase/migrations  DB 스키마와 접근 규칙
.claude              스킬과 검토 에이전트
```
