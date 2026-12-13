/**
 * Local-timezone date helpers (avoids UTC midnight off-by-one bugs).
 */

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDays(dateKey: string, days: number): string {
  const dt = fromDateKey(dateKey);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = fromDateKey(fromKey).getTime();
  const b = fromDateKey(toKey).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function formatFriendlyDate(dateKey: string): string {
  const dt = fromDateKey(dateKey);
  const today = todayKey();
  const delta = diffDays(today, dateKey);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  if (delta === -1) return 'Yesterday';
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(dateKey: string): string {
  const dt = fromDateKey(dateKey);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime12h(time24?: string): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTimeFromIso(iso: string): string {
  const dt = new Date(iso);
  return dt.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeAgo(iso: string, nowMs = Date.now()): string {
  const diffMs = Math.max(0, nowMs - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) {
    return remMins > 0 ? `${hrs}h ${remMins}m ago` : `${hrs}h ago`;
  }
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export function formatCountdown(targetDateKey: string): {
  label: string;
  urgency: 'past' | 'today' | 'soon' | 'upcoming';
  days: number;
} {
  const days = diffDays(todayKey(), targetDateKey);
  if (days < 0) {
    return {
      label: days === -1 ? '1 day overdue' : `${Math.abs(days)} days overdue`,
      urgency: 'past',
      days,
    };
  }
  if (days === 0) return { label: 'Today! 🎉', urgency: 'today', days };
  if (days === 1) return { label: 'Tomorrow!', urgency: 'soon', days };
  if (days <= 7) return { label: `In ${days} days`, urgency: 'soon', days };
  if (days < 45) {
    const weeks = Math.round(days / 7);
    return { label: `In ${days} days (~${weeks}w)`, urgency: 'upcoming', days };
  }
  const months = Math.round(days / 30);
  return { label: `In ${months} ${months === 1 ? 'month' : 'months'}`, urgency: 'upcoming', days };
}

/**
 * Returns 42 Date objects (6 rows x 7 cols, starting Sunday) for a wall calendar month.
 */
export function buildMonthGrid(year: number, monthIndex: number): Date[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay(); // 0=Sun
  const startDate = new Date(year, monthIndex, 1 - startOffset);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    cells.push(d);
  }
  return cells;
}

/**
 * Returns 7 Date objects (Sun-Sat) containing the anchor date.
 */
export function buildWeekGrid(anchorDate: Date): Date[] {
  const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
  start.setDate(start.getDate() - start.getDay());
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}

export function isTaskScheduledForDate(
  repeat: 'daily' | 'weekly' | 'once',
  dateKey: string,
  weeklyDays?: number[],
  dueDate?: string
): boolean {
  if (repeat === 'daily') return true;
  if (repeat === 'weekly') {
    const dow = fromDateKey(dateKey).getDay();
    return (weeklyDays && weeklyDays.length > 0 ? weeklyDays : [0]).includes(dow);
  }
  return !dueDate || dueDate === dateKey;
}

/**
 * Computes consecutive days (ending today or yesterday) with at least one completed task.
 */
export function computeFamilyStreak(completedDatesList: string[][]): number {
  const allDates = new Set<string>();
  for (const list of completedDatesList) {
    for (const d of list) allDates.add(d);
  }
  if (allDates.size === 0) return 0;
  let cursor = todayKey();
  if (!allDates.has(cursor)) {
    cursor = addDays(cursor, -1);
    if (!allDates.has(cursor)) return 0;
  }
  let streak = 0;
  while (allDates.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function isInQuietHours(quietStart: string, quietEnd: string, now = new Date()): boolean {
  const [sh, sm] = quietStart.split(':').map(Number);
  const [eh, em] = quietEnd.split(':').map(Number);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Overnight quiet hours (e.g. 22:00 to 07:00)
  return currentMins >= startMins || currentMins < endMins;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Checks whether an event falls on a specific dateKey (YYYY-MM-DD),
 * supporting yearly recurring events (such as birthdays) including Feb 29 -> Feb 28 in non-leap years.
 */
export function doesEventOccurOnDate(
  eventDateKey: string,
  targetDateKey: string,
  repeatYearly?: boolean
): boolean {
  if (!repeatYearly) return eventDateKey === targetDateKey;
  const [, evM, evD] = eventDateKey.split('-').map(Number);
  const [tY, tM, tD] = targetDateKey.split('-').map(Number);
  if (evM === 2 && evD === 29 && !isLeapYear(tY)) {
    return tM === 2 && tD === 28;
  }
  return evM === tM && evD === tD;
}

/**
 * Returns the next (or today's) occurrence dateKey (YYYY-MM-DD) for a yearly recurring event.
 */
export function getNextYearlyOccurrence(eventDateKey: string, referenceDateKey = todayKey()): string {
  const [, evM, evD] = eventDateKey.split('-').map(Number);
  const [refY] = referenceDateKey.split('-').map(Number);

  const buildForYear = (year: number): string => {
    const day = evM === 2 && evD === 29 && !isLeapYear(year) ? 28 : evD;
    return `${year}-${String(evM).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const thisYearKey = buildForYear(refY);
  if (thisYearKey >= referenceDateKey) return thisYearKey;
  return buildForYear(refY + 1);
}

/**
 * Normalizes a pasted gift URL so non-tech-savvy users can paste "amazon.com/..." without https://.
 */
export function normalizeGiftUrl(raw?: string): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
