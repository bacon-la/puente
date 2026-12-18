import { CardItem, CategoryName } from '../types';
import { VERBATIM_SEED_CARDS } from './seedCards';
import { VIDA_AND_COMIDA_CARDS } from './cardsVidaComida';
import { VIAJES_ACCIONES_CONST_CARDS } from './cardsViajesAccionesConst';

export const BUILTIN_CARDS: CardItem[] = [
  ...VERBATIM_SEED_CARDS,
  ...VIDA_AND_COMIDA_CARDS,
  ...VIAJES_ACCIONES_CONST_CARDS,
];

export const BUILTIN_CARD_IDS = new Set(BUILTIN_CARDS.map((c) => c.id));

export const DETECTIVE_STARTER_QUESTIONS: Record<CategoryName, [string, string, string]> = {
  'Vida diaria': [
    '¿Está dentro de una casa?',
    '¿Usa electricidad o batería?',
    '¿Cabe en una mochila?',
  ],
  'Comida y bebida': [
    '¿Se come o se bebe?',
    '¿Se sirve caliente o frío?',
    '¿Es algo que usas en la cocina o mesa?',
  ],
  'Viajes y aire libre': [
    '¿Es un lugar o algo de la naturaleza?',
    '¿Lo llevas contigo en una maleta o mochila?',
    '¿Tiene que ver con el clima o el transporte?',
  ],
  'Acciones y verbos': [
    '¿Es una acción física o una frase común?',
    '¿Se hace con otras personas?',
    '¿Pasa casi todos los días?',
  ],
  'Construcción y obra': [
    '¿Es una herramienta o un material?',
    '¿Está en una casa o en una obra?',
    '¿Cabe en una mochila?',
  ],
};

export const CATEGORY_SHORT_DESC: Record<CategoryName, string> = {
  'Vida diaria': 'Casa, rutina, mandados y familia',
  'Comida y bebida': 'Cocina, antojitos y restaurantes',
  'Viajes y aire libre': 'Desierto, clima, campo y rutas',
  'Acciones y verbos': 'Verbos diarios y frases útiles',
  'Construcción y obra': 'Herramientas, estructura y obra',
};
