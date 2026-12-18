import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  Edit3,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  CardItem,
  CategoryName,
  DetectiveTimerSeconds,
  GameSettings,
  Player,
  PlayerLevel,
  PLAYER_LEVELS,
  PuenteTimerSeconds,
  SafetyValveMode,
} from '../types';
import { CATEGORY_SHORT_DESC } from '../data/deck';
import { getAsymmetrySummary } from '../utils/gameLogic';
import { SAFETY_VALVE_META } from './SafetyBadge';

interface SetupScreenProps {
  players: Player[];
  guesserId: string;
  readerId: string;
  settings: GameSettings;
  allCards: CardItem[];
  repasoIds: string[];
  currentCoopStreak: number;
  bestCoopStreak: number;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSelectPair: (guesserId: string, readerId: string) => void;
  onSwapPair: () => void;
  onAddPlayer: (name: string, level: PlayerLevel) => void;
  onUpdatePlayer: (id: string, name: string, level: PlayerLevel) => void;
  onDeletePlayer: (id: string) => void;
  onStartRound: (repasoOnly: boolean) => void;
  onResetCoopStreak: () => void;
}

const PUENTE_TIMERS: PuenteTimerSeconds[] = [60, 90, 120];
const DETECTIVE_TIMERS: { value: DetectiveTimerSeconds; label: string }[] = [
  { value: 0, label: 'Sin tiempo' },
  { value: 120, label: '2 min' },
  { value: 180, label: '3 min' },
];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  players,
  guesserId,
  readerId,
  settings,
  allCards,
  repasoIds,
  currentCoopStreak,
  bestCoopStreak,
  onUpdateSettings,
  onSelectPair,
  onSwapPair,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  onStartRound,
  onResetCoopStreak,
}) => {
  const [showPlayerEditor, setShowPlayerEditor] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLevel, setNewLevel] = useState<PlayerLevel>('Bases');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editLevel, setEditLevel] = useState<PlayerLevel>('Bases');

  const guesser = players.find((p) => p.id === guesserId) || players[1] || players[0];
  const reader = players.find((p) => p.id === readerId) || players[0];
  const asymmetry = getAsymmetrySummary(guesser, reader);

  const activeDeckCount = allCards.filter((c) =>
    settings.selectedCategories.includes(c.category)
  ).length;

  const repasoCount = allCards.filter((c) => repasoIds.includes(c.id)).length;

  const toggleCategory = (cat: CategoryName) => {
    const exists = settings.selectedCategories.includes(cat);
    if (exists && settings.selectedCategories.length === 1) {
      return; // Always keep at least one category selected
    }
    const next = exists
      ? settings.selectedCategories.filter((c) => c !== cat)
      : [...settings.selectedCategories, cat];
    onUpdateSettings({ selectedCategories: next });
  };

  const handleGuesserPick = (id: string) => {
    if (id === reader.id) {
      onSelectPair(id, guesser.id);
    } else {
      onSelectPair(id, reader.id);
    }
  };

  const handleReaderPick = (id: string) => {
    if (id === guesser.id) {
      onSelectPair(reader.id, id);
    } else {
      onSelectPair(guesser.id, id);
    }
  };

  const handleCreatePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddPlayer(trimmed, newLevel);
    setNewName('');
    setNewLevel('Bases');
  };

  const startEditing = (p: Player) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditLevel(p.level);
  };

  const saveEdit = (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdatePlayer(id, trimmed, editLevel);
    setEditingId(null);
  };

  const categoryCounts = ALL_CATEGORIES.reduce<Record<CategoryName, number>>((acc, cat) => {
    acc[cat] = allCards.filter((c) => c.category === cat).length;
    return acc;
  }, {} as Record<CategoryName, number>);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 pt-5 pb-32 lg:pb-12">
      {/* Mode Switcher Bar */}
      <section className="mb-6">
        <div
          role="tablist"
          aria-label="Modo de juego"
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#DCE5E2] dark:bg-[#1C2926] p-1.5 border border-[#C9D4D0] dark:border-[#2E413C]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={settings.mode === 'puente'}
            onClick={() => onUpdateSettings({ mode: 'puente' })}
            className={`min-h-[48px] rounded-xl px-4 py-2.5 text-left transition-all ${
              settings.mode === 'puente'
                ? 'bg-[#FFFFFF] dark:bg-[#2A3C37] text-[#1E2C29] dark:text-[#F4F7F5] shadow-xs border border-[#C9D4D0]/70 dark:border-[#3E5650]'
                : 'text-[#4B615C] dark:text-[#9DB2AC] hover:text-[#1E2C29] dark:hover:text-[#F4F7F5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-base">Puente</span>
              <span className="font-mono-tabular text-[11px] text-[#5C7680] dark:text-[#9CB3BC]">
                Pistas
              </span>
            </div>
            <p className="text-xs text-[#516661] dark:text-[#A4B7B2] mt-0.5 line-clamp-1">
              Ronda rápida en pareja con pistas asimétricas
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={settings.mode === 'detective'}
            onClick={() => onUpdateSettings({ mode: 'detective' })}
            className={`min-h-[48px] rounded-xl px-4 py-2.5 text-left transition-all ${
              settings.mode === 'detective'
                ? 'bg-[#FFFFFF] dark:bg-[#2A3C37] text-[#1E2C29] dark:text-[#F4F7F5] shadow-xs border border-[#C9D4D0]/70 dark:border-[#3E5650]'
                : 'text-[#4B615C] dark:text-[#9DB2AC] hover:text-[#1E2C29] dark:hover:text-[#F4F7F5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-base">Detective</span>
              <span className="font-mono-tabular text-[11px] text-[#5C7680] dark:text-[#9CB3BC]">
                Sí o No
              </span>
            </div>
            <p className="text-xs text-[#516661] dark:text-[#A4B7B2] mt-0.5 line-clamp-1">
              Preguntas de Sí o No con pista hablada
            </p>
          </button>
        </div>
      </section>

      {/* Responsive 2-column grid on desktop, single thumb-friendly flow on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Players, Asymmetric Pairing, Timer & Safety Valve */}
        <div className="lg:col-span-7 space-y-5">
          {/* Turn Picker & Players Card */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                  Turno actual
                </h2>
                <p className="text-xs text-[#5C7680] dark:text-[#9BB2BA] mt-0.5">
                  Se intercambian automáticamente al terminar cada ronda
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlayerEditor((v) => !v)}
                className="min-h-[40px] px-3 rounded-xl border border-[#C9D4D0] dark:border-[#354B45] bg-[#F4F7F5] dark:bg-[#253632] text-xs font-semibold text-[#1E2C29] dark:text-[#F4F7F5] hover:bg-[#E8EEEC] dark:hover:bg-[#2F443F] transition-colors whitespace-nowrap shrink-0"
              >
                {showPlayerEditor ? 'Listo' : 'Jugadores'}
              </button>
            </div>

            {/* Guesser & Reader Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-center">
              {/* Guesser */}
              <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0]/80 dark:border-[#2C3F3A] p-3.5">
                <span className="block text-xs font-semibold text-[#5C7680] dark:text-[#9BB2BA] mb-2">
                  ¿Quién adivina? (teléfono en frente)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => {
                    const selected = p.id === guesser.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleGuesserPick(p.id)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                          selected
                            ? 'bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5]'
                            : 'bg-[#FFFFFF] dark:bg-[#23332F] text-[#354844] dark:text-[#C5D3CF] border border-[#C9D4D0] dark:border-[#344843]'
                        }`}
                      >
                        <span>{p.name}</span>
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            selected
                              ? 'text-[#B8D1CA]'
                              : 'text-[#5C7680] dark:text-[#96AEB6]'
                          }`}
                        >
                          {p.level}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Swap Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onSwapPair}
                  aria-label="Intercambiar quién adivina y quién da pistas"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[#C9D4D0] dark:border-[#354B45] bg-[#FFFFFF] dark:bg-[#253632] text-[#4F7068] dark:text-[#A4C7BE] flex items-center justify-center hover:bg-[#F4F7F5] dark:hover:bg-[#2E423D] active:scale-95 transition-transform"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              {/* Reader */}
              <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0]/80 dark:border-[#2C3F3A] p-3.5">
                <span className="block text-xs font-semibold text-[#5C7680] dark:text-[#9BB2BA] mb-2">
                  ¿Quién da pistas? (lee la pantalla)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => {
                    const selected = p.id === reader.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleReaderPick(p.id)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                          selected
                            ? 'bg-[#4F7068] text-[#F4F7F5]'
                            : 'bg-[#FFFFFF] dark:bg-[#23332F] text-[#354844] dark:text-[#C5D3CF] border border-[#C9D4D0] dark:border-[#344843]'
                        }`}
                      >
                        <span>{p.name}</span>
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            selected
                              ? 'text-[#DCE9E5]'
                              : 'text-[#5C7680] dark:text-[#96AEB6]'
                          }`}
                        >
                          {p.level}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Asymmetric Scaffolding Preview */}
            <div className="mt-4 pt-3.5 border-t border-[#E1E8E5] dark:border-[#2C3F3A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <span className="font-mono-tabular text-xs font-bold text-[#4F7068] dark:text-[#97BEB4]">
                {asymmetry.tierLabel}
              </span>
              <p className="text-xs text-[#435853] dark:text-[#B5C6C1]">
                {asymmetry.scaffoldNote}
              </p>
            </div>

            {/* Expandable Player Roster & Add/Edit Panel */}
            {showPlayerEditor && (
              <div className="mt-4 pt-4 border-t border-[#C9D4D0] dark:border-[#324641] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                    Lista de jugadores y niveles
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#5C7680] dark:text-[#9BB2BA]">
                    {players.length} jugadores
                  </span>
                </div>

                <div className="space-y-2">
                  {players.map((p) => {
                    const isEditing = editingId === p.id;
                    if (isEditing) {
                      return (
                        <div
                          key={p.id}
                          className="rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#4F7068] p-3 space-y-2.5"
                        >
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="Nombre"
                              maxLength={24}
                              className="flex-1 min-h-[40px] rounded-lg bg-[#FFFFFF] dark:bg-[#22322E] border border-[#C9D4D0] dark:border-[#354B45] px-3 text-sm text-[#1E2C29] dark:text-[#F4F7F5] focus:outline-2 focus:outline-[#4F7068]"
                            />
                            <button
                              type="button"
                              onClick={() => saveEdit(p.id)}
                              aria-label="Guardar"
                              className="min-h-[40px] min-w-[40px] rounded-lg bg-[#3E7A5F] text-white flex items-center justify-center"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancelar"
                              className="min-h-[40px] min-w-[40px] rounded-lg border border-[#C9D4D0] dark:border-[#354B45] text-[#5C7680] flex items-center justify-center"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {PLAYER_LEVELS.map((lvl) => (
                              <button
                                key={lvl.id}
                                type="button"
                                onClick={() => setEditLevel(lvl.id)}
                                className={`min-h-[38px] rounded-lg px-2 py-1 text-xs font-semibold border transition-colors ${
                                  editLevel === lvl.id
                                    ? 'bg-[#4F7068] text-white border-[#4F7068]'
                                    : 'bg-[#FFFFFF] dark:bg-[#22322E] text-[#354844] dark:text-[#C5D3CF] border-[#C9D4D0] dark:border-[#354B45]'
                                }`}
                              >
                                {lvl.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    const levelMeta = PLAYER_LEVELS.find((l) => l.id === p.level);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0]/70 dark:border-[#2C3F3A] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-sm text-[#1E2C29] dark:text-[#F4F7F5]">
                            {p.name}
                          </span>
                          <span className="mx-2 text-[#C9D4D0] dark:text-[#3A524C]">·</span>
                          <span className="font-mono-tabular text-xs font-bold text-[#4F7068] dark:text-[#96B8AF]">
                            {p.level}
                          </span>
                          {levelMeta && (
                            <span className="hidden sm:inline text-xs text-[#5C7680] dark:text-[#95ACB4] ml-2">
                              ({levelMeta.shortDesc})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditing(p)}
                            aria-label={`Editar a ${p.name}`}
                            className="min-h-[40px] min-w-[40px] rounded-lg text-[#5C7680] hover:bg-[#E8EEEC] dark:hover:bg-[#263834] flex items-center justify-center"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {players.length > 2 && (
                            <button
                              type="button"
                              onClick={() => onDeletePlayer(p.id)}
                              aria-label={`Eliminar a ${p.name}`}
                              className="min-h-[40px] min-w-[40px] rounded-lg text-[#8A6D5D] hover:bg-[#EFE4DC]/60 dark:hover:bg-[#3A2F2A] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add Player Form */}
                <form
                  onSubmit={handleCreatePlayer}
                  className="pt-2 flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nombre del jugador..."
                    maxLength={24}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#354B45] px-3.5 text-sm text-[#1E2C29] dark:text-[#F4F7F5] placeholder:text-[#7A8F8A] focus:outline-2 focus:outline-[#4F7068]"
                  />
                  <select
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value as PlayerLevel)}
                    aria-label="Nivel del nuevo jugador"
                    className="min-h-[44px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#354B45] px-3 text-sm font-medium text-[#1E2C29] dark:text-[#F4F7F5]"
                  >
                    {PLAYER_LEVELS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label} — {l.shortDesc}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!newName.trim()}
                    className="min-h-[44px] px-4 rounded-xl bg-[#4F7068] text-[#F4F7F5] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#3F5C55] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Agregar jugador</span>
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* Round Rules: Timer, Co-op Goal, Safety Valve */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-5 space-y-5">
            {/* Timer Options */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-sm font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                  Tiempo por turno
                </h2>
                <span className="font-mono-tabular text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                  {settings.mode === 'puente' ? 'Puente' : 'Detective'}
                </span>
              </div>

              {settings.mode === 'puente' ? (
                <div className="grid grid-cols-3 gap-2">
                  {PUENTE_TIMERS.map((sec) => {
                    const active = settings.puenteTimer === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onUpdateSettings({ puenteTimer: sec })}
                        className={`min-h-[44px] rounded-xl font-mono-tabular text-sm font-bold border transition-colors ${
                          active
                            ? 'bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5] border-[#1E2C29] dark:border-[#4F7068]'
                            : 'bg-[#F4F7F5] dark:bg-[#172320] text-[#354844] dark:text-[#C5D3CF] border-[#C9D4D0] dark:border-[#324641]'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {DETECTIVE_TIMERS.map((opt) => {
                    const active = settings.detectiveTimer === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onUpdateSettings({ detectiveTimer: opt.value })}
                        className={`min-h-[44px] rounded-xl font-mono-tabular text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5] border-[#1E2C29] dark:border-[#4F7068]'
                            : 'bg-[#F4F7F5] dark:bg-[#172320] text-[#354844] dark:text-[#C5D3CF] border-[#C9D4D0] dark:border-[#324641]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Co-op Goal Mode (Puente) */}
            {settings.mode === 'puente' && (
              <div className="pt-4 border-t border-[#E1E8E5] dark:border-[#2C3F3A]">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                      Meta cooperativa en equipo
                    </h3>
                    <p className="text-xs text-[#5C7680] dark:text-[#9BB2BA] mt-0.5">
                      Sumen tarjetas entre turnos alternados y rompan su récord
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.coopGoalEnabled}
                    onClick={() =>
                      onUpdateSettings({ coopGoalEnabled: !settings.coopGoalEnabled })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      settings.coopGoalEnabled
                        ? 'bg-[#3E7A5F]'
                        : 'bg-[#C9D4D0] dark:bg-[#354B45]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                        settings.coopGoalEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {settings.coopGoalEnabled && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0]/80 dark:border-[#2C3F3A] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#435853] dark:text-[#B5C6C1]">
                        Meta:
                      </span>
                      {([8, 10] as const).map((target) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => onUpdateSettings({ coopGoalTarget: target })}
                          className={`min-h-[36px] px-3 rounded-lg font-mono-tabular text-xs font-bold transition-colors ${
                            settings.coopGoalTarget === target
                              ? 'bg-[#3E7A5F] text-white'
                              : 'bg-[#FFFFFF] dark:bg-[#23332F] text-[#354844] dark:text-[#C5D3CF] border border-[#C9D4D0] dark:border-[#344843]'
                          }`}
                        >
                          {target} tarjetas
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 font-mono-tabular text-xs">
                      <span className="text-[#1E2C29] dark:text-[#F4F7F5]">
                        Racha: <strong>{currentCoopStreak}</strong>/{settings.coopGoalTarget}
                      </span>
                      <span className="text-[#5C7680] dark:text-[#9BB2BA]">
                        Récord: <strong>{bestCoopStreak}</strong>
                      </span>
                      {currentCoopStreak > 0 && (
                        <button
                          type="button"
                          onClick={onResetCoopStreak}
                          className="underline text-[#8A6D5D] dark:text-[#CFA996] hover:opacity-80"
                        >
                          Reiniciar
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Safety-Valve Language Toggle */}
            <div className="pt-4 border-t border-[#E1E8E5] dark:border-[#2C3F3A]">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-sm font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                  Regla de idioma
                </h3>
                <span className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                  {SAFETY_VALVE_META[settings.safetyValve].desc}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['solo', 'spanglish', 'panico'] as SafetyValveMode[]).map((mode) => {
                  const active = settings.safetyValve === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ safetyValve: mode })}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#5C7680] text-[#F4F7F5] border-[#5C7680]'
                          : 'bg-[#F4F7F5] dark:bg-[#172320] text-[#354844] dark:text-[#C5D3CF] border-[#C9D4D0] dark:border-[#324641]'
                      }`}
                    >
                      {SAFETY_VALVE_META[mode].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Categories, Repaso Deck & Desktop Start CTA */}
        <div className="lg:col-span-5 space-y-5">
          {/* Categories Multi-Select Pills */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div>
                <h2 className="text-base font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                  Categorías del mazo
                </h2>
                <p className="text-xs text-[#5C7680] dark:text-[#9BB2BA] mt-0.5">
                  Toca para activar o desactivar temas
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#4F7068] dark:text-[#96B8AF]">
                {activeDeckCount} tarjetas
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map((cat) => {
                const selected = settings.selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={selected}
                    className={`min-h-[44px] px-3.5 py-2 rounded-full text-left border transition-colors flex items-center gap-2 ${
                      selected
                        ? 'bg-[#4F7068] text-[#F4F7F5] border-[#4F7068]'
                        : 'bg-[#F4F7F5] dark:bg-[#172320] text-[#435853] dark:text-[#A8B9B4] border-[#C9D4D0] dark:border-[#324641] hover:border-[#4F7068]'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                      {cat}
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        selected
                          ? 'text-[#DCE9E5]'
                          : 'text-[#5C7680] dark:text-[#869DA5]'
                      }`}
                    >
                      {categoryCounts[cat]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-[#E1E8E5] dark:border-[#2C3F3A] flex items-center justify-between text-xs text-[#5C7680] dark:text-[#9BB2BA]">
              <span>
                {settings.selectedCategories.length === ALL_CATEGORIES.length
                  ? 'Todas las categorías activas'
                  : CATEGORY_SHORT_DESC[settings.selectedCategories[0]]}
              </span>
              {settings.selectedCategories.length < ALL_CATEGORIES.length && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ selectedCategories: [...ALL_CATEGORIES] })
                  }
                  className="font-semibold text-[#4F7068] dark:text-[#97BEB4] hover:underline whitespace-nowrap shrink-0"
                >
                  Activar todas
                </button>
              )}
            </div>
          </section>

          {/* Dedicated Practicar Repaso Launch Card */}
          {repasoCount > 0 && (
            <section className="rounded-2xl bg-[#F4F7F5] dark:bg-[#1E2C29] border border-[#4F7068]/50 dark:border-[#4F7068] p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-[#4F7068] dark:text-[#97BEB4] fill-current shrink-0" />
                  <h3 className="text-sm font-bold text-[#1E2C29] dark:text-[#F4F7F5] truncate">
                    Practicar Repaso
                  </h3>
                </div>
                <p className="text-xs text-[#516661] dark:text-[#A4B7B2] mt-1">
                  Juega directo con tus{' '}
                  <span className="font-mono-tabular font-bold">{repasoCount}</span>{' '}
                  {repasoCount === 1 ? 'palabra guardada' : 'palabras guardadas'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartRound(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#5C7680] text-[#F4F7F5] text-sm font-bold hover:bg-[#4C646D] transition-colors whitespace-nowrap shrink-0"
              >
                Repasar
              </button>
            </section>
          )}

          {/* Desktop Primary Launch CTA */}
          <div className="hidden lg:block rounded-2xl bg-[#1E2C29] dark:bg-[#243531] text-[#F4F7F5] p-5 border border-[#324641]">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#A9BEB8] mb-3">
              <span>{guesser.name} adivina</span>
              <span>{reader.name} da pistas</span>
            </div>
            <button
              type="button"
              onClick={() => onStartRound(false)}
              className="w-full min-h-[54px] rounded-xl bg-[#4F7068] hover:bg-[#3F5C55] active:scale-[0.99] transition-all text-[#F4F7F5] text-base font-extrabold flex items-center justify-center gap-2.5"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>¡Empezar!</span>
            </button>
            <p className="text-[11px] text-[#A9BEB8] text-center mt-2.5">
              Coloca el teléfono en la frente · Inclina abajo = ¡Listo!, arriba = ¡Paso!
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Launch CTA (<= 15% mobile viewport height) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#E8EEEC]/95 dark:bg-[#15201D]/95 backdrop-blur-md border-t border-[#C9D4D0] dark:border-[#2C3F3A] px-4 pt-3 pb-safe">
        <div className="mx-auto max-w-xl flex items-center gap-3">
          <button
            type="button"
            onClick={() => onStartRound(false)}
            className="flex-1 min-h-[52px] rounded-xl bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5] text-base font-extrabold flex items-center justify-center gap-2.5 active:scale-[0.99] transition-transform"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>¡Empezar! · {guesser.name} adivina</span>
          </button>
        </div>
      </div>
    </div>
  );
};
