import React, { useEffect, useState } from 'react';
import {
  Plus,
  Check,
  Calendar,
  Trash2,
  ChevronDown,
  ChevronUp,
  Bell,
  Sparkles,
} from 'lucide-react';
import {
  COZY_COLOR_LIST,
  COZY_COLORS,
  CozyColorKey,
  LongTermPlan,
} from '../types/hearth';
import { addDays, formatCountdown, formatFriendlyDate, todayKey } from '../utils/dateUtils';

interface LongTermPlansPanelProps {
  plans: LongTermPlan[];
  highlightedPlanId?: string | null;
  onAddPlan: (plan: Omit<LongTermPlan, 'id'>) => void;
  onToggleStep: (planId: string, stepId: string) => void;
  onAddStep: (planId: string, text: string) => void;
  onDeleteStep: (planId: string, stepId: string) => void;
  onDeletePlan: (planId: string) => void;
}

const PLAN_EMOJIS = ['🏔️', '🏖️', '🌷', '🏡', '✈️', '🎂', '🛠️', '🚗', '🎄', '🐶', '🎓', '💛'];

export const LongTermPlansPanel: React.FC<LongTermPlansPanelProps> = ({
  plans,
  highlightedPlanId,
  onAddPlan,
  onToggleStep,
  onAddStep,
  onDeleteStep,
  onDeletePlan,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(plans[0]?.id || null);
  const [showAdd, setShowAdd] = useState(false);
  const [newStepDrafts, setNewStepDrafts] = useState<Record<string, string>>({});

  // New plan form
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('🏔️');
  const [targetDate, setTargetDate] = useState(addDays(todayKey(), 21));
  const [color, setColor] = useState<CozyColorKey>('sage');
  const [notes, setNotes] = useState('');
  const [reminderDaysBefore, setReminderDaysBefore] = useState<number | null>(3);
  const [initialStepsText, setInitialStepsText] = useState('');

  useEffect(() => {
    if (highlightedPlanId) {
      setExpandedId(highlightedPlanId);
    }
  }, [highlightedPlanId]);

  const sortedPlans = [...plans].sort((a, b) =>
    a.targetDate.localeCompare(b.targetDate)
  );

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const stepLines = initialStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onAddPlan({
      title: title.trim(),
      emoji,
      targetDate,
      color,
      notes: notes.trim() || undefined,
      reminderDaysBefore,
      steps: stepLines.map((text, idx) => ({
        id: `step-${Date.now()}-${idx}`,
        text,
        done: false,
      })),
    });

    setTitle('');
    setNotes('');
    setInitialStepsText('');
    setShowAdd(false);
  };

  const handleAddStepSubmit = (e: React.FormEvent, planId: string) => {
    e.preventDefault();
    const txt = (newStepDrafts[planId] || '').trim();
    if (!txt) return;
    onAddStep(planId, txt);
    setNewStepDrafts((prev) => ({ ...prev, [planId]: '' }));
  };

  return (
    <div className="space-y-4">
      {/* Intro Banner */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-[#F4F0FC] via-[#FFFDF9] to-[#FFF4E6] dark:from-[#261E3A] dark:via-[#1E1B28] dark:to-[#29202B] border-2 border-[#E3D9F5] dark:border-[#3D3159] shadow-cozy-sm">
        <h3 className="text-lg font-bold text-[#3B2F2F] dark:text-[#FAF5FF] flex items-center gap-1.5">
          <Sparkles className="w-5 h-5 text-[#947BD3] dark:text-[#B99BFF]" />
          <span>Big Plans &amp; Projects</span>
        </h3>
        <p className="text-xs font-semibold text-[#7A6252] dark:text-[#B5A8C4] mt-0.5">
          Trips, home upgrades &amp; seasonal goals — target dates automatically show on your wall calendar!
        </p>
      </div>

      {/* Add Big Plan Button / Form */}
      {!showAdd ? (
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="w-full py-3 px-4 rounded-2xl bg-[#947BD3] dark:bg-[#A682FA] hover:bg-[#8266C7] dark:hover:bg-[#936DF5] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-cozy-sm btn-cozy"
        >
          <Plus className="w-4 h-4 stroke-[2.8]" />
          Start a New Big Plan
        </button>
      ) : (
        <form
          onSubmit={handleCreatePlan}
          className="p-4 rounded-3xl bg-white dark:bg-[#231F2F] border-2 border-[#D3C6F2] dark:border-[#A682FA]/45 shadow-cozy-sm space-y-3.5 animate-pop-in"
        >
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-base text-[#553D96] dark:text-[#CEBAFF]">
              Plan Something Exciting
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
            placeholder="e.g., Summer Beach Trip, Kitchen Paint Refresh..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] focus:border-[#947BD3] dark:focus:border-[#A682FA] focus:outline-none text-sm font-semibold"
          />

          <div className="flex flex-wrap gap-1">
            {PLAN_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-8 h-8 rounded-xl text-base flex items-center justify-center ${
                  emoji === em
                    ? 'bg-[#F4F0FC] dark:bg-[#A682FA]/25 ring-2 ring-[#947BD3] dark:ring-[#B494FF]'
                    : 'bg-[#FAF3EB] dark:bg-[#2D273B]'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-1">
                Target Date
              </label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-1">
                Reminder
              </label>
              <select
                value={reminderDaysBefore === null ? 'none' : String(reminderDaysBefore)}
                onChange={(e) =>
                  setReminderDaysBefore(
                    e.target.value === 'none' ? null : Number(e.target.value)
                  )
                }
                className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-xs font-bold"
              >
                <option value="none">No reminder</option>
                <option value="1">1 day before</option>
                <option value="3">3 days before</option>
                <option value="7">1 week before</option>
                <option value="14">2 weeks before</option>
              </select>
            </div>
          </div>

          {/* Color picker */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#7A6252] dark:text-[#B5A8C4]">Color:</span>
            {COZY_COLOR_LIST.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setColor(c.key)}
                className={`w-6 h-6 rounded-full ${c.bg} transition-transform ${
                  color === c.key ? 'ring-2 ring-offset-2 ring-[#3B2F2F] dark:ring-white dark:ring-offset-[#231F2F] scale-110' : ''
                }`}
                aria-label={c.label}
              />
            ))}
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Quick note or idea (optional)..."
            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-xs resize-none"
          />

          <textarea
            rows={3}
            value={initialStepsText}
            onChange={(e) => setInitialStepsText(e.target.value)}
            placeholder={'Prep steps (one per line, optional):\nBook hotel\nPack dog food\nCheck weather'}
            className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] text-xs resize-none"
          />

          <button
            type="submit"
            className="w-full py-2.5 rounded-2xl bg-[#947BD3] dark:bg-[#A682FA] hover:bg-[#8266C7] dark:hover:bg-[#936DF5] text-white font-bold text-sm btn-cozy"
          >
            Add Big Plan
          </button>
        </form>
      )}

      {/* Plans Cards */}
      <div className="space-y-3">
        {sortedPlans.length === 0 ? (
          <div className="text-center py-8 rounded-3xl bg-white dark:bg-[#231F2F] border-2 border-dashed border-[#EADBC8] dark:border-[#39324B]">
            <div className="text-3xl mb-1">🗺️</div>
            <p className="text-sm font-bold text-[#5C4738] dark:text-[#EAE2F2]">No big plans yet!</p>
            <p className="text-xs text-[#8C705C] dark:text-[#A495B5] mt-0.5">
              Add a trip, home project, or milestone to start counting down.
            </p>
          </div>
        ) : (
          sortedPlans.map((plan) => {
            const c = COZY_COLORS[plan.color];
            const countdown = formatCountdown(plan.targetDate);
            const totalSteps = plan.steps.length;
            const doneSteps = plan.steps.filter((s) => s.done).length;
            const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
            const isExpanded = expandedId === plan.id;

            return (
              <div
                key={plan.id}
                className={`rounded-3xl border-2 bg-white dark:bg-[#231F2F] overflow-hidden transition-all shadow-cozy-sm ${
                  highlightedPlanId === plan.id
                    ? `${c.border} ring-2 ${c.ring}`
                    : 'border-[#EFE2D2] dark:border-[#332C44]'
                }`}
              >
                {/* Plan Header */}
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : plan.id)}
                  className={`w-full text-left p-4 transition-colors ${c.bgSoft}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-2xl leading-none mt-0.5">{plan.emoji}</span>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-base text-[#3B2F2F] dark:text-[#FAF5FF] leading-snug">
                          {plan.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                              countdown.urgency === 'today'
                                ? 'bg-[#E87A5D] dark:bg-[#F07D5E] text-white'
                                : countdown.urgency === 'past'
                                  ? 'bg-[#FDECEC] dark:bg-[#FF5E73]/20 text-[#B83B3B] dark:text-[#FF8E9B]'
                                  : `bg-white/90 dark:bg-[#191522]/85 ${c.text}`
                            }`}
                          >
                            {countdown.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7A6252] dark:text-[#C5B8D4]">
                            <Calendar className="w-3 h-3" />
                            {formatFriendlyDate(plan.targetDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-[#7A6252] dark:text-[#C5B8D4] mt-1">
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5" />
                      ) : (
                        <ChevronDown className="w-5 h-5" />
                      )}
                    </div>
                  </div>

                  {/* Step progress bar */}
                  {totalSteps > 0 && (
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex-1 h-2.5 rounded-full bg-white/80 dark:bg-[#13101A]/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${c.bg}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className={`text-xs font-extrabold ${c.text}`}>
                        {doneSteps}/{totalSteps} ready
                      </span>
                    </div>
                  )}
                </button>

                {/* Expanded Checklist */}
                {isExpanded && (
                  <div className="p-4 space-y-3 bg-white dark:bg-[#231F2F] border-t border-[#F2E7DA] dark:border-[#332C44]">
                    {plan.notes && (
                      <p className="text-xs font-semibold text-[#6E5646] dark:text-[#C5B8D4] bg-[#FAF5EE] dark:bg-[#1A1624] px-3 py-2 rounded-xl">
                        {plan.notes}
                      </p>
                    )}

                    {/* Prep checklist */}
                    <div className="space-y-1.5">
                      {plan.steps.map((step) => (
                        <div
                          key={step.id}
                          className="group flex items-center gap-2.5 py-1.5 px-2 rounded-xl hover:bg-[#FAF5EE] dark:hover:bg-[#2C263B]"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleStep(plan.id, step.id)}
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 btn-cozy ${
                              step.done
                                ? `${c.bg} border-transparent text-white`
                                : 'border-[#D8C4AE] dark:border-[#4A4063] bg-white dark:bg-[#1B1823]'
                            }`}
                          >
                            {step.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>
                          <span
                            onClick={() => onToggleStep(plan.id, step.id)}
                            className={`flex-1 text-sm font-semibold cursor-pointer ${
                              step.done
                                ? 'line-through text-[#A38E7D] dark:text-[#7E7094]'
                                : 'text-[#3B2F2F] dark:text-[#FAF5FF]'
                            }`}
                          >
                            {step.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteStep(plan.id, step.id)}
                            className="opacity-0 group-hover:opacity-100 p-1 text-[#C4AD99] dark:text-[#7C6E91] hover:text-[#B83B3B] dark:hover:text-[#FF8E9B]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Quick add step */}
                    <form
                      onSubmit={(e) => handleAddStepSubmit(e, plan.id)}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={newStepDrafts[plan.id] || ''}
                        onChange={(e) =>
                          setNewStepDrafts((prev) => ({
                            ...prev,
                            [plan.id]: e.target.value,
                          }))
                        }
                        placeholder="Add a prep step..."
                        className="flex-1 px-3 py-2 rounded-xl bg-[#FAF5EE] dark:bg-[#1B1823] border border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] focus:border-[#947BD3] dark:focus:border-[#A682FA] focus:outline-none text-xs font-semibold"
                      />
                      <button
                        type="submit"
                        className={`px-3 py-2 rounded-xl text-white text-xs font-bold btn-cozy ${c.bg}`}
                      >
                        Add
                      </button>
                    </form>

                    {/* Footer info + Delete */}
                    <div className="flex items-center justify-between pt-2 border-t border-[#F4EAE0] dark:border-[#332C44] text-xs text-[#8C705C] dark:text-[#A495B5]">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Bell className="w-3.5 h-3.5 text-[#E5A93B] dark:text-[#FFD67A]" />
                        {plan.reminderDaysBefore !== null
                          ? `Reminds ${plan.reminderDaysBefore}d before`
                          : 'No reminder set'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeletePlan(plan.id)}
                        className="inline-flex items-center gap-1 font-bold text-[#B83B3B] dark:text-[#FF8E9B] hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Plan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
