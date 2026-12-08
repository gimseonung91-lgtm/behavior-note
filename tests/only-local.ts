/** 테스트가 실제 Supabase 나 구글에 연결하지 못하게 한다. 설정이 빠져도 요청이 나가지 않고 실패한다. */
const real = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const { hostname } = new URL(input instanceof Request ? input.url : input);
  return hostname === "localhost" ? real(input, init) : Promise.reject(new Error(`테스트에서 막은 외부 요청: ${hostname}`));
};
