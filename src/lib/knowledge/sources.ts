/** 실제로 열어 확인한 자료만 넣는다. checked 는 어디까지 읽었는지를 뜻한다. */
export interface Source {
  citation: string;
  url?: string;
  checked: "원문" | "초록" | "요약 페이지";
  finding: string;
}

export const SOURCES = {
  guidebook: {
    citation: "부산대학교 교육발전연구소 (2017). 자폐성장애 특수학교(급) 가이드북 개발. 인천광역시교육청 용역 연구.",
    checked: "원문",
    finding: "행동기능설문지(QABF)의 다섯 기능(54~58쪽)과 기능별 예방·반응 전략(표 Ⅲ-37, 198~199쪽), PECS·EMT·자기관리 등 교수 방법을 제시한다.",
  },
  heath2015: {
    citation: "Heath, A. K., Ganz, J. B., et al. (2015). A meta-analytic review of functional communication training across mode of communication, age, and disability. Review Journal of Autism and Developmental Disorders, 2(2), 155–166.",
    url: "https://apps.asha.org/EvidenceMaps/Articles/ArticleSummary/076ba697-b5f4-494e-98a8-e48e74e31c61",
    checked: "요약 페이지",
    finding: "기능적 의사소통 훈련의 도전행동 감소 효과가 지적장애에서 중간 수준(IRD 0.64), 자폐성장애에서 큰 수준(IRD 0.79)이었다.",
  },
  tiger2008: {
    citation: "Tiger, J. H., Hanley, G. P., & Bruzek, J. (2008). Functional communication training: A review and practical guide. Behavior Analysis in Practice, 1(1), 16–23.",
    url: "https://doi.org/10.1007/BF03391716",
    checked: "초록",
    finding: "기능적 의사소통 훈련을 심한 문제행동에 대한 가장 일반적이고 효과적인 중재 가운데 하나로 정리한다.",
  },
  carr2009: {
    citation: "Carr, J. E., Severtson, J. M., & Lepper, T. L. (2009). Noncontingent reinforcement is an empirically supported treatment for problem behavior exhibited by individuals with developmental disabilities. Research in Developmental Disabilities, 30(1), 44–57.",
    url: "https://doi.org/10.1016/j.ridd.2008.03.002",
    checked: "초록",
    finding: "발달장애인의 문제행동에 대한 비유관 강화(고정시간 강화 + 소거 + 간격 늘리기)를 '잘 확립된' 중재로 분류했다.",
  },
  pbs2018: {
    citation: "교사의 긍정적 행동지원이 지적장애 고등학생의 수업 중 문제행동에 미치는 영향 (2018). 특수교육교과교육연구, 11(2), 23–42.",
    url: "https://scholar.kyobobook.co.kr/article/detail/4050026507434",
    checked: "초록",
    finding: "지적장애 고등학생 3명에게 선행사건 중재·대체행동 교수·후속결과 중재를 함께 적용해 문제행동 발생률이 줄고 유지되었다.",
  },
  rasheed2012: {
    citation: "Rasheed, S. A., Fore, C., Jones, A., & Smith, L. (2012). The use of a functional behavioral assessment-based self management intervention for students with emotional/behavioral disorders. JAASEP, Spring–Summer 2012.",
    url: "https://files.eric.ed.gov/fulltext/EJ1135720.pdf",
    checked: "원문",
    finding: "정서·행동장애 학생 2명에게 기능평가 기반 자기관리 중재를 적용해 문제행동이 줄었다고 보고했다(소수 사례 연구).",
  },
  wwcFba2016: {
    citation: "What Works Clearinghouse (2016). Functional Behavioral Assessment-based Interventions. 미국 교육부 중재 보고서 (ERIC ED572042).",
    url: "https://ies.ed.gov/ncee/wwc/InterventionReport/667",
    checked: "요약 페이지",
    finding: "정서장애가 있거나 위험이 있는 5~18세 39명이 참여한 단일대상 연구 17편을 검토해, 기능평가 기반 중재가 문제행동과 수업 참여에 '잠재적으로 긍정적'이라고 평가했다. 중재 내용은 학생마다 달랐고, 사회·정서 발달은 근거 기준에 미치지 못했다.",
  },
  sutherland2020: {
    citation: "Sutherland, K. S., Conroy, M. A., McLeod, B. D., Granger, K., Broda, M., & Kunemund, R. (2020). Preliminary study of the effects of BEST in CLASS–Elementary on outcomes of elementary students with problem behavior. Journal of Positive Behavior Interventions, 22(4), 220–233.",
    url: "https://eric.ed.gov/?id=ED608945",
    checked: "초록",
    finding: "정서·행동장애 위험이 있는 유치원~초등 3학년 학생 45명과 교사 26명의 무작위 통제 연구에서, 교사가 실행한 중재 뒤 교사가 보고한 문제행동이 줄고 교사와 학생의 친밀감이 높아졌다. 학업 성취와 전반적인 교실의 질에는 효과가 없었다(한 교육구의 예비 연구).",
  },
  gaastra2016: {
    citation: "Gaastra, G. F., Groen, Y., Tucha, L., & Tucha, O. (2016). The effects of classroom interventions on off-task and disruptive classroom behavior in children with symptoms of ADHD: A meta-analytic review. PLoS ONE, 11(2), e0148841.",
    url: "https://doi.org/10.1371/journal.pone.0148841",
    checked: "원문",
    finding: "교실 중재는 과제 이탈·방해 행동을 줄였다. 단일대상 연구에서는 자기조절 중재의 효과가 컸다. 다만 포함된 연구 대부분의 방법론적 질이 낮았다.",
  },
  cdcAdhd: {
    citation: "CDC. ADHD in the Classroom (2026년 10월 21일 검토판).",
    url: "https://www.cdc.gov/adhd/treatment/classroom.html",
    checked: "원문",
    finding: "보상 체계·일일 알림장, 잦은 긍정적 피드백, 휴식과 움직일 시간을 권한다. 조정(accommodation)의 종류별 효과 근거는 제한적이라고 밝힌다.",
  },
  rapp2017: {
    citation: "Rapp, J. T., Cook, J. L., McHugh, C., & Mann, K. R. (2017). Decreasing stereotypy using NCR and DRO with functionally matched stimulation. Behavior Modification, 41(1), 45–83.",
    url: "https://doi.org/10.1177/0145445516652370",
    checked: "초록",
    finding: "자폐성장애 아동 4명에게 비슷한 감각의 선호 자극을 제공했을 때 상동행동이 줄었다(소수 사례 연구).",
  },
  tereshko2023: {
    citation: "Tereshko, L., Weiss, M. J., Harper, J., & Ross, R. K. (2023). Impact of a training package to improve the effectiveness of descriptive assessment data. Behavior Analysis in Practice, 16(1), 232–250.",
    url: "https://doi.org/10.1007/s40617-022-00717-5",
    checked: "초록",
    finding: "ABC 서술 기록 같은 기술평가는 널리 쓰이지만 타당도가 일정하지 않으며, 기능분석이 더 유용하다는 비교 연구가 있다. 이 앱이 결과를 '가설'로만 표시하는 이유다.",
  },
  beqiraj2022: {
    citation: "Beqiraj, L., Denne, L. D., Hastings, R. P., & Paris, A. (2022). Positive behavioural support for children and young people with developmental disabilities in special education settings: A systematic review. Journal of Applied Research in Intellectual Disabilities, 35(3), 719–735.",
    url: "https://doi.org/10.1111/jar.12989",
    checked: "원문",
    finding: "특수교육 환경의 지적장애·자폐성장애(절반 이상이 여러 진단을 함께 가짐) 아동·청소년 대상 긍정적 행동지원 연구 30편 가운데 28편에서 문제행동이 줄었다. 대부분 단일대상 연구이고 무작위 통제 연구는 없었다.",
  },
  hillman2020: {
    citation: "Hillman, K., Dix, K., Ahmed, K., Lietz, P., Trevitt, J., O'Grady, E., Uljarević, M., Vivanti, G., & Hedley, D. (2020). Interventions for anxiety in mainstream school-aged children with autism spectrum disorder: A systematic review. Campbell Systematic Reviews, 16(2), e1086.",
    url: "https://doi.org/10.1002/cl2.1086",
    checked: "원문",
    finding: "불안이 함께 있는 자폐성장애 학생 931명(24편)에서 인지행동치료 중심 중재가 불안을 중간 이상 줄였고, 보호자가 참여하거나 일대일로 할 때 효과가 더 컸다. 지적장애가 없는 학생만 대상이었고 대부분 학교 밖 임상 환경이었다.",
  },
  deDomenico2025: {
    citation: "De Domenico, C., Alito, A., Leonardi, G., et al. (2025). Children and adolescents with co-occurring attention-deficit/hyperactivity disorder and autism spectrum disorder: A systematic review of multimodal interventions. Journal of Clinical Medicine, 14(11), 4000.",
    url: "https://doi.org/10.3390/jcm14114000",
    checked: "원문",
    finding: "ADHD와 자폐성장애가 함께 있는 아동 연구 32편 가운데 28편이 약물 연구였고, 비약물 중재는 4편뿐이었다. 자료가 적어 확정적인 결론을 내리기 어렵다고 밝혔다. 학교에서의 중재 근거는 매우 부족하다.",
  },
  oregan2022: {
    citation: "O'Regan, O., Doyle, Y., Murray, M., McCarthy, V. J. C., & Saab, M. M. (2022). Reducing challenging behaviours among children and adolescents with intellectual disabilities in community settings: A systematic review of interventions. International Journal of Developmental Disabilities, 70(1), 20–39.",
    url: "https://doi.org/10.1080/20473869.2022.2052416",
    checked: "원문",
    finding: "지적장애와 문제행동이 있는 아동·청소년 연구 11편을 검토해, 학생 중심 계획으로 개별화한 지원이 핵심이며 수준에 맞춘 인지행동 중재가 분노 조절과 규칙 지키기를 개선했다고 보고했다. 연구 수가 적고 질이 고르지 않아 어떤 중재가 더 낫다고 결론 내리지 못했다.",
  },
  fabiano2010: {
    citation: "Fabiano, G. A., Vujnovic, R. K., Pelham, W. E., et al. (2010). Enhancing the effectiveness of special education programming for children with attention deficit hyperactivity disorder using a daily report card. School Psychology Review, 39(2), 219–239.",
    url: "https://ies.ed.gov/ncee/wwc/study/71976",
    checked: "요약 페이지",
    finding: "특수교육을 받는 ADHD 초등학생 60명의 무작위 통제 연구에서 일일 행동 기록표가 반항·품행 문제 증상과 수업 규칙 위반을 유의하게 줄였다(What Works Clearinghouse 검토). 읽기·수학 성취에는 효과가 없었다.",
  },
  ospiTeaming: {
    citation: "Washington Office of Superintendent of Public Instruction. Teaming for Individual Behavioral Interventions. Positive Behavior Supports for Resilient & Inclusive Schools, Section 4.",
    url: "https://ospi.k12.wa.us/guides-and-manuals/positive-behavior-supports-resilient-inclusive-schools/section-4-effective-support-students-extensive-behavior-learning-needs/teaming-individual-behavioral-interventions",
    checked: "원문",
    finding: "팀이 관찰·측정 가능한 행동 하나를 먼저 고르고, 교직원 편의나 안전·학습을 방해하지 않는 장애 특성은 목표로 삼지 않도록 권한다. 기능평가에 근거한 행동지원 계획을 보호자와 함께 세우고, 약 4~6주 뒤 팀이 다시 검토하게 한다. 연구가 아닌 교육청 실무 지침이다.",
  },
  needsCoaching: {
    citation: "김현섭. 수업성찰·수업관찰·수업코칭·수업나눔 연수 강의안(천안 1~4). 수업디자인연구소.",
    checked: "원문",
    finding: "글래서의 다섯 기본 욕구(생존·사랑·힘·자유·즐거움)는 누구나 갖고 강도만 다르며, 같은 욕구가 긍정·부정 방향의 행동으로 나타난다고 설명한다. 욕구별 선호 언어와 칭찬 방식, 교사·학생 욕구의 충돌을 제시하고, 심리 도구는 참고용으로만 쓰라고 권한다. 연수 자료이며 검증된 검사 도구가 아니다.",
  },
  erwin2003: {
    citation: "Erwin, J. C. (2003). Giving students what they need. Educational Leadership, 61(1). ASCD.",
    url: "https://ascd.org/el/articles/giving-students-what-they-need",
    checked: "원문",
    finding: "선택이론의 다섯 욕구별 교실 실천(일관된 일과, 이름 불러 맞이하기와 협동학습, 학생 목소리와 다시 해 볼 기회, 자리·과제 선택, 복습 게임)을 제시한다. 실천 사례를 모은 글이며 효과를 검증한 연구는 아니다.",
  },
} satisfies Record<string, Source>;
export type SourceId = keyof typeof SOURCES;
