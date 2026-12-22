// Client for barakat-engage (push token, in-app inbox, opt-out, events). Pure logic: `fetch` is injected so it is unit-tested
// and has no React Native imports. profile_id = CRM id after login, else "app:<install_id>" (same id as the attribution SDK).
export type EngageCfg = { endpoint: string; sdkToken: string; fetch?: typeof fetch };
export type InAppMsg = { id: string; title: string; body: string; link: string };
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[^\]]+\]$/;

export function profileId(installId: string, crmId?: string | null): string {
  return crmId ? String(crmId) : `app:${installId}`;
}

export function createEngageClient(cfg: EngageCfg) {
  const f = cfg.fetch ?? fetch;
  const call = async (path: string, init: RequestInit = {}) => {
    const r = await f(cfg.endpoint.replace(/\/$/, "") + path, { ...init, headers: { "content-type": "application/json", "x-sdk-token": cfg.sdkToken, ...(init.headers || {}) } });
    if (!r.ok) throw new Error(`engage ${path} ${r.status}`);
    return r.json() as Promise<any>;
  };
  const post = (path: string, body: unknown) => call(path, { method: "POST", body: JSON.stringify(body) });
  return {
    registerPush(profile: string, token: string, platform: string, lang: "ar" | "en") {
      if (!EXPO_TOKEN.test(token)) throw new Error("not an Expo push token");
      return post("/v1/push-token", { profile_id: profile, token, platform, lang });
    },
    /** Same event names as the attribution SDK, so one wrapper can fan out to both. */
    track(profile: string, name: string, props?: Record<string, unknown>, revenueSar?: number) {
      return post("/v1/events", { events: [{ profile_id: profile, name, props, revenue_sar: revenueSar, at: new Date().toISOString() }] });
    },
    async inbox(profile: string): Promise<InAppMsg[]> {
      const r = await call(`/v1/inapp?profile_id=${encodeURIComponent(profile)}`);
      return Array.isArray(r) ? r : r.items ?? [];
    },
    markSeen(id: string) { return post(`/v1/inapp/${encodeURIComponent(id)}/seen`, {}); },
    /** Settings switches: channel = push | whatsapp | email | inapp | all. */
    optOut(profile: string, channel: "push" | "whatsapp" | "email" | "inapp" | "all") { return post("/v1/optout", { profile_id: profile, channel }); },
  };
}
