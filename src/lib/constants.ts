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

/**
 * 교사가 적지 않아 AI 가 추론해 채울 수 있는 칸. question 은 교사에게 확인을 받는 말이다.
 * 횟수·강도는 늘 값이 있어 넣지 않는다.
 */
export const INFERABLE = {
  setting_event: { label: "배경사건", question: "행동 전에 이런 일이 있었나요?" },
  antecedent: { label: "A 선행사건", question: "행동 직전에 이런 일이 있었나요?" },
  behavior: { label: "B 행동", question: "학생이 이렇게 행동한 게 맞나요?" },
  consequence: { label: "C 후속결과", question: "이런 결과로 이어진 게 맞나요?" },
  place: { label: "장소", question: "이 장소에서 일어난 게 맞나요?" },
  duration_min: { label: "지속 시간", question: "행동이 이 정도 이어진 게 맞나요?" },
} as const;
export type InferableKey = keyof typeof INFERABLE;
export const INFERABLE_KEYS = Object.keys(INFERABLE) as [InferableKey, ...InferableKey[]];
export const INFERRED_NOTE = "내용이 입력되지 않아 추론했습니다.";

export const keysOf =<T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
