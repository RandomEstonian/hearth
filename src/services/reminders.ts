import { HearthData, HouseholdMember } from '../types/hearth';
import {
  diffDays,
  formatTime12h,
  fromDateKey,
  getNextYearlyOccurrence,
  isInQuietHours,
  isTaskScheduledForDate,
  todayKey,
} from '../utils/dateUtils';

export interface DueReminder {
  key: string;
  title: string;
  body: string;
  emoji: string;
}

export function getBrowserNotificationStatus(): 'unsupported' | NotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  'unsupported' | NotificationPermission
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.showNotification(title, {
          body,
          icon: '/icons/hearth-icon.svg',
          badge: '/icons/hearth-icon.svg',
        });
      });
    } else {
      new Notification(title, {
        body,
        icon: '/icons/hearth-icon.svg',
      });
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks for upcoming calendar event & task reminders that should fire now
 * for the currently active household member (respecting their toggles & quiet hours).
 */
export function evaluateDueReminders(
  data: HearthData,
  activeMember: HouseholdMember | undefined,
  now = new Date()
): DueReminder[] {
  const prefs = activeMember?.notifications;
  if (prefs && !prefs.enabled) return [];
  if (
    prefs?.quietHoursEnabled &&
    isInQuietHours(prefs.quietStart, prefs.quietEnd, now)
  ) {
    return [];
  }

  const fired = new Set(data.firedReminderKeys || []);
  const due: DueReminder[] = [];
  const today = todayKey();
  const nowMs = now.getTime();

  // 1. Calendar events with reminders enabled (supports yearly recurring birthdays!)
  for (const ev of data.events) {
    if (ev.reminderMinutes === null || ev.reminderMinutes === undefined) continue;
    const isYearly = Boolean(ev.repeatYearly || ev.eventType === 'birthday');
    const occurrenceDate = isYearly ? getNextYearlyOccurrence(ev.date, today) : ev.date;
    const key = `evt:${ev.id}:${occurrenceDate}:${ev.startTime || 'allday'}:${ev.reminderMinutes}`;
    if (fired.has(key)) continue;

    let targetMs: number;
    if (ev.allDay || !ev.startTime) {
      const dt = fromDateKey(occurrenceDate);
      dt.setHours(9, 0, 0, 0); // 9:00 AM local for all-day events
      targetMs = dt.getTime() - ev.reminderMinutes * 60000;
    } else {
      const dt = fromDateKey(occurrenceDate);
      const [h, m] = ev.startTime.split(':').map(Number);
      dt.setHours(h || 0, m || 0, 0, 0);
      targetMs = dt.getTime() - ev.reminderMinutes * 60000;
    }

    // Fire if within the past 20 minutes up to now (so stale old events don't spam on reload)
    const deltaMs = nowMs - targetMs;
    if (deltaMs >= 0 && deltaMs <= 20 * 60 * 1000) {
      const isBday = ev.eventType === 'birthday';
      const giftNote = isBday
        ? ev.giftLink
          ? ' · Gift link saved 🎁'
          : ' · No gift link added yet'
        : '';
      due.push({
        key,
        emoji: ev.emoji || (isBday ? '🎂' : '📅'),
        title: `${ev.emoji || (isBday ? '🎂' : '📅')} ${isBday ? 'Birthday' : 'Upcoming'}: ${ev.title}`,
        body: ev.allDay
          ? `Scheduled for ${occurrenceDate === today ? 'today' : occurrenceDate}${giftNote}`
          : `Starts at ${formatTime12h(ev.startTime)}${giftNote}`,
      });
    }
  }

  // 2. Tasks with an explicit reminderTime scheduled for today
  for (const task of data.tasks) {
    if (!task.reminderTime) continue;
    if (task.completedDates.includes(today)) continue;
    if (!isTaskScheduledForDate(task.repeat, today, task.weeklyDays, task.dueDate)) {
      continue;
    }
    const key = `task:${task.id}:${today}:${task.reminderTime}`;
    if (fired.has(key)) continue;

    const dt = fromDateKey(today);
    const [h, m] = task.reminderTime.split(':').map(Number);
    dt.setHours(h || 0, m || 0, 0, 0);
    const deltaMs = nowMs - dt.getTime();
    if (deltaMs >= 0 && deltaMs <= 20 * 60 * 1000) {
      due.push({
        key,
        emoji: task.emoji || '✅',
        title: `${task.emoji || '✅'} Task Reminder: ${task.title}`,
        body: `Scheduled for ${formatTime12h(task.reminderTime)} today`,
      });
    }
  }

  // 3. Recurring Dog Health Care due today or on reminder lead day (fires after 9am)
  if (now.getHours() >= 9) {
    for (const item of data.dogHealthItems) {
      const daysUntil = diffDays(today, item.nextDueDate);
      if (daysUntil === 0 || daysUntil === item.reminderDaysBefore) {
        const key = `health:${item.id}:${item.nextDueDate}:${daysUntil}`;
        if (fired.has(key)) continue;
        const pet = data.members.find((m) => m.id === item.petId);
        due.push({
          key,
          emoji: item.emoji || '🐾',
          title: `${item.emoji || '🐾'} ${pet ? `${pet.name}: ` : ''}${item.title}`,
          body:
            daysUntil === 0
              ? 'Due today!'
              : `Coming up in ${daysUntil} ${daysUntil === 1 ? 'day' : 'days'}`,
        });
      }
    }
  }

  return due;
}
