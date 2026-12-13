import { describe, it, expect } from 'vitest';
import {
  addDays,
  buildMonthGrid,
  computeFamilyStreak,
  doesEventOccurOnDate,
  formatCountdown,
  getNextYearlyOccurrence,
  isInQuietHours,
  isTaskScheduledForDate,
  normalizeGiftUrl,
  todayKey,
} from './dateUtils';
import { exportToIcs, parseIcsToEvents } from './icsUtils';
import { evaluateDueReminders } from '../services/reminders';
import { createSeedData } from '../data/seedData';
import {
  buildInviteLink,
  generateCozyHomeCode,
  normalizeHomeCode,
} from '../services/cloudConfig';

describe('dateUtils', () => {
  it('builds a 42-cell month wall calendar grid', () => {
    const grid = buildMonthGrid(2026, 11); // Dec 2026
    expect(grid).toHaveLength(42);
    expect(grid[0].getDay()).toBe(0); // Starts on Sunday
  });

  it('computes consecutive daily streaks accurately', () => {
    const today = todayKey();
    const streak = computeFamilyStreak([
      [addDays(today, -3), addDays(today, -2)],
      [addDays(today, -1), today],
    ]);
    expect(streak).toBe(4);
  });

  it('evaluates overnight quiet hours correctly', () => {
    const lateNight = new Date(2026, 11, 13, 23, 30);
    const earlyMorning = new Date(2026, 11, 14, 6, 15);
    const midday = new Date(2026, 11, 14, 14, 0);
    expect(isInQuietHours('22:00', '07:00', lateNight)).toBe(true);
    expect(isInQuietHours('22:00', '07:00', earlyMorning)).toBe(true);
    expect(isInQuietHours('22:00', '07:00', midday)).toBe(false);
  });

  it('formats countdowns cleanly', () => {
    const today = todayKey();
    expect(formatCountdown(today).urgency).toBe('today');
    expect(formatCountdown(addDays(today, 1)).label).toBe('Tomorrow!');
    expect(formatCountdown(addDays(today, -2)).urgency).toBe('past');
  });

  it('matches weekly and daily task schedules', () => {
    const today = todayKey();
    const dow = new Date().getDay();
    expect(isTaskScheduledForDate('daily', today)).toBe(true);
    expect(isTaskScheduledForDate('weekly', today, [dow])).toBe(true);
    expect(isTaskScheduledForDate('once', today, undefined, today)).toBe(true);
  });
});

describe('icsUtils', () => {
  it('exports and re-imports calendar events cleanly', () => {
    const seed = createSeedData();
    const ics = exportToIcs(seed.events, seed.plans, seed.dogHealthItems, seed.householdName);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');

    const parsed = parseIcsToEvents(ics, ['member-you']);
    expect(parsed.length).toBeGreaterThanOrEqual(seed.events.length);
    expect(parsed[0].title).toBeTruthy();
    expect(parsed[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('reminders', () => {
  it('suppresses reminders during quiet hours or when muted', () => {
    const seed = createSeedData();
    const you = seed.members.find((m) => m.id === 'member-you')!;
    const quietNow = new Date();
    quietNow.setHours(23, 15, 0, 0);
    expect(evaluateDueReminders(seed, you, quietNow)).toHaveLength(0);

    const mutedYou = {
      ...you,
      notifications: { ...you.notifications!, enabled: false },
    };
    const midday = new Date();
    midday.setHours(12, 0, 0, 0);
    expect(evaluateDueReminders(seed, mutedYou, midday)).toHaveLength(0);
  });

  it('fires an upcoming event reminder within its trigger window', () => {
    const seed = createSeedData();
    const now = new Date();
    now.setHours(14, 0, 0, 0);
    const today = todayKey();
    seed.events.push({
      id: 'evt-test-reminder',
      title: 'Vet Call',
      emoji: '🐶',
      date: today,
      startTime: '14:30',
      allDay: false,
      memberIds: ['member-you'],
      reminderMinutes: 30,
      source: 'local',
    });
    const you = seed.members.find((m) => m.id === 'member-you')!;
    const due = evaluateDueReminders(seed, you, now);
    expect(due.some((r) => r.title.includes('Vet Call'))).toBe(true);
  });
});

describe('cloudConfig (Phase 2)', () => {
  it('generates cozy formatted home codes and normalizes input', () => {
    const code = generateCozyHomeCode();
    expect(code).toMatch(/^[A-Z]+-[A-Z]+-\d{4}$/);
    expect(normalizeHomeCode('  sunny-paws-4821! ')).toBe('SUNNY-PAWS-4821');
  });

  it('builds shareable family invite links with home parameter', () => {
    const link = buildInviteLink('sunny-paws-4821');
    expect(link).toContain('?home=SUNNY-PAWS-4821');
  });
});

describe('birthdays (yearly recurrence & gift links)', () => {
  it('repeats birthdays every year including Feb 29 -> Feb 28 in non-leap years', () => {
    expect(doesEventOccurOnDate('1990-06-15', '2026-06-15', true)).toBe(true);
    expect(doesEventOccurOnDate('1990-06-15', '2031-06-15', true)).toBe(true);
    expect(doesEventOccurOnDate('1990-06-15', '2026-06-16', true)).toBe(false);
    // Leap-day birthday in non-leap year 2026 vs leap year 2028
    expect(doesEventOccurOnDate('1996-02-29', '2026-02-28', true)).toBe(true);
    expect(doesEventOccurOnDate('1996-02-29', '2028-02-29', true)).toBe(true);
    expect(getNextYearlyOccurrence('1990-01-05', '2026-12-13')).toBe('2027-01-05');
  });

  it('normalizes pasted gift links cleanly', () => {
    expect(normalizeGiftUrl('amazon.com/dp/B0123')).toBe('https://amazon.com/dp/B0123');
    expect(normalizeGiftUrl('https://etsy.com/item/1')).toBe('https://etsy.com/item/1');
    expect(normalizeGiftUrl('   ')).toBeUndefined();
  });

  it('exports RRULE:FREQ=YEARLY and gift link in ICS', () => {
    const ics = exportToIcs(
      [
        {
          id: 'bday-1',
          title: 'Mom Birthday',
          emoji: '🎂',
          date: '1965-05-10',
          allDay: true,
          memberIds: [],
          reminderMinutes: 10080,
          eventType: 'birthday',
          repeatYearly: true,
          giftLink: 'https://example.com/gift',
        },
      ],
      [],
      [],
      'Our Cozy Home'
    );
    expect(ics).toContain('RRULE:FREQ=YEARLY');
    expect(ics).toContain('URL:https://example.com/gift');
  });
});
