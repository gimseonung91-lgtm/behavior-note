// @vitest-environment jsdom
/** 실제 화면을 열어 누르고, 요청은 실제 API 함수와 메모리 속 DB 로 처리한다. */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "@/app/(app)/account/page";
import AdminPage from "@/app/(app)/admin/page";
import RecordPage from "@/app/(app)/records/[id]/page";
import NewRecordPage from "@/app/(app)/records/new/page";
import RecordsPage from "@/app/(app)/records/page";
import ReportsPage from "@/app/(app)/reports/page";
import StudentsPage from "@/app/(app)/students/page";
import LibraryPage from "@/app/(public)/library/page";
import LoginPage from "@/app/(public)/login/page";
import SignupPage from "@/app/(public)/signup/page";
import Home from "@/app/page";
import { Nav } from "@/components/nav";
import { SelectionProvider } from "@/lib/selection";
import { DEFAULT_REPLACEMENTS } from "@/lib/analysis";
import { monthRange, toKst } from "@/lib/time";
import { appFetch, call, jar, newLogin, PASSWORD, signIn, signUp, switchBrowser } from "./app";

const nav = vi.hoisted(() => ({ path: "/", params: {} as Record<string, string>, query: "", push: vi.fn(), replace: vi.fn(), reopen: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useParams: () => nav.params,
  useSearchParams: () => new URLSearchParams(nav.query),
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
}));
vi.mock("@/lib/client", async (original) => ({ ...(await original<typeof import("@/lib/client")>()), reopen: nav.reopen }));

const user = userEvent.setup();
const click = async (name: string | RegExp) => user.click(await screen.findByRole("button", { name }));
const fill = async (label: string | RegExp, value: string) => fireEvent.change(await screen.findByLabelText(label, { selector: "input, textarea" }), { target: { value } });
const valuesOf = (label: string) => screen.queryAllByLabelText<HTMLTextAreaElement>(label).map((x) => x.value);

beforeEach(() => {
  Object.assign(nav, { path: "/", params: {}, query: "" });
  vi.stubGlobal("fetch", vi.fn(appFetch));
  vi.stubGlobal("BroadcastChannel", undefined); // 서버 코드가 가짜 브라우저 안에서 돌아, Supabase 가 탭끼리 로그인을 나누려는 것을 막는다.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(window, "print").mockImplementation(() => {});
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.clearAllMocks(); });

const month = toKst(new Date()).month;
const addStudent = async (alias = "초록이") => (await call("POST", "/api/students", { alias, disability: "id", school_level: "middle", communication: "limited" })).data.student.id as string;
const addRecord = async (student_id: string, analysis = {}, occurred_at = monthRange(month).from) => (await call("POST", "/api/records", {
  record: { student_id, occurred_at, place: "교실", raw_text: "처음 적은 글입니다", setting_event: "늦게 잠", antecedent: "학습지를 줌", behavior: "공책을 덮음", consequence: "학습지를 치움", frequency: 2, duration_min: 3, intensity: 3 },
  analysis: { source: "manual", ai_draft: null, function: "escape", confidence: "low", rationale: "과제 뒤에 나타남", replacement_behaviors: [{ behavior: "직접 쓴 행동", how: "직접 쓴 방법", used: 1 }], strategy_ids: ["fct"], needs_check: ["난이도 확인"], teacher_note: "메모", ...analysis },
})).data.id as string;

describe("기록하기", () => {
  it("직접 작성으로 넘어가도 입력한 배경사건을 유지한다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/^배경사건/, "전날 잠을 설쳤다");
    await fill(/무슨 일이 있었나요/, "받아쓰기 시작 안내 후 공책을 덮었다");
    await click("직접 작성하기");
    expect((screen.getByLabelText(/^배경사건/) as HTMLTextAreaElement).value).toBe("전날 잠을 설쳤다");
  });
  it("기록 전 배경사건을 입력해 분석 요청에 포함한다", async () => {
    await signUp();
    await addStudent();
    const requests: Record<string, unknown>[] = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("/api/analyze")) requests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return realFetch(input, init);
    });
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기 시작 안내 후 공책을 덮고 책상 밑으로 들어갔다");
    await fill(/^배경사건/, "전날 잠을 설쳤다");
    await click("AI로 ABC 정리하기");
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({ context: { setting_event: "전날 잠을 설쳤다" } });
  });
  it("별도 입력 없이도 서술에서 찾은 배경사건을 ABC 관찰지에 채운다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "전날 잠을 설쳤다. 받아쓰기 시작 안내 뒤 공책을 덮었다.");
    await click("AI로 ABC 정리하기");
    await waitFor(() => expect((screen.getByLabelText(/^배경사건/) as HTMLTextAreaElement).value).toBe("전날 잠을 설쳤다"));
  });
  it("AI 초안에서 기능을 바꿔도 직접 쓴 대체행동이 남고, 저장한 내용에도 들어간다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "초록이 받아쓰기를 하자 책상 밑으로 들어갔다");
    await click("AI로 ABC 정리하기");
    await screen.findByText("저장하기 전에 확인해 보세요");
    expect((screen.getByLabelText("지속 시간(분)") as HTMLInputElement).value).toBe("5");
    expect((screen.getByLabelText("강도") as HTMLSelectElement).value).toBe("1");
    expect(valuesOf("가르칠 행동")).toEqual(["'도와주세요' 카드 건네기"]);
    await click("대체행동 추가");
    fireEvent.change(screen.getAllByLabelText("가르칠 행동")[1], { target: { value: "직접 쓴 행동" } });
    await user.selectOptions(screen.getByLabelText("추정되는 기능"), "attention");

    expect(valuesOf("가르칠 행동")).toEqual([DEFAULT_REPLACEMENTS.attention[0].behavior, "직접 쓴 행동"]);
    expect(screen.getByText(/지우지 않고 남겨 두었습니다/)).toBeTruthy();
    await click("확인하고 저장");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    const saved = (await call("GET", `/api${nav.push.mock.calls[0][0]}`)).data.record;
    expect(saved.function).toBe("attention");
    expect(saved.replacement_behaviors.map((x: { behavior: string }) => x.behavior)).toContain("직접 쓴 행동");
    expect(saved.ai_draft.function).toBe("escape");
  });
  it("손대지 않은 초안만 있으면 새 기능의 기본 문구로 바꾸고 안내를 띄우지 않는다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "초록이 받아쓰기를 하자 책상 밑으로 들어갔다");
    await click("AI로 ABC 정리하기");
    await user.selectOptions(await screen.findByLabelText("추정되는 기능"), "tangible");
    expect(valuesOf("가르칠 행동")).toEqual([DEFAULT_REPLACEMENTS.tangible[0].behavior]);
    expect(screen.queryByText(/지우지 않고 남겨 두었습니다/)).toBeNull();
    await click("이 대체행동 빼기");
    expect(valuesOf("가르칠 행동")).toEqual([]);
  });
  it("배경사건과 ABC를 고친 뒤 추가 전략도 다시 분석하고 조언을 저장한다", async () => {
    await signUp();
    const sid = await addStudent();
    const id = await addRecord(sid);
    nav.params = { id };
    const requests: Record<string, unknown>[] = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("/api/analyze")) requests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return realFetch(input, init);
    });
    render(<RecordPage />);
    await click("수정");
    await fill(/^배경사건/, "전날 잠을 설쳤고 아침 일과가 바뀜");
    await fill(/^A 선행사건/, "받아쓰기 시작을 안내함");
    const checks = screen.getAllByRole<HTMLInputElement>("checkbox");
    await user.click(checks[1]);
    await click("수정 후 다시 분석하기");
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({ context: { setting_event: "전날 잠을 설쳤고 아침 일과가 바뀜", antecedent: "받아쓰기 시작을 안내함", strategy_ids: expect.arrayContaining(["ncr"]) } });
    await waitFor(() => expect((screen.getByLabelText("지속 시간(분)") as HTMLInputElement).value).toBe("5"));
    await waitFor(() => expect(screen.getAllByText("이 상황에서의 적용").length).toBeGreaterThan(0));
    await click("확인하고 저장");
    await waitFor(() => expect(screen.queryByRole("button", { name: "수정 후 다시 분석하기" })).toBeNull());
    const saved = (await call("GET", `/api/records/${id}`)).data.record;
    expect(saved.strategy_recommendations).toEqual(expect.arrayContaining([expect.objectContaining({ strategy_id: "ncr", recommendation: expect.any(String), personalized: true })]));
    expect(saved.teacher_note).toBe("메모");
    await waitFor(() => expect(screen.getAllByText("이 상황에서의 적용").length).toBeGreaterThan(0));
  });
  it("다시 분석하지 않고 저장하면 ABC를 고친 기록에는 예전 조언을 남기지 않고, 전략만 뺀 기록에는 남은 전략의 조언을 지킨다", async () => {
    await signUp();
    const sid = await addStudent();
    const advice = ["fct", "choice"].map((strategy_id) => ({ strategy_id, recommendation: `${strategy_id} 조언`, personalized: true }));
    const id = await addRecord(sid, { strategy_ids: ["fct", "choice"], strategy_recommendations: advice });
    const saved = async () => (await call("GET", `/api/records/${id}`)).data.record;
    nav.params = { id };
    render(<RecordPage />);
    await click("수정");
    await user.click(screen.getByText("choice 조언").closest("label")!.querySelector("input")!);
    expect(screen.getByText("fct 조언")).toBeTruthy();
    await click("확인하고 저장");
    await waitFor(async () => expect((await saved()).strategy_recommendations).toEqual([advice[0]]));
    await click("수정");
    await fill(/^A 선행사건/, "친구가 큰 소리로 노래를 부름");
    expect(screen.getByText(/이전 전략 조언은 저장되지 않습니다/)).toBeTruthy();
    await click("확인하고 저장");
    await waitFor(async () => expect((await saved()).strategy_recommendations).toEqual([]));
  });
  it("AI 재분석이 실패해도 교사가 수정한 맥락을 보존한다", async () => {
    await signUp();
    const id = await addRecord(await addStudent());
    nav.params = { id };
    render(<RecordPage />);
    await click("수정");
    await fill(/^배경사건/, "아침에 교실이 바뀌었다");
    vi.stubEnv("GEMINI_API_KEY", "");
    await click("수정 후 다시 분석하기");
    expect((await screen.findByRole("alert")).textContent).toContain("AI");
    expect((screen.getByLabelText(/^배경사건/) as HTMLTextAreaElement).value).toBe("아침에 교실이 바뀌었다");
    expect(screen.getByRole("button", { name: "수정 후 다시 분석하기" })).toBeTruthy();
  });
  it("AI 를 쓸 수 없으면 적은 글을 둔 채 직접 작성으로 넘어가 저장할 수 있다", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    await signUp();
    const sid = await addStudent();
    nav.query = `student=${sid}`;
    render(<NewRecordPage />);
    await click("예시 문장 넣기");
    await click("AI로 ABC 정리하기");
    expect((await screen.findByRole("alert")).textContent).toContain("직접 작성");
    expect(screen.getByText(/받아쓰기를 시작하자/)).toBeTruthy();
    await fill("발생 일시 *", `${month}-01T00:00`);
    await fill("장소", "교실");
    await fill(/^배경사건/, "배가 아프다고 함");
    expect(screen.getByText("건강 상태를 먼저 확인하세요.")).toBeTruthy();
    await fill(/^A 선행사건/, "받아쓰기를 시작함");
    await fill(/^B 행동/, "공책을 덮음");
    await fill(/^C 후속결과/, "받아쓰기가 끝남");
    await fill("횟수", "3");
    await fill("지속 시간(분)", "");
    await user.selectOptions(screen.getByLabelText("강도"), "3");
    expect(screen.getByText("안전을 먼저 확인하세요.")).toBeTruthy();
    const strategy = screen.getAllByRole<HTMLInputElement>("checkbox")[0];
    const was = strategy.checked;
    await user.click(strategy);
    expect(strategy.checked).toBe(!was);
    await user.click(strategy);
    await click("확인하고 저장");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    expect((await call("GET", "/api/records")).data.records[0]).toMatchObject({ frequency: 3, duration_min: null, intensity: 3, source: "manual" });
  });
  it("전화번호가 있으면 저장하지 않고 이유를 보여 주며, 취소하면 글 쓰는 화면으로 돌아간다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await click("직접 작성하기");
    await fill(/^A 선행사건/, "보호자 010-1234-5678 에게 전화함");
    await fill(/^B 행동/, "울음");
    await fill(/^C 후속결과/, "진정함");
    await click("확인하고 저장");
    expect((await screen.findByRole("alert")).textContent).toContain("전화번호");
    expect(nav.push).not.toHaveBeenCalled();
    await click("취소");
    expect(screen.getByLabelText(/무슨 일이 있었나요/)).toBeTruthy();
  });
  it("학생이 없으면 먼저 등록하라고 안내한다", async () => {
    await signUp();
    render(<NewRecordPage />);
    expect(await screen.findByText("먼저 학생을 등록해 주세요.")).toBeTruthy();
  });
});

describe("기록 목록과 상세", () => {
  it("없는 학생을 가리키는 목록 주소는 전체 학생 기록으로 복구한다", async () => {
    await signUp();
    await addRecord(await addStudent());
    nav.query = `student=00000000-0000-4000-8000-0000000000ff&month=${month}`;
    render(<SelectionProvider><RecordsPage /></SelectionProvider>);
    expect(await screen.findByText("공책을 덮음")).toBeTruthy();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(`/records?month=${month}`));
  });
  it("과거 달 기록에서 해당 학생의 발생월 보고서로 이동할 수 있다", async () => {
    await signUp();
    const sid = await addStudent();
    const id = await addRecord(sid, {}, "2020-01-14T15:00:00Z");
    nav.params = { id };
    nav.path = `/records/${id}`;
    render(<SelectionProvider><Nav /><RecordPage /></SelectionProvider>);
    const link = await screen.findByRole("link", { name: "이 기록의 월별보고서 보기" });
    expect(link.getAttribute("href")).toBe(`/reports?student=${sid}&month=2020-01`);
    await waitFor(() => expect(screen.getByRole("link", { name: "월별 보고서" }).getAttribute("href")).toBe(`/reports?student=${sid}&month=2020-01`));
    nav.query = `student=${sid}&month=2020-01`;
    cleanup();
    render(<SelectionProvider><ReportsPage /></SelectionProvider>);
    await waitFor(() => expect(screen.getAllByText("1건").length).toBeGreaterThan(0));
  });
  it("목록에서 학생과 달로 거른다", async () => {
    await signUp();
    const sid = await addStudent();
    await addRecord(sid);
    const { unmount } = render(<RecordsPage />);
    expect(await screen.findByText("공책을 덮음")).toBeTruthy();
    await user.selectOptions(await screen.findByLabelText("학생"), sid);
    expect(nav.replace).toHaveBeenLastCalledWith(`/records?student=${sid}`);
    await fill("달", "2020-01");
    expect(nav.replace).toHaveBeenLastCalledWith("/records?month=2020-01");
    unmount();
    nav.query = "month=2020-01";
    render(<RecordsPage />);
    expect(await screen.findByText("조건에 맞는 기록이 없습니다.")).toBeTruthy();
  });
  it("상세 화면에서 수정하면 바뀐 내용이 보이고, 삭제하면 목록으로 간다", async () => {
    await signUp();
    const sid = await addStudent();
    const id = await addRecord(sid);
    nav.params = { id };
    render(<RecordPage />);
    expect(await screen.findByText("이 상황에서 스스로 쓴 횟수 1회")).toBeTruthy();
    for (const text of ["안전을 먼저 확인하세요.", "건강 상태를 먼저 확인하세요.", "과제 뒤에 나타남", "난이도 확인", "처음 적은 글입니다"]) expect(screen.getByText(text)).toBeTruthy();
    await click("인쇄");
    expect(window.print).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "수정" }).disabled).toBe(false));
    await click("수정");
    await fill("이 상황에서 스스로 쓴 횟수(선택)", "0");
    await fill("가르치는 방법", "고친 방법");
    await click("확인하고 저장");
    expect(await screen.findByText("이 상황에서 스스로 쓴 횟수 0회")).toBeTruthy();
    expect(screen.getByText("고친 방법")).toBeTruthy();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("삭제");
    expect(nav.push).not.toHaveBeenCalled();
    await click("삭제");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith(`/records?student=${sid}&month=${month}`));
    expect((await call("GET", `/api/records/${id}`)).status).toBe(404);
  });
  it("없는 기록은 이유와 다시 시도 버튼을 보여 준다", async () => {
    await signUp();
    nav.params = { id: "00000000-0000-4000-8000-0000000000ff" };
    render(<RecordPage />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    await click("다시 시도");
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});

describe("월별 보고서", () => {
  it("빈 달의 전체 기록 보기에서 월 조건을 해제해 과거 기록을 보여 준다", async () => {
    await signUp();
    const sid = await addStudent();
    await addRecord(sid, {}, "2020-01-14T15:00:00Z");
    nav.query = `student=${sid}&month=${month}`;
    const view = render(<SelectionProvider><ReportsPage /></SelectionProvider>);
    const link = await screen.findByRole("link", { name: "전체 기록 보기" });
    expect(link.getAttribute("href")).toBe(`/records?student=${sid}&month=`);
    nav.query = `student=${sid}&month=`;
    view.rerender(<SelectionProvider><RecordsPage /></SelectionProvider>);
    expect(await screen.findByText("공책을 덮음")).toBeTruthy();
  });
  it("글을 만들고, 고치고, 지운다. 대체행동 표에는 횟수를 적은 기록만 나온다", async () => {
    await signUp();
    await addRecord(await addStudent());
    render(<ReportsPage />);
    const row = within(await screen.findByRole("region", { name: "대체행동과 문제행동" })).getByRole("row", { name: /이달/ });
    expect(row.textContent).toBe("이달1건1회2회");
    expect(screen.getByRole("row", { name: /지난달/ }).textContent).toContain("확인한 기록 없음");
    await click("보고서 글 만들기");
    expect(await screen.findByText("AI 초안")).toBeTruthy();
    await click("글 수정");
    await fill("종합 의견", "교사가 고친 글");
    await click("저장");
    expect(await screen.findByText("교사가 고친 글")).toBeTruthy();
    await click("인쇄·PDF 저장");
    expect(window.print).toHaveBeenCalled();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("글 다시 만들기");
    expect(screen.getByText("교사가 고친 글")).toBeTruthy();
    await click("글 삭제");
    expect(await screen.findByRole("button", { name: "보고서 글 만들기" })).toBeTruthy();
    expect(screen.queryByText("교사가 고친 글")).toBeNull();
  });
  it("글을 쓴 뒤 장소만 바뀌어도 알리고, 전화번호가 든 글은 저장하지 않는다", async () => {
    await signUp();
    const sid = await addStudent();
    const id = await addRecord(sid);
    await call("POST", "/api/reports", { student_id: sid, month });
    const r = (await call("GET", `/api/records/${id}`)).data.record;
    const pick = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, r[k]]));
    const body = {
      record: { ...pick(["student_id", "occurred_at", "raw_text", "setting_event", "antecedent", "behavior", "consequence", "frequency", "intensity"]), duration_min: Number(r.duration_min), place: "급식실" },
      analysis: pick(["source", "ai_draft", "function", "confidence", "rationale", "replacement_behaviors", "strategy_ids", "needs_check", "teacher_note"]),
    };
    expect((await call("PUT", `/api/records/${id}`, body)).status).toBe(200);
    render(<ReportsPage />);
    expect(await screen.findByText(/이 글을 쓴 뒤 기록이 바뀌었습니다/)).toBeTruthy();
    await click("글 수정");
    await fill("종합 의견", "010-1234-5678");
    await click("저장");
    expect((await screen.findByRole("alert")).textContent).toContain("전화번호");
    await click("취소");
    expect(screen.queryByLabelText("종합 의견", { selector: "textarea" })).toBeNull();
  });
  it("AI 를 쓸 수 없으면 기본 문장을 만들었다고 알린다", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    await signUp();
    await addRecord(await addStudent(), { replacement_behaviors: [] });
    render(<ReportsPage />);
    expect(await screen.findByText(/대체행동을 쓴 횟수를 적은 기록이 없습니다/)).toBeTruthy();
    await click("보고서 글 만들기");
    expect(await screen.findByText(/기본 문장을 만들었습니다/)).toBeTruthy();
    expect(screen.getByText("통계 기반 기본 문장")).toBeTruthy();
  });
  it("학생과 달을 바꿔 본다. 기록이 없는 달과 학생이 없는 경우를 안내한다", async () => {
    await signUp();
    const { unmount } = render(<ReportsPage />);
    expect(await screen.findByText("먼저 학생을 등록해 주세요.")).toBeTruthy();
    unmount();
    await addStudent();
    const second = await addStudent("구름");
    render(<ReportsPage />);
    await user.selectOptions(await screen.findByLabelText("학생"), second);
    await fill("달", "2020-01");
    expect(await screen.findByText("2020년 1월 행동 지원 보고서")).toBeTruthy();
    expect(await screen.findByText("이달에 저장된 기록이 없습니다.")).toBeTruthy();
    expect(screen.getByText(/^구름 ·/)).toBeTruthy();
  });
});

describe("학생", () => {
  it("이름처럼 보이는 별칭은 확인을 받고, 취소하면 저장하지 않는다", async () => {
    await signUp();
    render(<StudentsPage />);
    expect(await screen.findByText("아직 등록한 학생이 없습니다.")).toBeTruthy();
    await click("학생 추가");
    await fill(/^별칭/, "김철수");
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("학생 저장");
    expect((await screen.findByRole("alert")).textContent).toContain("이름을 지운 뒤");
    expect((await call("GET", "/api/students")).data.students).toEqual([]);
    await click("학생 저장");
    expect(await screen.findByRole("heading", { name: "김철수" })).toBeTruthy();
  });
  it("정보를 고치고 삭제하고 예시 데이터를 넣는다", async () => {
    await signUp();
    await addStudent();
    render(<StudentsPage />);
    await click("정보 수정");
    await fill(/^별칭/, "초록");
    await user.selectOptions(screen.getByLabelText("주 장애"), "asd");
    await click("학생 저장");
    expect(await screen.findByRole("heading", { name: "초록" })).toBeTruthy();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("삭제");
    expect((await call("GET", "/api/students")).data.students).toHaveLength(1);
    await click("삭제");
    expect(await screen.findByText("아직 등록한 학생이 없습니다.")).toBeTruthy();
    await click("예시 데이터 다시 넣기");
    await waitFor(() => expect(screen.getAllByRole("link", { name: "기록하기" })).toHaveLength(3));
  });
  it("인터넷이 끊기면 알리고, 다시 시도하면 이어진다", async () => {
    await signUp();
    await addStudent();
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
    render(<StudentsPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("인터넷 연결");
    await click("다시 시도");
    expect(await screen.findByRole("heading", { name: "초록이" })).toBeTruthy();
  });
});

describe("가입과 로그인", () => {
  it("가입하면 학생 화면으로 간다. 비밀번호 두 칸이 다르면 보내지 않는다", async () => {
    switchBrowser();
    const login = newLogin();
    render(<SignupPage />);
    await fill(/^아이디/, login);
    await fill(/^비밀번호12자/, PASSWORD);
    await fill("비밀번호 확인", "different-password");
    for (const box of screen.getAllByRole("checkbox")) await user.click(box);
    await click("가입하고 시작하기");
    expect((await screen.findByRole("alert")).textContent).toContain("서로 다릅니다");
    expect(fetch).not.toHaveBeenCalled();
    await fill("비밀번호 확인", PASSWORD);
    await click("가입하고 시작하기");
    await waitFor(() => expect(nav.reopen).toHaveBeenCalledWith("/students"));
    expect((await call("GET", "/api/me")).data.login).toBe(login);
  });
  it("이미 있는 아이디로는 가입할 수 없다", async () => {
    const login = await signUp();
    render(<SignupPage />);
    await fill(/^아이디/, login);
    await fill(/^비밀번호12자/, PASSWORD);
    await fill("비밀번호 확인", PASSWORD);
    for (const box of screen.getAllByRole("checkbox")) await user.click(box);
    await click("가입하고 시작하기");
    expect((await screen.findByRole("alert")).textContent).toContain("이미 있는 아이디");
  });
  it("비밀번호가 틀리면 알리고, 맞으면 학생 화면으로 간다", async () => {
    const login = await signUp();
    switchBrowser();
    render(<LoginPage />);
    await fill("아이디", login);
    await fill("비밀번호", "wrong");
    await click("로그인");
    expect(await screen.findByRole("alert")).toBeTruthy();
    await fill("비밀번호", PASSWORD);
    await click("로그인");
    await waitFor(() => expect(nav.reopen).toHaveBeenCalledWith("/students"));
  });
});

describe("내 계정", () => {
  it("비밀번호를 바꾸고 다시 로그인하게 한다", async () => {
    const login = await signUp();
    render(<AccountPage />);
    await fill("지금 비밀번호", "wrong");
    await fill(/^새 비밀번호12자/, "new-password-1234");
    await fill("새 비밀번호 확인", "other-password-12");
    await click("비밀번호 바꾸기");
    expect((await screen.findByRole("alert")).textContent).toContain("서로 다릅니다");
    await fill("새 비밀번호 확인", "new-password-1234");
    await click("비밀번호 바꾸기");
    await waitFor(() => expect(screen.getByRole("alert").textContent).not.toContain("서로 다릅니다"));
    await fill("지금 비밀번호", PASSWORD);
    await click("비밀번호 바꾸기");
    await waitFor(() => expect(nav.reopen).toHaveBeenCalledWith("/login"));
    expect((await signIn(login, "new-password-1234")).status).toBe(200);
  });
  it("탈퇴는 확인을 받고 비밀번호가 맞을 때만 한다", async () => {
    const login = await signUp();
    render(<AccountPage />);
    await fill("비밀번호", "wrong");
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("탈퇴하기");
    await click("탈퇴하기");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(nav.reopen).not.toHaveBeenCalled();
    await fill("비밀번호", PASSWORD);
    await click("탈퇴하기");
    await waitFor(() => expect(nav.reopen).toHaveBeenCalledWith("/login"));
    expect((await signIn(login, PASSWORD)).status).toBe(401);
  });
});

describe("관리자 콘솔", () => {
  const open = async () => {
    const login = await signUp();
    await signIn("admin@example.com");
    render(<AdminPage />);
    await fill("아이디 검색", login);
    await waitFor(() => expect(screen.getAllByRole("listitem").filter((x) => x.textContent?.includes("마지막 로그인"))).toHaveLength(1));
    return login;
  };
  it("회원을 찾아 중지하고 다시 풀고 비밀번호를 재설정한다", async () => {
    const login = await open();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("사용 중지");
    expect(screen.queryByRole("button", { name: "다시 사용" })).toBeNull();
    await click("사용 중지");
    await click("다시 사용");
    expect(await screen.findByRole("button", { name: "사용 중지" })).toBeTruthy();
    await click("비밀번호 재설정");
    const box = (await screen.findByRole("heading", { name: /지금 한 번만 보입니다/ })).closest("section")!;
    const password = within(box).getAllByRole("definition")[1].textContent!;
    await click("복사");
    expect(await navigator.clipboard.readText()).toContain(password);
    await click(/닫기/);
    expect(screen.queryByText(password)).toBeNull();
    expect((await signIn(login, password)).data.mustChange).toBe(true);
  });
  it("탈퇴 처리는 아이디를 그대로 적어야 한다", async () => {
    const login = await open();
    const prompt = vi.spyOn(window, "prompt").mockReturnValueOnce(null).mockReturnValueOnce("틀린아이디").mockReturnValueOnce(login);
    await click("탈퇴 처리");
    expect(screen.queryByRole("alert")).toBeNull();
    await click("탈퇴 처리");
    expect((await screen.findByRole("alert")).textContent).toContain("다릅니다");
    await click("탈퇴 처리");
    expect(await screen.findByText("조건에 맞는 회원이 없습니다.")).toBeTruthy();
    expect(prompt).toHaveBeenCalledTimes(3);
  });
  it("시연용 계정을 만들고 상태로 거른다. 관리자에게는 버튼이 없다", async () => {
    await open();
    await click("시연용 계정 만들기");
    await screen.findByRole("heading", { name: /지금 한 번만 보입니다/ });
    await fill("아이디 검색", "");
    await user.selectOptions(screen.getByLabelText("상태"), "shared");
    expect((await screen.findAllByText(/^demo-/)).length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByLabelText("상태"), "admin");
    expect(screen.getByText(/^admin@example.com/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "탈퇴 처리" })).toBeNull();
  });
});

describe("메뉴와 공개 화면", () => {
  it("관리자에게만 관리자 콘솔이 보이고, 로그아웃하면 로그인 화면으로 간다", async () => {
    nav.path = "/students";
    await signUp();
    const { unmount } = render(<Nav />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: "관리자 콘솔" })).toBeNull();
    expect(screen.getByRole("link", { name: "학생" }).getAttribute("aria-current")).toBe("page");
    unmount();
    await signIn("admin@example.com");
    render(<Nav />);
    expect(await screen.findByRole("link", { name: "관리자 콘솔" })).toBeTruthy();
    await click("로그아웃");
    await waitFor(() => expect(nav.reopen).toHaveBeenCalledWith("/login"));
    expect(jar.size).toBe(0);
  });
  it("로그아웃하지 못하면 화면을 옮기지 않고 아직 로그인되어 있다고 알린다", async () => {
    nav.path = "/students";
    await signUp();
    render(<Nav />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
    await click("로그아웃");
    expect((await screen.findByRole("alert")).textContent).toContain("아직 로그인되어 있습니다");
    expect(nav.reopen).not.toHaveBeenCalled();
    await click("로그아웃");
    await waitFor(() => expect(nav.reopen).toHaveBeenCalledWith("/login"));
    expect(jar.size).toBe(0);
  });
  it("시연용 계정에는 함께 쓰는 계정이라고 알리고 비밀번호 칸을 보이지 않는다", async () => {
    await signIn("admin@example.com");
    const { login, password } = (await call("POST", "/api/admin/users")).data;
    await signIn(login, password);
    nav.path = "/account";
    render(<><Nav /><AccountPage /></>);
    expect(await screen.findByText("여러 사람이 함께 쓰는 계정입니다.")).toBeTruthy();
    expect(await screen.findByText(/시연용 계정이라 비밀번호를 바꿀 수 없습니다/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "탈퇴하기" })).toBeNull();
  });
  it("첫 화면과 자료실은 로그인 없이 열리고, 자료마다 출처가 있다", () => {
    render(<><Nav /><Home /></>);
    expect(screen.getByRole("link", { name: "앱 열기" })).toBeTruthy();
    expect(screen.getByText("이름 등 어떤 학생인지 알 수 있는 정보는 적지 마세요.")).toBeTruthy();
    cleanup();
    render(<LibraryPage />);
    expect(screen.getAllByText(/^근거:/).length).toBeGreaterThan(5);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("수업코칭: 추론한 칸과 학생 욕구", () => {
  it("결과를 적지 않으면 추론한 C 아래에 확인 질문을 띄우고, 확인하거나 고친 칸은 표시를 지운다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다. 결과는 적지 않음");
    await click("AI로 ABC 정리하기");
    const note = (await screen.findByText("이런 결과로 이어진 게 맞나요?")).closest("p")!;
    expect(note.textContent).toContain("내용이 입력되지 않아 추론했습니다.");
    expect(screen.getByText("이 장소에서 일어난 게 맞나요?")).toBeTruthy();
    await user.click(within(note).getByRole("button", { name: "네, 맞아요" }));
    expect(screen.queryByText("이런 결과로 이어진 게 맞나요?")).toBeNull();
    await click("확인하고 저장");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    const id = nav.push.mock.calls[0][0].split("/").pop();
    expect((await call("GET", `/api/records/${id}`)).data.record.inferred_fields).toEqual(["place"]);
    cleanup();
    nav.params = { id };
    render(<RecordPage />);
    expect(await screen.findByText("추론·확인 전인 칸이 있습니다.")).toBeTruthy();
    expect(screen.getByText("이 장소에서 일어난 게 맞나요?")).toBeTruthy();
  });
  it("학생을 등록할 때 특징을 묻고, 욕구 문항에 답하면 가장 높은 욕구와 대하는 방법을 학생 정보에 보여 준다", async () => {
    await signUp();
    render(<StudentsPage />);
    await click("학생 추가");
    await fill(/^별칭/, "초록이");
    await fill(/^학생의 특징/, "블록 놀이를 좋아함");
    await click(/욕구 관찰 문항에 답하기/);
    const always = screen.getAllByLabelText("거의 항상");
    const never = screen.getAllByLabelText("거의 없음");
    expect(always).toHaveLength(15);
    await user.click(always[9]);
    expect(screen.getByText(/아직 답하지 않은 문항: 1, 2, 3, 4, 5, 6, 7, 8, 9, 11/)).toBeTruthy();
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14]) await user.click(never[i]);
    await user.click(always[10]);
    await user.click(always[11]);
    expect(screen.getByText("자유의 욕구가 가장 높게 관찰되었습니다.")).toBeTruthy();
    await click("학생 저장");
    expect(await screen.findByRole("heading", { name: "초록이" })).toBeTruthy();
    // 화면용(접기)과 인쇄용(늘 펼침) 두 벌이 있다.
    const guides = screen.getAllByText("자유의 욕구가 높은 학생은 이렇게 대해 주세요");
    expect(guides.map((el) => el.tagName)).toEqual(["SUMMARY", "P"]);
    expect(guides[1].closest("div")!.className).toContain("print:block");
    expect(screen.getByText(/블록 놀이를 좋아함/)).toBeTruthy();
    const saved = (await call("GET", "/api/students")).data.students[0];
    expect(saved.needs_answers).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0]);
  });
  it("욕구 프로필이 있는 학생을 분석하면 욕구를 반영한 지도가 나오고 기록에 저장된다", async () => {
    await signUp();
    await call("POST", "/api/students", { alias: "초록이", disability: "id", school_level: "middle", communication: "limited", needs_answers: [0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0] });
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다");
    await click("AI로 ABC 정리하기");
    const guidance = await screen.findByLabelText<HTMLTextAreaElement>("욕구를 반영한 지도 내용");
    expect(guidance.value).toContain("자유 욕구");
    expect(screen.getByText("자유의 욕구")).toBeTruthy();
    await click("확인하고 저장");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    const saved = (await call("GET", `/api${nav.push.mock.calls[0][0]}`)).data.record;
    expect(saved.need_guidance).toMatchObject({ needs: ["freedom"], personalized: true });
  });
});

describe("검토 반영: 편집기와 학생 화면", () => {
  const freedom = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0];
  const withProfile = () => call("POST", "/api/students", { alias: "초록이", disability: "id", school_level: "middle", communication: "limited", needs_answers: freedom });
  it("B 를 추론하면 횟수·강도에도 확인 안내를 붙인다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 소리를 냈다고 들었다");
    await click("AI로 ABC 정리하기");
    expect(await screen.findByText("학생이 이렇게 행동한 게 맞나요?")).toBeTruthy();
    expect(screen.getAllByText("횟수와 강도는 추론한 B 행동에 맞춰 정한 값입니다. 실제와 맞는지 확인해 주세요.")).toHaveLength(1);
    await user.selectOptions(screen.getByLabelText("강도"), "2");
    expect(screen.queryByText(/추론한 B 행동에 맞춰 정한 값입니다/)).toBeNull();
    expect(screen.getByText("학생이 이렇게 행동한 게 맞나요?")).toBeTruthy();
  });
  it("확인하지 않은 추론만 남아 직접 적은 내용이 부족하면 다시 분석하지 않고 알린다", async () => {
    await signUp();
    const id = await addRecord(await addStudent(), { inferred_fields: ["setting_event", "antecedent", "behavior", "consequence"] });
    nav.params = { id };
    render(<RecordPage />);
    await click("수정");
    await fill(/^처음 적은 글/, "");
    await click("수정 후 다시 분석하기");
    expect((await screen.findByRole("alert")).textContent).toContain("직접 적은 내용이 부족합니다");
  });
  it("기록을 고치면 손대지 않은 욕구 지도는 저장되지 않는다고 알리고, 교사가 고친 지도는 그대로 저장한다", async () => {
    await signUp();
    await withProfile();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다. 받아쓰기가 끝나자 스스로 나왔다.");
    await click("AI로 ABC 정리하기");
    await screen.findByLabelText("욕구를 반영한 지도 내용");
    await fill(/^A 선행사건/, "받아쓰기 시작 직전 교사가 큰 소리로 불렀다");
    expect(screen.getByText(/다시 분석하지 않으면 이 지도는 저장되지 않습니다/)).toBeTruthy();
    expect(screen.getByText(/이전 전략 조언과 욕구 반영 지도는 저장되지 않습니다/)).toBeTruthy();
    await fill("욕구를 반영한 지도 내용", "교사가 직접 고친 지도입니다.");
    expect(screen.queryByText(/다시 분석하지 않으면 이 지도는 저장되지 않습니다/)).toBeNull();
    await click("확인하고 저장");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    const saved = (await call("GET", `/api${nav.push.mock.calls[0][0]}`)).data.record;
    expect(saved.need_guidance).toMatchObject({ guidance: "교사가 직접 고친 지도입니다.", needs: ["freedom"] });
  });
  it("기능을 바꾸면 욕구 지도를 새 기능에 맞춘 기본 안내로 바꾼다", async () => {
    await signUp();
    await withProfile();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다. 받아쓰기가 끝나자 스스로 나왔다.");
    await click("AI로 ABC 정리하기");
    await screen.findByLabelText("욕구를 반영한 지도 내용");
    await user.selectOptions(screen.getByLabelText("추정되는 기능"), "attention");
    expect((screen.getByLabelText("욕구를 반영한 지도 내용") as HTMLTextAreaElement).value).toContain("스스로 고른 활동을 발표하거나 보여 줄 기회");
    expect(screen.getByText(/기본 안내 · 현재 상황에 맞는지 확인/)).toBeTruthy();
  });
  it("저장된 욕구 답을 지우기 전에 확인을 받고, 취소하면 그대로 둔다", async () => {
    await signUp();
    await withProfile();
    render(<StudentsPage />);
    await click("정보 수정");
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click("문항 답 지우기");
    expect(vi.mocked(window.confirm).mock.calls.at(-1)?.[0]).toContain("기존 욕구 관찰 결과도 지워집니다");
    expect(screen.getAllByLabelText("거의 항상")).toHaveLength(15);
    await click("문항 답 지우기");
    expect(screen.queryAllByLabelText("거의 항상")).toHaveLength(0);
  });
});


describe("재검토 반영", () => {
  const freedom = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0];
  const analyzeWithProfile = async () => {
    await call("POST", "/api/students", { alias: "초록이", disability: "id", school_level: "middle", communication: "limited", needs_answers: freedom });
    await call("POST", "/api/students", { alias: "바다", disability: "id", school_level: "middle", communication: "limited" });
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다. 받아쓰기가 끝나자 스스로 나왔다.");
    await click("AI로 ABC 정리하기");
    return screen.findByLabelText<HTMLTextAreaElement>("욕구를 반영한 지도 내용");
  };
  it("교사가 고친 지도는 기능을 바꿔도 덮어쓰지 않고 확인을 요청한다", async () => {
    await signUp();
    await analyzeWithProfile();
    await fill("욕구를 반영한 지도 내용", "교사가 고친 지도");
    await user.selectOptions(screen.getByLabelText("추정되는 기능"), "attention");
    expect((screen.getByLabelText("욕구를 반영한 지도 내용") as HTMLTextAreaElement).value).toBe("교사가 고친 지도");
    expect(screen.getByText(/기능이 바뀌었습니다. 직접 고친 지도 문장은 그대로 두었으니/)).toBeTruthy();
  });
  it("기록의 학생을 바꾸면 앞 학생의 욕구로 만든 지도를 비운다", async () => {
    await signUp();
    await analyzeWithProfile();
    await fill("욕구를 반영한 지도 내용", "교사가 고친 지도");
    const studentSelect = screen.getAllByLabelText("학생").find((el) => el.tagName === "SELECT") as HTMLSelectElement;
    await user.selectOptions(studentSelect, within(studentSelect).getByRole("option", { name: "바다" }));
    expect(screen.queryByLabelText("욕구를 반영한 지도 내용")).toBeNull();
  });
  it("추론한 칸을 모두 확인하면 근거 끝의 추론 꼬리표도 지운다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다고 기록함");
    await click("AI로 ABC 정리하기");
    const rationale = await screen.findByLabelText<HTMLTextAreaElement>("그렇게 본 근거");
    expect(rationale.value).toContain("추론한 C 후속결과에 기대고 있습니다");
    await user.click(within(screen.getByText("이런 결과로 이어진 게 맞나요?").closest("p")!).getByRole("button", { name: "네, 맞아요" }));
    expect(rationale.value).not.toContain("※ 이 가설은");
  });
});


describe("주장애와 수반장애", () => {
  it("주 장애와 수반 장애를 함께 등록하고, 네 겹 지원 계획을 학생 카드에 보여 준다", async () => {
    await signUp();
    render(<StudentsPage />);
    await click("학생 추가");
    await fill(/^별칭/, "초록이");
    await user.selectOptions(screen.getByLabelText("주 장애"), "asd");
    expect(screen.queryByRole("checkbox", { name: "자폐성장애" })).toBeNull(); // 주 장애는 수반 장애로 고를 수 없다
    for (const name of ["지적장애", "정서·행동장애", "ADHD"]) await user.click(screen.getByRole("checkbox", { name }));
    await click("학생 저장");
    expect(await screen.findByText(/자폐성장애 \(함께: 지적장애·정서·행동장애·ADHD\)/)).toBeTruthy();
    expect((await call("GET", "/api/students")).data.students[0].co_disabilities).toEqual(["id", "ebd", "adhd"]);
    const plan = screen.getAllByText("장애 특성에 따른 지원 계획")[0].closest("details")!;
    expect(within(plan).getAllByText(/^3 겹칠 때$/)).toHaveLength(6); // 주 장애가 든 3쌍은 펼치고 나머지 3쌍은 접어 둔다
    expect(within(plan).getByText("다른 장애끼리 겹칠 때의 지침 3개 더 보기")).toBeTruthy();
    // 셋 이상이면 '무엇부터'가 맨 위에 온다
    expect(within(plan).getAllByText(/^(먼저 읽기|1 주 장애)$/).map((el) => el.textContent)).toEqual(["먼저 읽기", "1 주 장애"]);
    expect(within(plan).getAllByText(/^근거의 한계:/).length).toBeGreaterThan(0);
  });
  it("주 장애를 바꾸면 같은 장애는 수반 장애에서 빠진다", async () => {
    await signUp();
    render(<StudentsPage />);
    await click("학생 추가");
    await fill(/^별칭/, "초록이");
    await user.click(screen.getByRole("checkbox", { name: "지적장애" }));
    await user.selectOptions(screen.getByLabelText("주 장애"), "id");
    await click("학생 저장");
    await screen.findByRole("heading", { name: "초록이" });
    expect((await call("GET", "/api/students")).data.students[0]).toMatchObject({ disability: "id", co_disabilities: [] });
  });
});


describe("장애 조합 재검토 반영", () => {
  it("기록 편집기의 '먼저 고려' 표시는 기능에 맞는 전략에만 작은 표시로 붙는다", async () => {
    await signUp();
    await call("POST", "/api/students", { alias: "초록이", disability: "adhd", co_disabilities: ["ebd"], school_level: "elementary", communication: "verbal" });
    render(<NewRecordPage />);
    await click("직접 작성하기");
    await user.selectOptions(await screen.findByLabelText("추정되는 기능"), "escape");
    const chips = screen.getAllByText("장애 조합상 먼저 고려");
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.length).toBeLessThanOrEqual(4);
  });
});

describe("버그 재현: 교사가 고친 욕구 지도", () => {
  it("교사가 고쳐 저장한 지도는 기록 상세에서도 '교사가 고친 지도'로 보인다", async () => {
    await signUp();
    await call("POST", "/api/students", { alias: "초록이", disability: "id", school_level: "middle", communication: "limited", needs_answers: [0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0] });
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다. 받아쓰기가 끝나자 스스로 나왔다.");
    await click("AI로 ABC 정리하기");
    await screen.findByLabelText("욕구를 반영한 지도 내용");
    await fill("욕구를 반영한 지도 내용", "교사가 직접 다듬은 지도");
    await click("확인하고 저장");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    cleanup();
    nav.params = { id: nav.push.mock.calls[0][0].split("/").pop() };
    render(<RecordPage />);
    expect(await screen.findByText("교사가 직접 다듬은 지도")).toBeTruthy();
    expect(screen.getByText(/교사가 고친 지도/)).toBeTruthy();
    expect(screen.queryByText(/이 상황에 맞춘 지도/)).toBeNull();
  });
});


describe("코드 리뷰 재현 (편집기)", () => {
  const freedom = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0];
  const profileStudent = async () => (await call("POST", "/api/students", { alias: "초록이", disability: "id", school_level: "middle", communication: "limited", needs_answers: freedom })).data.student.id as string;
  it("2. 고쳐 저장한 욕구 지도는 다시 열어 기록을 고쳐도 지워지지 않는다", async () => {
    await signUp();
    const sid = await profileStudent();
    const id = await addRecord(sid, { need_guidance: { needs: ["freedom"], guidance: "교사가 다듬은 지도", personalized: true, edited: true } });
    nav.params = { id };
    render(<RecordPage />);
    await click("수정");
    await fill(/^B 행동/, "공책을 두 번 덮음");
    expect(screen.queryByText(/다시 분석하지 않으면 이 지도는 저장되지 않습니다/)).toBeNull();
    await click("확인하고 저장");
    await waitFor(async () => expect((await call("GET", `/api/records/${id}`)).data.record.behavior).toBe("공책을 두 번 덮음"));
    expect((await call("GET", `/api/records/${id}`)).data.record.need_guidance).toMatchObject({ guidance: "교사가 다듬은 지도", edited: true });
  });
  it("4·6. 판단 보류에서 기능을 고르면 욕구 지도가 나오고, 다시 판단 보류로 바꾸면 사라진다", async () => {
    await signUp();
    await profileStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "받아쓰기를 하자 책상 밑으로 들어갔다");
    await click("직접 작성하기");
    await user.selectOptions(await screen.findByLabelText("추정되는 기능"), "escape");
    const guide = await screen.findByLabelText<HTMLTextAreaElement>("욕구를 반영한 지도 내용");
    expect(guide.value).toContain("고르게");
    await fill("욕구를 반영한 지도 내용", "교사가 고친 지도");
    await user.selectOptions(screen.getByLabelText("추정되는 기능"), "unclear");
    expect(screen.queryByLabelText("욕구를 반영한 지도 내용")).toBeNull();
  });
  it("5. B 를 추론해 확인하지 않았으면 다시 분석할 때 그에 맞춘 횟수·강도를 교사 값처럼 보내지 않는다", async () => {
    await signUp();
    const id = await addRecord(await addStudent(), { inferred_fields: ["behavior"] });
    nav.params = { id };
    const requests: { context?: Record<string, unknown> }[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("/api/analyze")) requests.push(JSON.parse(String(init?.body)));
      return appFetch(input, init);
    });
    render(<RecordPage />);
    await click("수정");
    await click("수정 후 다시 분석하기");
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].context).not.toHaveProperty("frequency");
    expect(requests[0].context).not.toHaveProperty("intensity");
  });
});
