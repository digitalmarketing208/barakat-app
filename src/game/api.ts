// Barakat Merge and Lens Rush – typed client for game-worker (docs/GAME.md). Off while EXPO_PUBLIC_GAME_API is empty.
import { readToken } from '../rewards/session';
import type {
  Action, BoardResponse, FinishResponse, GameConfig, GameError, GameKind, MeGameResponse, StartResponse,
} from './types';
import type { LensAction } from '../lensgame/types';

const GAME_API = (process.env.EXPO_PUBLIC_GAME_API || '').replace(/\/+$/, '');
const TIMEOUT_MS = 12000;

const ERRORS: GameError[] = [
  'bad_request', 'unauthorized', 'not_member', 'not_found', 'expired', 'invalid_log', 'duplicate',
  'rate_limited', 'disabled', 'server', 'network',
];

export class GameApiError extends Error {
  readonly code: GameError;
  readonly status: number;
  constructor(code: GameError, status = 0) {
    super(code);
    this.name = 'GameApiError';
    this.code = code;
    this.status = status;
  }
}

type Json = Record<string, unknown>;

async function call<T>(path: string, body?: Json, auth = true): Promise<T> {
  if (!GAME_API) throw new GameApiError('disabled');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const t = await readToken();
    if (t) headers.Authorization = 'Bearer ' + t;
  }
  // AbortController + timer (React Native may lack AbortSignal.timeout); it also covers reading the body.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  let data: (Json & { ok?: boolean; error?: string }) | null = null;
  try {
    try {
      res = await fetch(GAME_API + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch {
      throw new GameApiError('network');
    }
    try {
      data = (await res.json()) as Json & { ok?: boolean; error?: string };
    } catch {
      if (ctrl.signal.aborted) throw new GameApiError('network');
    }
  } finally {
    clearTimeout(timer);
  }
  if (!data || data.ok !== true) {
    const raw = data?.error || (res.status === 401 ? 'unauthorized' : 'server');
    const code = (ERRORS as string[]).includes(raw) ? (raw as GameError) : 'server';
    throw new GameApiError(code, res.status);
  }
  return data as unknown as T;
}

export const gameApi = {
  config: () => call<GameConfig>('/game/config', undefined, false),
  start: (game: GameKind = 'merge') => call<StartResponse>('/game/start', { game }),
  /** `log` is state.log, taken after settle(state) */
  finish: (game_id: string, log: Action[] | LensAction[]) => call<FinishResponse>('/game/finish', { game_id, log }),
  /** works signed out; with a token the answer also has `me` */
  board: (game: GameKind = 'merge') => call<BoardResponse>('/game/board?game=' + game),
  me: () => call<MeGameResponse>('/game/me'),
  setShowName: (v: boolean) => call<{ ok: true }>('/game/me', { show_name: v }),
};
