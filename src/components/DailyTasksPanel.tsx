import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Flame,
  Repeat,
  Bell,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  COZY_COLORS,
  DailyTask,
  HouseholdMember,
  TaskRepeat,
} from '../types/hearth';
import {
  computeFamilyStreak,
  formatFriendlyDate,
  formatTime12h,
  isTaskScheduledForDate,
  todayKey,
} from '../utils/dateUtils';

interface DailyTasksPanelProps {
  tasks: DailyTask[];
  members: HouseholdMember[];
  onToggleTask: (taskId: string, dateKey: string) => void;
  onAddTask: (task: Omit<DailyTask, 'id' | 'completedDates' | 'createdAt'>) => void;
  onDeleteTask: (taskId: string) => void;
}

const TASK_EMOJIS = ['✨', '🛋️', '🪴', '♻️', '🛍️', '🧺', '🧹', '🍳', '📬', '💊', '📚', '💪'];
const DAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const DailyTasksPanel: React.FC<DailyTasksPanelProps> = ({
  tasks,
  members,
  onToggleTask,
  onAddTask,
  onDeleteTask,
}) => {
  const today = todayKey();
  const people = useMemo(() => members.filter((m) => m.kind === 'person'), [members]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const [showAdd, setShowAdd] = useState(false);
  const [showOtherDays, setShowOtherDays] = useState(false);
  const [justCheckedId, setJustCheckedId] = useState<string | null>(null);

  // Add form state
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [repeat, setRepeat] = useState<TaskRepeat>('daily');
  const [weeklyDays, setWeeklyDays] = useState<number[]>([new Date().getDay()]);
  const [dueDate, setDueDate] = useState(today);
  const [reminderTime, setReminderTime] = useState('');
  const [assignedTo, setAssignedTo] = useState('anyone');

  const todayTasks = useMemo(
    () =>
      tasks.filter((t) =>
        isTaskScheduledForDate(t.repeat, today, t.weeklyDays, t.dueDate)
      ),
    [tasks, today]
  );

  const upcomingOnceTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.repeat === 'once' && t.dueDate && t.dueDate !== today)
        .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')),
    [tasks, today]
  );

  const otherWeeklyTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.repeat === 'weekly' &&
          !isTaskScheduledForDate(t.repeat, today, t.weeklyDays, t.dueDate)
      ),
    [tasks, today]
  );

  const doneTodayCount = todayTasks.filter((t) =>
    t.completedDates.includes(today)
  ).length;
  const progressPct =
    todayTasks.length > 0 ? Math.round((doneTodayCount / todayTasks.length) * 100) : 0;

  const streak = useMemo(
    () => computeFamilyStreak(tasks.map((t) => t.completedDates)),
    [tasks]
  );

  const handleToggle = (task: DailyTask) => {
    const willBeDone = !task.completedDates.includes(today);
    if (willBeDone) {
      setJustCheckedId(task.id);
      setTimeout(() => setJustCheckedId(null), 850);
    }
    onToggleTask(task.id, today);
  };

  const toggleWeekday = (dow: number) => {
    setWeeklyDays((prev) =>
      prev.includes(dow)
        ? prev.length > 1
          ? prev.filter((x) => x !== dow)
          : prev
        : [...prev, dow].sort()
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title: title.trim(),
      emoji,
      repeat,
      weeklyDays: repeat === 'weekly' ? weeklyDays : undefined,
      dueDate: repeat === 'once' ? dueDate || undefined : undefined,
      reminderTime: reminderTime || undefined,
      assignedTo,
    });
    setTitle('');
    setReminderTime('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      {/* Cheerful Progress & Streak Banner */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-[#FFF4E6] via-[#FFF9F0] to-[#EDF7F0] dark:from-[#262033] dark:via-[#1E1B28] dark:to-[#182924] border-2 border-[#EFE2D2] dark:border-[#342E45] shadow-cozy-sm">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div>
            <h3 className="text-lg font-bold text-[#3B2F2F] dark:text-[#FAF5FF] flex items-center gap-1.5">
              <span>Today’s Tasks</span>
              {progressPct === 100 && todayTasks.length > 0 && (
                <span className="text-base animate-wiggle inline-block">🎉</span>
              )}
            </h3>
            <p className="text-xs font-semibold text-[#8C705C] dark:text-[#A99AB9]">
              Daily chores reset fresh every morning!
            </p>
          </div>
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-2xl bg-[#FFF0D6] dark:bg-[#F2B53F]/18 border border-[#F3D299] dark:border-[#F2B53F]/45 text-[#A66008] dark:text-[#FFD67A] font-extrabold text-xs shrink-0">
            <Flame className="w-4 h-4 fill-[#F2992E] text-[#E07A16] dark:text-[#FFC65C]" />
            <span>{streak}d streak</span>
          </div>
        </div>

        {/* Cozy Progress Bar */}
        <div className="flex items-center gap-2.5">
          <div className="flex-1 h-3 rounded-full bg-white/90 dark:bg-[#13101A] border border-[#EADBC8] dark:border-[#352E47] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#63A375] to-[#84C696] dark:from-[#3FC17E] dark:to-[#66E6A8] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-xs font-extrabold text-[#2D663E] dark:text-[#7CEAB1] shrink-0">
            {doneTodayCount}/{todayTasks.length}
          </span>
        </div>

        {progressPct === 100 && todayTasks.length > 0 && (
          <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-[#EDF7F0] dark:bg-[#3FC17E]/15 border border-[#BCE0C6] dark:border-[#3FC17E]/40 text-xs font-bold text-[#2D663E] dark:text-[#7CEAB1] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            All done for today — time to put your feet up!
          </div>
        )}
      </div>

      {/* Add Task Toggle / Form */}
      {!showAdd ? (
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="w-full py-3 px-4 rounded-2xl bg-[#63A375] dark:bg-[#3FC17E] hover:bg-[#539064] dark:hover:bg-[#35AE6F] text-white dark:text-[#0B1E14] font-bold text-sm flex items-center justify-center gap-2 shadow-cozy-sm btn-cozy"
        >
          <Plus className="w-4 h-4 stroke-[2.8]" />
          Add Daily Chore or To-Do
        </button>
      ) : (
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-3xl bg-white dark:bg-[#231F2F] border-2 border-[#BCE0C6] dark:border-[#3FC17E]/45 shadow-cozy-sm space-y-3.5 animate-pop-in"
        >
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-base text-[#2D663E] dark:text-[#7CEAB1]">
              New Task or Routine
            </span>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-xs font-bold text-[#8C705C] dark:text-[#A495B5] hover:text-[#3B2F2F] dark:hover:text-white"
            >
              Cancel
            </button>
          </div>

          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Run dishwasher, Water plants, Pay electric bill..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] focus:border-[#63A375] dark:focus:border-[#3FC17E] focus:outline-none text-sm font-semibold"
          />

          {/* Emoji row */}
          <div className="flex flex-wrap gap-1">
            {TASK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-8 h-8 rounded-xl text-base flex items-center justify-center transition-all ${
                  emoji === em
                    ? 'bg-[#EDF7F0] dark:bg-[#3FC17E]/25 ring-2 ring-[#63A375] dark:ring-[#4ED690]'
                    : 'bg-[#FAF3EB] dark:bg-[#2D273B] hover:bg-[#F3E5D5] dark:hover:bg-[#3A324D]'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          {/* Repeat selector */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#FAF3EB] dark:bg-[#16131E] p-1 rounded-2xl">
            {(
              [
                ['daily', 'Every Day'],
                ['weekly', 'Weekly'],
                ['once', 'One-Time'],
              ] as [TaskRepeat, string][]
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRepeat(val)}
                className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                  repeat === val
                    ? 'bg-white dark:bg-[#2E283F] text-[#2D663E] dark:text-[#7CEAB1] shadow-xs'
                    : 'text-[#7A6252] dark:text-[#A99AB9]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {repeat === 'weekly' && (
            <div className="flex items-center justify-between gap-1">
              {DAY_SHORT.map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => toggleWeekday(idx)}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    weeklyDays.includes(idx)
                      ? 'bg-[#63A375] dark:bg-[#3FC17E] text-white dark:text-[#0B1E14]'
                      : 'bg-[#FAF3EB] dark:bg-[#2D273B] text-[#7A6252] dark:text-[#B5A8C4]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {repeat === 'once' && (
            <div>
              <label className="block text-xs font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-1">
                Due date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-sm font-semibold"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-1">
                Who’s doing it?
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-xs font-bold"
              >
                <option value="anyone">🏡 Anyone</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.emoji} {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-1">
                Reminder (optional)
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-xs font-bold"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-2xl bg-[#63A375] dark:bg-[#3FC17E] hover:bg-[#539064] dark:hover:bg-[#35AE6F] text-white dark:text-[#0B1E14] font-bold text-sm btn-cozy"
          >
            Save Task
          </button>
        </form>
      )}

      {/* Today's Task List */}
      <div className="space-y-2">
        {todayTasks.length === 0 ? (
          <div className="text-center py-6 rounded-3xl bg-white dark:bg-[#231F2F] border-2 border-dashed border-[#EADBC8] dark:border-[#39324B]">
            <div className="text-2xl mb-1">🌿</div>
            <p className="text-sm font-bold text-[#6B5444] dark:text-[#B5A8C4]">No tasks for today yet!</p>
          </div>
        ) : (
          todayTasks.map((task) => {
            const done = task.completedDates.includes(today);
            const assignee = memberMap.get(task.assignedTo);
            const badgeColor = assignee ? COZY_COLORS[assignee.color] : null;
            const popping = justCheckedId === task.id;

            return (
              <div
                key={task.id}
                className={`group relative flex items-center gap-3 p-3.5 rounded-2xl border-2 transition-all ${
                  done
                    ? 'bg-[#F3FAF5] dark:bg-[#3FC17E]/12 border-[#C5E4CE] dark:border-[#3FC17E]/38'
                    : 'bg-white dark:bg-[#231F2F] border-[#EFE2D2] dark:border-[#332C44] hover:border-[#DEC9B1] dark:hover:border-[#4B4163]'
                }`}
              >
                {/* Floating celebratory sparkle on check-off */}
                {popping && (
                  <span className="pointer-events-none absolute left-6 -top-1 text-xl animate-float-up z-10">
                    ✨🎉
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => handleToggle(task)}
                  className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all btn-cozy ${
                    done
                      ? 'bg-[#63A375] dark:bg-[#3FC17E] border-[#63A375] dark:border-[#3FC17E] text-white dark:text-[#0B1E14] scale-105'
                      : 'bg-[#FFFDF9] dark:bg-[#1B1823] border-[#D8C4AE] dark:border-[#4A4063] hover:border-[#63A375] dark:hover:border-[#3FC17E]'
                  }`}
                  aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                >
                  {done && <Check className="w-4 h-4 stroke-[3]" />}
                </button>

                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => handleToggle(task)}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">{task.emoji}</span>
                    <span
                      className={`text-sm font-bold leading-snug ${
                        done ? 'line-through text-[#6E8B74] dark:text-[#7CEAB1]/75' : 'text-[#3B2F2F] dark:text-[#FAF5FF]'
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {task.repeat === 'daily' && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#8C705C] dark:text-[#B9ACCB] bg-[#FAF3EB] dark:bg-[#2D273B] px-2 py-0.5 rounded-full">
                        <Repeat className="w-3 h-3" />
                        Daily
                      </span>
                    )}
                    {task.repeat === 'weekly' && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#553D96] dark:text-[#CEBAFF] bg-[#F4F0FC] dark:bg-[#A682FA]/18 px-2 py-0.5 rounded-full">
                        <Repeat className="w-3 h-3" />
                        Weekly
                      </span>
                    )}
                    {assignee && badgeColor && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badgeColor.bgSoft} ${badgeColor.text}`}
                      >
                        {assignee.emoji} {assignee.name}
                      </span>
                    )}
                    {task.reminderTime && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#8C5E0B] dark:text-[#FFD67A] bg-[#FFF8E6] dark:bg-[#F2B53F]/18 px-2 py-0.5 rounded-full">
                        <Bell className="w-3 h-3" />
                        {formatTime12h(task.reminderTime)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-xl text-[#B89A84] dark:text-[#7C6E91] hover:text-[#B83B3B] dark:hover:text-[#FF8E9B] hover:bg-[#FDECEC] dark:hover:bg-[#FF5E73]/15 transition-all"
                  title="Delete task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Upcoming One-Off To-Dos */}
      {upcomingOnceTasks.length > 0 && (
        <div className="pt-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C] dark:text-[#A495B5] mb-2 px-1">
            Coming Up Soon
          </h4>
          <div className="space-y-2">
            {upcomingOnceTasks.map((task) => {
              const targetDate = task.dueDate || today;
              const done = task.completedDates.includes(targetDate);
              return (
                <div
                  key={task.id}
                  className="group flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-[#231F2F] border-2 border-[#EFE2D2] dark:border-[#332C44]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id, targetDate)}
                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 btn-cozy ${
                      done
                        ? 'bg-[#63A375] dark:bg-[#3FC17E] border-[#63A375] dark:border-[#3FC17E] text-white dark:text-[#0B1E14]'
                        : 'border-[#D8C4AE] dark:border-[#4A4063] hover:border-[#63A375]'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm font-bold truncate ${
                        done ? 'line-through opacity-60' : 'text-[#3B2F2F] dark:text-[#FAF5FF]'
                      }`}
                    >
                      {task.emoji} {task.title}
                    </div>
                    <div className="text-[11px] font-bold text-[#A84329] dark:text-[#FFAD94]">
                      Due {formatFriendlyDate(targetDate)}
                      {task.reminderTime ? ` · ${formatTime12h(task.reminderTime)}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-xl text-[#B89A84] dark:text-[#7C6E91] hover:text-[#B83B3B] dark:hover:text-[#FF8E9B]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Other Weekly Routines Collapsible */}
      {otherWeeklyTasks.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowOtherDays(!showOtherDays)}
            className="flex items-center gap-1.5 text-xs font-extrabold text-[#8C705C] dark:text-[#A495B5] hover:text-[#5C4738] dark:hover:text-white px-1"
          >
            {showOtherDays ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            <span>Other weekly routines ({otherWeeklyTasks.length})</span>
          </button>
          {showOtherDays && (
            <div className="mt-2 space-y-1.5">
              {otherWeeklyTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FAF4EC] dark:bg-[#231F2F] border border-[#EADBC8] dark:border-[#332C44]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#4A3B32] dark:text-[#EAE2F2] truncate">
                      {task.emoji} {task.title}
                    </div>
                    <div className="text-[11px] font-semibold text-[#8C705C] dark:text-[#A495B5]">
                      Every {(task.weeklyDays || []).map((d) => DAY_SHORT[d]).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="p-1 text-[#B89A84] dark:text-[#7C6E91] hover:text-[#B83B3B] dark:hover:text-[#FF8E9B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
