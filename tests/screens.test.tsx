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
const addRecord = async (student_id: string, analysis = {}) => (await call("POST", "/api/records", {
  record: { student_id, occurred_at: monthRange(month).from, place: "교실", raw_text: "처음 적은 글입니다", setting_event: "늦게 잠", antecedent: "학습지를 줌", behavior: "공책을 덮음", consequence: "학습지를 치움", frequency: 2, duration_min: 3, intensity: 3 },
  analysis: { source: "manual", ai_draft: null, function: "escape", confidence: "low", rationale: "과제 뒤에 나타남", replacement_behaviors: [{ behavior: "직접 쓴 행동", how: "직접 쓴 방법", used: 1 }], strategy_ids: ["fct"], needs_check: ["난이도 확인"], teacher_note: "메모", ...analysis },
})).data.id as string;

describe("기록하기", () => {
  it("AI 초안에서 기능을 바꿔도 직접 쓴 대체행동이 남고, 저장한 내용에도 들어간다", async () => {
    await signUp();
    await addStudent();
    render(<NewRecordPage />);
    await fill(/무슨 일이 있었나요/, "초록이 받아쓰기를 하자 책상 밑으로 들어갔다");
    await click("AI로 ABC 정리하기");
    await screen.findByText("저장하기 전에 확인해 보세요");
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
    const id = await addRecord(await addStudent());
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
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/records"));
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
    await user.selectOptions(screen.getByLabelText("장애영역"), "asd");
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
