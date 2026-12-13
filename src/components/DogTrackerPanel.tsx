import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Check,
  Clock,
  Undo2,
  Trash2,
  HeartPulse,
  Calendar,
  MessageSquarePlus,
} from 'lucide-react';
import {
  COZY_COLOR_LIST,
  COZY_COLORS,
  CozyColorKey,
  DogActivityLog,
  DogActivityType,
  DogHealthItem,
  HouseholdMember,
} from '../types/hearth';
import {
  addDays,
  formatCountdown,
  formatFriendlyDate,
  formatTimeAgo,
  formatTimeFromIso,
  toDateKey,
  todayKey,
} from '../utils/dateUtils';

interface DogTrackerPanelProps {
  pets: HouseholdMember[];
  members: HouseholdMember[];
  activeMemberId: string;
  activityTypes: DogActivityType[];
  logs: DogActivityLog[];
  healthItems: DogHealthItem[];
  onLogActivity: (petId: string, activityTypeId: string, note?: string) => string; // returns new log id
  onUpdateLogNote: (logId: string, note: string) => void;
  onDeleteLog: (logId: string) => void;
  onAddActivityType: (type: Omit<DogActivityType, 'id'>) => void;
  onDeleteActivityType: (typeId: string) => void;
  onCompleteHealthItem: (itemId: string) => void;
  onAddHealthItem: (item: Omit<DogHealthItem, 'id'>) => void;
  onDeleteHealthItem: (itemId: string) => void;
}

const CUSTOM_DOG_EMOJIS = ['💧', '🦴', '🎾', '🪥', '🧸', '🍖', '🐾', '🧴', '🏃', '😴'];
const HEALTH_EMOJIS = ['🛡️', '❤️', '🛁', '🩺', '✂️', '💉', '🦷', '💊'];

export const DogTrackerPanel: React.FC<DogTrackerPanelProps> = ({
  pets,
  members,
  activeMemberId,
  activityTypes,
  logs,
  healthItems,
  onLogActivity,
  onUpdateLogNote,
  onDeleteLog,
  onAddActivityType,
  onDeleteActivityType,
  onCompleteHealthItem,
  onAddHealthItem,
  onDeleteHealthItem,
}) => {
  const [selectedPetId, setSelectedPetId] = useState<string>(pets[0]?.id || '');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [justLogged, setJustLogged] = useState<{
    logId: string;
    label: string;
    emoji: string;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [showNoteBox, setShowNoteBox] = useState(false);

  // Add custom button form
  const [showAddButton, setShowAddButton] = useState(false);
  const [btnLabel, setBtnLabel] = useState('');
  const [btnEmoji, setBtnEmoji] = useState('💧');
  const [btnColor, setBtnColor] = useState<CozyColorKey>('sky');

  // Add health item form
  const [showAddHealth, setShowAddHealth] = useState(false);
  const [healthTitle, setHealthTitle] = useState('');
  const [healthEmoji, setHealthEmoji] = useState('🛡️');
  const [healthDueDate, setHealthDueDate] = useState(addDays(todayKey(), 14));
  const [healthRepeatDays, setHealthRepeatDays] = useState(30);
  const [healthNotes, setHealthNotes] = useState('');

  // Keep relative timestamps fresh every 30s
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Ensure selectedPetId stays valid if pets list changes
  useEffect(() => {
    if (pets.length > 0 && !pets.some((p) => p.id === selectedPetId)) {
      setSelectedPetId(pets[0].id);
    }
  }, [pets, selectedPetId]);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const activeMember = memberMap.get(activeMemberId);
  const activePet = pets.find((p) => p.id === selectedPetId) || pets[0];
  const today = todayKey();

  const petLogs = useMemo(() => {
    if (!activePet) return [];
    return logs
      .filter((l) => l.petId === activePet.id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [logs, activePet]);

  const todaysPetLogs = useMemo(
    () => petLogs.filter((l) => toDateKey(new Date(l.timestamp)) === today),
    [petLogs, today]
  );

  const petHealthItems = useMemo(() => {
    if (!activePet) return [];
    return healthItems
      .filter((h) => h.petId === activePet.id)
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  }, [healthItems, activePet]);

  if (!activePet) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-[#221E2D] border-2 border-dashed border-[#EADBC8] dark:border-[#39324B] text-center space-y-2">
        <div className="text-4xl">🐶</div>
        <h3 className="font-display font-bold text-lg text-[#3B2F2F] dark:text-[#FAF5FF]">
          No pets added yet!
        </h3>
        <p className="text-xs text-[#7A6252] dark:text-[#A99AB9]">
          Open Household Settings at the top to add your dog and start tracking walks, meals &amp; health care.
        </p>
      </div>
    );
  }

  const handleTapActivity = (act: DogActivityType) => {
    const newId = onLogActivity(activePet.id, act.id);
    setJustLogged({ logId: newId, label: act.label, emoji: act.emoji });
    setNoteInput('');
    setShowNoteBox(false);
    setNowMs(Date.now());
  };

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!justLogged || !noteInput.trim()) return;
    onUpdateLogNote(justLogged.logId, noteInput.trim());
    setShowNoteBox(false);
    setNoteInput('');
  };

  const handleCreateCustomButton = (e: React.FormEvent) => {
    e.preventDefault();
    if (!btnLabel.trim()) return;
    onAddActivityType({
      label: btnLabel.trim(),
      emoji: btnEmoji,
      color: btnColor,
      isCustom: true,
    });
    setBtnLabel('');
    setShowAddButton(false);
  };

  const handleCreateHealth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthTitle.trim()) return;
    onAddHealthItem({
      petId: activePet.id,
      title: healthTitle.trim(),
      emoji: healthEmoji,
      nextDueDate: healthDueDate,
      repeatEveryDays: healthRepeatDays,
      reminderDaysBefore: 1,
      notes: healthNotes.trim() || undefined,
    });
    setHealthTitle('');
    setHealthNotes('');
    setShowAddHealth(false);
  };

  const petColor = COZY_COLORS[activePet.color];

  return (
    <div className="space-y-4">
      {/* Cozy Pet Header Banner */}
      <div
        className={`p-4 rounded-3xl border-2 shadow-cozy-sm ${petColor.bgSoft} ${petColor.border}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#252033] border-2 border-white dark:border-[#3A324D] shadow-xs flex items-center justify-center text-3xl">
              {activePet.emoji}
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-[#3B2F2F] dark:text-[#FAF5FF] leading-tight">
                {activePet.name}’s Care Board
              </h3>
              <p className="text-xs font-semibold text-[#7A6252] dark:text-[#C4B7D1]">
                Tap any button to log as{' '}
                <span className="font-extrabold text-[#3B2F2F] dark:text-white">
                  {activeMember?.emoji} {activeMember?.name || 'You'}
                </span>
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-white/85 dark:bg-[#252033] text-xs font-extrabold text-[#8C5E0B] dark:text-[#FFD67A] shrink-0">
            {todaysPetLogs.length} today
          </span>
        </div>

        {/* Multi-pet switcher (if >1 pet) */}
        {pets.length > 1 && (
          <div className="flex gap-1.5 mt-3 overflow-x-auto">
            {pets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPetId(p.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                  p.id === activePet.id
                    ? 'bg-[#3B2F2F] dark:bg-[#FAF5FF] text-white dark:text-[#17131E]'
                    : 'bg-white/80 dark:bg-[#252033] text-[#5C4738] dark:text-[#D5C9E2]'
                }`}
              >
                {p.emoji} {p.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick Undo / Add Note Toast after tapping a button */}
      {justLogged && (
        <div className="p-3 rounded-2xl bg-[#EDF7F0] dark:bg-[#3FC17E]/15 border-2 border-[#BCE0C6] dark:border-[#3FC17E]/40 animate-pop-in space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#2D663E] dark:text-[#7CEAB1]">
              {justLogged.emoji} Logged {justLogged.label} for {activePet.name}! 🐾
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowNoteBox((v) => !v)}
                className="px-2 py-1 rounded-lg bg-white dark:bg-[#252033] text-[11px] font-bold text-[#2D663E] dark:text-[#7CEAB1] border border-[#BCE0C6] dark:border-[#3FC17E]/40 flex items-center gap-1"
              >
                <MessageSquarePlus className="w-3 h-3" />
                Note
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLog(justLogged.logId);
                  setJustLogged(null);
                }}
                className="px-2 py-1 rounded-lg bg-white dark:bg-[#252033] text-[11px] font-bold text-[#A84329] dark:text-[#FFAD94] border border-[#F7C5B6] dark:border-[#F07D5E]/40 flex items-center gap-1"
              >
                <Undo2 className="w-3 h-3" />
                Undo
              </button>
            </div>
          </div>

          {showNoteBox && (
            <form onSubmit={handleSaveQuickNote} className="flex gap-1.5">
              <input
                type="text"
                autoFocus
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="e.g., 30 min walk, ate whole bowl..."
                className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#252033] border border-[#BCE0C6] dark:border-[#3FC17E]/40 text-xs font-semibold text-[#3B2F2F] dark:text-[#FAF5FF] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[#63A375] dark:bg-[#3FC17E] text-white dark:text-[#0B1E14] text-xs font-bold"
              >
                Save
              </button>
            </form>
          )}
        </div>
      )}

      {/* Big One-Tap Daily Activity Buttons Grid */}
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C] dark:text-[#A495B5]">
            One-Tap Daily Handoff
          </h4>
          <button
            type="button"
            onClick={() => setShowAddButton((v) => !v)}
            className="text-xs font-extrabold text-[#E87A5D] dark:text-[#FF9E82] hover:underline flex items-center gap-0.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Custom button
          </button>
        </div>

        {/* Custom button creator */}
        {showAddButton && (
          <form
            onSubmit={handleCreateCustomButton}
            className="mb-3 p-3.5 rounded-2xl bg-white dark:bg-[#231F2F] border-2 border-[#EADBC8] dark:border-[#3A324D] space-y-2.5 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#5C4738] dark:text-[#EAE2F2]">
                New Quick Button
              </span>
              <button
                type="button"
                onClick={() => setShowAddButton(false)}
                className="text-xs font-bold text-[#8C705C] dark:text-[#A495B5]"
              >
                Cancel
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={btnLabel}
              onChange={(e) => setBtnLabel(e.target.value)}
              placeholder="e.g., Fresh Water, Treats, Playtime..."
              className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-xs font-bold text-[#3B2F2F] dark:text-[#FAF5FF] focus:outline-none focus:border-[#E87A5D]"
            />
            <div className="flex flex-wrap gap-1">
              {CUSTOM_DOG_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setBtnEmoji(em)}
                  className={`w-8 h-8 rounded-xl text-base flex items-center justify-center ${
                    btnEmoji === em
                      ? 'bg-[#FFF0EB] dark:bg-[#F07D5E]/25 ring-2 ring-[#E87A5D]'
                      : 'bg-[#FAF3EB] dark:bg-[#2D273B]'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {COZY_COLOR_LIST.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setBtnColor(c.key)}
                    className={`w-5 h-5 rounded-full ${c.bg} ${
                      btnColor === c.key ? 'ring-2 ring-offset-1 ring-[#3B2F2F] dark:ring-white dark:ring-offset-[#231F2F]' : ''
                    }`}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#E87A5D] dark:bg-[#F07D5E] text-white text-xs font-bold btn-cozy"
              >
                Add Button
              </button>
            </div>
          </form>
        )}

        {/* 2x2 Tactile Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          {activityTypes.map((act) => {
            const c = COZY_COLORS[act.color];
            const lastLog = petLogs.find((l) => l.activityTypeId === act.id);
            const todayCount = todaysPetLogs.filter(
              (l) => l.activityTypeId === act.id
            ).length;
            const logger = lastLog ? memberMap.get(lastLog.loggedByMemberId) : null;

            return (
              <div key={act.id} className="relative group">
                <button
                  type="button"
                  onClick={() => handleTapActivity(act)}
                  className={`w-full h-full text-left p-3.5 rounded-3xl border-2 transition-all btn-cozy shadow-cozy-sm flex flex-col justify-between min-h-[118px] ${c.bgSoft} ${c.border} hover:brightness-98 dark:hover:brightness-110`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-3xl leading-none">{act.emoji}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                        todayCount > 0
                          ? `${c.bg} text-white`
                          : 'bg-white/80 dark:bg-[#262133] text-[#8C705C] dark:text-[#B5A8C4]'
                      }`}
                    >
                      {act.targetPerDay
                        ? `${todayCount}/${act.targetPerDay}`
                        : `${todayCount}×`}
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className={`font-display font-bold text-base leading-tight ${c.text}`}>
                      {act.label}
                    </div>
                    {lastLog ? (
                      <div className="text-[11px] font-bold text-[#6E5646] dark:text-[#CFC4DC] mt-1 leading-tight">
                        {logger ? `${logger.name}` : 'Logged'} ·{' '}
                        <span className="opacity-85">
                          {formatTimeAgo(lastLog.timestamp, nowMs)}
                        </span>
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-[#9C8470] dark:text-[#9687A8] mt-1">
                        Tap to log now
                      </div>
                    )}
                  </div>
                </button>

                {act.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteActivityType(act.id)}
                    className="opacity-0 group-hover:opacity-100 absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-white dark:bg-[#262133] border border-[#EADBC8] dark:border-[#3F3754] text-[#B83B3B] dark:text-[#FF8E9B] flex items-center justify-center shadow-xs"
                    title="Remove custom button"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recurring Health Care (Flea/Tick, Grooming, Vet) */}
      <div className="pt-1">
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C] dark:text-[#A495B5] flex items-center gap-1">
            <HeartPulse className="w-3.5 h-3.5 text-[#E87A5D] dark:text-[#FF8E70]" />
            Recurring Health &amp; Care
          </h4>
          <button
            type="button"
            onClick={() => setShowAddHealth((v) => !v)}
            className="text-xs font-extrabold text-[#E87A5D] dark:text-[#FF9E82] hover:underline flex items-center gap-0.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Add care item
          </button>
        </div>

        {showAddHealth && (
          <form
            onSubmit={handleCreateHealth}
            className="mb-3 p-3.5 rounded-2xl bg-white dark:bg-[#231F2F] border-2 border-[#F7C5B6] dark:border-[#F07D5E]/40 space-y-2.5 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#A84329] dark:text-[#FFAD94]">
                New Recurring Dog Care
              </span>
              <button
                type="button"
                onClick={() => setShowAddHealth(false)}
                className="text-xs font-bold text-[#8C705C] dark:text-[#A495B5]"
              >
                Cancel
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={healthTitle}
              onChange={(e) => setHealthTitle(e.target.value)}
              placeholder="e.g., Flea & Tick, Groomer, Rabies Shot..."
              className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-xs font-bold text-[#3B2F2F] dark:text-[#FAF5FF]"
            />
            <div className="flex flex-wrap gap-1">
              {HEALTH_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setHealthEmoji(em)}
                  className={`w-8 h-8 rounded-xl text-base flex items-center justify-center ${
                    healthEmoji === em
                      ? 'bg-[#FFF0EB] dark:bg-[#F07D5E]/25 ring-2 ring-[#E87A5D]'
                      : 'bg-[#FAF3EB] dark:bg-[#2D273B]'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-0.5">
                  Next due date
                </label>
                <input
                  type="date"
                  required
                  value={healthDueDate}
                  onChange={(e) => setHealthDueDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-xs font-bold text-[#3B2F2F] dark:text-[#FAF5FF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#7A6252] dark:text-[#B5A8C4] mb-0.5">
                  Repeats every
                </label>
                <select
                  value={healthRepeatDays}
                  onChange={(e) => setHealthRepeatDays(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-xs font-bold text-[#3B2F2F] dark:text-[#FAF5FF]"
                >
                  <option value={14}>2 weeks</option>
                  <option value={28}>4 weeks</option>
                  <option value={30}>Monthly (30d)</option>
                  <option value={42}>6 weeks</option>
                  <option value={90}>3 months</option>
                  <option value={180}>6 months</option>
                  <option value={365}>Yearly</option>
                </select>
              </div>
            </div>
            <input
              type="text"
              value={healthNotes}
              onChange={(e) => setHealthNotes(e.target.value)}
              placeholder="Optional note (vet name, dosage...)"
              className="w-full px-3 py-1.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1B1823] border-2 border-[#EADBC8] dark:border-[#3A324D] text-xs text-[#3B2F2F] dark:text-[#FAF5FF]"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-[#E87A5D] dark:bg-[#F07D5E] text-white text-xs font-bold btn-cozy"
            >
              Save Care Reminder
            </button>
          </form>
        )}

        <div className="space-y-2">
          {petHealthItems.map((item) => {
            const cd = formatCountdown(item.nextDueDate);
            const urgent = cd.urgency === 'past' || cd.urgency === 'today';
            return (
              <div
                key={item.id}
                className={`group p-3 rounded-2xl border-2 flex items-center justify-between gap-2.5 transition-all ${
                  urgent
                    ? 'bg-[#FFF3EE] dark:bg-[#F07D5E]/16 border-[#F4B8A5] dark:border-[#F07D5E]/45'
                    : 'bg-white dark:bg-[#231F2F] border-[#EFE2D2] dark:border-[#332C44]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="text-xl leading-none mt-0.5">{item.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#3B2F2F] dark:text-[#FAF5FF] leading-tight">
                      {item.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                          urgent
                            ? 'bg-[#E87A5D] dark:bg-[#F07D5E] text-white'
                            : 'bg-[#FFF8E6] dark:bg-[#F2B53F]/18 text-[#8C5E0B] dark:text-[#FFD67A]'
                        }`}
                      >
                        {cd.label}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#8C705C] dark:text-[#A99AB9]">
                        <Calendar className="w-3 h-3" />
                        {formatFriendlyDate(item.nextDueDate)}
                      </span>
                    </div>
                    {item.notes && (
                      <p className="text-[11px] text-[#7A6252] dark:text-[#B5A8C4] mt-1">{item.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onCompleteHealthItem(item.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#63A375] dark:bg-[#3FC17E] hover:bg-[#539064] dark:hover:bg-[#35AE6F] text-white dark:text-[#0B1E14] text-xs font-bold flex items-center gap-1 btn-cozy"
                    title="Mark done and schedule next due date"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHealthItem(item.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-[#C4AD99] dark:text-[#786A8C] hover:text-[#B83B3B] dark:hover:text-[#FF8E9B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Today's Activity Log Timeline */}
      <div className="pt-1">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C] dark:text-[#A495B5] mb-2 px-1 flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          Today’s Activity Log
        </h4>

        {todaysPetLogs.length === 0 ? (
          <div className="text-center py-4 rounded-2xl bg-white dark:bg-[#231F2F] border-2 border-dashed border-[#EADBC8] dark:border-[#39324B] text-xs font-bold text-[#9C8470] dark:text-[#9687A8]">
            Nothing logged for {activePet.name} yet today.
          </div>
        ) : (
          <div className="space-y-1.5">
            {todaysPetLogs.map((log) => {
              const act = activityTypes.find((a) => a.id === log.activityTypeId);
              const logger = memberMap.get(log.loggedByMemberId);
              return (
                <div
                  key={log.id}
                  className="group flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white dark:bg-[#231F2F] border border-[#EFE2D2] dark:border-[#332C44]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg">{act?.emoji || '🐾'}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#3B2F2F] dark:text-[#FAF5FF] truncate">
                        {act?.label || 'Activity'}{' '}
                        <span className="font-semibold text-[#8C705C] dark:text-[#A99AB9]">
                          by {logger?.emoji} {logger?.name || 'Family'}
                        </span>
                      </div>
                      {log.note && (
                        <div className="text-[11px] text-[#7A6252] dark:text-[#B5A8C4] truncate">
                          “{log.note}”
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-bold text-[#8C705C] dark:text-[#A99AB9]">
                      {formatTimeFromIso(log.timestamp)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(log.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#C4AD99] dark:text-[#786A8C] hover:text-[#B83B3B] dark:hover:text-[#FF8E9B]"
                      title="Delete entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
