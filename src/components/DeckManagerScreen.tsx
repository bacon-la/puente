import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  CardItem,
  CardTier,
  CardType,
  CategoryName,
} from '../types';
import { BUILTIN_CARD_IDS } from '../data/deck';
import { getPillClasses, getPillLabel } from '../utils/gameLogic';
import { speakLatAmSpanish } from '../utils/audio';

interface DeckManagerScreenProps {
  allCards: CardItem[];
  customCards: CardItem[];
  repasoIds: string[];
  onBack: () => void;
  onSaveCustomCard: (card: CardItem) => void;
  onDeleteCustomCard: (id: string) => void;
  onToggleRepaso: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => { ok: boolean; message: string };
}

interface CardFormState {
  id: string | null;
  es: string;
  type: CardType;
  en: string;
  tier: CardTier;
  category: CategoryName;
  latamNote: string;
  starter: string;
  helper1: string;
  helper2: string;
  helper3: string;
  taboo1: string;
  taboo2: string;
  audioHint: string;
  fact1: string;
  fact2: string;
  fact3: string;
}

const EMPTY_FORM: CardFormState = {
  id: null,
  es: '',
  type: 'm',
  en: '',
  tier: 1,
  category: 'Vida diaria',
  latamNote: '',
  starter: 'Se usa para...',
  helper1: '',
  helper2: '',
  helper3: '',
  taboo1: '',
  taboo2: '',
  audioHint: '',
  fact1: 'Cabe en una mochila: Sí',
  fact2: 'Usa electricidad: No',
  fact3: 'Está en una casa: Sí',
};

function cardToForm(card: CardItem): CardFormState {
  return {
    id: card.id,
    es: card.es,
    type: card.type,
    en: card.en,
    tier: card.tier,
    category: card.category,
    latamNote: card.latamNote || '',
    starter: card.puente.starter,
    helper1: card.puente.helpers[0] || '',
    helper2: card.puente.helpers[1] || '',
    helper3: card.puente.helpers[2] || '',
    taboo1: card.puente.taboo[0] || '',
    taboo2: card.puente.taboo[1] || '',
    audioHint: card.detective.audioHint,
    fact1: card.detective.facts[0] || '',
    fact2: card.detective.facts[1] || '',
    fact3: card.detective.facts[2] || '',
  };
}

export const DeckManagerScreen: React.FC<DeckManagerScreenProps> = ({
  allCards,
  customCards,
  repasoIds,
  onBack,
  onSaveCustomCard,
  onDeleteCustomCard,
  onToggleRepaso,
  onExportBackup,
  onImportBackup,
}) => {
  const [query, setQuery] = useState('');
  const [filterScope, setFilterScope] = useState<'all' | 'custom' | 'repaso'>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryName | 'Todas'>('Todas');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<CardFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const repasoSet = useMemo(() => new Set(repasoIds), [repasoIds]);

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allCards.filter((card) => {
      if (filterScope === 'custom' && BUILTIN_CARD_IDS.has(card.id)) return false;
      if (filterScope === 'repaso' && !repasoSet.has(card.id)) return false;
      if (categoryFilter !== 'Todas' && card.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        card.es.toLowerCase().includes(q) ||
        card.en.toLowerCase().includes(q) ||
        (card.latamNote && card.latamNote.toLowerCase().includes(q)) ||
        card.category.toLowerCase().includes(q)
      );
    });
  }, [allCards, filterScope, categoryFilter, query, repasoSet]);

  const openNewCard = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowModal(true);
  };

  const openEditCard = (card: CardItem) => {
    setForm(cardToForm(card));
    setFormError(null);
    setShowModal(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const es = form.es.trim();
    const en = form.en.trim();
    if (!es || !en) {
      setFormError('Escribe la palabra en español y su significado en inglés.');
      return;
    }

    const slugBase = es
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const card: CardItem = {
      id: form.id || `custom-${slugBase || 'tarjeta'}-${Date.now().toString(36)}`,
      es,
      type: form.type,
      en,
      tier: form.tier,
      category: form.category,
      latamNote: form.latamNote.trim() ? form.latamNote.trim() : null,
      puente: {
        starter: form.starter.trim() || 'Se usa cuando...',
        helpers: [form.helper1.trim(), form.helper2.trim(), form.helper3.trim()].filter(
          Boolean
        ),
        taboo: [form.taboo1.trim(), form.taboo2.trim()].filter(Boolean),
      },
      detective: {
        audioHint: form.audioHint.trim() || `Es parte de ${form.category.toLowerCase()}`,
        facts: [form.fact1.trim(), form.fact2.trim(), form.fact3.trim()].filter(Boolean),
      },
    };

    // Ensure at least graceful fallbacks if user left helper/taboo blank
    if (card.puente.helpers.length === 0) card.puente.helpers = ['común', 'diario', 'ejemplo'];
    if (card.puente.taboo.length === 0) card.puente.taboo = [es.split(' ').pop() || es, en];
    if (card.detective.facts.length === 0) {
      card.detective.facts = ['Se usa seguido: Sí', 'Es un lugar: No', 'Es fácil de ver: Sí'];
    }

    onSaveCustomCard(card);
    setShowModal(false);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportBackup(text);
      setImportFeedback(res);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-16">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#C9D4D0] dark:border-[#324641] bg-[#FFFFFF] dark:bg-[#1E2C29] text-[#1E2C29] dark:text-[#F4F7F5] flex items-center justify-center hover:bg-[#F4F7F5] dark:hover:bg-[#273935]"
            aria-label="Volver al inicio"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-[#1E2C29] dark:text-[#F4F7F5]">
              Mis tarjetas
            </h1>
            <p className="font-mono-tabular text-xs text-[#5C7680] dark:text-[#9BB2BA]">
              {allCards.length} totales · {customCards.length} propias · {repasoIds.length} en Repaso
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#C9D4D0] dark:border-[#324641] bg-[#FFFFFF] dark:bg-[#1E2C29] text-xs font-semibold text-[#1E2C29] dark:text-[#F4F7F5] inline-flex items-center gap-1.5 hover:bg-[#F4F7F5] dark:hover:bg-[#273935] whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#5C7680]" />
            <span>Exportar JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#C9D4D0] dark:border-[#324641] bg-[#FFFFFF] dark:bg-[#1E2C29] text-xs font-semibold text-[#1E2C29] dark:text-[#F4F7F5] inline-flex items-center gap-1.5 hover:bg-[#F4F7F5] dark:hover:bg-[#273935] whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[#5C7680]" />
            <span>Importar JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileImport}
            className="hidden"
          />

          <button
            type="button"
            onClick={openNewCard}
            className="min-h-[42px] px-4 rounded-xl bg-[#4F7068] text-[#F4F7F5] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#3F5C55] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva tarjeta</span>
          </button>
        </div>
      </div>

      {importFeedback && (
        <div
          className={`mb-4 rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
            importFeedback.ok
              ? 'bg-[#E2EAE6] dark:bg-[#213B31] border-[#3E7A5F] text-[#1E2C29] dark:text-[#E8EEEC]'
              : 'bg-[#EFE4DC] dark:bg-[#3D2E27] border-[#8A6D5D] text-[#6E4836] dark:text-[#F2DED4]'
          }`}
        >
          <span>{importFeedback.message}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="p-1"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-4 mb-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5C7680] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar en español, inglés o nota regional..."
              className="w-full min-h-[44px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] pl-10 pr-9 text-sm text-[#1E2C29] dark:text-[#F4F7F5] placeholder:text-[#788D88] focus:outline-2 focus:outline-[#4F7068]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C7680]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl bg-[#E8EEEC] dark:bg-[#172320] p-1 border border-[#C9D4D0] dark:border-[#324641] shrink-0">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'custom', label: `Propias (${customCards.length})` },
                { id: 'repaso', label: `Repaso (${repasoIds.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterScope(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterScope === tab.id
                    ? 'bg-[#FFFFFF] dark:bg-[#2B3D38] text-[#1E2C29] dark:text-[#F4F7F5]'
                    : 'text-[#516661] dark:text-[#9BB2BA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['Todas', ...ALL_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[36px] px-3 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-[#4F7068] text-[#F4F7F5] border-[#4F7068]'
                  : 'bg-[#F4F7F5] dark:bg-[#172320] text-[#435853] dark:text-[#A4B7B2] border-[#C9D4D0] dark:border-[#324641]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Cards List */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-10 text-center">
          <p className="text-sm font-semibold text-[#1E2C29] dark:text-[#F4F7F5]">
            No hay tarjetas que coincidan con este filtro.
          </p>
          <p className="text-xs text-[#5C7680] dark:text-[#9BB2BA] mt-1">
            Prueba limpiar la búsqueda o crea una tarjeta personalizada.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredCards.map((card) => {
            const isCustom = !BUILTIN_CARD_IDS.has(card.id);
            const isRepaso = repasoSet.has(card.id);
            const confirmingDelete = deleteConfirmId === card.id;

            return (
              <div
                key={card.id}
                className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[#1E2C29] dark:text-[#F4F7F5]">
                          {card.es}
                        </span>
                        <span
                          className={`font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-md ${getPillClasses(
                            card.type
                          )}`}
                        >
                          {getPillLabel(card.type, card.es)}
                        </span>
                      </div>
                      <p className="text-sm text-[#435853] dark:text-[#B5C6C1] mt-0.5">
                        {card.en}
                      </p>
                    </div>

                    <span className="font-mono-tabular text-[11px] text-[#5C7680] dark:text-[#9BB2BA] whitespace-nowrap shrink-0">
                      T{card.tier}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                    <span>{card.category}</span>
                    {isCustom && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular font-bold text-[#4F7068] dark:text-[#97BEB4]">
                          Propia
                        </span>
                      </>
                    )}
                  </div>

                  {card.latamNote && (
                    <p className="mt-1.5 font-mono-tabular text-[11px] text-[#5C7680] dark:text-[#9BB2BA]">
                      {card.latamNote}
                    </p>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[#E8EEEC] dark:border-[#2C3F3A] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakLatAmSpanish(card.es)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] text-xs font-semibold text-[#1E2C29] dark:text-[#F4F7F5] inline-flex items-center gap-1.5 hover:bg-[#E8EEEC] dark:hover:bg-[#273935]"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#4F7068] dark:text-[#97BEB4]" />
                      <span>Escuchar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleRepaso(card.id)}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                        isRepaso
                          ? 'bg-[#4F7068] text-[#F4F7F5] border-[#4F7068]'
                          : 'bg-[#F4F7F5] dark:bg-[#172320] border-[#C9D4D0] dark:border-[#324641] text-[#435853] dark:text-[#B5C6C1]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isRepaso ? 'fill-current' : ''}`} />
                      <span>Repaso</span>
                    </button>
                  </div>

                  {isCustom && (
                    <div className="flex items-center gap-1">
                      {confirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCustomCard(card.id);
                              setDeleteConfirmId(null);
                            }}
                            className="min-h-[38px] px-2.5 rounded-lg bg-[#8A6D5D] text-white text-xs font-bold"
                          >
                            Borrar
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="min-h-[38px] px-2.5 rounded-lg border border-[#C9D4D0] dark:border-[#324641] text-xs text-[#5C7680]"
                          >
                            No
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditCard(card)}
                            aria-label="Editar tarjeta"
                            className="min-h-[38px] min-w-[38px] rounded-lg text-[#5C7680] hover:bg-[#E8EEEC] dark:hover:bg-[#273935] flex items-center justify-center"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(card.id)}
                            aria-label="Eliminar tarjeta"
                            className="min-h-[38px] min-w-[38px] rounded-lg text-[#8A6D5D] hover:bg-[#EFE4DC]/70 dark:hover:bg-[#3A2E28] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Custom Card Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1E2C29]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="card-modal-title"
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2
                id="card-modal-title"
                className="text-lg font-extrabold text-[#1E2C29] dark:text-[#F4F7F5]"
              >
                {form.id ? 'Editar tarjeta' : 'Nueva tarjeta'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Cerrar"
                className="min-h-[40px] min-w-[40px] rounded-xl text-[#5C7680] hover:bg-[#E8EEEC] dark:hover:bg-[#2B3D38] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <p className="mb-3 rounded-xl bg-[#EFE4DC] text-[#6E4836] px-3.5 py-2.5 text-xs font-semibold">
                {formError}
              </p>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#435853] dark:text-[#B5C6C1] mb-1">
                    Español (con el/la/los/las si es sustantivo) *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.es}
                    onChange={(e) => setForm({ ...form, es: e.target.value })}
                    placeholder="ej. la broca"
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-3 text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#435853] dark:text-[#B5C6C1] mb-1">
                    Inglés *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.en}
                    onChange={(e) => setForm({ ...form, en: e.target.value })}
                    placeholder="e.g. drill bit"
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-3 text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#435853] dark:text-[#B5C6C1] mb-1">
                    Tipo
                  </span>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as CardType })}
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-[#1E2C29] dark:text-[#F4F7F5]"
                  >
                    <option value="m">el / los (m)</option>
                    <option value="f">la / las (f)</option>
                    <option value="verbo">verbo</option>
                    <option value="frase">frase</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#435853] dark:text-[#B5C6C1] mb-1">
                    Nivel (Tier)
                  </span>
                  <select
                    value={form.tier}
                    onChange={(e) =>
                      setForm({ ...form, tier: Number(e.target.value) as CardTier })
                    }
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-[#1E2C29] dark:text-[#F4F7F5]"
                  >
                    <option value={1}>Tier 1 (Base)</option>
                    <option value={2}>Tier 2 (Diario)</option>
                    <option value={3}>Tier 3 (Rico)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#435853] dark:text-[#B5C6C1] mb-1">
                    Categoría
                  </span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as CategoryName })
                    }
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  >
                    {ALL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-semibold text-[#435853] dark:text-[#B5C6C1] mb-1">
                  Nota regional LatAm (opcional)
                </span>
                <input
                  type="text"
                  value={form.latamNote}
                  onChange={(e) => setForm({ ...form, latamNote: e.target.value })}
                  placeholder="ej. MX/Southwest; en Sudamérica: ..."
                  className="w-full min-h-[40px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-3 text-xs font-mono-tabular text-[#1E2C29] dark:text-[#F4F7F5]"
                />
              </label>

              {/* Puente Scaffolding */}
              <div className="pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A] space-y-2.5">
                <h3 className="text-xs font-bold text-[#4F7068] dark:text-[#97BEB4]">
                  Pistas para modo Puente
                </h3>
                <input
                  type="text"
                  value={form.starter}
                  onChange={(e) => setForm({ ...form, starter: e.target.value })}
                  placeholder="Inicio de frase (ej. Se usa en el taladro para...)"
                  className="w-full min-h-[40px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-3 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={form.helper1}
                    onChange={(e) => setForm({ ...form, helper1: e.target.value })}
                    placeholder="Apoyo 1"
                    className="min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                  <input
                    type="text"
                    value={form.helper2}
                    onChange={(e) => setForm({ ...form, helper2: e.target.value })}
                    placeholder="Apoyo 2"
                    className="min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                  <input
                    type="text"
                    value={form.helper3}
                    onChange={(e) => setForm({ ...form, helper3: e.target.value })}
                    placeholder="Apoyo 3"
                    className="min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={form.taboo1}
                    onChange={(e) => setForm({ ...form, taboo1: e.target.value })}
                    placeholder="No decir 1"
                    className="min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                  <input
                    type="text"
                    value={form.taboo2}
                    onChange={(e) => setForm({ ...form, taboo2: e.target.value })}
                    placeholder="No decir 2"
                    className="min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                </div>
              </div>

              {/* Detective Scaffolding */}
              <div className="pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A] space-y-2.5">
                <h3 className="text-xs font-bold text-[#5C7680] dark:text-[#9CB3BC]">
                  Pistas para modo Detective
                </h3>
                <input
                  type="text"
                  value={form.audioHint}
                  onChange={(e) => setForm({ ...form, audioHint: e.target.value })}
                  placeholder="Pista hablada (sin revelar la palabra)"
                  className="w-full min-h-[40px] rounded-xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-3 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                />
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={form.fact1}
                    onChange={(e) => setForm({ ...form, fact1: e.target.value })}
                    placeholder="Dato 1: Sí/No"
                    className="w-full min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                  <input
                    type="text"
                    value={form.fact2}
                    onChange={(e) => setForm({ ...form, fact2: e.target.value })}
                    placeholder="Dato 2: Sí/No"
                    className="w-full min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                  <input
                    type="text"
                    value={form.fact3}
                    onChange={(e) => setForm({ ...form, fact3: e.target.value })}
                    placeholder="Dato 3: Sí/No"
                    className="w-full min-h-[38px] rounded-lg bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] px-2.5 text-xs text-[#1E2C29] dark:text-[#F4F7F5]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-[#C9D4D0] dark:border-[#324641] text-sm font-semibold text-[#435853] dark:text-[#B5C6C1]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#4F7068] text-[#F4F7F5] text-sm font-bold hover:bg-[#3F5C55]"
                >
                  Guardar tarjeta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
