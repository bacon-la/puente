import {
  CardItem,
  CategoryName,
  Player,
  PlayerLevel,
  PLAYER_LEVELS,
} from '../types';

export type AsymmetryRole = 'guesser-lower' | 'guesser-higher' | 'equal';

export function getLevelRank(level: PlayerLevel): number {
  return PLAYER_LEVELS.find((l) => l.id === level)?.rank ?? 1;
}

export function getAsymmetryRole(guesser: Player, reader: Player): AsymmetryRole {
  const gRank = getLevelRank(guesser.level);
  const rRank = getLevelRank(reader.level);
  if (gRank < rRank) return 'guesser-lower';
  if (gRank > rRank) return 'guesser-higher';
  return 'equal';
}

export function getAsymmetrySummary(
  guesser: Player,
  reader: Player
): {
  role: AsymmetryRole;
  tierLabel: string;
  scaffoldNote: string;
} {
  const role = getAsymmetryRole(guesser, reader);
  if (role === 'guesser-lower') {
    return {
      role,
      tierLabel: 'Nivel 1 · Bases concretas',
      scaffoldNote: `${reader.name} evita 2 palabras "No decir" y describe sencillo para ${guesser.name}.`,
    };
  }
  if (role === 'guesser-higher') {
    return {
      role,
      tierLabel: 'Niveles 2–3 · Vocabulario rico',
      scaffoldNote: `${reader.name} ve inglés, 3 palabras de apoyo y un inicio de frase para describirle a ${guesser.name}.`,
    };
  }
  const rank = getLevelRank(guesser.level);
  return {
    role,
    tierLabel: rank >= 2 ? 'Niveles 1–3 · Reto parejo' : 'Niveles 1–2 · Ritmo parejo',
    scaffoldNote: `Mismo nivel (${guesser.level}): ayudas de pista balanceadas y opcionales.`,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildRoundDeck(params: {
  allCards: CardItem[];
  selectedCategories: CategoryName[];
  guesser: Player;
  reader: Player;
  recentCardIds: string[];
  repasoOnlyIds?: string[] | null;
}): CardItem[] {
  const { allCards, selectedCategories, guesser, reader, recentCardIds, repasoOnlyIds } = params;

  let pool: CardItem[];
  if (repasoOnlyIds && repasoOnlyIds.length > 0) {
    const repasoSet = new Set(repasoOnlyIds);
    pool = allCards.filter((c) => repasoSet.has(c.id));
    if (pool.length === 0) return [];
    return shuffle(pool);
  }

  const catSet = new Set(selectedCategories);
  pool = allCards.filter((c) => catSet.has(c.category));
  if (pool.length === 0) {
    pool = [...allCards];
  }

  const recentSet = new Set(recentCardIds);
  const fresh = pool.filter((c) => !recentSet.has(c.id));
  const recent = pool.filter((c) => recentSet.has(c.id));

  const role = getAsymmetryRole(guesser, reader);
  const gRank = getLevelRank(guesser.level);

  const tierPriority = (card: CardItem): number => {
    if (role === 'guesser-lower') {
      // Strongly prefer Tier 1, then Tier 2, then Tier 3
      return card.tier === 1 ? 0 : card.tier === 2 ? 1 : 2;
    }
    if (role === 'guesser-higher') {
      // Strongly prefer Tier 2 & 3, then Tier 1
      return card.tier === 2 || card.tier === 3 ? 0 : 1;
    }
    // Equal level
    if (gRank >= 2) {
      return card.tier === 2 || card.tier === 3 ? 0 : 1;
    }
    return card.tier === 1 || card.tier === 2 ? 0 : 1;
  };

  const bucketed = (cards: CardItem[]): CardItem[] => {
    const groups = new Map<number, CardItem[]>();
    for (const card of cards) {
      const p = tierPriority(card);
      const list = groups.get(p) || [];
      list.push(card);
      groups.set(p, list);
    }
    return [...groups.keys()]
      .sort((a, b) => a - b)
      .flatMap((k) => shuffle(groups.get(k) || []));
  };

  return [...bucketed(fresh), ...bucketed(recent)];
}

export function getNextTurnPair(
  players: Player[],
  currentGuesserId: string,
  currentReaderId: string
): { guesserId: string; readerId: string } {
  if (players.length < 2) {
    return { guesserId: currentGuesserId, readerId: currentReaderId };
  }

  if (players.length === 2) {
    return {
      guesserId: currentReaderId,
      readerId: currentGuesserId,
    };
  }

  // 3+ players: rotate guesser sequentially, pick reader as next player in ring
  const gIdx = players.findIndex((p) => p.id === currentGuesserId);
  const nextGuesserIdx = (gIdx + 1) % players.length;
  const nextReaderIdx = (nextGuesserIdx + 1) % players.length;

  return {
    guesserId: players[nextGuesserIdx].id,
    readerId: players[nextReaderIdx].id,
  };
}

export function getPillLabel(type: CardItem['type'], es: string): string {
  if (type === 'verbo') return 'verbo';
  if (type === 'frase') return 'frase';
  const lower = es.trim().toLowerCase();
  if (type === 'm') {
    return lower.startsWith('los ') ? 'los · m' : 'el · m';
  }
  return lower.startsWith('las ') ? 'las · f' : 'la · f';
}

export function getPillClasses(type: CardItem['type'], onDarkCanvas = false): string {
  if (onDarkCanvas) {
    if (type === 'm') return 'bg-[#DCE7EB] text-[#2E515E]';
    if (type === 'f') return 'bg-[#EFE4DC] text-[#6E4836]';
    return 'bg-[#E2EAE6] text-[#35534C]';
  }
  if (type === 'm') return 'bg-[#DCE7EB] text-[#2E515E]';
  if (type === 'f') return 'bg-[#EFE4DC] text-[#6E4836]';
  return 'bg-[#E2EAE6] text-[#35534C]';
}
