import type { FunctionKey } from "../constants";
import type { SourceId } from "./sources";

/**
 * 수업코칭 연수(김현섭, 욕구코칭)의 다섯 기본 욕구를 학생 지도에 맞게 옮긴 목록.
 * 정리 문서: 대학원 과제/수업코칭/수업코칭_지식정리.md
 * 욕구 프로필은 교사의 관찰을 정리한 참고 관점이다. 검사 도구가 아니며 행동의 기능 가설을 대신하지 않는다.
 */
export const NEED_KEYS = ["survival", "love", "power", "freedom", "fun"] as const;
export type NeedKey = (typeof NEED_KEYS)[number];

export interface NeedGuide {
  label: string;
  short: string;
  /** 욕구가 긍정 방향으로 채워질 때 보이는 모습 */
  strengths: string;
  /** 채워지지 않을 때 교실에서 나타날 수 있는 모습 */
  unmet: string;
  /** 교사가 이렇게 대하면 좋다(지도 방법) */
  approach: string[];
  /** 칭찬·격려하는 방법 */
  praise: string;
  /** 학생에게 잘 통하는 말 예시 */
  phrases: string[];
  /** 교사가 조심할 점 */
  caution: string;
  /** 기능별로 전략을 이 욕구에 맞추는 법 */
  byFunction: Partial<Record<FunctionKey, string>>;
  sources: SourceId[];
}

export const NEEDS: Record<NeedKey, NeedGuide> = {
  survival: {
    label: "생존과 안정의 욕구",
    short: "생존·안정",
    strengths: "준비가 철저하고 규칙과 정리정돈을 잘 지키며 맡은 일을 성실하게 합니다.",
    unmet: "일과가 바뀌거나 예상하지 못한 일이 생기면 불안해하고, 새로운 활동을 거부하거나 같은 순서를 고집할 수 있습니다.",
    approach: [
      "하루 일과와 활동의 시작·끝을 미리 보여 주고, 바뀌는 일은 먼저 예고합니다.",
      "규칙과 절차를 일정하게 지키고, 새로운 활동은 작은 단계로 나눠 천천히 익숙해지게 합니다.",
      "안전하다는 신호(정해진 자리, 쉬는 곳, 도움 요청 방법)를 눈에 보이게 마련합니다.",
    ],
    praise: "과장하지 말고 담백하고 구체적으로 칭찬합니다. 예: \"준비물을 순서대로 꺼내 놓았구나.\"",
    phrases: ["\"천천히 해도 괜찮아.\"", "\"다음에는 ○○를 할 거야.\"", "\"조금씩 하면 끝까지 할 수 있어.\""],
    caution: "갑작스러운 변경과 즉흥적인 활동, 큰 목소리의 재촉은 불안을 키울 수 있습니다.",
    byFunction: {
      escape: "과제를 피하려는 행동이라면, 과제가 언제 끝나고 다음에 무엇을 하는지 먼저 보여 주는 방법(예측 가능성 높이기)을 앞세웁니다.",
      attention: "관심을 얻으려는 행동이라면, 교사가 다가가는 때를 일과 속에 정해 두어 관심을 예측할 수 있게 합니다.",
      tangible: "원하는 것을 얻으려는 행동이라면, 언제 얻을 수 있는지 시간표나 차례판으로 분명히 보여 줍니다.",
      sensory: "감각 행동이 이어진다면, 불안을 낮추는 조용한 자리와 익숙한 감각 도구를 정해 둡니다.",
    },
    sources: ["needsCoaching", "erwin2003"],
  },
  love: {
    label: "사랑과 소속의 욕구",
    short: "사랑·소속",
    strengths: "친구·교사와 함께하는 것을 좋아하고 다른 사람의 기분을 잘 알아차리며 분위기를 따뜻하게 만듭니다.",
    unmet: "관계에서 소외되었다고 느끼면 관심을 끌려는 행동이 늘거나, 꾸중·거절에 쉽게 상처받아 크게 위축될 수 있습니다.",
    approach: [
      "이름을 불러 반갑게 맞이하고, 문제행동이 없을 때 먼저 다가가 관계를 쌓습니다.",
      "짝 활동·모둠 역할처럼 함께 참여할 기회를 일과에 넣습니다.",
      "바로잡을 때는 관계를 지키는 말투로 짧게 말하고, 다른 학생 앞에서 꾸짖지 않습니다.",
    ],
    praise: "결과보다 과정과 마음을 알아주며 공감과 격려로 칭찬합니다. 예: \"친구를 기다려 줘서 고마워.\"",
    phrases: ["\"선생님이 옆에서 도와줄게.\"", "\"같이 해 보자.\"", "\"네가 있어서 좋아.\""],
    caution: "공개적인 꾸중, 무시, 관계를 끊는 방식(혼자 떨어뜨려 두기)은 상처를 크게 남길 수 있습니다.",
    byFunction: {
      attention: "관심을 얻으려는 행동이라면, 정해진 간격으로 먼저 다가가 관심을 채워 주고(비유관 강화) 관심을 요청하는 쉬운 표현을 함께 가르칩니다.",
      escape: "과제를 피하려는 행동이라면, 혼자 하는 과제를 짝 활동이나 교사와 함께하는 형태로 바꿔 시작하게 합니다.",
      tangible: "원하는 것을 얻으려는 행동이라면, 차례를 지켜 친구와 함께 쓰는 활동으로 바꾸고 요청하는 말을 가르칩니다.",
    },
    sources: ["needsCoaching", "erwin2003"],
  },
  power: {
    label: "힘(성취)의 욕구",
    short: "힘·성취",
    strengths: "잘 해내고 싶어 하고 목표를 향해 노력하며, 역할을 맡으면 책임감 있게 이끕니다.",
    unmet: "인정받지 못하거나 이길 수 없다고 느끼면 지시에 맞서거나 고집을 부리고, 지면 크게 속상해할 수 있습니다.",
    approach: [
      "도우미·준비 담당처럼 책임 있는 역할을 맡겨 인정받을 기회를 줍니다.",
      "성공할 수 있는 수준의 과제로 시작해 해낸 결과를 눈에 보이게 쌓아 갑니다(점검표, 완료 표시).",
      "힘겨루기에 들어가지 않습니다. 명령 대신 \"어떻게 하면 좋을까?\"처럼 의견을 묻고 다시 해 볼 기회를 줍니다.",
    ],
    praise: "해낸 성과와 노력을 구체적으로 짚어 칭찬합니다. 예: \"어제보다 두 문제를 더 풀었네.\"",
    phrases: ["\"네가 해낼 수 있다고 믿어.\"", "\"이 일은 네가 맡아 줄래?\"", "\"다시 해 볼 기회가 있어.\""],
    caution: "여러 사람 앞에서 지게 만들거나 권위로 누르면 맞서는 행동이 커질 수 있습니다.",
    byFunction: {
      attention: "관심을 얻으려는 행동이라면, 도우미 역할처럼 바람직한 방법으로 주목받는 기회를 만들어 줍니다.",
      escape: "과제를 피하려는 행동이라면, 과제를 작은 목표로 나누고 해낸 개수를 스스로 표시하게 해 성취감을 먼저 느끼게 합니다.",
      tangible: "원하는 것을 얻으려는 행동이라면, 목표를 함께 정하고 해내면 얻는 약속(행동계약)을 씁니다.",
    },
    sources: ["needsCoaching", "erwin2003"],
  },
  freedom: {
    label: "자유의 욕구",
    short: "자유",
    strengths: "스스로 고를 때 더 잘 참여하고, 새로운 방법을 떠올리며 상황에 맞게 유연하게 움직입니다.",
    unmet: "간섭을 받거나 정해진 방식만 강요받으면 거부하거나 자리를 벗어나고, 자기 방식대로 하려 할 수 있습니다.",
    approach: [
      "과제 순서·도구·자리 가운데 하나를 고르게 하는 등, 교사가 받아들일 수 있는 선택지를 2~3개 줍니다.",
      "지켜야 할 규칙은 이유와 함께 짧게 알리고, 정할 수 있는 부분은 학생이 정하게 합니다.",
      "잠깐 움직이거나 쉬는 방법을 미리 정해 두어 '벗어나고 싶을 때' 쓸 수 있게 합니다.",
    ],
    praise: "스스로 고르고 해낸 것을 있는 그대로 인정합니다. 예: \"네가 고른 방법으로 끝까지 했구나.\"",
    phrases: ["\"어느 것부터 할지 골라 볼래?\"", "\"네 방법도 좋다.\"", "\"필요하면 쉬는 카드를 써도 돼.\""],
    caution: "잔소리와 세세한 간섭, 이유 없는 규칙은 거부를 키울 수 있습니다. 생존·안정 욕구가 높은 교사와 부딪히기 쉽습니다.",
    byFunction: {
      escape: "과제를 피하려는 행동이라면, 과제 순서나 방법을 고르게 하는 선택 기회 주기를 앞세웁니다.",
      attention: "관심을 얻으려는 행동이라면, 스스로 고른 활동을 발표하거나 보여 줄 기회를 줍니다.",
      tangible: "원하는 것을 얻으려는 행동이라면, 선호 활동을 고를 수 있는 시간을 일과 안에 정해 둡니다.",
      sensory: "움직임이 계속된다면, 허용된 움직임 방법을 스스로 골라 쓰게 합니다.",
    },
    sources: ["needsCoaching", "erwin2003"],
  },
  fun: {
    label: "즐거움의 욕구",
    short: "즐거움",
    strengths: "재미있는 활동에 깊이 몰입하고 호기심이 많으며 웃음과 활기로 분위기를 띄웁니다.",
    unmet: "반복되거나 지루한 활동에서 장난을 치고 다른 데로 관심을 돌리며 산만해질 수 있습니다.",
    approach: [
      "과제에 게임·퀴즈·몸으로 하는 활동 같은 재미 요소를 넣습니다.",
      "활동을 짧게 끊어 바꾸고, 새로운 자료로 호기심을 자극합니다.",
      "지루한 필수 과제는 끝난 뒤 할 수 있는 즐거운 활동을 먼저 보여 줍니다(먼저-다음).",
    ],
    praise: "재미와 호기심에 함께 반응하며 칭찬합니다. 예: \"와, 그 생각 재밌다!\"",
    phrases: ["\"이번엔 게임처럼 해 보자.\"", "\"궁금하면 해 봐.\"", "\"끝나면 ○○ 놀이를 할 거야.\""],
    caution: "지나치게 엄숙한 분위기와 긴 설명, 같은 활동의 반복은 장난과 이탈을 늘릴 수 있습니다.",
    byFunction: {
      escape: "과제를 피하려는 행동이라면, 과제를 짧게 나누고 게임 요소를 넣어 시작하기 쉽게 만듭니다(과제 수정하기).",
      attention: "관심을 얻으려는 행동이라면, 장난 대신 재미있게 주목받을 수 있는 역할(퀴즈 내기 등)을 줍니다.",
      sensory: "감각 행동이 이어진다면, 할 일이 없는 시간을 줄이고 즐겁게 몸을 쓰는 활동을 미리 넣습니다.",
      tangible: "원하는 것을 얻으려는 행동이라면, 선호 활동을 과제 뒤에 할 수 있다는 것을 '먼저-다음' 카드로 보여 줍니다.",
    },
    sources: ["needsCoaching", "erwin2003"],
  },
};

/**
 * 학생 등록 때 교사가 답하는 관찰 문항. 욕구마다 3개, 순서대로 저장한다. 순서를 바꾸면 저장된 답의 뜻이 달라진다.
 * 문항, 점수 기준(4점·7점), byFunction 의 전략 연결은 연수 내용을 바탕으로 이 앱이 만든 것이며 출처에 그대로 있지 않다.
 * 문제행동이 잦을수록 점수가 오르거나, 말·사회인지 능력이 점수를 가르지 않도록 '좋아하고 잘 참여하는 모습'만 묻는다.
 */
export const NEED_ITEMS: { need: NeedKey; text: string }[] = [
  { need: "survival", text: "늘 같은 순서·자리·일과일 때 편안해 보인다." },
  { need: "survival", text: "활동이 바뀌기 전에 미리 알려 주면 더 잘 따라온다." },
  { need: "survival", text: "새로운 장소나 활동에서 처음에는 지켜보다가 천천히 참여한다." },
  { need: "love", text: "어른이나 친구 곁으로 다가오거나, 함께하자고 몸짓·말로 청한다." },
  { need: "love", text: "칭찬, 눈맞춤, 하이파이브 같은 반응을 받으면 표정이 밝아진다." },
  { need: "love", text: "짝이나 모둠으로 함께할 때 혼자 할 때보다 더 오래 참여한다." },
  { need: "power", text: "자기가 해낸 것을 보여 주거나 확인받고 싶어 한다." },
  { need: "power", text: "도우미·나눠 주기처럼 역할을 맡으면 적극적으로 한다." },
  { need: "power", text: "이기거나 먼저 끝내는 활동에서 특히 힘을 낸다." },
  { need: "freedom", text: "고를 기회를 주면 표정·몸짓이 밝아지거나 더 잘 참여한다." },
  { need: "freedom", text: "자기 방식이나 속도로 하게 두면 끝까지 해내는 편이다." },
  { need: "freedom", text: "몸을 움직이거나 자리를 바꿀 수 있을 때 더 편안해 보인다." },
  { need: "fun", text: "놀이·게임·노래가 들어간 활동에 오래 몰입한다." },
  { need: "fun", text: "새로운 물건이나 활동에 먼저 손을 뻗거나 관심을 보인다." },
  { need: "fun", text: "잘 웃고, 장난스럽게 주고받는 상호작용을 즐긴다." },
];
export const NEED_ITEMS_HINT = "말 대신 몸짓·표정·그림카드로 보이는 반응도 포함해 답해 주세요. 문항과 점수 기준은 연수 내용을 바탕으로 이 앱이 만든 것이며 검사 도구가 아닙니다.";
/** 가장 높은 욕구로 보여 주는 최대 개수. 더 많이 동점이면 두드러진 욕구가 없는 것으로 본다. */
const NEED_TOP_MAX = 2;
export const NEED_ANSWERS = { 0: "거의 없음", 1: "가끔", 2: "자주", 3: "거의 항상" } as const;
export const NEED_ITEM_COUNT = NEED_ITEMS.length;
/** 욕구 하나의 최고점(문항 3개 × 3점) */
export const NEED_MAX = 9;

export type NeedLevel = "low" | "medium" | "high";
export const NEED_LEVELS: Record<NeedLevel, string> = { low: "낮음", medium: "보통", high: "높음" };

export interface NeedProfile {
  scores: Record<NeedKey, number>;
  levels: Record<NeedKey, NeedLevel>;
  /** 가장 높은 욕구. 같은 점수면 NEED_TOP_MAX 개까지 넣고, 두드러진 욕구가 없으면(모두 3점 이하이거나 3개 이상 동점) 빈 배열 */
  top: NeedKey[];
}

/** 답한 문항 수. 빈 값(null)은 아직 답하지 않은 문항이다. */
export const answeredCount = (answers: readonly (number | null)[] | null | undefined) => (answers ?? []).filter((a) => a != null).length;

const levelOf = (score: number): NeedLevel => (score >= 7 ? "high" : score >= 4 ? "medium" : "low");

/**
 * 관찰 문항 답(0~3, 15개)으로 욕구별 점수를 계산한다. 숫자는 AI 가 아니라 이 함수만 계산한다.
 * 아직 답하지 않은 문항(null)이 있으면 계산하지 않는다.
 */
export function needProfile(answers: readonly (number | null)[] | null | undefined): NeedProfile | null {
  if (!answers || answers.length !== NEED_ITEM_COUNT || answers.some((a) => a == null || !Number.isInteger(a) || a < 0 || a > 3)) return null;
  const scores = Object.fromEntries(NEED_KEYS.map((k) => [k, 0])) as Record<NeedKey, number>;
  NEED_ITEMS.forEach((item, i) => { scores[item.need] += answers[i]!; });
  const levels = Object.fromEntries(NEED_KEYS.map((k) => [k, levelOf(scores[k])])) as Record<NeedKey, NeedLevel>;
  const best = Math.max(...NEED_KEYS.map((k) => scores[k]));
  const tied = best >= 4 ? NEED_KEYS.filter((k) => scores[k] === best) : [];
  return { scores, levels, top: tied.length <= NEED_TOP_MAX ? tied : [] };
}

/** 학생 정보 카드에 쓰는 한 줄 요약 */
export function needSummary(profile: NeedProfile): string {
  if (profile.top.length) return `${profile.top.map((k) => NEEDS[k].label).join("·")}가 가장 높게 관찰되었습니다.`;
  const best = Math.max(...NEED_KEYS.map((k) => profile.scores[k]));
  return best >= 4
    ? "여러 욕구가 비슷하게 높게 관찰되어 가장 높은 욕구를 정하지 않았습니다. 관찰이 더 쌓이면 문항에 다시 답해 보세요."
    : "두드러지게 높은 욕구가 없습니다. 관찰이 더 쌓이면 문항에 다시 답해 보세요.";
}

/** 욕구 반영 지도가 어디서 왔는지 알리는 말. 편집 화면과 기록 상세가 같은 말을 쓴다. */
export function needGuidanceLabel(g: { personalized: boolean; edited?: boolean }, editedNow = false): string {
  if (editedNow || g.edited) return "교사가 고친 지도";
  return g.personalized ? "이 상황에 맞춘 지도" : "기본 안내 · 현재 상황에 맞는지 확인";
}

export const HEALTH_FIRST = "통증·수면·투약 같은 건강 상태를 먼저 확인합니다. 건강 문제를 확인하기 전에는 행동을 무시하지 않습니다.";

/**
 * AI 가 쓰지 못했을 때 서버가 만드는 욕구 반영 지도 문장. 지식 목록의 문구만 쓴다.
 * 기능에 맞춘 문구가 있으면 그것을 먼저 쓰고, 칭찬 방법을 붙인다.
 * 기능 판단을 보류했으면 맞출 기능이 없어 빈 문자열을 돌려준다. 건강 단서가 있으면 건강 확인을 맨 앞에 둔다.
 */
export function templateNeedGuidance(profile: NeedProfile, fn: FunctionKey, healthClue = false): string {
  if (fn === "unclear" || !profile.top.length) return "";
  const lines = profile.top.map((k) => {
    const n = NEEDS[k];
    return `[${n.short}] ${n.byFunction[fn] ?? n.approach[0]} ${n.praise}`;
  });
  return (healthClue || fn === "physical" ? [HEALTH_FIRST, ...lines] : lines).join("\n");
}
