export type NoteColorKey =
  | 'default'
  | 'coral'
  | 'peach'
  | 'sand'
  | 'mint'
  | 'sage'
  | 'fog'
  | 'storm'
  | 'dusk'
  | 'blossom'
  | 'clay'
  | 'chalk';

export interface NoteColorDefinition {
  key: NoteColorKey;
  label: string;
  cssVar: string;
  lightHex: string;
  darkHex: string;
}

/**
 * Official Google Keep adaptive color palette for light and dark themes.
 */
export const NOTE_COLORS: readonly NoteColorDefinition[] = [
  { key: 'default', label: 'Default', cssVar: 'var(--note-default)', lightHex: '#ffffff', darkHex: '#202124' },
  { key: 'coral', label: 'Coral', cssVar: 'var(--note-coral)', lightHex: '#faafa8', darkHex: '#77172e' },
  { key: 'peach', label: 'Peach', cssVar: 'var(--note-peach)', lightHex: '#f39f76', darkHex: '#692b17' },
  { key: 'sand', label: 'Sand', cssVar: 'var(--note-sand)', lightHex: '#fff8b8', darkHex: '#7c4a03' },
  { key: 'mint', label: 'Mint', cssVar: 'var(--note-mint)', lightHex: '#e2f6d3', darkHex: '#264d3b' },
  { key: 'sage', label: 'Sage', cssVar: 'var(--note-sage)', lightHex: '#b4ddd3', darkHex: '#0c625d' },
  { key: 'fog', label: 'Fog', cssVar: 'var(--note-fog)', lightHex: '#d4e4ed', darkHex: '#256377' },
  { key: 'storm', label: 'Storm', cssVar: 'var(--note-storm)', lightHex: '#aeccdc', darkHex: '#284255' },
  { key: 'dusk', label: 'Dusk', cssVar: 'var(--note-dusk)', lightHex: '#d3bfdb', darkHex: '#472e5b' },
  { key: 'blossom', label: 'Blossom', cssVar: 'var(--note-blossom)', lightHex: '#f6e2dd', darkHex: '#6c394f' },
  { key: 'clay', label: 'Clay', cssVar: 'var(--note-clay)', lightHex: '#e9e3d4', darkHex: '#4b443a' },
  { key: 'chalk', label: 'Chalk', cssVar: 'var(--note-chalk)', lightHex: '#efeff1', darkHex: '#232427' },
] as const;

const COLOR_MAP: Record<NoteColorKey, NoteColorDefinition> = NOTE_COLORS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<NoteColorKey, NoteColorDefinition>
);

/**
 * Resolves a note's color key into its CSS variable value, falling back to default.
 */
export function getNoteColorCssVar(key: NoteColorKey | string | null | undefined): string {
  if (key && key in COLOR_MAP) {
    return COLOR_MAP[key as NoteColorKey].cssVar;
  }
  return COLOR_MAP.default.cssVar;
}
