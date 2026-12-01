export type Params = Record<string, string | number | boolean>;

type Metrika = (id: number, method: 'reachGoal', goal: string, params: Params) => void;

const COUNTER_ID = 114793171;
const GAME_VERSION = '0.5.0';
const PLAYER_ID_KEY = 'gd_player_id';

let cachedPlayerId: string | null = null;

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Постоянный идентификатор игрока: сохраняется в localStorage между перезагрузками
export function getPlayerId(): string {
  if (cachedPlayerId) return cachedPlayerId;

  try {
    const stored = localStorage.getItem(PLAYER_ID_KEY);
    if (stored) {
      cachedPlayerId = stored;
      return stored;
    }

    cachedPlayerId = createId();
    localStorage.setItem(PLAYER_ID_KEY, cachedPlayerId);
  } catch {
    // localStorage недоступен (приватный режим) — id живёт только до перезагрузки
    cachedPlayerId = createId();
  }

  return cachedPlayerId;
}

// Идентификатор одной попытки (одного прохождения)
export function createAttemptId(): string {
  return `${getPlayerId()}-${Date.now().toString(36)}`;
}

export function track(event: string, params: Params = {}): void {
  const data: Params = { ...params, game_version: GAME_VERSION };

  if (import.meta.env.DEV) console.log('[analytics]', event, data);

  const ym = (window as Window & { ym?: Metrika }).ym;
  if (typeof ym !== 'function') return;

  try {
    ym(COUNTER_ID, 'reachGoal', event, data);
  } catch (error) {
    console.warn('Analytics error', error);
  }
}
