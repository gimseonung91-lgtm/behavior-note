import type { DisabilityKey, FunctionKey } from "../constants";
import type { SourceId } from "./sources";

export interface Strategy {
  title: string;
  kind: "예방" | "대체행동 교수" | "자기관리 교수" | "반응";
  functions: FunctionKey[];
  how: string;
  sources: SourceId[];
  /** 근거의 범위가 전략 설명보다 좁을 때 밝히는 말 */
  note?: string;
}

/**
 * AI 는 이 목록의 ID 만 고를 수 있다(문헌·전략 환각 방지).
 * 가이드북의 반응대가·타임아웃은 전문가 협의 없이 쓰기에 위험해 일부러 넣지 않았다.
 */
export const STRATEGIES = {
  fct: { title: "기능적 의사소통 훈련(FCT)", kind: "대체행동 교수", functions: ["attention", "escape", "tangible"], how: "문제행동과 같은 결과를 얻을 수 있는 쉬운 표현(말·손짓·그림카드) 하나를 정합니다. 처음에는 표현할 때마다 바로 들어주고, 익숙해지면 기다리는 시간을 조금씩 늘립니다.", sources: ["tiger2008", "heath2015"] },
  ncr: { title: "비유관 강화(미리 채워 주기)", kind: "예방", functions: ["attention", "escape", "tangible"], how: "문제행동과 관계없이 정해진 간격으로 관심·휴식·선호물을 먼저 제공합니다. 행동이 줄면 간격을 천천히 늘립니다.", sources: ["carr2009", "guidebook"], note: "검토된 연구 결과는 소거와 간격 늘리기를 함께 쓴 묶음 중재에 관한 것입니다. 이 앱은 소거를 따로 권하지 않습니다." },
  dra: { title: "대체행동 차별강화(DRA)", kind: "반응", functions: ["attention", "escape", "tangible"], how: "약속한 대체행동이 나오면 즉시, 크게 강화합니다. 문제행동에는 같은 강화가 돌아가지 않게 하되 안전은 항상 확보합니다.", sources: ["guidebook"] },
  seating: { title: "자리 재배치·또래 지원", kind: "예방", functions: ["attention"], how: "교사의 긍정적 관심이 쉽게 닿는 자리로 옮기고, 함께 활동할 또래를 정해 적절한 상호작용 기회를 늘립니다.", sources: ["guidebook"] },
  curriculum: { title: "과제 수정하기", kind: "예방", functions: ["escape"], how: "과제의 양·난이도·제시 방식을 조절하고, 쉬운 과제 사이에 어려운 과제를 섞어 성공 경험을 먼저 만듭니다.", sources: ["guidebook", "pbs2018"] },
  choice: { title: "선택 기회 주기", kind: "예방", functions: ["escape"], how: "과제 순서, 도구, 자리 가운데 하나를 학생이 고르게 합니다. 선택지는 모두 교사가 받아들일 수 있는 것으로 2~3개만 제시합니다.", sources: ["guidebook"] },
  predict: { title: "예측 가능성 높이기", kind: "예방", functions: ["escape", "tangible"], how: "시각적 일과표와 '먼저-다음' 카드로 할 일과 끝나는 때를 보여 주고, 활동이 바뀌기 전에 미리 예고합니다.", sources: ["guidebook"] },
  access: { title: "접근 가능성 높이기", kind: "예방", functions: ["tangible"], how: "선호물을 얻을 수 있는 시간과 방법을 눈에 보이게 정하고, 요청하면 얻을 수 있는 기회를 일과 안에 충분히 넣습니다.", sources: ["guidebook"] },
  pecs: { title: "그림교환(PECS)·AAC로 요구하기", kind: "대체행동 교수", functions: ["tangible", "escape", "attention", "physical"], how: "원하는 것을 나타내는 그림이나 AAC 단추를 건네거나 누르면 바로 들어줍니다. 손이 닿는 곳에 늘 두어야 합니다.", sources: ["guidebook"] },
  token: { title: "토큰·행동계약", kind: "반응", functions: ["tangible", "attention", "escape"], how: "목표행동과 보상을 학생과 함께 정하고, 해낼 때마다 토큰을 줍니다. 이미 받은 토큰은 빼앗지 않습니다.", sources: ["guidebook", "cdcAdhd"] },
  selfmanage: { title: "자기관리(자기점검)", kind: "자기관리 교수", functions: ["attention", "escape", "tangible"], how: "정해진 신호마다 '지금 하고 있나요?'를 스스로 표시하게 합니다. 처음에는 교사 표시와 맞춰 보고 정확한 기록을 강화합니다. 관심·휴식·도움을 요청하는 대체행동과 함께 가르칩니다.", sources: ["guidebook", "rasheed2012", "gaastra2016"] },
  matched: { title: "대체 감각 자극 제공하기", kind: "대체행동 교수", functions: ["sensory"], how: "행동이 주는 것과 비슷한 감각을 안전하게 얻는 물건·활동을 찾아 제공합니다. 해롭지 않은 상동행동은 꼭 줄여야 하는지부터 협의합니다.", sources: ["guidebook", "rapp2017"] },
  enrich: { title: "풍부한 환경 만들기", kind: "예방", functions: ["sensory"], how: "할 일이 없는 시간을 줄이고, 선호하는 활동을 손쉽게 시작할 수 있게 배치합니다.", sources: ["guidebook"] },
  movement: { title: "움직임·휴식 시간 넣기", kind: "예방", functions: ["escape", "sensory"], how: "집중이 무너지기 전에 짧은 휴식이나 몸을 움직이는 심부름을 일과에 미리 넣습니다.", sources: ["cdcAdhd"] },
  health: { title: "건강 상태 먼저 확인하기", kind: "예방", functions: ["physical", "unclear"], how: "통증·수면·배변·투약 변화를 보호자와 보건교사에게 확인하고, 의심되면 진료를 먼저 권합니다. 건강 문제를 확인하기 전에는 행동을 무시하지 않습니다.", sources: ["guidebook"] },
  painwords: { title: "'아파요' 표현 가르치기", kind: "대체행동 교수", functions: ["physical"], how: "아픈 곳을 가리키거나 그림카드·몸 그림으로 알리는 방법을 평소에 연습합니다.", sources: ["guidebook"] },
  drc: { title: "일일 행동 기록표(학교-가정 알림장)", kind: "반응", functions: ["attention", "escape", "tangible"], how: "지킬 목표 행동을 2~3개로 정해 수업마다 표시하고, 하루가 끝나면 학생과 함께 확인한 뒤 가정에 보냅니다. 목표에 이르면 약속한 보상을 주고, 지키지 못한 날도 꾸중보다 다음 목표를 함께 정합니다.", sources: ["fabiano2010", "cdcAdhd"], note: "근거는 ADHD 학생(반항·품행 문제가 함께 있는 학생 포함) 연구이며, 학업 성취 효과는 확인되지 않았습니다." },
  observe: { title: "더 관찰하고 가설 세우기", kind: "예방", functions: ["unclear"], how: "같은 행동을 다른 시간·장소에서 여러 번 기록하고, 행동기능설문지(QABF) 같은 간접평가와 함께 검토합니다.", sources: ["guidebook", "tereshko2023"] },
} satisfies Record<string, Strategy>;
export type StrategyId = keyof typeof STRATEGIES;

export const getStrategy = (id: string): Strategy | undefined =>
  Object.hasOwn(STRATEGIES, id) ? STRATEGIES[id as StrategyId] : undefined;

export const strategiesFor = (fn: FunctionKey): StrategyId[] =>
  (Object.keys(STRATEGIES) as StrategyId[]).filter((id) => (STRATEGIES[id].functions as FunctionKey[]).includes(fn));

/** 장애영역별 조정점: 공통 전략을 학생에게 맞추는 방법 */
export const DISABILITY_GUIDES: Record<DisabilityKey, { summary: string; tips: string[]; sources: SourceId[]; note?: string }> = {
  asd: {
    summary: "의사소통과 예측 가능성을 먼저 지원합니다.",
    tips: ["말보다 시각 자료(일과표, 그림카드)를 함께 제시합니다.", "의사소통 방식에 맞춰 PECS·AAC·강화된 환경중심 언어 중재(EMT)를 고려합니다.", "사회적 상황 이야기와 비디오 모델링으로 기대 행동을 구체적으로 보여 줍니다.", "해롭지 않은 상동행동은 무조건 없애려 하지 않습니다."],
    sources: ["guidebook", "heath2015", "rapp2017"],
  },
  id: {
    summary: "짧고 구체적인 지시와 반복 연습으로 쉬운 대체행동을 가르칩니다.",
    tips: ["한 번에 한 단계씩 지시하고 실물·시범을 함께 씁니다.", "대체행동은 문제행동보다 쉽고 빨라야 합니다. 처음에는 한 가지만 가르칩니다.", "여러 장소와 사람에게서 반복해 일반화를 돕습니다.", "선행사건 중재·대체행동 교수·후속결과 중재를 함께 적용합니다."],
    sources: ["pbs2018", "heath2015", "carr2009"],
  },
  ebd: {
    summary: "행동의 기능을 확인하고 자기관리와 안정된 관계를 함께 지원합니다.",
    tips: ["흥분한 순간에는 훈계보다 안전과 진정을 우선합니다.", "진정된 뒤 선행사건과 다른 선택을 함께 돌아봅니다.", "같은 행동이라도 기능평가 결과에 따라 학생마다 지원을 다르게 정하고, 자기점검표도 그 결과에 맞춥니다.", "정서적 위기나 자·타해 위험이 보이면 전문기관과 바로 협력합니다."],
    sources: ["wwcFba2016", "sutherland2020", "rasheed2012"],
    note: "기능평가 기반 지원의 근거는 참여 학생이 적은 단일대상 연구들이고, 자기점검 연구는 학생 2명의 사례입니다. 교사와 학생의 관계에 관한 연구는 정서·행동장애 위험이 있는 유치원~초등 3학년이 대상이어서 다른 학년에는 조심해서 적용합니다. 진정, 돌아보기, 위기 협력은 일반적인 안전 원칙으로 넣었습니다.",
  },
  adhd: {
    summary: "즉각적이고 잦은 긍정적 피드백과 자기조절을 지원합니다.",
    tips: ["기대 행동을 짧고 분명하게 알리고 잘한 순간 바로 피드백합니다.", "과제를 작게 나누고 중간 휴식과 움직일 시간을 넣습니다.", "자기점검과 일일 알림장을 함께 사용합니다.", "자료를 정리하고 시간을 계획하는 방법을 직접 가르칩니다."],
    sources: ["gaastra2016", "cdcAdhd"],
  },
};
