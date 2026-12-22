// One call, two backends: fans an app event out to barakat-attribution and barakat-engage (same event names).
// Pure: both senders are injected (in the app: Attr.track and engageClient.track), so failures in one never block the other.
export type Sender = (name: string, props?: Record<string, unknown>, revenueSar?: number) => Promise<unknown> | unknown;
export function createAnalytics(senders: { attribution?: Sender; engage?: Sender }, onError: (which: string, e: unknown) => void = () => {}) {
  return {
    async track(name: string, props?: Record<string, unknown>, revenueSar?: number) {
      const jobs = Object.entries(senders).filter(([, s]) => !!s).map(async ([k, s]) => { try { await s!(name, props, revenueSar); return true; } catch (e) { onError(k, e); return false; } });
      return Promise.all(jobs);
    },
  };
}
