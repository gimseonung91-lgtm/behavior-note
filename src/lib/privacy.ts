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
// 흔한 이름 글자로만 된 세 글자 낱말은 "가·는·을" 같은 조사나 빈칸이 뒤따라도 의심한다.
const GIVEN = "강균대후가건겸경고광권규근기나남다담덕도동라람래려련령록루리린림명문미민백범병보봄빈상새서석선설섭성세소솔송수숙순슬승시식신아안애양언여연열영예오옥온완용우욱운웅원유윤율은의인일자재정종주준중지진찬창채천철춘충태하한해향혁현형혜호홍화환효훈휘희";
const LAST = [...GIVEN].filter((c) => !"가고도로리만라자다".includes(c)).join("");
const NAME_WITH_SHORT_PARTICLE = new RegExp(`(?<![가-힣])([${SURNAMES}][${GIVEN}][${LAST}])(?=(?:[가는를이은을의와과랑도]|에게|한테|하고)?(?![가-힣]))`, "g");
const SCHOOL = /(?<![가-힣])([가-힣]{2,10}(?:초등학교|중학교|고등학교|특수학교))/g;
const NAME_WITH_PARTICLE = new RegExp(`(?<![가-힣])([${SURNAMES}][가-힣]{2})(?=(?:이가|이는|이를|이의|이에게|이랑|이와)(?![가-힣]))`, "g");

// 문장에 흔히 나와 이름으로 잘못 잡히는 낱말
const NOT_NAMES = new Set(["선생님", "담임교", "실무사", "지원인", "보조인", "친구들", "고학년", "저학년", "중학교", "유치원", "특수반", "장애인", "남학생", "여학생", "전학생", "신입생", "재학생", "정수기", "지나서", "우선은", "전시회", "주인은", "전원은", "고민은", "오전은", "이전은", "주의해", "지시해", "유의해", "국공립", "정해서", "기다림", "지시나", "이후의", "이전의", "전후의", "기존의", "오전의", "주변의", "주위의"]);

const VERB_STEMS = new Set(["선호하", "정리하", "조용하", "이해하", "인사하", "안전하", "안정하", "지시하", "주의하", "연주하", "유지하", "유도하", "지원하", "이동하", "이용하", "연습하", "조절하", "진행하", "구분하"]); // "정리하는"
const MODIFIERS = new Set(["정해진", "어려운", "조용한", "지원한", "이동한", "이용한", "선호한", "정리한", "주어진"]); // "조용한 곳"

/** 이름처럼 보여도 평범한 말인지 뒤에 이어진 글자까지 보고 정한다. "조용한 곳"은 빼고 "조용한이 밀었다"는 남긴다. */
function isPlainWord(word: string, next: string): boolean {
  if (NOT_NAMES.has(word)) return true;
  if (VERB_STEMS.has(word)) return next === "는";
  if (MODIFIERS.has(word)) return !/[가-힣]/.test(next);
  // "구기기", "전후에", "이동할"처럼 이름에 쓰이지 않는 끝 글자. "노을"과 "가을"은 이름으로도 쓴다.
  return /(?:[를는에할]|기기|(?<![노가])을)$/.test(word);
}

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
    for (const rule of [NAME_BEFORE_TITLE, NAME_WITH_PARTICLE, NAME_WITH_SHORT_PARTICLE, SCHOOL])
      for (const m of text.matchAll(rule)) {
        if (!isPlainWord(m[1], text[m.index + m[1].length] ?? "")) names.add(m[1]);
      }
  }
  return { blocked: [...blocked], nameSuspects: [...names] };
}

const escapeRegex = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 전체 별칭과, "예시-구름"을 "구름"처럼 줄여 쓴 조각까지 찾는다. */
const aliasForms = (alias: string) => {
  const full = alias.normalize("NFKC").trim();
  const parts = full.split(/[\s_-]+/).filter((p) => p.length >= 2 && p !== "예시" && p !== "학생");
  return [...new Set([full, ...parts])].filter(Boolean);
};

/** 별칭조차 AI에 보낼 필요가 없으므로 본인은 '학생', 같은 교사의 다른 학생은 '또래'로 바꾼다. */
export function maskAliases(text: string, own: string, others: string[] = []): string {
  const forms = [...aliasForms(own).map((f) => [f, "학생"]), ...others.flatMap((o) => aliasForms(o).map((f) => [f, "또래"]))];
  forms.sort((a, b) => b[0].length - a[0].length);
  return forms.reduce((t, [form, to]) => {
    const pattern = form.split(/[\s_-]+/).map(escapeRegex).join(/[\s_-]*/.source);
    return t.replace(new RegExp(`(?<![가-힣A-Za-z0-9])${pattern}`, "gi"), to); // 낱말 중간은 바꾸지 않는다
  }, text.normalize("NFKC"));
}
