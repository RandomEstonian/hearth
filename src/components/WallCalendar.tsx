import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Bell,
  Clock,
  Sparkles,
  PawPrint,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  COZY_COLORS,
  DailyTask,
  DogHealthItem,
  HouseholdMember,
  LongTermPlan,
} from '../types/hearth';
import {
  buildMonthGrid,
  buildWeekGrid,
  formatLongDate,
  formatTime12h,
  isTaskScheduledForDate,
  toDateKey,
  todayKey,
} from '../utils/dateUtils';

interface WallCalendarProps {
  members: HouseholdMember[];
  events: CalendarEvent[];
  tasks: DailyTask[];
  plans: LongTermPlan[];
  dogHealthItems: DogHealthItem[];
  onAddEvent: (dateKey: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onSelectPlan: (planId: string) => void;
  onCompleteDogHealth: (itemId: string) => void;
  onToggleTask: (taskId: string, dateKey: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface UnifiedCalItem {
  id: string;
  kind: 'event' | 'plan' | 'dogHealth' | 'task';
  title: string;
  emoji: string;
  timeLabel?: string;
  colorKey: keyof typeof COZY_COLORS;
  memberIds: string[];
  rawEvent?: CalendarEvent;
  rawPlan?: LongTermPlan;
  rawDogHealth?: DogHealthItem;
  rawTask?: DailyTask;
  completed?: boolean;
}

export const WallCalendar: React.FC<WallCalendarProps> = ({
  members,
  events,
  tasks,
  plans,
  dogHealthItems,
  onAddEvent,
  onEditEvent,
  onSelectPlan,
  onCompleteDogHealth,
  onToggleTask,
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [filterMemberId, setFilterMemberId] = useState<string>('all');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const today = todayKey();
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const gridDates = useMemo(() => {
    return viewMode === 'month'
      ? buildMonthGrid(cursorDate.getFullYear(), cursorDate.getMonth())
      : buildWeekGrid(cursorDate);
  }, [viewMode, cursorDate]);

  const headerTitle = useMemo(() => {
    if (viewMode === 'month') {
      return cursorDate.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      });
    }
    const first = gridDates[0];
    const last = gridDates[6];
    const sameMonth = first.getMonth() === last.getMonth();
    if (sameMonth) {
      return `${first.toLocaleDateString(undefined, { month: 'long' })} ${first.getDate()} – ${last.getDate()}, ${first.getFullYear()}`;
    }
    return `${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }, [viewMode, cursorDate, gridDates]);

  const getItemsForDay = (dateKey: string): UnifiedCalItem[] => {
    const items: UnifiedCalItem[] = [];

    // 1. Calendar Events
    for (const ev of events) {
      if (ev.date !== dateKey) continue;
      if (
        filterMemberId !== 'all' &&
        ev.memberIds.length > 0 &&
        !ev.memberIds.includes(filterMemberId)
      ) {
        continue;
      }
      const primaryMember = ev.memberIds[0] ? memberMap.get(ev.memberIds[0]) : undefined;
      const colorKey =
        ev.memberIds.length > 1
          ? 'coral'
          : primaryMember
            ? primaryMember.color
            : 'coral';
      items.push({
        id: ev.id,
        kind: 'event',
        title: ev.title,
        emoji: ev.emoji || '📅',
        timeLabel: ev.allDay ? undefined : formatTime12h(ev.startTime),
        colorKey,
        memberIds: ev.memberIds,
        rawEvent: ev,
      });
    }

    // 2. Long-Term Plans
    for (const plan of plans) {
      if (plan.targetDate !== dateKey) continue;
      items.push({
        id: `plan-${plan.id}`,
        kind: 'plan',
        title: plan.title,
        emoji: plan.emoji,
        colorKey: plan.color,
        memberIds: [],
        rawPlan: plan,
      });
    }

    // 3. Dog Health Care due dates
    for (const dh of dogHealthItems) {
      if (dh.nextDueDate !== dateKey) continue;
      if (filterMemberId !== 'all' && filterMemberId !== dh.petId) {
        const filteredMember = memberMap.get(filterMemberId);
        if (filteredMember?.kind === 'pet') continue;
      }
      const pet = memberMap.get(dh.petId);
      items.push({
        id: `dh-${dh.id}`,
        kind: 'dogHealth',
        title: `${pet ? `${pet.name}: ` : ''}${dh.title}`,
        emoji: dh.emoji || '🐾',
        colorKey: pet?.color || 'honey',
        memberIds: [dh.petId],
        rawDogHealth: dh,
      });
    }

    // 4. One-off tasks with a due date (show in month & week so nothing slips!)
    for (const task of tasks) {
      if (task.repeat === 'once' && task.dueDate === dateKey) {
        if (
          filterMemberId !== 'all' &&
          task.assignedTo !== 'anyone' &&
          task.assignedTo !== filterMemberId
        ) {
          continue;
        }
        const assignee = memberMap.get(task.assignedTo);
        items.push({
          id: `task-${task.id}`,
          kind: 'task',
          title: task.title,
          emoji: task.emoji,
          timeLabel: task.reminderTime ? formatTime12h(task.reminderTime) : undefined,
          colorKey: assignee?.color || 'sage',
          memberIds: task.assignedTo === 'anyone' ? [] : [task.assignedTo],
          rawTask: task,
          completed: task.completedDates.includes(dateKey),
        });
      }
    }

    // Sort timed events first, then all-day/plans/health
    return items.sort((a, b) => {
      const aTime = a.rawEvent?.startTime || '99:99';
      const bTime = b.rawEvent?.startTime || '99:99';
      return aTime.localeCompare(bTime);
    });
  };

  const navigate = (direction: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + direction, 1);
    } else {
      next.setDate(next.getDate() + direction * 7);
    }
    setCursorDate(next);
  };

  const goToday = () => setCursorDate(new Date());

  const selectedDayItems = useMemo(
    () => (selectedDayKey ? getItemsForDay(selectedDayKey) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDayKey, events, plans, dogHealthItems, tasks, filterMemberId]
  );

  const selectedDayRoutines = useMemo(() => {
    if (!selectedDayKey) return [];
    return tasks.filter(
      (t) =>
        t.repeat !== 'once' &&
        isTaskScheduledForDate(t.repeat, selectedDayKey, t.weeklyDays, t.dueDate)
    );
  }, [selectedDayKey, tasks]);

  return (
    <section className="bg-[#FFFDF9] rounded-3xl border-2 border-[#EFE2D2] shadow-cozy flex flex-col overflow-hidden h-full">
      {/* Top Calendar Controls */}
      <div className="px-4 sm:px-6 pt-4 pb-3 bg-gradient-to-r from-[#FFF6EC] via-[#FFFDF9] to-[#F3FAF5] border-b border-[#EFE2D2]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Month / Nav */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center bg-white rounded-2xl border-2 border-[#EADBC8] p-1 shadow-xs">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="p-2 rounded-xl hover:bg-[#FFF2E6] text-[#5C4738] btn-cozy"
                aria-label="Previous"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="px-3 py-1.5 rounded-xl text-sm font-bold text-[#E87A5D] hover:bg-[#FFF0EB] btn-cozy"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                className="p-2 rounded-xl hover:bg-[#FFF2E6] text-[#5C4738] btn-cozy"
                aria-label="Next"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#3B2F2F] tracking-tight">
              {headerTitle}
            </h2>
          </div>

          {/* View Toggle + Quick Add */}
          <div className="flex items-center gap-2">
            <div className="flex bg-[#F4EAE0] p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-bold transition-all ${
                  viewMode === 'month'
                    ? 'bg-white text-[#3B2F2F] shadow-xs'
                    : 'text-[#7A6252] hover:text-[#3B2F2F]'
                }`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-bold transition-all ${
                  viewMode === 'week'
                    ? 'bg-white text-[#3B2F2F] shadow-xs'
                    : 'text-[#7A6252] hover:text-[#3B2F2F]'
                }`}
              >
                Week
              </button>
            </div>

            <button
              type="button"
              onClick={() => onAddEvent(today)}
              className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#E87A5D] hover:bg-[#DC6A4C] text-white font-bold text-sm shadow-cozy-sm btn-cozy"
            >
              <Plus className="w-4 h-4 stroke-[2.8]" />
              Add Event
            </button>
          </div>
        </div>

        {/* Family Member Filter Pills */}
        <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterMemberId('all')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-all btn-cozy ${
              filterMemberId === 'all'
                ? 'bg-[#3B2F2F] text-white border-[#3B2F2F]'
                : 'bg-white text-[#6B5444] border-[#EADBC8] hover:border-[#D4BCA2]'
            }`}
          >
            🏡 Everyone
          </button>
          {members.map((m) => {
            const c = COZY_COLORS[m.color];
            const active = filterMemberId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setFilterMemberId(active ? 'all' : m.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-all btn-cozy ${
                  active
                    ? `${c.bg} text-white border-transparent shadow-xs`
                    : `${c.bgSoft} ${c.text} ${c.border} hover:brightness-97`
                }`}
              >
                <span>{m.emoji}</span>
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b border-[#EFE2D2] bg-[#FAF4EC]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-xs font-extrabold uppercase tracking-wider text-[#8C705C]"
              >
                {day}
              </div>
            ))}
          </div>

          {/* 6x7 Month Cells */}
          <div className="flex-1 grid grid-cols-7 auto-rows-fr divide-x divide-y divide-[#F2E7DA] min-h-[430px] sm:min-h-[540px]">
            {gridDates.map((d) => {
              const key = toDateKey(d);
              const isCurrentMonth = d.getMonth() === cursorDate.getMonth();
              const isToday = key === today;
              const items = getItemsForDay(key);
              const maxVisible = 3;
              const overflow = items.length - maxVisible;

              return (
                <div
                  key={key}
                  onClick={() => setSelectedDayKey(key)}
                  className={`group p-1.5 sm:p-2 flex flex-col cursor-pointer transition-colors relative ${
                    isToday
                      ? 'bg-[#FFF5EC]'
                      : isCurrentMonth
                        ? 'bg-[#FFFDF9] hover:bg-[#FFF9F2]'
                        : 'bg-[#FAF5EE]/65 text-[#B4A08E] hover:bg-[#FAF2E8]'
                  }`}
                >
                  {/* Day number row */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs sm:text-sm font-extrabold ${
                        isToday
                          ? 'bg-[#E87A5D] text-white shadow-xs'
                          : isCurrentMonth
                            ? 'text-[#3B2F2F]'
                            : 'text-[#B4A08E]'
                      }`}
                    >
                      {d.getDate()}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddEvent(key);
                      }}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-lg bg-[#FFE8DE] text-[#C85536] transition-opacity"
                      title={`Add event on ${key}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Event Pills */}
                  <div className="space-y-1 flex-1 overflow-hidden">
                    {items.slice(0, maxVisible).map((item) => {
                      const c = COZY_COLORS[item.colorKey];
                      return (
                        <div
                          key={item.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (item.rawEvent) onEditEvent(item.rawEvent);
                            else if (item.rawPlan) onSelectPlan(item.rawPlan.id);
                            else setSelectedDayKey(key);
                          }}
                          className={`px-1.5 py-0.5 rounded-lg text-[11px] sm:text-xs font-bold truncate border flex items-center gap-1 transition-transform hover:scale-[1.02] ${c.bgSoft} ${c.text} ${c.border} ${
                            item.completed ? 'line-through opacity-60' : ''
                          }`}
                          title={item.title}
                        >
                          <span className="shrink-0">{item.emoji}</span>
                          {item.timeLabel && (
                            <span className="hidden xl:inline text-[10px] opacity-75 shrink-0">
                              {item.timeLabel.replace(' AM', 'a').replace(' PM', 'p')}
                            </span>
                          )}
                          <span className="truncate">{item.title}</span>
                        </div>
                      );
                    })}
                    {overflow > 0 && (
                      <div className="text-[11px] font-extrabold text-[#9A7D68] pl-1">
                        +{overflow} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW (Digital Wall Calendar Board!) */}
      {viewMode === 'week' && (
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-[#F2E7DA] overflow-y-auto min-h-[480px]">
          {gridDates.map((d) => {
            const key = toDateKey(d);
            const isToday = key === today;
            const items = getItemsForDay(key);
            return (
              <div
                key={key}
                className={`flex flex-col p-3 ${
                  isToday ? 'bg-[#FFF5EC]' : 'bg-[#FFFDF9]'
                }`}
              >
                <div className="flex items-center justify-between sm:flex-col sm:items-center gap-1 pb-2.5 mb-2.5 border-b border-[#EFE2D2]">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C]">
                    {WEEKDAYS[d.getDay()]}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center justify-center w-9 h-9 rounded-2xl text-base font-extrabold ${
                        isToday
                          ? 'bg-[#E87A5D] text-white shadow-sm'
                          : 'bg-[#F7EFE6] text-[#3B2F2F]'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddEvent(key)}
                      className="p-1.5 rounded-xl bg-[#FFF0EB] hover:bg-[#FFE0D4] text-[#C85536] btn-cozy"
                      title="Add event"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 flex-1">
                  {items.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => onAddEvent(key)}
                      className="w-full py-6 rounded-2xl border-2 border-dashed border-[#EFE2D2] text-xs font-bold text-[#B8A28F] hover:border-[#E87A5D] hover:text-[#E87A5D] transition-colors"
                    >
                      Free day ☀️
                    </button>
                  ) : (
                    items.map((item) => {
                      const c = COZY_COLORS[item.colorKey];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.rawEvent) onEditEvent(item.rawEvent);
                            else if (item.rawPlan) onSelectPlan(item.rawPlan.id);
                            else setSelectedDayKey(key);
                          }}
                          className={`w-full text-left p-2.5 rounded-2xl border-2 transition-all btn-cozy ${c.bgSoft} ${c.border} ${c.text}`}
                        >
                          <div className="flex items-start gap-1.5">
                            <span className="text-base leading-none mt-0.5">{item.emoji}</span>
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-xs sm:text-sm leading-snug break-words">
                                {item.title}
                              </div>
                              {item.timeLabel && (
                                <div className="text-[11px] font-semibold opacity-80 mt-0.5 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {item.timeLabel}
                                </div>
                              )}
                              {item.kind === 'plan' && (
                                <div className="text-[10px] font-extrabold uppercase tracking-wide mt-1 opacity-80">
                                  Big Plan Target
                                </div>
                              )}
                              {item.kind === 'dogHealth' && (
                                <div className="text-[10px] font-extrabold uppercase tracking-wide mt-1 opacity-80">
                                  Dog Care Due
                                </div>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAY DETAIL MODAL when clicking a day cell */}
      {selectedDayKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2F2F]/40 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setSelectedDayKey(null)}
        >
          <div
            className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border-2 border-[#EFE2D2] shadow-2xl overflow-hidden animate-pop-in max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#FFF4E8] border-b border-[#EFE2D2] flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#C85536]">
                  {selectedDayKey === today ? 'Today’s Board' : 'Day Overview'}
                </div>
                <h3 className="text-lg font-bold text-[#3B2F2F]">
                  {formatLongDate(selectedDayKey)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayKey(null)}
                className="p-2 rounded-full hover:bg-[#F5E4D3] text-[#7A6252]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Scheduled items */}
              {selectedDayItems.length === 0 ? (
                <div className="text-center py-6 bg-[#FAF5EE] rounded-2xl border-2 border-dashed border-[#EADBC8]">
                  <div className="text-3xl mb-1">🌤️</div>
                  <p className="font-bold text-[#5C4738]">Wide open day!</p>
                  <p className="text-xs text-[#8C705C] mt-0.5">
                    No events scheduled yet. Want to add something fun?
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayItems.map((item) => {
                    const c = COZY_COLORS[item.colorKey];
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl border-2 flex items-start justify-between gap-3 ${c.bgSoft} ${c.border}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="text-2xl leading-none">{item.emoji}</span>
                          <div className="min-w-0">
                            <div className={`font-bold text-sm sm:text-base ${c.text}`}>
                              {item.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs font-semibold text-[#6E5646]">
                              {item.timeLabel && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5" />
                                  {item.timeLabel}
                                </span>
                              )}
                              {item.rawEvent && item.rawEvent.reminderMinutes !== null && (
                                <span className="inline-flex items-center gap-1">
                                  <Bell className="w-3.5 h-3.5 text-[#E5A93B]" />
                                  Reminder on
                                </span>
                              )}
                              {item.kind === 'plan' && (
                                <span className="inline-flex items-center gap-1">
                                  <Sparkles className="w-3.5 h-3.5" />
                                  Big Plan Target
                                </span>
                              )}
                              {item.kind === 'dogHealth' && (
                                <span className="inline-flex items-center gap-1">
                                  <PawPrint className="w-3.5 h-3.5" />
                                  Recurring Dog Health
                                </span>
                              )}
                            </div>
                            {item.rawEvent?.notes && (
                              <p className="text-xs text-[#7A6252] mt-1.5">
                                {item.rawEvent.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.rawEvent && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDayKey(null);
                              onEditEvent(item.rawEvent!);
                            }}
                            className="shrink-0 px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white text-xs font-bold text-[#5C4738] border border-[#EADBC8]"
                          >
                            Edit
                          </button>
                        )}
                        {item.rawPlan && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDayKey(null);
                              onSelectPlan(item.rawPlan!.id);
                            }}
                            className="shrink-0 px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white text-xs font-bold text-[#5C4738] border border-[#EADBC8]"
                          >
                            Open Plan
                          </button>
                        )}
                        {item.rawDogHealth && (
                          <button
                            type="button"
                            onClick={() => onCompleteDogHealth(item.rawDogHealth!.id)}
                            className="shrink-0 px-3 py-1.5 rounded-xl bg-[#63A375] text-white text-xs font-bold btn-cozy"
                          >
                            Mark Done
                          </button>
                        )}
                        {item.rawTask && (
                          <button
                            type="button"
                            onClick={() => onToggleTask(item.rawTask!.id, selectedDayKey)}
                            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold btn-cozy ${
                              item.completed
                                ? 'bg-[#63A375] text-white'
                                : 'bg-white text-[#5C4738] border border-[#EADBC8]'
                            }`}
                          >
                            {item.completed ? 'Done ✓' : 'Check off'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Daily / Weekly routines on that day */}
              {selectedDayRoutines.length > 0 && (
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C] mb-2">
                    Routines for this day
                  </h4>
                  <div className="space-y-1.5">
                    {selectedDayRoutines.map((task) => {
                      const done = task.completedDates.includes(selectedDayKey);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onToggleTask(task.id, selectedDayKey)}
                          className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border-2 text-left transition-all btn-cozy ${
                            done
                              ? 'bg-[#EDF7F0] border-[#BCE0C6] text-[#2D663E]'
                              : 'bg-white border-[#EFE2D2] text-[#3B2F2F] hover:border-[#D4BCA2]'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-5 h-5 shrink-0 ${
                              done ? 'text-[#63A375] fill-[#63A375]/20' : 'text-[#D4BCA2]'
                            }`}
                          />
                          <span className="text-base">{task.emoji}</span>
                          <span className={`text-sm font-bold flex-1 ${done ? 'line-through opacity-70' : ''}`}>
                            {task.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const dk = selectedDayKey;
                  setSelectedDayKey(null);
                  onAddEvent(dk);
                }}
                className="w-full py-3 rounded-2xl bg-[#E87A5D] hover:bg-[#DC6A4C] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-cozy-sm btn-cozy"
              >
                <Plus className="w-4 h-4 stroke-[2.8]" />
                Add Event on {formatLongDate(selectedDayKey).split(',')[0]}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
