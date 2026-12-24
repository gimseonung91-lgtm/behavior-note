import { DISABILITIES, DISABILITY_KEYS, type DisabilityKey } from "../constants";
import type { SourceId } from "./sources";
import { DISABILITY_GUIDES, type StrategyId } from "./strategies";

/**
 * 장애가 함께 있는 학생의 지원을 네 겹으로 쌓는다. 32가지 경우(주장애 4 × 수반장애 조합 8)를 조합마다 따로 쓰지 않고 규칙으로 만든다.
 * 1) 주장애 지원: 주장애의 영역별 지원 전체(DISABILITY_GUIDES)
 * 2) 수반장애 조정점: 수반장애마다 주장애 지원을 바꾸는 핵심 조정 2가지(SECONDARY_ADJUSTMENTS)
 * 3) 함께 있을 때: 학생이 가진 장애 사이의 모든 쌍(최대 6쌍)의 지침(PAIR_GUIDES)
 * 4) 셋 이상일 때: 우선순위와 팀 운영 원칙(COMPLEX_GUIDE)
 * 장애가 함께 있는 학생을 직접 다룬 학교 중재 연구는 적다. 각 지침의 note 에 근거의 한계를 밝힌다.
 */

export type PairKey = `${DisabilityKey}+${DisabilityKey}`;

export interface LayerGuide {
  summary: string;
  tips: string[];
  sources: SourceId[];
  note?: string;
}
export interface PairGuide extends LayerGuide {
  /** 이 조합에서 기능에 맞으면 먼저 고려할 전략 */
  prefer: StrategyId[];
}

/** 수반장애일 때 주장애 지원에 더하는 조정점. 주장애일 때의 전체 지원보다 짧고 '바꾸는 법'만 쓴다. */
export const SECONDARY_ADJUSTMENTS: Record<DisabilityKey, LayerGuide> = {
  asd: {
    summary: "말 지시에 시각 자료를 더하고 예측 가능성을 높입니다.",
    tips: ["지시와 일과 변화는 그림·일과표로 미리 보여 줍니다.", "소리·빛 같은 감각 자극이 행동의 배경이 되는지 함께 살핍니다."],
    sources: DISABILITY_GUIDES.asd.sources,
  },
  id: {
    summary: "지시와 대체행동을 더 쉽고 짧게 바꿉니다.",
    tips: ["지시와 과제를 한 단계씩 줄이고 시범·실물을 함께 씁니다.", "대체행동과 점검표는 한 가지, 그림 한두 개 수준으로 단순하게 만듭니다."],
    sources: DISABILITY_GUIDES.id.sources,
  },
  ebd: {
    summary: "정서 상태를 먼저 살피고 안정된 관계를 바탕으로 지도합니다.",
    tips: ["흥분한 순간에는 지도보다 진정과 안전을 먼저 하고, 진정된 뒤 짧게 돌아봅니다.", "정서적 위기나 자·타해 위험 신호가 보이면 상담·전문기관과 바로 협력합니다."],
    sources: DISABILITY_GUIDES.ebd.sources,
  },
  adhd: {
    summary: "피드백을 더 자주·즉시 주고 움직일 틈을 넣습니다.",
    tips: ["잘한 순간 바로 짧게 알려 주고, 보상까지의 간격을 짧게 합니다.", "과제를 짧게 나눠 끝이 보이게 하고 중간에 움직일 시간을 넣습니다."],
    sources: DISABILITY_GUIDES.adhd.sources,
  },
};

/** 두 장애가 함께 있을 때의 지침. 키는 DISABILITY_KEYS 순서(asd, id, ebd, adhd)로 쓴다. */
export const PAIR_GUIDES: Record<string, PairGuide> = {
  "asd+id": {
    summary: "의사소통 방법과 과제 난이도를 함께 낮춰, 문제행동보다 쉬운 표현을 먼저 가르칩니다.",
    tips: [
      "대체 의사소통은 말보다 그림카드·AAC·몸짓처럼 더 쉬운 형태로 시작하고, 한 번에 한 가지만 가르칩니다.",
      "일과표와 '먼저-다음' 카드는 실물·사진 수준으로 단순하게 만들고 같은 순서로 반복합니다.",
      "예방(환경 조정), 대체행동 교수, 반응 방법을 한 계획으로 묶어 함께 적용합니다.",
      "해롭지 않은 상동행동은 줄이기보다 안전하게 할 수 있는 때와 곳을 정해 줍니다.",
    ],
    prefer: ["fct", "pecs", "predict", "curriculum", "matched"],
    sources: ["beqiraj2022", "heath2015", "guidebook"],
    note: "긍정적 행동지원 근거는 여러 진단이 섞인 특수교육 환경의 단일대상 연구가 대부분이며, 기능적 의사소통 훈련의 효과는 지적장애에서 자폐성장애보다 다소 작았습니다.",
  },
  "asd+ebd": {
    summary: "불안·정서 반응이 행동 앞에 있는지 살피고, 예고와 안전한 쉼으로 긴장을 낮춥니다.",
    tips: [
      "배경사건과 선행사건에서 불안 신호(낯선 일, 소음, 변화)를 찾아 미리 예고하고 줄입니다.",
      "감정 온도계나 '쉬고 싶어요' 카드로 긴장을 알리고 쉬는 방법을 가르칩니다.",
      "흥분했을 때는 말을 줄이고 진정을 먼저 돕고, 진정된 뒤 그림으로 돌아봅니다.",
      "불안이 크면 상담교사·전문기관의 인지행동 기반 지원과 연계하고 보호자도 함께 참여하게 합니다.",
    ],
    prefer: ["predict", "fct", "choice", "movement", "selfmanage"],
    sources: ["hillman2020", "guidebook", "wwcFba2016"],
    note: "불안 중재 근거는 불안이 함께 있는 자폐성장애 학생 연구로, 정서·행동장애로 선정된 학생을 직접 다루지 않았습니다. 지적장애가 없는 학생만 대상이었고 대부분 학교 밖 임상 환경이었으며, 보호자가 참여하거나 일대일일 때 효과가 더 컸습니다.",
  },
  "asd+adhd": {
    summary: "시각적 구조와 짧은 활동 단위를 함께 쓰고, 즉각적인 피드백과 움직일 틈을 줍니다.",
    tips: [
      "일과표와 함께 과제를 짧게 나눠 보여 주고, 활동 사이에 정해진 움직임 시간을 넣습니다.",
      "자기점검은 그림으로 된 한두 항목으로 시작하고, 짧은 간격으로 신호를 주며 바로 강화합니다.",
      "기다리는 시간을 줄이고, 기다려야 할 때는 끝나는 때를 눈에 보이게 합니다.",
      "보호자가 원하면 행동 변화 기록을 보호자와 나누어, 보호자가 의료진에게 전할 수 있게 합니다. 복용 여부를 캐묻지 않고, 약에 대한 판단은 의료진이 합니다.",
    ],
    prefer: ["predict", "movement", "selfmanage", "token", "choice"],
    sources: ["deDomenico2025", "gaastra2016", "guidebook"],
    note: "두 장애가 함께 있는 학생의 연구는 대부분 약물 연구이고 학교 중재 근거는 매우 적어, 각 장애의 교실 중재 근거를 함께 적용했습니다.",
  },
  "id+ebd": {
    summary: "학생에 맞춘 행동지원 계획을 바탕으로, 감정 조절을 쉽고 구체적으로 반복해 가르칩니다.",
    tips: [
      "기능평가로 행동의 기능을 확인하고 학생 한 사람에 맞춘 계획(학생 중심 계획)을 세웁니다.",
      "감정 이름과 진정 방법을 그림·역할극으로 짧게, 여러 번 연습합니다.",
      "위기 때는 안전을 먼저 하고, 진정된 뒤 한두 문장으로 짧게 돌아봅니다.",
      "행동이 갑자기 달라지면 지적장애 특성으로만 여기지 말고 건강·정서 상태 변화를 함께 확인합니다.",
    ],
    prefer: ["fct", "predict", "curriculum", "ncr"],
    sources: ["oregan2022", "beqiraj2022", "guidebook"],
    note: "근거 연구는 문제행동이 있는 지적장애 아동을 지역사회(가정·학교 밖 포함) 환경에서 본 것으로, 정서·행동장애로 선정된 학생을 직접 다루지 않았습니다. 연구 수가 적고 질이 고르지 않아 어떤 중재가 더 낫다고 결론 내리지 못했습니다.",
  },
  "id+adhd": {
    summary: "과제를 아주 작게 나누고, 보상과 피드백을 자주·즉시 줍니다.",
    tips: [
      "한 번에 한 지시만 하고, 과제는 1~2분 안에 끝낼 수 있는 크기로 나눕니다.",
      "토큰은 자주 주고 교환까지의 간격을 짧게 하며, 받은 토큰은 빼앗지 않습니다.",
      "자기점검을 쓴다면 그림 한 항목부터 교사와 함께 표시합니다.",
      "보호자가 원하면 행동 변화 기록을 보호자와 나누어, 보호자가 의료진에게 전할 수 있게 합니다. 복용 여부를 캐묻지 않고, 약에 대한 판단은 의료진이 합니다.",
    ],
    prefer: ["curriculum", "movement", "token", "fct"],
    sources: ["gaastra2016", "pbs2018", "cdcAdhd"],
    note: "지적장애와 ADHD가 함께 있는 학생을 다룬 학교 중재 연구는 찾지 못해, 각 영역의 근거를 함께 적용했습니다.",
  },
  "ebd+adhd": {
    summary: "분명한 목표와 즉각적인 피드백, 학교-가정이 함께 보는 기록으로 지시를 거부하거나 충동적으로 움직이는 행동을 줄이도록 돕습니다.",
    tips: [
      "일일 행동 기록표로 목표 2~3개를 수업마다 표시하고 가정과 공유합니다.",
      "기대 행동은 미리 짧게 알리고, 지킨 순간 바로 인정합니다.",
      "맞서는 상황에서는 힘겨루기 대신 받아들일 수 있는 선택지 두 개를 줍니다.",
      "진정된 뒤 자기점검으로 스스로 돌아보게 합니다.",
    ],
    prefer: ["drc", "token", "choice", "selfmanage", "movement"],
    sources: ["fabiano2010", "gaastra2016", "rasheed2012"],
    note: "근거는 ADHD 학생 연구(반항·품행 증상을 결과로 측정)로, 정서·행동장애로 선정된 학생을 직접 다루지 않았습니다. 일일 행동 기록표는 반항·품행 증상과 규칙 위반을 줄였지만 학업 성취 효과는 확인되지 않았습니다.",
  },
};

/** 장애가 셋 이상 함께 있을 때 더하는 원칙. 쌍별 지침이 많아질수록 무엇부터 할지 정하는 것이 중요해진다. */
export const COMPLEX_GUIDE: PairGuide = {
  summary: "지원 목표와 방법을 좁히고, 여러 사람이 한 계획을 함께 씁니다.",
  tips: [
    "행동이 여러 개라면 안전과 학습을 가장 크게 방해하는, 관찰·측정할 수 있는 행동 하나를 먼저 고릅니다. 안전·학습에 지장이 없는 장애 특성은 목표로 삼지 않습니다.",
    "그 행동의 기능부터 확인하고, 같은 결과를 얻는 가장 쉬운 대체행동 하나를 먼저 가르칩니다.",
    "지시·자료·대체행동은 어려움이 가장 큰 영역(이해 수준, 의사소통 방법)에 맞춰 한 가지 방식으로 통일합니다.",
    "담임·특수교사·보건교사·상담교사·보호자가 같은 계획을 공유하고, 필요하면 의료·치료 기관과 협력합니다.",
    "4~6주마다 기록을 함께 보고 계획을 다시 정합니다. 행동이 갑자기 늘면 건강·정서 상태부터 확인합니다.",
  ],
  prefer: ["fct", "predict", "curriculum", "observe"],
  sources: ["ospiTeaming", "beqiraj2022", "guidebook"],
  note: "셋 이상의 장애가 함께 있는 학생을 직접 다룬 학교 중재 연구는 찾지 못했습니다. 교육청 팀 운영 지침과 여러 진단이 섞인 연구, 각 장애의 근거를 묶어 앱이 정리한 원칙입니다.",
};

const order = (k: DisabilityKey) => DISABILITY_KEYS.indexOf(k);
export const pairKey = (a: DisabilityKey, b: DisabilityKey): PairKey => (order(a) <= order(b) ? `${a}+${b}` : `${b}+${a}`);

/** 수반장애 목록을 정리한다. 주장애와 같은 것, 겹친 것, 모르는 값을 빼고 정해진 순서로 둔다. */
export function normalizeCo(primary: DisabilityKey, co: readonly string[] | null | undefined): DisabilityKey[] {
  return DISABILITY_KEYS.filter((k) => k !== primary && (co ?? []).includes(k));
}

export interface SupportPlan {
  primary: DisabilityKey;
  co: DisabilityKey[];
  primaryGuide: LayerGuide;
  secondary: { key: DisabilityKey; guide: LayerGuide }[];
  pairs: { key: PairKey; a: DisabilityKey; b: DisabilityKey; guide: PairGuide }[];
  complex: PairGuide | null;
  /**
   * 기능에 맞으면 먼저 고려할 전략(최대 PREFER_MAX 개). 주장애가 든 쌍 → 복합 원칙 순으로 모은다.
   * 많이 모으면 '먼저'의 뜻이 사라지므로 주장애가 들지 않은 쌍은 넣지 않는다.
   */
  prefer: StrategyId[];
}
export const PREFER_MAX = 4;

const PAIR_ORDER = Object.keys(PAIR_GUIDES);

/** 주장애와 수반장애로 네 겹의 지원 계획을 만든다. */
export function supportPlan(primary: DisabilityKey, coRaw?: readonly string[] | null): SupportPlan {
  const co = normalizeCo(primary, coRaw);
  const all = [primary, ...co];
  const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => pairKey(a, b)))
    // 주장애가 든 쌍을 먼저 둔다. 그다음은 정해진 순서다.
    .sort((x, y) => Number(!x.split("+").includes(primary)) - Number(!y.split("+").includes(primary)) || PAIR_ORDER.indexOf(x) - PAIR_ORDER.indexOf(y))
    .map((key) => { const [a, b] = key.split("+") as [DisabilityKey, DisabilityKey]; return { key, a, b, guide: PAIR_GUIDES[key] }; });
  const complex = all.length >= 3 ? COMPLEX_GUIDE : null;
  const primaryPairs = pairs.filter((p) => p.a === primary || p.b === primary);
  const prefer = [...new Set([...primaryPairs.flatMap((p) => p.guide.prefer), ...(complex?.prefer ?? [])])].slice(0, PREFER_MAX);
  return {
    primary, co,
    primaryGuide: DISABILITY_GUIDES[primary],
    secondary: co.map((key) => ({ key, guide: SECONDARY_ADJUSTMENTS[key] })),
    pairs, complex, prefer,
  };
}

/** 화면에 쓰는 장애 표시. 예: "자폐성장애 (함께: 지적장애·ADHD)". 앞이 주 장애다. */
export function disabilityText(primary: DisabilityKey, co?: readonly string[] | null): string {
  const list = normalizeCo(primary, co);
  return list.length ? `${DISABILITIES[primary]} (함께: ${list.map((k) => DISABILITIES[k]).join("·")})` : DISABILITIES[primary];
}
export const pairTitle = (a: DisabilityKey, b: DisabilityKey) => `${DISABILITIES[a]} + ${DISABILITIES[b]}`;
