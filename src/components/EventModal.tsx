import React, { useState, useEffect } from 'react';
import {
  X,
  Bell,
  Trash2,
  Clock,
  Calendar as CalendarIcon,
  Gift,
  Repeat,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import {
  CalendarEvent,
  CalendarEventType,
  COZY_COLORS,
  HouseholdMember,
  ReminderLeadOption,
} from '../types/hearth';
import { normalizeGiftUrl, todayKey } from '../utils/dateUtils';

interface EventModalProps {
  isOpen: boolean;
  initialDate?: string;
  editingEvent?: CalendarEvent | null;
  members: HouseholdMember[];
  onClose: () => void;
  onSave: (event: Omit<CalendarEvent, 'id'> & { id?: string }) => void;
  onDelete?: (id: string) => void;
}

const EVENT_EMOJIS = ['📅', '🍝', '🎾', '🦷', '🍿', '🎂', '🎁', '🎈', '🩺', '✈️', '🚗', '🏡', '🎉', '🐶', '🛒', '💐'];

const REMINDER_OPTIONS: { value: string; lead: ReminderLeadOption; label: string }[] = [
  { value: 'none', lead: null, label: 'No reminder' },
  { value: '0', lead: 0, label: 'Right when it starts' },
  { value: '15', lead: 15, label: '15 minutes before' },
  { value: '30', lead: 30, label: '30 minutes before' },
  { value: '60', lead: 60, label: '1 hour before' },
  { value: '1440', lead: 1440, label: '1 day before' },
  { value: '4320', lead: 4320, label: '3 days before' },
  { value: '10080', lead: 10080, label: '1 week before' },
];

export const EventModal: React.FC<EventModalProps> = ({
  isOpen,
  initialDate,
  editingEvent,
  members,
  onClose,
  onSave,
  onDelete,
}) => {
  const [eventType, setEventType] = useState<CalendarEventType>('event');
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('📅');
  const [date, setDate] = useState(initialDate || todayKey());
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<ReminderLeadOption>(30);
  const [giftLink, setGiftLink] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      const isBday = editingEvent.eventType === 'birthday';
      setEventType(isBday ? 'birthday' : 'event');
      setTitle(editingEvent.title);
      setEmoji(editingEvent.emoji || (isBday ? '🎂' : '📅'));
      setDate(editingEvent.date);
      setAllDay(editingEvent.allDay);
      setStartTime(editingEvent.startTime || '10:00');
      setEndTime(editingEvent.endTime || '11:00');
      setMemberIds(editingEvent.memberIds || []);
      setNotes(editingEvent.notes || '');
      setReminderMinutes(editingEvent.reminderMinutes ?? (isBday ? 10080 : 30));
      setGiftLink(editingEvent.giftLink || '');
    } else {
      setEventType('event');
      setTitle('');
      setEmoji('📅');
      setDate(initialDate || todayKey());
      setAllDay(false);
      setStartTime('10:00');
      setEndTime('11:00');
      setMemberIds(members.filter((m) => m.kind === 'person').map((m) => m.id));
      setNotes('');
      setReminderMinutes(30);
      setGiftLink('');
    }
  }, [isOpen, editingEvent, initialDate, members]);

  if (!isOpen) return null;

  const isBirthday = eventType === 'birthday';
  const normalizedGift = normalizeGiftUrl(giftLink);

  const handleSwitchType = (nextType: CalendarEventType) => {
    setEventType(nextType);
    if (nextType === 'birthday') {
      if (emoji === '📅') setEmoji('🎂');
      setAllDay(true);
      if (reminderMinutes === 30 || reminderMinutes === 15 || reminderMinutes === 60) {
        setReminderMinutes(10080); // 1 week before so there's time for gifts!
      }
    } else {
      if (emoji === '🎂') setEmoji('📅');
      if (!editingEvent) {
        setAllDay(false);
        if (reminderMinutes === 10080) setReminderMinutes(30);
      }
    }
  };

  const toggleMember = (id: string) => {
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: editingEvent?.id,
      eventType,
      repeatYearly: isBirthday ? true : editingEvent?.repeatYearly || false,
      giftLink: isBirthday ? normalizedGift : undefined,
      title: title.trim(),
      emoji,
      date,
      allDay,
      startTime: allDay ? undefined : startTime,
      endTime: allDay ? undefined : endTime,
      memberIds,
      notes: notes.trim() || undefined,
      reminderMinutes,
      source: editingEvent?.source || 'local',
      icsUid: editingEvent?.icsUid,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2F2F]/40 dark:bg-black/70 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FFFDF9] dark:bg-[#1D1926] rounded-3xl border-2 border-[#F0E4D4] dark:border-[#342D45] shadow-2xl overflow-hidden animate-pop-in max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b border-[#F0E4D4] dark:border-[#342D45] transition-colors ${
            isBirthday
              ? 'bg-[#FDF0F5] dark:bg-[#F0689F]/15'
              : 'bg-[#FFF4E8] dark:bg-[#251F33]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{emoji}</span>
            <h2 className="text-xl font-bold text-[#3B2F2F] dark:text-[#FAF5FF]">
              {editingEvent
                ? isBirthday
                  ? 'Edit Birthday'
                  : 'Edit Event'
                : isBirthday
                  ? 'Add a Birthday'
                  : 'Add to Family Calendar'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#F5E4D3] dark:hover:bg-[#352E47] text-[#7A6252] dark:text-[#C5B7D4] transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Event Type Toggle: Regular Event vs Birthday */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
              Event Type
            </label>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#FAF3EB] dark:bg-[#15121C] border border-[#EADBC8] dark:border-[#342D45]">
              <button
                type="button"
                onClick={() => handleSwitchType('event')}
                className={`py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all btn-cozy ${
                  !isBirthday
                    ? 'bg-white dark:bg-[#2B253B] text-[#3B2F2F] dark:text-[#FAF5FF] shadow-xs'
                    : 'text-[#7A6252] dark:text-[#A697B8] hover:text-[#3B2F2F] dark:hover:text-white'
                }`}
              >
                <span>📅</span>
                <span>Regular Event</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchType('birthday')}
                className={`py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all btn-cozy ${
                  isBirthday
                    ? 'bg-[#D66B92] dark:bg-[#F0689F] text-white shadow-xs'
                    : 'text-[#7A6252] dark:text-[#A697B8] hover:text-[#3B2F2F] dark:hover:text-white'
                }`}
              >
                <span>🎂</span>
                <span>Birthday</span>
              </button>
            </div>

            {isBirthday && (
              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF0F5] dark:bg-[#F0689F]/18 border border-[#F2C2D4] dark:border-[#F0689F]/40 text-xs font-extrabold text-[#8F2E52] dark:text-[#FFA3C8]">
                <Repeat className="w-3.5 h-3.5" />
                Repeats automatically every year on this date!
              </div>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
              {isBirthday ? 'Whose birthday is it?' : 'What’s happening?'}
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isBirthday
                  ? 'e.g., Mom’s Birthday, Jake’s Birthday...'
                  : 'e.g., Dinner at Grandma’s, Vet Visit, Movie Night...'
              }
              className="w-full px-4 py-3 text-base rounded-2xl bg-white dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] placeholder:text-[#A38E7D] dark:placeholder:text-[#7F7294] focus:border-[#E87A5D] dark:focus:border-[#F07D5E] focus:outline-none transition-colors"
            />
          </div>

          {/* Gift Link Card (Birthday only!) */}
          {isBirthday && (
            <div className="p-4 rounded-2xl bg-[#FDF0F5] dark:bg-[#F0689F]/12 border-2 border-[#F2C2D4] dark:border-[#F0689F]/38 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-sm font-bold text-[#8F2E52] dark:text-[#FFA3C8]">
                  <Gift className="w-4 h-4" />
                  Gift Link (optional)
                </label>
                {normalizedGift ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF7F0] dark:bg-[#3FC17E]/20 border border-[#BCE0C6] dark:border-[#3FC17E]/45 text-[11px] font-extrabold text-[#2D663E] dark:text-[#7CEAB1]">
                    <CheckCircle2 className="w-3 h-3" />
                    Gift link added
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF8E6] dark:bg-[#F2B53F]/20 border border-[#F3D89B] dark:border-[#F2B53F]/45 text-[11px] font-extrabold text-[#8C5E0B] dark:text-[#FFD67A]">
                    No gift link yet
                  </span>
                )}
              </div>

              <input
                type="text"
                value={giftLink}
                onChange={(e) => setGiftLink(e.target.value)}
                placeholder="Paste Amazon, Etsy, or store gift link..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1B1823] border-2 border-[#F2C2D4] dark:border-[#F0689F]/40 text-sm font-semibold text-[#3B2F2F] dark:text-[#FAF5FF] placeholder:text-[#A38E7D] dark:placeholder:text-[#7F7294] focus:border-[#D66B92] dark:focus:border-[#F0689F] focus:outline-none"
              />

              {normalizedGift && (
                <a
                  href={normalizedGift}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#8F2E52] dark:text-[#FFA3C8] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Test / Open gift link
                </a>
              )}
            </div>
          )}

          {/* Emoji Picker */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
              Pick a fun icon
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EVENT_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all btn-cozy ${
                    emoji === em
                      ? 'bg-[#FFE5DA] dark:bg-[#F07D5E]/25 ring-2 ring-[#E87A5D] dark:ring-[#FF8E70] scale-105'
                      : 'bg-[#FAF3EB] dark:bg-[#262133] hover:bg-[#F3E5D5] dark:hover:bg-[#332C44]'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
                <CalendarIcon className="w-4 h-4 text-[#E87A5D] dark:text-[#FF8E70]" />
                {isBirthday ? 'Birthday Date' : 'Date'}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-white dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] focus:border-[#E87A5D] dark:focus:border-[#F07D5E] focus:outline-none font-semibold"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#FAF3EB] dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="w-5 h-5 accent-[#E87A5D] rounded"
                />
                <span className="font-bold text-sm text-[#5C4738] dark:text-[#EAE2F2]">All-day event</span>
              </label>
            </div>
          </div>

          {!allDay && (
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
                  <Clock className="w-4 h-4 text-[#63A375] dark:text-[#4ED690]" />
                  Starts at
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] focus:border-[#E87A5D] dark:focus:border-[#F07D5E] focus:outline-none font-semibold"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
                  Ends at
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] focus:border-[#E87A5D] dark:focus:border-[#F07D5E] focus:outline-none font-semibold"
                />
              </div>
            </div>
          )}

          {/* Who is this for? */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
              Who is involved?
            </label>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const selected = memberIds.includes(m.id);
                const c = COZY_COLORS[m.color];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMember(m.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-sm font-bold border-2 transition-all btn-cozy ${
                      selected
                        ? `${c.bgSoft} ${c.border} ${c.text} ring-2 ${c.ring}/40`
                        : 'bg-white dark:bg-[#262133] border-[#EADBC8] dark:border-[#3A324D] text-[#7A6252] dark:text-[#A99AB9] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reminder */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
              <Bell className="w-4 h-4 text-[#E5A93B] dark:text-[#FFD67A]" />
              Phone &amp; Desktop Reminder
            </label>
            <select
              value={reminderMinutes === null ? 'none' : String(reminderMinutes)}
              onChange={(e) => {
                const found = REMINDER_OPTIONS.find((o) => o.value === e.target.value);
                setReminderMinutes(found ? found.lead : 30);
              }}
              className="w-full px-4 py-2.5 rounded-2xl bg-white dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] focus:border-[#E87A5D] dark:focus:border-[#F07D5E] focus:outline-none font-semibold text-[#3B2F2F] dark:text-[#FAF5FF]"
            >
              {REMINDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] dark:text-[#D9CCE6] mb-1.5">
              {isBirthday ? 'Gift ideas or party notes (optional)' : 'Helpful notes (optional)'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isBirthday
                  ? 'Clothing size, favorite cake, gift ideas...'
                  : 'Address, what to bring, confirmation number...'
              }
              className="w-full px-4 py-2.5 rounded-2xl bg-white dark:bg-[#262133] border-2 border-[#EADBC8] dark:border-[#3A324D] text-[#3B2F2F] dark:text-[#FAF5FF] placeholder:text-[#A38E7D] dark:placeholder:text-[#7F7294] focus:border-[#E87A5D] dark:focus:border-[#F07D5E] focus:outline-none resize-none text-sm"
            />
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-2 gap-3">
            {editingEvent && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingEvent.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-bold text-[#B83B3B] dark:text-[#FF8E9B] bg-[#FDECEC] dark:bg-[#FF5E73]/15 hover:bg-[#FAD6D6] dark:hover:bg-[#FF5E73]/25 btn-cozy"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-2xl text-sm font-bold text-[#7A6252] dark:text-[#B8AAC8] hover:bg-[#F3E7D9] dark:hover:bg-[#2B253B] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-6 py-2.5 rounded-2xl text-sm font-bold text-white shadow-cozy-sm btn-cozy ${
                  isBirthday
                    ? 'bg-[#D66B92] dark:bg-[#F0689F] hover:bg-[#C35A81] dark:hover:bg-[#FF7CB0]'
                    : 'bg-[#E87A5D] dark:bg-[#F07D5E] hover:bg-[#DC6A4C] dark:hover:bg-[#FF8C6E]'
                }`}
              >
                {editingEvent
                  ? 'Save Changes'
                  : isBirthday
                    ? 'Save Yearly Birthday'
                    : 'Add to Calendar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
