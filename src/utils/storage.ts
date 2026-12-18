import {
  ALL_CATEGORIES,
  CardItem,
  CategoryName,
  ExportBackupPayload,
  GameSettings,
  PersistedState,
  Player,
  PLAYER_LEVELS,
} from '../types';

const STORAGE_KEY = 'puente_pwa_state_v1';

export const DEFAULT_PLAYERS: Player[] = [
  { id: 'player-lou', name: 'Lou', level: 'Viajera' },
  { id: 'player-cathy', name: 'Cathy', level: 'Bases' },
];

export const DEFAULT_SETTINGS: GameSettings = {
  mode: 'puente',
  puenteTimer: 90,
  detectiveTimer: 0,
  coopGoalEnabled: false,
  coopGoalTarget: 8,
  safetyValve: 'spanglish',
  selectedCategories: [...ALL_CATEGORIES],
  setupTheme: 'light',
  activePlayDark: true,
  soundEnabled: true,
  hapticsEnabled: true,
  invertTilt: false,
  sameLevelHelpers: true,
};

export const DEFAULT_PERSISTED_STATE: PersistedState = {
  players: DEFAULT_PLAYERS,
  guesserId: 'player-cathy',
  readerId: 'player-lou',
  settings: DEFAULT_SETTINGS,
  customCards: [],
  repasoIds: [],
  bestCoopStreak: 0,
  currentCoopStreak: 0,
  recentCardIds: [],
};

const VALID_LEVELS = new Set(PLAYER_LEVELS.map((l) => l.id));
const VALID_CATEGORIES = new Set<string>(ALL_CATEGORIES);
const VALID_TYPES = new Set(['m', 'f', 'verbo', 'frase']);

export function isValidCard(raw: unknown): raw is CardItem {
  if (!raw || typeof raw !== 'object') return false;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || !c.id.trim()) return false;
  if (typeof c.es !== 'string' || !c.es.trim()) return false;
  if (typeof c.en !== 'string' || !c.en.trim()) return false;
  if (typeof c.type !== 'string' || !VALID_TYPES.has(c.type)) return false;
  if (c.tier !== 1 && c.tier !== 2 && c.tier !== 3) return false;
  if (typeof c.category !== 'string' || !VALID_CATEGORIES.has(c.category)) return false;
  if (c.latamNote !== null && typeof c.latamNote !== 'string') return false;

  const puente = c.puente as Record<string, unknown> | undefined;
  const detective = c.detective as Record<string, unknown> | undefined;
  if (!puente || typeof puente !== 'object') return false;
  if (!detective || typeof detective !== 'object') return false;
  if (typeof puente.starter !== 'string') return false;
  if (!Array.isArray(puente.helpers) || !Array.isArray(puente.taboo)) return false;
  if (typeof detective.audioHint !== 'string' || !Array.isArray(detective.facts)) return false;

  return true;
}

export function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;

    const players: Player[] =
      Array.isArray(parsed.players) && parsed.players.length >= 2
        ? parsed.players.filter(
            (p): p is Player =>
              Boolean(p) &&
              typeof p.id === 'string' &&
              typeof p.name === 'string' &&
              p.name.trim().length > 0 &&
              VALID_LEVELS.has(p.level)
          )
        : DEFAULT_PLAYERS;

    const finalPlayers = players.length >= 2 ? players : DEFAULT_PLAYERS;

    const guesserValid = finalPlayers.some((p) => p.id === parsed.guesserId);
    const guesserId = guesserValid ? (parsed.guesserId as string) : finalPlayers[1].id;
    const readerValid =
      finalPlayers.some((p) => p.id === parsed.readerId) && parsed.readerId !== guesserId;
    const readerId = readerValid
      ? (parsed.readerId as string)
      : finalPlayers.find((p) => p.id !== guesserId)?.id || finalPlayers[0].id;

    const parsedSettings = parsed.settings || ({} as Partial<GameSettings>);
    const selectedCategories: CategoryName[] =
      Array.isArray(parsedSettings.selectedCategories) &&
      parsedSettings.selectedCategories.length > 0
        ? (parsedSettings.selectedCategories.filter((cat) =>
            VALID_CATEGORIES.has(cat)
          ) as CategoryName[])
        : [...ALL_CATEGORIES];

    const settings: GameSettings = {
      ...DEFAULT_SETTINGS,
      ...parsedSettings,
      selectedCategories:
        selectedCategories.length > 0 ? selectedCategories : [...ALL_CATEGORIES],
    };

    const customCards = Array.isArray(parsed.customCards)
      ? parsed.customCards.filter(isValidCard)
      : [];

    const repasoIds = Array.isArray(parsed.repasoIds)
      ? parsed.repasoIds.filter((id): id is string => typeof id === 'string')
      : [];

    const recentCardIds = Array.isArray(parsed.recentCardIds)
      ? parsed.recentCardIds.filter((id): id is string => typeof id === 'string').slice(-80)
      : [];

    return {
      players: finalPlayers,
      guesserId,
      readerId,
      settings,
      customCards,
      repasoIds,
      bestCoopStreak:
        typeof parsed.bestCoopStreak === 'number' && parsed.bestCoopStreak >= 0
          ? parsed.bestCoopStreak
          : 0,
      currentCoopStreak:
        typeof parsed.currentCoopStreak === 'number' && parsed.currentCoopStreak >= 0
          ? parsed.currentCoopStreak
          : 0,
      recentCardIds,
    };
  } catch {
    return DEFAULT_PERSISTED_STATE;
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or private browsing restriction
  }
}

export function createBackupJson(state: PersistedState): string {
  const payload: ExportBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    customCards: state.customCards,
    repasoIds: state.repasoIds,
    players: state.players,
    bestCoopStreak: state.bestCoopStreak,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(jsonText: string): {
  ok: true;
  customCards: CardItem[];
  repasoIds: string[];
  players?: Player[];
  bestCoopStreak?: number;
} | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    // Allow importing either a full backup object OR a raw array of cards
    if (Array.isArray(parsed)) {
      const validCards = parsed.filter(isValidCard);
      if (validCards.length === 0) {
        return { ok: false, error: 'El archivo no contiene tarjetas válidas.' };
      }
      return { ok: true, customCards: validCards, repasoIds: [] };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Formato JSON no reconocido.' };
    }

    const obj = parsed as Partial<ExportBackupPayload>;
    const customCards = Array.isArray(obj.customCards)
      ? obj.customCards.filter(isValidCard)
      : [];
    const repasoIds = Array.isArray(obj.repasoIds)
      ? obj.repasoIds.filter((id): id is string => typeof id === 'string')
      : [];

    const players =
      Array.isArray(obj.players) && obj.players.length >= 2
        ? obj.players.filter(
            (p): p is Player =>
              Boolean(p) &&
              typeof p.id === 'string' &&
              typeof p.name === 'string' &&
              VALID_LEVELS.has(p.level)
          )
        : undefined;

    const bestCoopStreak =
      typeof obj.bestCoopStreak === 'number' && obj.bestCoopStreak >= 0
        ? obj.bestCoopStreak
        : undefined;

    if (
      customCards.length === 0 &&
      repasoIds.length === 0 &&
      !players &&
      bestCoopStreak === undefined
    ) {
      return { ok: false, error: 'No se encontraron tarjetas ni progreso de Repaso válidos.' };
    }

    return { ok: true, customCards, repasoIds, players, bestCoopStreak };
  } catch {
    return { ok: false, error: 'El archivo JSON está dañado o mal escrito.' };
  }
}
