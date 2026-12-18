import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Flag,
  Pause,
  Play,
  RotateCw,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import {
  CardItem,
  GameSettings,
  Player,
  RoundCardOutcome,
} from '../types';
import { DETECTIVE_STARTER_QUESTIONS } from '../data/deck';
import {
  getAsymmetryRole,
  getPillClasses,
  getPillLabel,
} from '../utils/gameLogic';
import {
  playCorrectSound,
  playCountdownPip,
  playPassSound,
  playRoundEndSound,
  speakLatAmSpanish,
  stopSpeaking,
  triggerHaptic,
} from '../utils/audio';
import { TiltAction, useTiltSensor } from '../hooks/useTiltSensor';
import { useWakeLock } from '../hooks/useWakeLock';
import { SafetyBadge } from './SafetyBadge';

interface ActiveGameScreenProps {
  deck: CardItem[];
  guesser: Player;
  reader: Player;
  settings: GameSettings;
  isRepasoDeck: boolean;
  currentCoopStreak: number;
  onFinishRound: (outcomes: RoundCardOutcome[]) => void;
  onCancelToHome: () => void;
}

type PlayPhase = 'detective-starter' | 'countdown' | 'playing' | 'paused';

const DETECTIVE_RESPONSES = ['Sí', 'No', 'Más o menos', 'Cerca', 'Lejos'];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const ActiveGameScreen: React.FC<ActiveGameScreenProps> = ({
  deck,
  guesser,
  reader,
  settings,
  isRepasoDeck,
  currentCoopStreak,
  onFinishRound,
  onCancelToHome,
}) => {
  const isDetective = settings.mode === 'detective';
  const totalTimeSec = isDetective ? settings.detectiveTimer : settings.puenteTimer;
  const isTimed = totalTimeSec > 0;
  const asymmetryRole = getAsymmetryRole(guesser, reader);

  const [phase, setPhase] = useState<PlayPhase>(
    isDetective ? 'detective-starter' : 'countdown'
  );
  const [starterSeconds, setStarterSeconds] = useState(5);
  const [countdownNum, setCountdownNum] = useState(3);
  const [timeLeft, setTimeLeft] = useState<number>(totalTimeSec);
  const [cardIndex, setCardIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<RoundCardOutcome[]>([]);
  const [flashState, setFlashState] = useState<TiltAction | null>(null);
  const [peekVisible, setPeekVisible] = useState(false);
  const [currentCardPeeked, setCurrentCardPeeked] = useState(false);
  const [showEqualHelpers, setShowEqualHelpers] = useState(settings.sameLevelHelpers);
  const [spokenHintPulse, setSpokenHintPulse] = useState(false);

  // Portrait guard
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [portraitOverride, setPortraitOverride] = useState(false);

  const outcomesRef = useRef<RoundCardOutcome[]>([]);
  const flashTimeoutRef = useRef<number | null>(null);
  const peekTimeoutRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const lockActionRef = useRef(false);

  const currentCard: CardItem | undefined = deck[cardIndex];
  const darkPlay = settings.activePlayDark;

  const waitingForRotation = isPortrait && !portraitOverride;

  // Keep screen awake during active countdown & playing (release on pause/end)
  useWakeLock(phase === 'countdown' || phase === 'playing' || phase === 'detective-starter');

  useEffect(() => {
    const checkOrient = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', checkOrient);
    window.addEventListener('orientationchange', checkOrient);
    return () => {
      window.removeEventListener('resize', checkOrient);
      window.removeEventListener('orientationchange', checkOrient);
      stopSpeaking();
      if (flashTimeoutRef.current) window.clearTimeout(flashTimeoutRef.current);
      if (peekTimeoutRef.current) window.clearTimeout(peekTimeoutRef.current);
    };
  }, []);

  const concludeRound = useCallback(
    (finalOutcomes: RoundCardOutcome[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopSpeaking();
      playRoundEndSound(settings.soundEnabled);
      triggerHaptic('end', settings.hapticsEnabled);
      onFinishRound(finalOutcomes);
    },
    [onFinishRound, settings.hapticsEnabled, settings.soundEnabled]
  );

  // Phase 1 (Detective only): 5-second starter question banner
  useEffect(() => {
    if (phase !== 'detective-starter' || waitingForRotation) return;
    if (starterSeconds <= 0) {
      setPhase('countdown');
      return;
    }
    const id = window.setTimeout(() => {
      setStarterSeconds((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, starterSeconds, waitingForRotation]);

  // Phase 2: 3-2-1 Countdown + auto-zero tilt calibration
  useEffect(() => {
    if (phase !== 'countdown' || waitingForRotation) return;
    if (countdownNum <= 0) {
      playCountdownPip(settings.soundEnabled, true);
      triggerHaptic('correct', settings.hapticsEnabled);
      setPhase('playing');
      return;
    }
    playCountdownPip(settings.soundEnabled, false);
    triggerHaptic('tick', settings.hapticsEnabled);
    const id = window.setTimeout(() => {
      setCountdownNum((n) => n - 1);
    }, 850);
    return () => window.clearTimeout(id);
  }, [phase, countdownNum, waitingForRotation, settings.soundEnabled, settings.hapticsEnabled]);

  // Active round timer
  useEffect(() => {
    if (phase !== 'playing' || !isTimed || waitingForRotation) return;
    if (timeLeft <= 0) {
      concludeRound(outcomesRef.current);
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, isTimed, timeLeft, waitingForRotation, concludeRound]);

  const handleCardAction = useCallback(
    (action: TiltAction) => {
      if (phase !== 'playing' || waitingForRotation || !currentCard || lockActionRef.current) {
        return;
      }

      lockActionRef.current = true;
      stopSpeaking();
      setPeekVisible(false);

      if (action === 'correct') {
        playCorrectSound(settings.soundEnabled);
        triggerHaptic('correct', settings.hapticsEnabled);
      } else {
        playPassSound(settings.soundEnabled);
        triggerHaptic('pass', settings.hapticsEnabled);
      }

      const nextOutcome: RoundCardOutcome = {
        card: currentCard,
        status: action,
        peeked: currentCardPeeked,
      };
      const updated = [...outcomesRef.current, nextOutcome];
      outcomesRef.current = updated;
      setOutcomes(updated);
      setFlashState(action);

      flashTimeoutRef.current = window.setTimeout(() => {
        setFlashState(null);
        setCurrentCardPeeked(false);
        lockActionRef.current = false;

        if (cardIndex + 1 >= deck.length) {
          concludeRound(updated);
        } else {
          setCardIndex((idx) => idx + 1);
        }
      }, 420);
    },
    [
      phase,
      waitingForRotation,
      currentCard,
      currentCardPeeked,
      settings.soundEnabled,
      settings.hapticsEnabled,
      cardIndex,
      deck.length,
      concludeRound,
    ]
  );

  // Forehead Tilt Sensor (auto-zero during countdown, active during play)
  useTiltSensor({
    active: phase === 'playing' && !waitingForRotation,
    calibrating: phase === 'countdown' && !waitingForRotation,
    invertTilt: settings.invertTilt,
    onTrigger: handleCardAction,
  });

  // Keyboard shortcuts for desktop/tabletop testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing' || waitingForRotation) return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleCardAction('correct');
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handleCardAction('pass');
      } else if (e.key === 'Escape') {
        setPhase('paused');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, waitingForRotation, handleCardAction]);

  const handlePeekGloss = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDetective || asymmetryRole === 'guesser-higher') return;
    setCurrentCardPeeked(true);
    setPeekVisible((prev) => {
      const next = !prev;
      if (peekTimeoutRef.current) window.clearTimeout(peekTimeoutRef.current);
      if (next) {
        peekTimeoutRef.current = window.setTimeout(() => {
          setPeekVisible(false);
        }, 2600);
      }
      return next;
    });
  };

  const handlePlayAudioHint = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentCard) return;
    speakLatAmSpanish(currentCard.detective.audioHint);
    setSpokenHintPulse(true);
    window.setTimeout(() => setSpokenHintPulse(false), 1400);
  };

  const correctCount = outcomes.filter((o) => o.status === 'correct').length;
  const starterCategory = deck[0]?.category || settings.selectedCategories[0] || 'Vida diaria';
  const starterQuestions = DETECTIVE_STARTER_QUESTIONS[starterCategory];

  const surfaceClass = darkPlay
    ? 'bg-[#1E2C29] text-[#F4F7F5]'
    : 'bg-[#E8EEEC] text-[#1E2C29]';

  const mutedTextClass = darkPlay ? 'text-[#A9BEB8]' : 'text-[#516661]';
  const cardSurfaceClass = darkPlay
    ? 'bg-[#253632] border-[#384E48]'
    : 'bg-[#FFFFFF] border-[#C9D4D0]';

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col select-none overflow-hidden ${surfaceClass}`}
    >
      {/* Full-Screen Flash Feedback Overlay */}
      {flashState && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity ${
            flashState === 'correct'
              ? 'bg-[#3E7A5F] text-[#F4F7F5]'
              : 'bg-[#8A6D5D] text-[#F4F7F5]'
          }`}
        >
          <div className="flex items-center gap-3">
            {flashState === 'correct' ? (
              <Check className="w-12 h-12 sm:w-16 sm:h-16 stroke-[2.75]" />
            ) : (
              <SkipForward className="w-12 h-12 sm:w-16 sm:h-16 stroke-[2.5]" />
            )}
            <span className="text-4xl sm:text-6xl font-extrabold tracking-tight">
              {flashState === 'correct' ? '¡Listo!' : '¡Paso!'}
            </span>
          </div>
        </div>
      )}

      {/* Portrait Orientation Guard Overlay */}
      {waitingForRotation && (
        <div className="fixed inset-0 z-50 bg-[#1E2C29] text-[#F4F7F5] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#273A35] border border-[#4F7068] flex items-center justify-center mb-5">
            <RotateCw className="w-8 h-8 text-[#9BBFB6]" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Gira tu teléfono</h2>
          <p className="mt-2 max-w-xs text-sm text-[#B7C9C4] leading-relaxed">
            Pon la pantalla en horizontal sobre la frente de <strong>{guesser.name}</strong>{' '}
            para leer más cómodo y usar la inclinación.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={() => setPortraitOverride(true)}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#4F7068] text-[#F4F7F5] text-sm font-bold hover:bg-[#3F5C55]"
            >
              Jugar en vertical
            </button>
            <button
              type="button"
              onClick={onCancelToHome}
              className="min-h-[48px] px-4 rounded-xl border border-[#3B514B] text-[#B7C9C4] text-sm font-semibold hover:bg-[#273A35]"
            >
              Salir
            </button>
          </div>
        </div>
      )}

      {/* Phase: Detective 5-Second Starter Questions Banner */}
      {phase === 'detective-starter' && !waitingForRotation && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center">
          <div className="w-full max-w-2xl rounded-3xl border p-6 sm:p-8 space-y-5 text-left shadow-sm bg-[#253632] border-[#3B514B] text-[#F4F7F5]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-xs font-bold text-[#97BEB4]">
                  MODO DETECTIVE · {starterCategory}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold mt-1">
                  Preguntas iniciales para {guesser.name}
                </h2>
              </div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#97BEB4] shrink-0">
                {starterSeconds}s
              </div>
            </div>

            <ul className="space-y-2.5">
              {starterQuestions.map((q, idx) => (
                <li
                  key={q}
                  className="rounded-xl bg-[#1E2C29] border border-[#354B45] px-4 py-3 text-base sm:text-lg font-semibold flex items-center gap-3"
                >
                  <span className="font-mono-tabular text-xs font-bold text-[#97BEB4]">
                    0{idx + 1}
                  </span>
                  <span>{q}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#A9BEB8]">
                {reader.name} solo responde: Sí · No · Más o menos · Cerca · Lejos
              </span>
              <button
                type="button"
                onClick={() => setPhase('countdown')}
                className="min-h-[44px] px-5 rounded-xl bg-[#4F7068] text-[#F4F7F5] text-sm font-bold hover:bg-[#3F5C55] whitespace-nowrap shrink-0"
              >
                Continuar ya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Phase: 3-2-1 Countdown + Auto-Zero Orientation Calibration */}
      {phase === 'countdown' && !waitingForRotation && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <p className="font-mono-tabular text-xs sm:text-sm font-bold text-[#97BEB4] mb-2">
            {guesser.name} adivina · {reader.name} da pistas
          </p>
          <div className="font-mono-tabular text-7xl sm:text-9xl font-bold tracking-tight my-3">
            {countdownNum > 0 ? countdownNum : '¡Ya!'}
          </div>
          <p className={`text-sm sm:text-base max-w-md ${mutedTextClass}`}>
            Coloca el teléfono en la frente y quédate quieto un segundo para calibrar la inclinación.
          </p>
          <button
            type="button"
            onClick={onCancelToHome}
            className="mt-8 min-h-[44px] px-4 rounded-xl border border-[#3B514B] text-xs font-semibold text-[#A9BEB8] hover:bg-[#273A35]"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Phase: Active Playing Screen */}
      {(phase === 'playing' || phase === 'paused') && currentCard && (
        <>
          {/* Compact Top HUD */}
          <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 pt-safe pb-2">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`font-mono-tabular text-sm sm:text-base font-bold ${
                  darkPlay ? 'text-[#7BC4A3]' : 'text-[#2D6149]'
                }`}
              >
                ¡Listo! {correctCount}
              </span>
              {settings.mode === 'puente' && settings.coopGoalEnabled && (
                <span className={`font-mono-tabular text-xs ${mutedTextClass} hidden sm:inline`}>
                  Meta {currentCoopStreak + correctCount}/{settings.coopGoalTarget}
                </span>
              )}
              <span className="hidden xs:inline text-[#4F7068]" aria-hidden="true">
                ·
              </span>
              <SafetyBadge mode={settings.safetyValve} onDark={darkPlay} />
            </div>

            {/* Timer */}
            <div
              className={`font-mono-tabular text-lg sm:text-2xl font-bold tracking-tight ${
                isTimed && timeLeft <= 10
                  ? 'text-[#E3A688]'
                  : darkPlay
                    ? 'text-[#F4F7F5]'
                    : 'text-[#1E2C29]'
              }`}
            >
              {isTimed ? formatTimer(timeLeft) : 'Sin tiempo'}
            </div>

            {/* Pause & End Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {!isDetective && asymmetryRole === 'equal' && (
                <button
                  type="button"
                  onClick={() => setShowEqualHelpers((v) => !v)}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-[11px] font-semibold whitespace-nowrap ${
                    darkPlay
                      ? 'border-[#3B514B] bg-[#253632] text-[#C5D6D1]'
                      : 'border-[#C9D4D0] bg-[#FFFFFF] text-[#354844]'
                  }`}
                >
                  {showEqualHelpers ? 'Ocultar ayudas' : 'Ver ayudas'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
                aria-label={phase === 'paused' ? 'Reanudar' : 'Pausar'}
                className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center ${
                  darkPlay
                    ? 'border-[#3B514B] bg-[#253632] text-[#F4F7F5]'
                    : 'border-[#C9D4D0] bg-[#FFFFFF] text-[#1E2C29]'
                }`}
              >
                {phase === 'paused' ? (
                  <Play className="w-4 h-4" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => concludeRound(outcomesRef.current)}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  darkPlay
                    ? 'border-[#3B514B] bg-[#253632] text-[#F4F7F5] hover:bg-[#314742]'
                    : 'border-[#C9D4D0] bg-[#FFFFFF] text-[#1E2C29] hover:bg-[#F4F7F5]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Terminar</span>
              </button>
            </div>
          </header>

          {/* Main Interactive Area with Discreet Left/Right Fallback Tap Zones */}
          <main className="relative flex-1 flex items-center justify-center px-3 sm:px-6 py-2 overflow-hidden">
            {/* Left Side Touch Fallback Zone = ¡Paso! */}
            <button
              type="button"
              onClick={() => handleCardAction('pass')}
              aria-label="¡Paso! (zona izquierda)"
              className="absolute inset-y-0 left-0 w-[22%] z-10 flex items-end justify-start p-3 sm:p-5 text-left group focus-visible:outline-none"
            >
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-opacity opacity-75 group-hover:opacity-100 ${
                  darkPlay
                    ? 'bg-[#8A6D5D]/30 text-[#E8CFC2] border border-[#8A6D5D]/60'
                    : 'bg-[#EFE4DC] text-[#6E4836] border border-[#C9B3A6]'
                }`}
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>¡Paso!</span>
              </span>
            </button>

            {/* Right Side Touch Fallback Zone = ¡Listo! */}
            <button
              type="button"
              onClick={() => handleCardAction('correct')}
              aria-label="¡Listo! (zona derecha)"
              className="absolute inset-y-0 right-0 w-[22%] z-10 flex items-end justify-end p-3 sm:p-5 text-right group focus-visible:outline-none"
            >
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-opacity opacity-75 group-hover:opacity-100 ${
                  darkPlay
                    ? 'bg-[#3E7A5F]/35 text-[#B4E6CE] border border-[#3E7A5F]/70'
                    : 'bg-[#E2EAE6] text-[#285741] border border-[#9BBFB0]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>¡Listo!</span>
              </span>
            </button>

            {/* Center Forehead Card */}
            <div
              key={currentCard.id}
              onClick={!isDetective ? handlePeekGloss : undefined}
              className={`relative z-20 w-full max-w-2xl rounded-3xl border px-5 py-4 sm:px-8 sm:py-6 text-center animate-card-enter ${cardSurfaceClass} ${
                !isDetective && asymmetryRole !== 'guesser-higher' ? 'cursor-pointer' : ''
              }`}
            >
              {/* Top Metadata Line: Gender/Type Pill + Category + Tier */}
              <div className="flex flex-wrap items-center justify-center gap-2 mb-2.5">
                <span
                  className={`font-mono-tabular text-xs font-bold px-2.5 py-0.5 rounded-md ${getPillClasses(
                    currentCard.type,
                    darkPlay
                  )}`}
                >
                  {getPillLabel(currentCard.type, currentCard.es)}
                </span>
                <span className={`font-mono-tabular text-xs ${mutedTextClass}`}>
                  {currentCard.category} · T{currentCard.tier}
                  {isRepasoDeck ? ' · Repaso' : ''}
                </span>
              </div>

              {/* Primary Target Spanish Word / Phrase */}
              <h1
                className="font-extrabold tracking-tight leading-[1.08] text-balance"
                style={{ fontSize: 'clamp(2.1rem, 6.4vw, 4.35rem)' }}
              >
                {currentCard.es}
              </h1>

              {/* English Gloss (Always visible in Detective & Guesser-Higher; Tap-to-peek otherwise) */}
              {isDetective || asymmetryRole === 'guesser-higher' ? (
                <p
                  className={`mt-1.5 text-base sm:text-xl font-semibold ${
                    darkPlay ? 'text-[#C2D4CE]' : 'text-[#435853]'
                  }`}
                >
                  {currentCard.en}
                </p>
              ) : (
                <div className="mt-2 min-h-[28px] flex items-center justify-center">
                  {peekVisible ? (
                    <span
                      className={`text-base sm:text-lg font-semibold ${
                        darkPlay ? 'text-[#97BEB4]' : 'text-[#35534C]'
                      }`}
                    >
                      {currentCard.en}
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs ${mutedTextClass}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Toca la tarjeta para ver el significado</span>
                    </span>
                  )}
                </div>
              )}

              {/* Optional LatAm Note */}
              {currentCard.latamNote && (
                <p
                  className={`mt-1 font-mono-tabular text-[11px] sm:text-xs ${mutedTextClass}`}
                >
                  {currentCard.latamNote}
                </p>
              )}

              {/* ============ PUENTE MODE SCAFFOLDING ============ */}
              {!isDetective && (
                <div
                  className={`mt-4 pt-3.5 border-t ${
                    darkPlay ? 'border-[#384E48]' : 'border-[#DCE5E2]'
                  }`}
                >
                  {asymmetryRole === 'guesser-lower' && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span
                        className={`font-mono-tabular text-xs font-bold ${
                          darkPlay ? 'text-[#E0B7A4]' : 'text-[#6E4836]'
                        }`}
                      >
                        No decir:
                      </span>
                      {currentCard.puente.taboo.map((word) => (
                        <span
                          key={word}
                          className={`rounded-lg px-3 py-1 text-sm sm:text-base font-bold border ${
                            darkPlay
                              ? 'bg-[#8A6D5D]/25 border-[#8A6D5D]/50 text-[#F4E3DA]'
                              : 'bg-[#EFE4DC] border-[#D4B8A8] text-[#6E4836]'
                          }`}
                        >
                          {word}
                        </span>
                      ))}
                    </div>
                  )}

                  {asymmetryRole === 'guesser-higher' && (
                    <div className="space-y-2.5">
                      <p
                        className={`text-sm sm:text-base font-semibold ${
                          darkPlay ? 'text-[#A7CFC4]' : 'text-[#35534C]'
                        }`}
                      >
                        “{currentCard.puente.starter}”
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <span className={`font-mono-tabular text-[11px] ${mutedTextClass}`}>
                          Apoyo:
                        </span>
                        {currentCard.puente.helpers.map((word) => (
                          <span
                            key={word}
                            className={`rounded-lg px-2.5 py-1 text-xs sm:text-sm font-semibold ${
                              darkPlay
                                ? 'bg-[#1E2C29] text-[#DCE9E5] border border-[#3D564F]'
                                : 'bg-[#F4F7F5] text-[#1E2C29] border border-[#C9D4D0]'
                            }`}
                          >
                            {word}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {asymmetryRole === 'equal' && showEqualHelpers && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className={`font-mono-tabular text-[11px] ${mutedTextClass}`}>
                        Ideas:
                      </span>
                      {currentCard.puente.helpers.map((word) => (
                        <span
                          key={word}
                          className={`rounded-lg px-2.5 py-1 text-xs sm:text-sm font-semibold ${
                            darkPlay
                              ? 'bg-[#1E2C29] text-[#DCE9E5] border border-[#3D564F]'
                              : 'bg-[#F4F7F5] text-[#1E2C29] border border-[#C9D4D0]'
                          }`}
                        >
                          {word}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ============ DETECTIVE MODE SCAFFOLDING ============ */}
              {isDetective && (
                <div
                  className={`mt-3.5 pt-3 border-t space-y-2.5 ${
                    darkPlay ? 'border-[#384E48]' : 'border-[#DCE5E2]'
                  }`}
                >
                  {/* 5 Static Response Chips */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono-tabular text-xs sm:text-sm font-bold">
                    {DETECTIVE_RESPONSES.map((chip, idx) => (
                      <React.Fragment key={chip}>
                        <span
                          className={
                            darkPlay ? 'text-[#DCE9E5]' : 'text-[#2E4843]'
                          }
                        >
                          {chip}
                        </span>
                        {idx < DETECTIVE_RESPONSES.length - 1 && (
                          <span className="text-[#5C7680]" aria-hidden="true">
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  {/* 3 Compact Yes/No Quick Facts */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-left">
                    {currentCard.detective.facts.map((fact) => (
                      <div
                        key={fact}
                        className={`rounded-xl px-3 py-1.5 text-xs font-medium text-center ${
                          darkPlay
                            ? 'bg-[#1E2C29] text-[#D2E0DC] border border-[#344A44]'
                            : 'bg-[#F4F7F5] text-[#354844] border border-[#C9D4D0]'
                        }`}
                      >
                        {fact}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </main>

          {/* Detective Large Bottom-Edge Spoken Audio Hint Button */}
          {isDetective && (
            <footer className="relative z-20 px-4 sm:px-6 pb-safe pt-1">
              <div className="mx-auto max-w-2xl">
                <button
                  type="button"
                  onClick={handlePlayAudioHint}
                  className={`w-full min-h-[52px] rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-colors ${
                    spokenHintPulse
                      ? 'bg-[#3E7A5F] text-[#F4F7F5]'
                      : 'bg-[#4F7068] hover:bg-[#3F5C55] text-[#F4F7F5]'
                  }`}
                >
                  <Volume2 className="w-5 h-5 shrink-0" />
                  <span>
                    {spokenHintPulse
                      ? `Escuchando: “${currentCard.detective.audioHint}”`
                      : 'Pista en voz alta'}
                  </span>
                </button>
              </div>
            </footer>
          )}
        </>
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div className="fixed inset-0 z-50 bg-[#1E2C29]/90 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-3xl bg-[#253632] border border-[#3B514B] p-6 text-center text-[#F4F7F5]">
            <h2 className="text-2xl font-extrabold">Pausa</h2>
            <p className="text-xs font-mono-tabular text-[#A9BEB8] mt-1">
              {guesser.name} adivina · ¡Listo! {correctCount}
            </p>
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="w-full min-h-[48px] rounded-xl bg-[#4F7068] text-[#F4F7F5] font-bold text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Reanudar</span>
              </button>
              <button
                type="button"
                onClick={() => concludeRound(outcomesRef.current)}
                className="w-full min-h-[46px] rounded-xl bg-[#1E2C29] border border-[#3B514B] text-[#F4F7F5] font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Flag className="w-4 h-4" />
                <span>Terminar y revisar ronda</span>
              </button>
              <button
                type="button"
                onClick={onCancelToHome}
                className="w-full min-h-[44px] rounded-xl text-[#B7C9C4] text-xs font-semibold flex items-center justify-center gap-1.5 hover:text-white"
              >
                <X className="w-4 h-4" />
                <span>Salir sin guardar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
