export const FUNCTIONS = {
  attention: { label: "관심 얻기", hint: "사람의 반응이나 관심을 얻으려는 행동" },
  escape: { label: "회피", hint: "과제·상황·사람에서 벗어나려는 행동" },
  tangible: { label: "원하는 것 얻기", hint: "물건·음식·활동을 얻으려는 행동" },
  sensory: { label: "감각·자동적 강화", hint: "사람의 반응과 관계없이 감각 자체가 유지하는 행동" },
  physical: { label: "신체적 불편", hint: "통증·피로·질병 등 몸의 불편과 관련된 행동" },
  unclear: { label: "판단 보류", hint: "지금 정보로는 기능을 추론하기 어려움" },
} as const;
export type FunctionKey = keyof typeof FUNCTIONS;
export const FUNCTION_KEYS = Object.keys(FUNCTIONS) as [FunctionKey, ...FunctionKey[]];

export const DISABILITIES = {
  asd: "자폐성장애",
  id: "지적장애",
  ebd: "정서·행동장애",
  adhd: "ADHD",
} as const;
export type DisabilityKey = keyof typeof DISABILITIES;
export const DISABILITY_KEYS = Object.keys(DISABILITIES) as [DisabilityKey, ...DisabilityKey[]];

export const SCHOOL_LEVELS = {
  kinder: "유치원",
  elementary: "초등학교",
  middle: "중학교",
  high: "고등학교",
} as const;
export const COMMUNICATIONS = {
  verbal: "문장으로 말함",
  limited: "낱말·짧은 구",
  aac: "그림·AAC 사용",
  nonverbal: "몸짓·표정 중심",
} as const;
export const CONFIDENCES = { low: "낮음", medium: "보통", high: "높음" } as const;
export type Confidence = keyof typeof CONFIDENCES;
export const INTENSITIES = { 1: "약함", 2: "보통", 3: "강함" } as const;

export const keysOf = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
