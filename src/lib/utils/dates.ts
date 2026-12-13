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

/**
 * Formats a reminder's scheduled time into a compact "Tomorrow 9:00 AM" or
 * "Dec 13, 9:00 AM" string for display in reminder chips and lists.
 */
export function formatReminderTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const targetDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const time = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (targetDay.getTime() === today.getTime()) {
    return `Today ${time}`;
  }
  if (targetDay.getTime() === tomorrow.getTime()) {
    return `Tomorrow ${time}`;
  }

  const isSameYear = date.getFullYear() === now.getFullYear();
  if (isSameYear) {
    return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`;
  }

  return `${date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })} ${time}`;
}

/**
 * Returns a human-readable "due in" string for a scheduled reminder.
 */
export function formatReminderRelative(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffMins = Math.round(diffMs / 60000);
  const diffHours = Math.round(diffMs / 3600000);
  const diffDays = Math.round(diffMs / 86400000);

  if (diffMins < 1) return 'Due now';
  if (diffMins < 60) return `Due in ${diffMins} min${diffMins !== 1 ? 's' : ''}`;
  if (diffHours < 24) return `Due in ${diffHours} hour${diffHours !== 1 ? 's' : ''}`;
  return `Due in ${diffDays} day${diffDays !== 1 ? 's' : ''}`;
}
