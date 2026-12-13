import { CalendarEvent, DogHealthItem, LongTermPlan } from '../types/hearth';

function pickFriendlyEmoji(title: string): string {
  const t = title.toLowerCase();
  if (t.includes('birthday') || t.includes('bday')) return '🎂';
  if (t.includes('dentist')) return '🦷';
  if (t.includes('doctor') || t.includes('clinic') || t.includes('checkup')) return '🩺';
  if (t.includes('vet') || t.includes('dog') || t.includes('groom') || t.includes('pup')) return '🐶';
  if (t.includes('flight') || t.includes('trip') || t.includes('vacation') || t.includes('hotel')) return '✈️';
  if (t.includes('dinner') || t.includes('lunch') || t.includes('breakfast') || t.includes('brunch')) return '🍽️';
  if (t.includes('movie') || t.includes('cinema')) return '🍿';
  if (t.includes('car') || t.includes('oil') || t.includes('mechanic')) return '🚗';
  if (t.includes('party') || t.includes('anniversary') || t.includes('wedding')) return '🎉';
  if (t.includes('holiday') || t.includes('christmas') || t.includes('thanksgiving')) return '✨';
  return '📅';
}

function unescapeIcs(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function escapeIcs(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function parseIcsDate(rawVal: string): { date: string; time?: string; allDay: boolean } | null {
  const val = rawVal.trim();
  // Format: YYYYMMDD
  if (/^\d{8}$/.test(val)) {
    return {
      date: `${val.slice(0, 4)}-${val.slice(4, 6)}-${val.slice(6, 8)}`,
      allDay: true,
    };
  }
  // Format: YYYYMMDDTHHMMSS or YYYYMMDDTHHMMSSZ
  const match = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (match) {
    const [, y, mo, d, h, mi, s, z] = match;
    if (z === 'Z') {
      const utc = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)));
      const ly = utc.getFullYear();
      const lm = String(utc.getMonth() + 1).padStart(2, '0');
      const ld = String(utc.getDate()).padStart(2, '0');
      const lh = String(utc.getHours()).padStart(2, '0');
      const lmi = String(utc.getMinutes()).padStart(2, '0');
      return {
        date: `${ly}-${lm}-${ld}`,
        time: `${lh}:${lmi}`,
        allDay: false,
      };
    }
    return {
      date: `${y}-${mo}-${d}`,
      time: `${h}:${mi}`,
      allDay: false,
    };
  }
  return null;
}

/**
 * Parses standard .ics (Google Calendar, Apple Calendar, Holidays) into Hearth CalendarEvents.
 */
export function parseIcsToEvents(icsText: string, defaultMemberIds: string[] = []): CalendarEvent[] {
  // Unfold RFC 5545 folded lines (CRLF + space or tab)
  const unfolded = icsText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events: CalendarEvent[] = [];
  let inEvent = false;
  let cur: Record<string, string> = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      cur = {};
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      inEvent = false;
      const start = cur.DTSTART ? parseIcsDate(cur.DTSTART) : null;
      const end = cur.DTEND ? parseIcsDate(cur.DTEND) : null;
      const summary = cur.SUMMARY ? unescapeIcs(cur.SUMMARY) : '';
      if (start && summary) {
        const isYearly = (cur.RRULE || '').toUpperCase().includes('FREQ=YEARLY');
        const looksLikeBirthday =
          summary.toLowerCase().includes('birthday') ||
          summary.toLowerCase().includes('bday');
        events.push({
          id: `ics-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: summary,
          emoji: pickFriendlyEmoji(summary),
          date: start.date,
          startTime: start.allDay ? undefined : start.time,
          endTime: end && !end.allDay ? end.time : undefined,
          allDay: start.allDay,
          memberIds: defaultMemberIds,
          notes: cur.DESCRIPTION ? unescapeIcs(cur.DESCRIPTION) : undefined,
          reminderMinutes: looksLikeBirthday ? 10080 : 30,
          eventType: looksLikeBirthday ? 'birthday' : 'event',
          repeatYearly: isYearly || looksLikeBirthday,
          giftLink: cur.URL ? cur.URL.trim() : undefined,
          source: 'ics',
          icsUid: cur.UID,
        });
      }
      cur = {};
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const rawKey = line.slice(0, colonIdx).toUpperCase();
    const baseKey = rawKey.split(';')[0];
    const value = line.slice(colonIdx + 1);
    if (['DTSTART', 'DTEND', 'SUMMARY', 'DESCRIPTION', 'UID', 'RRULE', 'URL'].includes(baseKey)) {
      cur[baseKey] = value;
    }
  }

  return events;
}

/**
 * Generates a downloadable .ics file containing family events, big plans, and dog health reminders.
 */
export function exportToIcs(
  events: CalendarEvent[],
  plans: LongTermPlan[],
  dogHealth: DogHealthItem[],
  householdName: string
): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//Hearth Family Hub//${escapeIcs(householdName)}//EN`,
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcs(householdName)} (Hearth)`,
  ];

  const formatYmd = (dateKey: string) => dateKey.replace(/-/g, '');
  const nextYmd = (dateKey: string) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d + 1);
    return `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}`;
  };

  for (const ev of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.icsUid || ev.id}@hearth.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    if (ev.allDay || !ev.startTime) {
      lines.push(`DTSTART;VALUE=DATE:${formatYmd(ev.date)}`);
      lines.push(`DTEND;VALUE=DATE:${nextYmd(ev.date)}`);
    } else {
      const st = ev.startTime.replace(':', '') + '00';
      const et = (ev.endTime || ev.startTime).replace(':', '') + '00';
      lines.push(`DTSTART:${formatYmd(ev.date)}T${st}`);
      lines.push(`DTEND:${formatYmd(ev.date)}T${et}`);
    }
    lines.push(`SUMMARY:${escapeIcs(`${ev.emoji} ${ev.title}`)}`);
    if (ev.repeatYearly || ev.eventType === 'birthday') {
      lines.push('RRULE:FREQ=YEARLY');
    }
    const descParts: string[] = [];
    if (ev.notes) descParts.push(ev.notes);
    if (ev.giftLink) {
      descParts.push(`Gift link: ${ev.giftLink}`);
      lines.push(`URL:${ev.giftLink}`);
    }
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcs(descParts.join('\n'))}`);
    }
    lines.push('END:VEVENT');
  }

  for (const plan of plans) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:plan-${plan.id}@hearth.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatYmd(plan.targetDate)}`);
    lines.push(`DTEND;VALUE=DATE:${nextYmd(plan.targetDate)}`);
    lines.push(`SUMMARY:${escapeIcs(`${plan.emoji} Big Plan: ${plan.title}`)}`);
    if (plan.notes) lines.push(`DESCRIPTION:${escapeIcs(plan.notes)}`);
    lines.push('END:VEVENT');
  }

  for (const item of dogHealth) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:doghealth-${item.id}@hearth.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatYmd(item.nextDueDate)}`);
    lines.push(`DTEND;VALUE=DATE:${nextYmd(item.nextDueDate)}`);
    lines.push(`SUMMARY:${escapeIcs(`🐾 ${item.title}`)}`);
    if (item.notes) lines.push(`DESCRIPTION:${escapeIcs(item.notes)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
