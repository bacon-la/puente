import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Moon, Settings, Sun } from 'lucide-react';
import { BUILTIN_CARDS } from './data/deck';
import {
  CardItem,
  GameSettings,
  PersistedState,
  PlayerLevel,
  RoundCardOutcome,
  RoundSummaryData,
} from './types';
import {
  createBackupJson,
  loadPersistedState,
  parseBackupJson,
  savePersistedState,
} from './utils/storage';
import { buildRoundDeck, getNextTurnPair } from './utils/gameLogic';
import { unlockAudio } from './utils/audio';
import { requestTiltPermissionFromGesture } from './hooks/useTiltSensor';
import { SaguaroIcon } from './components/SaguaroIcon';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { SafetyBadge } from './components/SafetyBadge';
import { SetupScreen } from './components/SetupScreen';
import { DeckManagerScreen } from './components/DeckManagerScreen';
import { ActiveGameScreen } from './components/ActiveGameScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { SettingsModal } from './components/SettingsModal';

type AppView = 'setup' | 'playing' | 'review' | 'deck';

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [view, setView] = useState<AppView>('setup');
  const [showSettings, setShowSettings] = useState(false);

  // Active round state
  const [activeDeck, setActiveDeck] = useState<CardItem[]>([]);
  const [activeIsRepaso, setActiveIsRepaso] = useState(false);
  const [roundSummary, setRoundSummary] = useState<RoundSummaryData | null>(null);

  // Persist every state change cleanly to localStorage
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Sync Tailwind .dark class on <html> for Setup & Review theme
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.setupTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.setupTheme]);

  const allCards = useMemo(() => {
    // Custom cards override or extend built-in cards cleanly
    const customMap = new Map(state.customCards.map((c) => [c.id, c]));
    const merged = BUILTIN_CARDS.map((c) => customMap.get(c.id) || c);
    for (const custom of state.customCards) {
      if (!BUILTIN_CARDS.some((b) => b.id === custom.id)) {
        merged.unshift(custom);
      }
    }
    return merged;
  }, [state.customCards]);

  const guesser =
    state.players.find((p) => p.id === state.guesserId) ||
    state.players[1] ||
    state.players[0];
  const reader =
    state.players.find((p) => p.id === state.readerId) || state.players[0];

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const selectPair = useCallback((guesserId: string, readerId: string) => {
    setState((prev) => ({ ...prev, guesserId, readerId }));
  }, []);

  const swapPair = useCallback(() => {
    setState((prev) => ({
      ...prev,
      guesserId: prev.readerId,
      readerId: prev.guesserId,
    }));
  }, []);

  const addPlayer = useCallback((name: string, level: PlayerLevel) => {
    const id = `player-${Date.now().toString(36)}`;
    setState((prev) => ({
      ...prev,
      players: [...prev.players, { id, name, level }],
    }));
  }, []);

  const updatePlayer = useCallback((id: string, name: string, level: PlayerLevel) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === id ? { ...p, name, level } : p)),
    }));
  }, []);

  const deletePlayer = useCallback((id: string) => {
    setState((prev) => {
      if (prev.players.length <= 2) return prev;
      const remaining = prev.players.filter((p) => p.id !== id);
      const nextGuesser = remaining.some((p) => p.id === prev.guesserId)
        ? prev.guesserId
        : remaining[1].id;
      const nextReader =
        remaining.some((p) => p.id === prev.readerId) && prev.readerId !== nextGuesser
          ? prev.readerId
          : remaining.find((p) => p.id !== nextGuesser)?.id || remaining[0].id;
      return {
        ...prev,
        players: remaining,
        guesserId: nextGuesser,
        readerId: nextReader,
      };
    });
  }, []);

  const toggleRepaso = useCallback((cardId: string) => {
    setState((prev) => {
      const exists = prev.repasoIds.includes(cardId);
      return {
        ...prev,
        repasoIds: exists
          ? prev.repasoIds.filter((id) => id !== cardId)
          : [cardId, ...prev.repasoIds],
      };
    });
  }, []);

  const saveCustomCard = useCallback((card: CardItem) => {
    setState((prev) => {
      const exists = prev.customCards.some((c) => c.id === card.id);
      return {
        ...prev,
        customCards: exists
          ? prev.customCards.map((c) => (c.id === card.id ? card : c))
          : [card, ...prev.customCards],
      };
    });
  }, []);

  const deleteCustomCard = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customCards: prev.customCards.filter((c) => c.id !== id),
      repasoIds: prev.repasoIds.filter((rid) => rid !== id),
    }));
  }, []);

  const handleExportBackup = useCallback(() => {
    const json = createBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `puente-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [state]);

  const handleImportBackup = useCallback(
    (jsonText: string): { ok: boolean; message: string } => {
      const result = parseBackupJson(jsonText);
      if (!result.ok) {
        return { ok: false, message: result.error };
      }

      setState((prev) => {
        const mergedCustomMap = new Map(prev.customCards.map((c) => [c.id, c]));
        for (const card of result.customCards) {
          mergedCustomMap.set(card.id, card);
        }
        const mergedRepaso = Array.from(
          new Set([...result.repasoIds, ...prev.repasoIds])
        );
        return {
          ...prev,
          customCards: Array.from(mergedCustomMap.values()),
          repasoIds: mergedRepaso,
          players:
            result.players && result.players.length >= 2 ? result.players : prev.players,
          bestCoopStreak:
            result.bestCoopStreak !== undefined
              ? Math.max(prev.bestCoopStreak, result.bestCoopStreak)
              : prev.bestCoopStreak,
        };
      });

      return {
        ok: true,
        message: `Importado con éxito: ${result.customCards.length} tarjetas propias y ${result.repasoIds.length} marcadores de Repaso.`,
      };
    },
    []
  );

  // Start round — binds iOS DeviceOrientationEvent.requestPermission() directly inside user gesture
  const launchRound = useCallback(
    async (
      repasoOnly: boolean,
      overrideGuesserId?: string,
      overrideReaderId?: string
    ) => {
      unlockAudio();
      // Request iOS orientation permission inside the tap gesture; fall back gracefully if denied/unsupported
      await requestTiltPermissionFromGesture().catch(() => {});

      const g =
        state.players.find((p) => p.id === (overrideGuesserId || state.guesserId)) ||
        guesser;
      const r =
        state.players.find((p) => p.id === (overrideReaderId || state.readerId)) ||
        reader;

      const deck = buildRoundDeck({
        allCards,
        selectedCategories: state.settings.selectedCategories,
        guesser: g,
        reader: r,
        recentCardIds: state.recentCardIds,
        repasoOnlyIds: repasoOnly ? state.repasoIds : null,
      });

      if (deck.length === 0) return;

      setActiveDeck(deck);
      setActiveIsRepaso(repasoOnly);
      setView('playing');
    },
    [
      allCards,
      guesser,
      reader,
      state.guesserId,
      state.players,
      state.readerId,
      state.recentCardIds,
      state.repasoIds,
      state.settings.selectedCategories,
    ]
  );

  const handleFinishRound = useCallback(
    (outcomes: RoundCardOutcome[]) => {
      const correctCount = outcomes.filter((o) => o.status === 'correct').length;
      const seenIds = outcomes.map((o) => o.card.id);

      let coopBefore = state.currentCoopStreak;
      let coopAfter = state.currentCoopStreak;
      let coopGoalHit = false;
      let newBestStreak = false;

      if (state.settings.mode === 'puente' && state.settings.coopGoalEnabled) {
        coopAfter = coopBefore + correctCount;
        coopGoalHit = coopAfter >= state.settings.coopGoalTarget;
        if (coopAfter > state.bestCoopStreak) {
          newBestStreak = true;
        }
      }

      const nextPair = getNextTurnPair(state.players, guesser.id, reader.id);

      setRoundSummary({
        mode: state.settings.mode,
        guesser,
        reader,
        outcomes,
        isRepasoDeck: activeIsRepaso,
        coopProgressBefore: coopBefore,
        coopProgressAfter: coopAfter,
        coopGoalHit,
        newBestStreak,
      });

      setState((prev) => {
        const updatedRecent = Array.from(new Set([...prev.recentCardIds, ...seenIds])).slice(
          -80
        );
        const nextBest =
          prev.settings.mode === 'puente' && prev.settings.coopGoalEnabled
            ? Math.max(prev.bestCoopStreak, coopAfter)
            : prev.bestCoopStreak;

        return {
          ...prev,
          guesserId: nextPair.guesserId,
          readerId: nextPair.readerId,
          recentCardIds: updatedRecent,
          currentCoopStreak:
            prev.settings.mode === 'puente' && prev.settings.coopGoalEnabled
              ? coopGoalHit
                ? 0
                : coopAfter
              : prev.currentCoopStreak,
          bestCoopStreak: nextBest,
        };
      });

      setView('review');
    },
    [
      activeIsRepaso,
      guesser,
      reader,
      state.bestCoopStreak,
      state.currentCoopStreak,
      state.players,
      state.settings.coopGoalEnabled,
      state.settings.coopGoalTarget,
      state.settings.mode,
    ]
  );

  const handleNextTurnFromReview = useCallback(() => {
    const keepRepaso = Boolean(roundSummary?.isRepasoDeck && state.repasoIds.length > 0);
    launchRound(keepRepaso, state.guesserId, state.readerId);
  }, [launchRound, roundSummary?.isRepasoDeck, state.guesserId, state.readerId, state.repasoIds.length]);

  return (
    <div className="min-h-screen bg-[#E8EEEC] dark:bg-[#15201D] text-[#1E2C29] dark:text-[#F4F7F5] transition-colors">
      <OfflineIndicator />

      {/* Top Navigation Bar (Hidden during full-screen active play) */}
      {view !== 'playing' && (
        <header className="sticky top-0 z-30 bg-[#E8EEEC]/90 dark:bg-[#15201D]/90 backdrop-blur-md border-b border-[#C9D4D0] dark:border-[#2C3F3A]">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            {/* Zone 1: Brand wordmark */}
            <button
              type="button"
              onClick={() => setView('setup')}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F7068] rounded-lg"
            >
              <SaguaroIcon className="w-8 h-8 shrink-0" />
              <span className="text-lg font-extrabold tracking-tight text-[#1E2C29] dark:text-[#F4F7F5]">
                Puente
              </span>
            </button>

            {/* Zone 2: Clean single-line links & subtle corner safety badge */}
            <nav className="flex items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => setView(view === 'deck' ? 'setup' : 'deck')}
                className={`min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  view === 'deck'
                    ? 'text-[#4F7068] dark:text-[#97BEB4] underline underline-offset-4'
                    : 'text-[#354844] dark:text-[#C5D3CF] hover:text-[#1E2C29] dark:hover:text-white'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span>Mis tarjetas</span>
              </button>

              <div className="hidden md:flex items-center">
                <SafetyBadge mode={state.settings.safetyValve} />
              </div>
            </nav>

            {/* Zone 3: Compact utility actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:block">
                <PWAInstallButton compact />
              </div>

              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    setupTheme: state.settings.setupTheme === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label="Cambiar tema claro u oscuro"
                className="min-h-[40px] min-w-[40px] rounded-xl text-[#435853] dark:text-[#B5C6C1] hover:bg-[#DCE5E2] dark:hover:bg-[#243430] flex items-center justify-center transition-colors"
              >
                {state.settings.setupTheme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                aria-label="Abrir ajustes"
                className="min-h-[40px] min-w-[40px] rounded-xl text-[#435853] dark:text-[#B5C6C1] hover:bg-[#DCE5E2] dark:hover:bg-[#243430] flex items-center justify-center transition-colors"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Views */}
      {view === 'setup' && (
        <SetupScreen
          players={state.players}
          guesserId={guesser.id}
          readerId={reader.id}
          settings={state.settings}
          allCards={allCards}
          repasoIds={state.repasoIds}
          currentCoopStreak={state.currentCoopStreak}
          bestCoopStreak={state.bestCoopStreak}
          onUpdateSettings={updateSettings}
          onSelectPair={selectPair}
          onSwapPair={swapPair}
          onAddPlayer={addPlayer}
          onUpdatePlayer={updatePlayer}
          onDeletePlayer={deletePlayer}
          onStartRound={(repasoOnly) => launchRound(repasoOnly)}
          onResetCoopStreak={() =>
            setState((prev) => ({ ...prev, currentCoopStreak: 0 }))
          }
        />
      )}

      {view === 'deck' && (
        <DeckManagerScreen
          allCards={allCards}
          customCards={state.customCards}
          repasoIds={state.repasoIds}
          onBack={() => setView('setup')}
          onSaveCustomCard={saveCustomCard}
          onDeleteCustomCard={deleteCustomCard}
          onToggleRepaso={toggleRepaso}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />
      )}

      {view === 'playing' && (
        <ActiveGameScreen
          deck={activeDeck}
          guesser={guesser}
          reader={reader}
          settings={state.settings}
          isRepasoDeck={activeIsRepaso}
          currentCoopStreak={state.currentCoopStreak}
          onFinishRound={handleFinishRound}
          onCancelToHome={() => setView('setup')}
        />
      )}

      {view === 'review' && roundSummary && (
        <ReviewScreen
          summary={roundSummary}
          nextGuesser={guesser}
          nextReader={reader}
          settings={state.settings}
          repasoIds={state.repasoIds}
          bestCoopStreak={state.bestCoopStreak}
          onToggleRepaso={toggleRepaso}
          onNextTurn={handleNextTurnFromReview}
          onBackHome={() => setView('setup')}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={state.settings}
          onUpdateSettings={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
