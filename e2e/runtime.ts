/** The pages' ?runtime= query for GRAFT_E2E_RUNTIME (another runtime origin), or nothing for their default one. */
export const runtime = (): string => {
  const rt = process.env.GRAFT_E2E_RUNTIME;
  return rt ? "?runtime=" + encodeURIComponent(rt) : "";
};
