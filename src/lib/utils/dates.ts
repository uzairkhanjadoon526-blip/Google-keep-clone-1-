/**
 * Formats an ISO timestamp into Google Keep's compact "Edited ..." metadata string.
 */
export function formatEditedTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return `Edited ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }

  const isSameYear = date.getFullYear() === now.getFullYear();
  if (isSameYear) {
    return `Edited ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  }

  return `Edited ${date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}
