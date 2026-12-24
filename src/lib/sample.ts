import type { DisabilityKey, FunctionKey } from "./constants";
import type { StrategyId } from "./knowledge/strategies";

/** 모두 지어낸 사례다. 실제 학생을 바탕으로 하지 않았다. [며칠 전, 시:분(한국 시간)] 으로 시각을 만든다. */
interface SampleRecord {
  ago: number;
  time: string;
  place: string;
  raw: string;
  se?: string;
  a: string;
  b: string;
  c: string;
  n?: number;
  min?: number;
  level?: 1 | 2 | 3;
  fn: FunctionKey;
  why: string;
  alt: [string, string];
  /** 이 상황에서 대체행동을 스스로 쓴 횟수. 없으면 확인하지 않은 기록이다. */
  used?: number;
  st: StrategyId[];
}
export interface SampleStudent {
  alias: string;
  disability: DisabilityKey;
  /** 수반장애. 지어낸 예시다. */
  co_disabilities: DisabilityKey[];
  school_level: "elementary" | "middle" | "high";
  communication: "verbal" | "limited" | "aac";
  /** 욕구 관찰 문항의 답(knowledge/needs 의 NEED_ITEMS 순서). 지어낸 값이다. */
  needs_answers: number[] | null;
  traits: string;
  records: SampleRecord[];
}

const escapeAlt: [string, string] = ["'쉬고 싶어요' 카드를 교사에게 건네기", "카드를 건네면 2분 휴식을 바로 주고, 익숙해지면 과제 한 문제를 먼저 하게 합니다."];

export const SAMPLE_STUDENTS: SampleStudent[] = [
  {
    alias: "예시-구름", disability: "asd", co_disabilities: ["id"], school_level: "elementary", communication: "aac",
    // 생존·안정 높음
    needs_answers: [3, 3, 2, 1, 1, 0, 0, 1, 1, 1, 2, 1, 2, 1, 1],
    traits: "기차 그림을 좋아하고 일과표를 자주 확인한다. 큰 소리와 갑작스러운 변경을 힘들어한다.",
    records: [
      { ago: 1, time: "10:20", place: "교실", raw: "수학 학습지를 주자 소리를 지르며 책상을 쳤다. 그러다 '쉬고 싶어요' 카드를 두 번 건넸다. 학습지를 치우니 조용해졌다.", a: "교사가 수학 학습지를 책상에 놓음", b: "큰 소리를 내며 손바닥으로 책상을 3회 침", c: "교사가 학습지를 치우자 행동이 멈춤", n: 3, min: 2, level: 2, fn: "escape", why: "과제 제시 직후 행동이 나타나고 과제가 사라지자 멈췄으므로 과제 회피 기능일 가능성이 있습니다.", alt: escapeAlt, used: 2, st: ["fct", "choice", "predict"] },
      { ago: 5, time: "10:35", place: "교실", raw: "쓰기 활동을 시작하자 공책을 밀어냈다. '쉬고 싶어요' 카드를 한 번 건네서 쉬게 하니 자리에 앉았다.", se: "전날 잠을 적게 잤다고 보호자가 알림", a: "쓰기 활동 시작을 안내함", b: "공책을 책상 밖으로 2회 밀어냄", c: "교사가 쉬는 자리로 안내함", n: 2, min: 3, level: 1, fn: "escape", why: "쓰기 과제 뒤에 나타나고 휴식이 뒤따랐습니다. 수면 부족이 과제의 부담을 높였을 수 있습니다.", alt: escapeAlt, used: 1, st: ["curriculum", "fct"] },
      { ago: 12, time: "12:20", place: "급식실", raw: "급식실에서 귀를 막고 몸을 앞뒤로 흔들었다. 주변에서 반응하지 않아도 계속했다.", a: "급식실이 붐비고 소리가 커짐", b: "두 손으로 귀를 막고 몸을 앞뒤로 흔듦", c: "주변 반응이 없었고 행동이 계속됨", min: 6, level: 1, fn: "sensory", why: "주변 반응과 관계없이 이어져 감각 조절 기능일 가능성이 있습니다. 소음을 피하려는 회피 기능도 함께 확인합니다.", alt: ["소음 차단 헤드폰을 스스로 쓰기", "급식실에 가기 전에 헤드폰을 고르게 합니다."], st: ["matched", "enrich"] },
      { ago: 33, time: "10:10", place: "교실", raw: "읽기 과제를 주자 책상을 여러 번 쳤다. 과제를 줄여 주었다. 카드는 쓰지 않았다.", a: "읽기 과제를 제시함", b: "손바닥으로 책상을 6회 침", c: "교사가 과제의 양을 줄임", n: 6, min: 4, level: 2, fn: "escape", why: "과제 제시 뒤에 나타나고 과제가 줄어들어 회피 기능일 가능성이 있습니다.", alt: escapeAlt, used: 0, st: ["curriculum", "choice"] },
    ],
  },
  {
    alias: "예시-바다", disability: "id", co_disabilities: [], school_level: "middle", communication: "limited",
    // 사랑·소속 높음
    needs_answers: [1, 1, 0, 3, 3, 2, 1, 2, 0, 1, 0, 1, 2, 1, 1],
    traits: "교사 곁에 있는 것을 좋아하고 칭찬을 받으면 오래 웃는다. 혼자 하는 과제는 금방 멈춘다.",
    records: [
      { ago: 2, time: "14:10", place: "특수학급", raw: "또래가 쓰던 태블릿을 잡아당겼다. 태블릿을 받자 멈췄다.", a: "또래가 태블릿을 사용하고 있음", b: "또래 손에서 태블릿을 2회 잡아당김", c: "또래가 태블릿을 건네줌", n: 2, min: 1, level: 2, fn: "tangible", why: "선호물이 보이는 상황에서 나타나고 선호물을 얻자 멈춰 물건 얻기 기능일 가능성이 있습니다.", alt: ["'나도 할래' 말하거나 차례 카드 건네기", "처음에는 짧은 시간이라도 바로 쓰게 하고 차례판을 함께 봅니다."], st: ["fct", "access", "predict"] },
      { ago: 8, time: "11:30", place: "특수학급", raw: "교사가 다른 학생을 돕는 동안 연필을 바닥에 떨어뜨렸다. 교사가 다가가 말을 걸자 웃었다.", a: "교사가 다른 학생을 개별 지도함", b: "연필을 바닥에 4회 떨어뜨림", c: "교사가 다가가 말을 검", n: 4, min: 5, level: 1, fn: "attention", why: "교사의 관심이 다른 곳에 있을 때 나타나고 관심이 뒤따라 관심 얻기 기능일 가능성이 있습니다.", alt: ["손을 들고 '선생님'이라고 부르기", "부르면 바로 눈을 맞추고 대답합니다."], st: ["fct", "ncr", "seating"] },
    ],
  },
  {
    alias: "예시-번개", disability: "adhd", co_disabilities: ["ebd"], school_level: "elementary", communication: "verbal",
    // 즐거움 높음, 자유 보통
    needs_answers: [0, 0, 0, 1, 1, 1, 2, 2, 1, 2, 2, 2, 3, 3, 3],
    traits: "퀴즈와 몸으로 하는 활동에 잘 참여한다. 설명이 길어지면 자리를 뜬다.",
    records: [
      { ago: 3, time: "13:40", place: "통합학급", raw: "모둠 활동 설명이 길어지자 자리에서 일어나 교실을 돌아다녔다. 심부름을 시키니 다녀와서 앉았다.", a: "10분 넘게 설명을 들음", b: "자리에서 일어나 교실 안을 3회 돌아다님", c: "교사가 심부름을 부탁해 활동에서 벗어남", n: 3, min: 4, level: 1, fn: "escape", why: "긴 설명 뒤에 나타나고 활동에서 벗어나는 결과가 있어 회피 기능일 가능성이 있습니다. 움직임 자체가 유지할 가능성도 확인합니다.", alt: ["'잠깐 움직여도 될까요?' 신호 카드 들기", "신호를 보내면 정해 둔 1분 움직임을 허용합니다."], st: ["movement", "selfmanage", "curriculum"] },
    ],
  },
];
