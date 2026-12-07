/**
 * AI 전송·저장 전에 개인정보를 점검한다.
 * - blocked: 형식이 분명한 식별정보. 저장도 전송도 하지 않는다.
 * - nameSuspects: 이름으로 "의심되는" 낱말. 오탐·누락이 있으므로 교사에게 확인만 요청한다.
 */
const BLOCK_RULES: [string, RegExp][] = [
  ["주민등록번호", /(?<!\d)\d{6}[\s.-]*[1-8]\d{6}(?!\d)/],
  ["전화번호", /(?<!\d)0(?:1[016789]|2|[3-6]\d|70)[\s.)-]*\d{3,4}[\s.-]*\d{4}(?!\d)/],
  ["이메일", /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
];

const SURNAMES = "김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용";
const NAME_BEFORE_TITLE = new RegExp(`(?<![가-힣])([${SURNAMES}][가-힣]{2})(?=\\s*(?:학생|선생님|군|양|씨|어머니|아버지))`, "g");
const NAME_WITH_PARTICLE = new RegExp(`(?<![가-힣])([${SURNAMES}][가-힣]{2})(?=(?:이가|이는|이를|이의|이에게|이랑|이와)(?![가-힣]))`, "g");

// 문장에 흔히 나와 이름으로 잘못 잡히는 낱말
const NOT_NAMES = new Set(["선생님", "담임교", "실무사", "지원인", "보조인", "친구들", "고학년", "저학년", "중학교", "유치원", "특수반", "장애인", "남학생", "여학생", "전학생", "신입생", "재학생"]);

export interface PrivacyResult {
  blocked: string[];
  nameSuspects: string[];
}

export function checkPrivacy(...texts: (string | null | undefined)[]): PrivacyResult {
  const blocked = new Set<string>();
  const names = new Set<string>();
  for (const raw of texts) {
    if (!raw) continue;
    const text = raw.normalize("NFKC"); // 전각 숫자 우회 방지
    for (const [label, rule] of BLOCK_RULES) if (rule.test(text)) blocked.add(label);
    for (const rule of [NAME_BEFORE_TITLE, NAME_WITH_PARTICLE])
      for (const m of text.matchAll(rule)) if (!NOT_NAMES.has(m[1])) names.add(m[1]);
  }
  return { blocked: [...blocked], nameSuspects: [...names] };
}

/** 별칭조차 AI에 보낼 필요가 없으므로 '학생'으로 바꾼다. */
export function maskAlias(text: string, alias: string): string {
  return alias.trim() ? text.split(alias.trim()).join("학생") : text;
}
