import React from 'react';
import { SafetyValveMode } from '../types';

export const SAFETY_VALVE_META: Record<
  SafetyValveMode,
  { label: string; shortLabel: string; desc: string }
> = {
  solo: {
    label: 'Solo Español',
    shortLabel: 'Solo ES',
    desc: 'Pistas 100% en español.',
  },
  spanglish: {
    label: 'Spanglish OK',
    shortLabel: 'Spanglish OK',
    desc: 'Se vale mezclar si te trabas.',
  },
  panico: {
    label: 'Pánico en inglés',
    shortLabel: '1 puente EN',
    desc: 'Permite 1 palabra puente en inglés.',
  },
};

interface SafetyBadgeProps {
  mode: SafetyValveMode;
  onDark?: boolean;
}

export const SafetyBadge: React.FC<SafetyBadgeProps> = ({ mode, onDark = false }) => {
  const meta = SAFETY_VALVE_META[mode];
  return (
    <span
      className={`font-mono-tabular text-[11px] tracking-tight whitespace-nowrap shrink-0 ${
        onDark
          ? 'text-[#F4F7F5]/75'
          : 'text-[#5C7680] dark:text-[#9DB4BC]'
      }`}
      title={meta.desc}
    >
      {meta.label}
    </span>
  );
};
