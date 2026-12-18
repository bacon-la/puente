import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Home,
  Play,
  Star,
  Volume2,
} from 'lucide-react';
import {
  GameSettings,
  Player,
  RoundCardOutcome,
  RoundSummaryData,
} from '../types';
import { getPillClasses, getPillLabel } from '../utils/gameLogic';
import { speakLatAmSpanish } from '../utils/audio';

interface ReviewScreenProps {
  summary: RoundSummaryData;
  nextGuesser: Player;
  nextReader: Player;
  settings: GameSettings;
  repasoIds: string[];
  bestCoopStreak: number;
  onToggleRepaso: (cardId: string) => void;
  onNextTurn: () => void;
  onBackHome: () => void;
}

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  summary,
  nextGuesser,
  nextReader,
  settings,
  repasoIds,
  bestCoopStreak,
  onToggleRepaso,
  onNextTurn,
  onBackHome,
}) => {
  const [showCorrectList, setShowCorrectList] = useState(false);

  const repasoSet = new Set(repasoIds);
  const correctAll = summary.outcomes.filter((o) => o.status === 'correct');
  // Prioritize passed OR peeked words at the top ("Pasadas / Difíciles")
  const toughItems = summary.outcomes.filter(
    (o) => o.status === 'pass' || o.peeked
  );
  // Clean ¡Listo! items without peek
  const cleanCorrectItems = summary.outcomes.filter(
    (o) => o.status === 'correct' && !o.peeked
  );

  const renderWordRow = (item: RoundCardOutcome, idx: number) => {
    const { card } = item;
    const isBookmarked = repasoSet.has(card.id);

    return (
      <div
        key={`${card.id}-${idx}`}
        className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base sm:text-lg font-extrabold text-[#1E2C29] dark:text-[#F4F7F5]">
              {card.es}
            </span>
            <span
              className={`font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-md ${getPillClasses(
                card.type
              )}`}
            >
              {getPillLabel(card.type, card.es)}
            </span>
            {item.status === 'pass' ? (
              <span className="font-mono-tabular text-[11px] font-bold text-[#8A6D5D] dark:text-[#D9B19B]">
                Pasada
              </span>
            ) : item.peeked ? (
              <span className="font-mono-tabular text-[11px] font-bold text-[#5C7680] dark:text-[#9CB3BC]">
                Vio inglés
              </span>
            ) : null}
          </div>

          <p className="text-sm text-[#435853] dark:text-[#B5C6C1] mt-0.5">
            {card.en}
          </p>

          {card.latamNote && (
            <p className="mt-1 font-mono-tabular text-[11px] text-[#5C7680] dark:text-[#9BB2BA]">
              {card.latamNote}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => speakLatAmSpanish(card.es)}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] text-xs font-semibold text-[#1E2C29] dark:text-[#F4F7F5] inline-flex items-center gap-1.5 hover:bg-[#E8EEEC] dark:hover:bg-[#273935] whitespace-nowrap"
          >
            <Volume2 className="w-4 h-4 text-[#4F7068] dark:text-[#97BEB4]" />
            <span>Escuchar</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRepaso(card.id)}
            aria-pressed={isBookmarked}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isBookmarked
                ? 'bg-[#4F7068] text-[#F4F7F5] border-[#4F7068]'
                : 'bg-[#F4F7F5] dark:bg-[#172320] border-[#C9D4D0] dark:border-[#324641] text-[#435853] dark:text-[#B5C6C1] hover:border-[#4F7068]'
            }`}
          >
            <Star className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            <span>Repaso</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 pt-5 pb-32">
      {/* Round Summary Header Card */}
      <section className="rounded-3xl bg-[#1E2C29] text-[#F4F7F5] border border-[#324641] p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-[#A9BEB8]">
          <span>
            {summary.mode === 'puente' ? 'PUENTE' : 'DETECTIVE'}
            {summary.isRepasoDeck ? ' · REPASO' : ''}
          </span>
          <span>
            {summary.guesser.name} adivinó · {summary.reader.name} dio pistas
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Las que pasamos
            </h1>
            <p className="text-sm text-[#B8CAC5] mt-1">
              Repasa las palabras difíciles antes del siguiente turno.
            </p>
          </div>

          <div className="flex items-center gap-5 font-mono-tabular">
            <div className="text-right">
              <div className="text-3xl sm:text-4xl font-bold text-[#7BC4A3]">
                {correctAll.length}
              </div>
              <div className="text-[11px] text-[#A9BEB8]">¡Listo!</div>
            </div>
            <div className="h-9 w-px bg-[#354B45]" aria-hidden="true" />
            <div className="text-right">
              <div className="text-3xl sm:text-4xl font-bold text-[#E0B7A4]">
                {toughItems.length}
              </div>
              <div className="text-[11px] text-[#A9BEB8]">Difíciles</div>
            </div>
          </div>
        </div>

        {/* Co-op Goal Progress Strip */}
        {summary.mode === 'puente' && settings.coopGoalEnabled && (
          <div className="mt-5 pt-4 border-t border-[#324641] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
              <span className="text-[#DCE9E5] font-bold">
                Racha cooperativa: {summary.coopProgressAfter} / {settings.coopGoalTarget}
                {summary.coopGoalHit ? ' · ¡Meta lograda!' : ''}
              </span>
              <span className="text-[#97BEB4]">
                Mejor racha: {bestCoopStreak}
                {summary.newBestStreak ? ' (Nuevo récord)' : ''}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#2C3F3A] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#3E7A5F] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((summary.coopProgressAfter / settings.coopGoalTarget) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Empty round safeguard */}
      {summary.outcomes.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-8 text-center">
          <p className="text-sm font-semibold text-[#1E2C29] dark:text-[#F4F7F5]">
            No se registraron tarjetas en este turno.
          </p>
          <p className="text-xs text-[#5C7680] dark:text-[#9BB2BA] mt-1">
            Inicia el siguiente turno cuando estén listos.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Priority Section: Pasadas / Difíciles */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-extrabold text-[#1E2C29] dark:text-[#F4F7F5]">
                Pasadas / Difíciles
              </h2>
              <span className="font-mono-tabular text-xs font-bold text-[#8A6D5D] dark:text-[#D9B19B]">
                {toughItems.length}
              </span>
            </div>

            {toughItems.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] px-5 py-4 text-sm text-[#435853] dark:text-[#B5C6C1]">
                ¡Ronda limpia! No pasaron ni espiaron ninguna palabra.
              </div>
            ) : (
              <div className="space-y-2.5">
                {toughItems.map((item, idx) => renderWordRow(item, idx))}
              </div>
            )}
          </section>

          {/* Collapsible ¡Listo! Section */}
          {cleanCorrectItems.length > 0 && (
            <section>
              <button
                type="button"
                onClick={() => setShowCorrectList((v) => !v)}
                aria-expanded={showCorrectList}
                className="w-full min-h-[48px] rounded-2xl bg-[#F4F7F5] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] px-4 py-3 flex items-center justify-between text-left hover:bg-[#FFFFFF] dark:hover:bg-[#253632] transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-extrabold text-[#3E7A5F] dark:text-[#7BC4A3]">
                    ¡Listo!
                  </span>
                  <span className="font-mono-tabular text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                    {cleanCorrectItems.length}{' '}
                    {cleanCorrectItems.length === 1 ? 'palabra' : 'palabras'}
                  </span>
                </div>
                {showCorrectList ? (
                  <ChevronUp className="w-4 h-4 text-[#5C7680]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5C7680]" />
                )}
              </button>

              {showCorrectList && (
                <div className="mt-2.5 space-y-2.5">
                  {cleanCorrectItems.map((item, idx) => renderWordRow(item, idx))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Fixed Bottom Action Footer */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#E8EEEC]/95 dark:bg-[#15201D]/95 backdrop-blur-md border-t border-[#C9D4D0] dark:border-[#2C3F3A] px-4 pt-3 pb-safe">
        <div className="mx-auto max-w-4xl flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[50px] px-4 rounded-xl border border-[#C9D4D0] dark:border-[#324641] bg-[#FFFFFF] dark:bg-[#1E2C29] text-[#1E2C29] dark:text-[#F4F7F5] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#F4F7F5] dark:hover:bg-[#273935] whitespace-nowrap shrink-0"
          >
            <Home className="w-4 h-4" />
            <span>Inicio</span>
          </button>

          <button
            type="button"
            onClick={onNextTurn}
            className="flex-1 min-h-[50px] px-4 rounded-xl bg-[#4F7068] hover:bg-[#3F5C55] text-[#F4F7F5] text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span className="truncate">
              Siguiente turno · {nextGuesser.name} adivina ({nextReader.name} lee)
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
