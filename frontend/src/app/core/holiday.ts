import { HolidayKind } from '../models/rto.models';

export interface HolidayKindMeta {
  label: string;
  short: string;
  /** Fallback icon when the name matches no known occasion. */
  icon: string;
}

export const HOLIDAY_KIND_META: Record<HolidayKind, HolidayKindMeta> = {
  REGULAR: { label: 'Regular holiday', short: 'Regular', icon: '🏛️' },
  SPECIAL: { label: 'Special non-working day', short: 'Special', icon: '⭐' },
  LOCAL: { label: 'Local or company holiday', short: 'Local', icon: '📍' },
};

export const HOLIDAY_KIND_ORDER: HolidayKind[] = ['REGULAR', 'SPECIAL', 'LOCAL'];

/**
 * Occasion icons, first match wins. No flag emoji: Windows renders them as letters.
 */
const OCCASIONS: [RegExp, string][] = [
  [/christmas/i, '🎄'],
  [/new year'?s? eve|new year/i, '🎆'],
  [/chinese|lunar/i, '🧧'],
  [/maundy|good friday|black saturday|holy|easter/i, '✝️'],
  [/all saints|all souls|undas/i, '🕯️'],
  [/immaculate|marian|feast of the/i, '⛪'],
  [/eid|fitr|adha|sacrifice|ramadan/i, '🌙'],
  [/labou?r/i, '🛠️'],
  [/independence/i, '🎉'],
  [/heroes|valor|kagitingan|bonifacio|rizal|ninoy|edsa/i, '🎖️'],
  [/asean|summit/i, '🤝'],
  [/foundation|anniversary|company|team/i, '🏢'],
  [/city|town|fiesta|day$/i, '🏙️'],
];

export function holidayIcon(name: string | undefined, kind: HolidayKind = 'LOCAL'): string {
  const n = name ?? '';
  for (const [re, icon] of OCCASIONS) if (re.test(n)) return icon;
  return HOLIDAY_KIND_META[kind].icon;
}
