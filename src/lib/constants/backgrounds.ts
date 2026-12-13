export type NoteBackgroundKey =
  | 'groceries'
  | 'food'
  | 'music'
  | 'recipes'
  | 'notes'
  | 'places'
  | 'travel'
  | 'video'
  | 'celebration';

export interface NoteBackgroundDefinition {
  key: NoteBackgroundKey;
  label: string;
  accentColor: string;
}

/**
 * Google Keep subtle decorative background themes.
 */
export const NOTE_BACKGROUNDS: readonly NoteBackgroundDefinition[] = [
  { key: 'groceries', label: 'Groceries', accentColor: '#34a853' },
  { key: 'food', label: 'Food', accentColor: '#ea4335' },
  { key: 'music', label: 'Music', accentColor: '#a142f4' },
  { key: 'recipes', label: 'Recipes', accentColor: '#fa7b17' },
  { key: 'notes', label: 'Notes', accentColor: '#fbbc04' },
  { key: 'places', label: 'Places', accentColor: '#4285f4' },
  { key: 'travel', label: 'Travel', accentColor: '#24c1e0' },
  { key: 'video', label: 'Video', accentColor: '#e52592' },
  { key: 'celebration', label: 'Celebration', accentColor: '#f538a0' },
] as const;
