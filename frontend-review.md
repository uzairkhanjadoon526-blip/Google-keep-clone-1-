# Frontend review — file by file (for Maya)

Scope: `src/app/*`, `src/components/*`, `src/features/*`, `src/stores/*`, `src/lib/utils/*`, `src/types/*`.
Verdict: all UI features Maya listed look working. No broken features. Only minor polish items.

## Working

### Notes grid / card / composer
- `src/components/notes/NoteGrid.tsx` — masonry grid + list view, dnd-kit sortable, drag disabled during selection mode, keyboard sensor. Working.
- `src/components/notes/NoteCard.tsx` — pin, labels, checklist preview (+ more count), attachments, voice chips, reminder chip, archive/trash/copy/delete, long-press selection, Enter/Space keyboard. Working.
- `src/components/notes/NoteComposer.tsx` — text/checklist toggle, hashtag→label, attachments, voice recorder, reminder picker, appearance + label pickers, draft restore on outside click/Escape. Working.
- `src/components/notes/SectionedNoteGrid.tsx` — Pinned / Others / optional Archive sections; sortable only on Others. Working.
- `src/features/notes/NotesWorkspace.tsx` — reactive notes + maps, `?compose=note|list` entry. Working.

### Checklist DnD
- `src/components/checklists/ChecklistEditor.tsx` + `ChecklistRow.tsx` — drag reorder (unchecked section), indent/outdent, Enter/Tab/Backspace, collapsible checked items. Working.

### Voice recorder
- `src/components/notes/VoiceRecorder.tsx` — MediaRecorder record/pause/stop/preview/save, duration timer, error handling. Working.

### Pages
- `src/app/page.tsx` — Notes home, auth gating, suspense. Working.
- `src/features/notes/ArchiveWorkspace.tsx` — archived notes via NoteGrid. Working.
- `src/features/notes/TrashWorkspace.tsx` — 7-day purge effect, empty-trash confirm, restore/delete-forever via card actions. Working.
- `src/features/notes/LabelWorkspace.tsx` — single-label filter, composer pre-attaches label. Working.
- `src/app/reminders/page.tsx` — upcoming/due/completed sections, mark done, delete reminder, empty states. Working.
- `src/features/search/SearchWorkspace.tsx` — type/label/color filter tiles + active pills, full-text over title/content/items/labels. Working.
- `src/app/settings/page.tsx` → `src/components/settings/SettingsPage.tsx` — theme, view mode, sync, export/import, account, about. Working.

### Theme / view mode / selection / toasts
- `src/components/layout/ThemeProvider.tsx` — system/light/dark persisted, root `.dark` class, theme-color meta. Working.
- `src/components/layout/TopBar.tsx` — search navigation, view toggle, theme cycle, shortcuts, SyncStatus, mobile drawer. Working.
- `src/components/layout/SelectionBar.tsx` — bulk pin/archive/trash/restore/delete-forever, bulk appearance + labels, context-aware. Working.
- `src/components/layout/ToastBar.tsx` — 6s snackbar, undo action, dismiss. Working.
- `src/stores/uiStore.ts` — theme/viewMode/selection/search filters/toast state, persisted. Working.

### Shell / modals / pickers / utilities
- `src/components/layout/AppShell.tsx`, `SideDrawer.tsx`, `MobileBottomBar.tsx` (create note works), `SyncStatus.tsx`, `ReminderTicker.tsx`, `EmptyState.tsx`, `KeyboardShortcuts.tsx`, `ShortcutsModal.tsx`. Working.
- `src/components/notes/NoteModal.tsx` — full editor, 300ms autosave debounce, attachments, voice, reminders, more menu (duplicate, text↔checklist, uncheck/delete checked). Working.
- `src/components/notes/AppearancePicker.tsx`, `LabelPickerPopover.tsx`, `ReminderPicker.tsx`, `AttachmentPicker.tsx`, `LabelChipList.tsx` — viewport-safe popovers, create label inline, datetime-local picker. Working.
- `src/components/ui/ConfirmDialog.tsx`, `IconButton.tsx`. Working.
- `src/components/labels/EditLabelsModal.tsx` — create/rename/delete labels. Working.
- `src/lib/utils/*` (`cn`, `dates`, `export`, `hashtags`, `linkify`), `src/types/domain.ts`. Working.

## Needs fixes / polish

1. `src/components/layout/MobileBottomBar.tsx` — "New drawing note" / "New photo note" / "New audio note" links route to `?compose=drawing|image|audio`, but `NotesWorkspace` only handles `note`/`list`. Those quick actions do nothing. Either handle them or remove the links.
2. `src/components/layout/SyncStatus.tsx` — `const mounted = true` in the init effect (never toggled); harmless dead code.
3. `src/app/label/[id]/page.tsx` — `generateStaticParams` returns `[{ id: '' }]`; works client-side but is an odd static param.
4. `src/components/notes/NoteCard.tsx` / `NoteModal.tsx` — attachment images render `src=""` then backfill via `onError` blob fetch (brief broken-image flash; cosmetic).
5. `src/components/notes/ReminderPicker.tsx` — `NOW_MINUS_OFFSET` is computed at module load, so the `datetime-local` min attribute goes stale across days/sessions.

None of these block the listed UI features. Let me know if you want me to fix any — #1 and #5 are the most user-visible.
