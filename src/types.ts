export type CardType = 'm' | 'f' | 'verbo' | 'frase';

export type CardTier = 1 | 2 | 3;

export type CategoryName =
  | 'Vida diaria'
  | 'Comida y bebida'
  | 'Viajes y aire libre'
  | 'Acciones y verbos'
  | 'Construcción y obra';

export const ALL_CATEGORIES: CategoryName[] = [
  'Vida diaria',
  'Comida y bebida',
  'Viajes y aire libre',
  'Acciones y verbos',
  'Construcción y obra',
];

export interface CardItem {
  id: string;
  es: string;
  type: CardType;
  en: string;
  tier: CardTier;
  category: CategoryName;
  latamNote: string | null;
  puente: {
    starter: string;
    helpers: string[];
    taboo: string[];
  };
  detective: {
    audioHint: string;
    facts: string[];
  };
}

export type PlayerLevel = 'Semilla' | 'Bases' | 'Viajera' | 'Charla';

export const PLAYER_LEVELS: {
  id: PlayerLevel;
  rank: number;
  label: string;
  shortDesc: string;
}[] = [
  { id: 'Semilla', rank: 0, label: 'Semilla', shortDesc: 'Recién empezando' },
  { id: 'Bases', rank: 1, label: 'Bases', shortDesc: 'Bases oxidadas' },
  { id: 'Viajera', rank: 2, label: 'Viajera', shortDesc: 'Conversacional' },
  { id: 'Charla', rank: 3, label: 'Charla', shortDesc: 'Fluida' },
];

export interface Player {
  id: string;
  name: string;
  level: PlayerLevel;
}

export type GameMode = 'puente' | 'detective';

export type SafetyValveMode = 'solo' | 'spanglish' | 'panico';

export type PuenteTimerSeconds = 60 | 90 | 120;

export type DetectiveTimerSeconds = 0 | 120 | 180; // 0 = untimed

export interface GameSettings {
  mode: GameMode;
  puenteTimer: PuenteTimerSeconds;
  detectiveTimer: DetectiveTimerSeconds;
  coopGoalEnabled: boolean;
  coopGoalTarget: 8 | 10;
  safetyValve: SafetyValveMode;
  selectedCategories: CategoryName[];
  setupTheme: 'light' | 'dark';
  activePlayDark: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  invertTilt: boolean;
  sameLevelHelpers: boolean;
}

export interface RoundCardOutcome {
  card: CardItem;
  status: 'correct' | 'pass';
  peeked: boolean;
}

export interface RoundSummaryData {
  mode: GameMode;
  guesser: Player;
  reader: Player;
  outcomes: RoundCardOutcome[];
  isRepasoDeck: boolean;
  coopProgressBefore: number;
  coopProgressAfter: number;
  coopGoalHit: boolean;
  newBestStreak: boolean;
}

export interface PersistedState {
  players: Player[];
  guesserId: string;
  readerId: string;
  settings: GameSettings;
  customCards: CardItem[];
  repasoIds: string[];
  bestCoopStreak: number;
  currentCoopStreak: number;
  recentCardIds: string[];
}

export interface ExportBackupPayload {
  version: 1;
  exportedAt: string;
  customCards: CardItem[];
  repasoIds: string[];
  players?: Player[];
  bestCoopStreak?: number;
}
