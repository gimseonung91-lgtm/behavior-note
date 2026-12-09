import Link from "next/link";

const STEPS = [
  ["A 선행사건", "교사가 수학 학습지를 책상에 놓음", "border-ante bg-ante-soft", "text-ante"],
  ["B 행동", "큰 소리를 내며 손바닥으로 책상을 3회 침", "border-beh bg-beh-soft", "text-beh"],
  ["C 후속결과", "교사가 학습지를 치우자 행동이 멈춤", "border-cons bg-cons-soft", "text-cons"],
];

export default function Home() {
  return (
    <div className="py-4 sm:py-8">
      <h1 className="max-w-2xl text-3xl font-bold leading-snug sm:text-[42px]">짧게 적으면 ABC 관찰지가 됩니다</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">행동노트는 특수교사의 메모를 관찰 기록으로 정리하고, 행동의 기능 가설과 대체행동을 제안합니다. 쌓인 기록은 월별 보고서로 묶입니다.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Link href="/signup" className="btn-primary">회원가입</Link><Link href="/login" className="btn">로그인</Link><Link href="/library" className="btn">중재 자료실 보기</Link></div>

      <section aria-label="변환 예시" className="sheet mt-10">
        <p className="text-sm font-semibold text-muted">교사의 메모</p>
        <p className="mt-1 text-lg">“수학 학습지를 주자 소리를 지르며 책상을 세 번 쳤다. 학습지를 치우니 조용해졌다.”</p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          {STEPS.map(([name, text, box, tone]) => <div key={name} className={`rounded-md border-t-4 p-4 ${box}`}><dt className={`font-bold ${tone}`}>{name}</dt><dd className="mt-1">{text}</dd></div>)}
        </dl>
        <p className="mt-5"><span className="chip">기능 가설: 회피</span> 과제가 나타난 직후 시작되고 과제가 사라지자 멈췄습니다. 대체행동으로 ‘쉬고 싶어요’ 카드 건네기를 가르쳐 볼 수 있습니다.</p>
      </section>

      <section className="notice mt-6">
        <h2 className="font-bold">개인정보를 이렇게 다룹니다</h2>
        <p className="mt-1">이름을 적는 칸이 없고 별칭만 씁니다. 전화번호·주민등록번호·이메일 형식은 저장과 AI 전송을 막고, 등록한 별칭은 AI에 보내기 전에 ‘학생’이나 ‘또래’로 바꿉니다. 이름처럼 보이는 낱말은 확인을 요청하지만 모두 찾아내지는 못합니다. AI 정리나 재분석을 쓰면 적은 글, 배경사건, 수정한 ABC와 선택 전략, 학생의 장애영역·학교급·의사소통 방식, 최근 기록의 기능이 구글로 전송되고, 무료 서비스라 구글이 내용을 검토하거나 개선에 쓸 수 있습니다. <strong>이름 등 어떤 학생인지 알 수 있는 정보는 적지 마세요.</strong></p>
      </section>
    </div>
  );
}
