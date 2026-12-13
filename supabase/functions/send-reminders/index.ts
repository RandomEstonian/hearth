// Supabase Edge Function: send-reminders
// Runs on a 5-minute schedule (via pg_cron) to send background Android & Windows
// Web Push notifications for upcoming Hearth events, timed tasks & due dog health care.
//
// Required Supabase Edge Function Secrets:
//   VAPID_PUBLIC_KEY   (generated via `node scripts/generate-vapid-keys.mjs`)
//   VAPID_PRIVATE_KEY  (generated via `node scripts/generate-vapid-keys.mjs`)
//   VAPID_SUBJECT      (e.g. `mailto:you@example.com`)
//   SUPABASE_URL       (provided automatically by Supabase)
//   SUPABASE_SERVICE_ROLE_KEY (provided automatically by Supabase)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface LocalClock {
  dateKey: string; // YYYY-MM-DD
  hour: number;
  minute: number;
  dayOfWeek: number; // 0=Sun..6=Sat
}

function getLocalClock(now: Date, timeZone: string): LocalClock {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false,
    }).formatToParts(now);

    const get = (t: string) => parts.find((p) => p.type === t)?.value || '0';
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const hr = Number(get('hour')) % 24;
    return {
      dateKey: `${get('year')}-${get('month')}-${get('day')}`,
      hour: hr,
      minute: Number(get('minute')),
      dayOfWeek: weekdayMap[get('weekday')] ?? now.getUTCDay(),
    };
  } catch {
    return {
      dateKey: now.toISOString().slice(0, 10),
      hour: now.getUTCHours(),
      minute: now.getUTCMinutes(),
      dayOfWeek: now.getUTCDay(),
    };
  }
}

function diffDaysKeys(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86400000);
}

function inQuietHours(start: string, end: string, hour: number, minute: number): boolean {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const cur = hour * 60 + minute;
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  return s <= e ? cur >= s && cur < e : cur >= s || cur < e;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getNextYearlyDate(eventDateKey: string, refDateKey: string): string {
  const [, evM, evD] = eventDateKey.split('-').map(Number);
  const [refY] = refDateKey.split('-').map(Number);
  const build = (y: number) => {
    const d = evM === 2 && evD === 29 && !isLeapYear(y) ? 28 : evD;
    return `${y}-${String(evM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };
  const thisY = build(refY);
  return thisY >= refDateKey ? thisY : build(refY + 1);
}

function format12h(time24?: string): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')!;
    const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')!;
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:hearth@example.com';

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
    const supabase = createClient(supabaseUrl, serviceKey);

    const { data: households, error: hErr } = await supabase
      .from('households')
      .select('code, timezone, data');
    if (hErr) throw hErr;

    const { data: allSubs, error: sErr } = await supabase
      .from('push_subscriptions')
      .select('*');
    if (sErr) throw sErr;

    const now = new Date();
    let sentCount = 0;

    for (const h of households || []) {
      const subs = (allSubs || []).filter((s) => s.household_code === h.code);
      if (subs.length === 0) continue;

      const data = h.data || {};
      const clock = getLocalClock(now, h.timezone || 'America/New_York');
      const curMins = clock.hour * 60 + clock.minute;

      const notifications: { key: string; title: string; body: string }[] = [];

      // 1. Upcoming Calendar Events (supports yearly recurring birthdays!)
      for (const ev of data.events || []) {
        if (ev.reminderMinutes === null || ev.reminderMinutes === undefined) continue;
        const isYearly = Boolean(ev.repeatYearly || ev.eventType === 'birthday');
        const occurrenceDate = isYearly
          ? getNextYearlyDate(ev.date, clock.dateKey)
          : ev.date;
        const daysAway = diffDaysKeys(clock.dateKey, occurrenceDate);
        const eventMins = ev.allDay || !ev.startTime
          ? 9 * 60
          : Number(ev.startTime.split(':')[0]) * 60 + Number(ev.startTime.split(':')[1] || 0);
        const minsUntilEvent = daysAway * 1440 + (eventMins - curMins);
        const deltaSinceTrigger = ev.reminderMinutes - minsUntilEvent;

        // Trigger within a 15-minute window after the reminder time
        if (deltaSinceTrigger >= 0 && deltaSinceTrigger <= 15) {
          const isBday = ev.eventType === 'birthday';
          const giftNote = isBday
            ? ev.giftLink
              ? ' · Gift link saved 🎁'
              : ' · No gift link added yet'
            : '';
          notifications.push({
            key: `${h.code}:evt:${ev.id}:${occurrenceDate}:${ev.startTime || 'allday'}:${ev.reminderMinutes}`,
            title: `${ev.emoji || (isBday ? '🎂' : '📅')} ${isBday ? 'Birthday' : 'Upcoming'}: ${ev.title}`,
            body: ev.allDay
              ? `On your family calendar for ${daysAway === 0 ? 'today' : occurrenceDate}${giftNote}`
              : `Starts at ${format12h(ev.startTime)}${giftNote}`,
          });
        }
      }

      // 2. Scheduled Tasks with reminderTime
      for (const task of data.tasks || []) {
        if (!task.reminderTime) continue;
        if ((task.completedDates || []).includes(clock.dateKey)) continue;
        const scheduledToday =
          task.repeat === 'daily' ||
          (task.repeat === 'weekly' && (task.weeklyDays || []).includes(clock.dayOfWeek)) ||
          (task.repeat === 'once' && (!task.dueDate || task.dueDate === clock.dateKey));
        if (!scheduledToday) continue;

        const [th, tm] = task.reminderTime.split(':').map(Number);
        const taskMins = th * 60 + (tm || 0);
        const delta = curMins - taskMins;
        if (delta >= 0 && delta <= 15) {
          notifications.push({
            key: `${h.code}:task:${task.id}:${clock.dateKey}:${task.reminderTime}`,
            title: `${task.emoji || '✅'} Task Reminder: ${task.title}`,
            body: `Scheduled for ${format12h(task.reminderTime)} today`,
          });
        }
      }

      // 3. Recurring Dog Health Care (fires at/after 9:00 AM local time)
      if (clock.hour >= 9) {
        for (const item of data.dogHealthItems || []) {
          const daysAway = diffDaysKeys(clock.dateKey, item.nextDueDate);
          if (daysAway === 0 || daysAway === item.reminderDaysBefore) {
            const pet = (data.members || []).find((m: { id: string }) => m.id === item.petId);
            notifications.push({
              key: `${h.code}:health:${item.id}:${item.nextDueDate}:${daysAway}`,
              title: `${item.emoji || '🐾'} ${pet ? `${pet.name}: ` : ''}${item.title}`,
              body: daysAway === 0 ? 'Due today!' : `Coming up in ${daysAway} day(s)`,
            });
          }
        }
      }

      for (const notif of notifications) {
        // Dedupe check
        const { data: existing } = await supabase
          .from('sent_push_log')
          .select('dedupe_key')
          .eq('dedupe_key', notif.key)
          .maybeSingle();
        if (existing) continue;

        // Deliver to every subscribed device in this household (honoring member prefs & quiet hours)
        for (const sub of subs) {
          const member = (data.members || []).find(
            (m: { id: string }) => m.id === sub.member_id
          );
          const prefs = member?.notifications;
          if (prefs && prefs.enabled === false) continue;
          if (
            prefs?.quietHoursEnabled &&
            inQuietHours(prefs.quietStart, prefs.quietEnd, clock.hour, clock.minute)
          ) {
            continue;
          }

          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              JSON.stringify({
                title: notif.title,
                body: notif.body,
                url: '/',
              })
            );
            sentCount++;
          } catch (pushErr: unknown) {
            const status = (pushErr as { statusCode?: number })?.statusCode;
            // Clean up expired subscriptions automatically
            if (status === 404 || status === 410) {
              await supabase.from('push_subscriptions').delete().eq('id', sub.id);
            }
          }
        }

        await supabase
          .from('sent_push_log')
          .insert({ dedupe_key: notif.key, household_code: h.code });
      }
    }

    return new Response(JSON.stringify({ ok: true, sentCount }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
