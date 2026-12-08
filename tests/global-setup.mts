/** API·화면 테스트가 함께 쓰는 대역 서버(메모리 속 Postgres)를 한 번만 켠다. */
export default async function setup() {
  process.env.LOCAL_BACKEND_PORT = "54400";
  const { server } = await import("./local-backend.mts");
  if (!server.listening) await new Promise((r, fail) => server.once("listening", r).once("error", fail));
  return () => new Promise<void>((r) => { server.close(() => r()); server.closeAllConnections(); });
}
