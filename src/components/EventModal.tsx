import React, { useState, useEffect } from 'react';
import { X, Bell, Trash2, Clock, Calendar as CalendarIcon } from 'lucide-react';
import {
  CalendarEvent,
  COZY_COLORS,
  HouseholdMember,
  ReminderLeadOption,
} from '../types/hearth';
import { todayKey } from '../utils/dateUtils';

interface EventModalProps {
  isOpen: boolean;
  initialDate?: string;
  editingEvent?: CalendarEvent | null;
  members: HouseholdMember[];
  onClose: () => void;
  onSave: (event: Omit<CalendarEvent, 'id'> & { id?: string }) => void;
  onDelete?: (id: string) => void;
}

const EVENT_EMOJIS = ['📅', '🍝', '🎾', '🦷', '🍿', '🎂', '🩺', '✈️', '🚗', '🏡', '🎉', '🐶', '🛒', '💼', '💐', '☀️'];

const REMINDER_OPTIONS: { value: string; lead: ReminderLeadOption; label: string }[] = [
  { value: 'none', lead: null, label: 'No reminder' },
  { value: '0', lead: 0, label: 'Right when it starts' },
  { value: '15', lead: 15, label: '15 minutes before' },
  { value: '30', lead: 30, label: '30 minutes before' },
  { value: '60', lead: 60, label: '1 hour before' },
  { value: '1440', lead: 1440, label: '1 day before' },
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
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('📅');
  const [date, setDate] = useState(initialDate || todayKey());
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<ReminderLeadOption>(30);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setEmoji(editingEvent.emoji || '📅');
      setDate(editingEvent.date);
      setAllDay(editingEvent.allDay);
      setStartTime(editingEvent.startTime || '10:00');
      setEndTime(editingEvent.endTime || '11:00');
      setMemberIds(editingEvent.memberIds || []);
      setNotes(editingEvent.notes || '');
      setReminderMinutes(editingEvent.reminderMinutes ?? 30);
    } else {
      setTitle('');
      setEmoji('📅');
      setDate(initialDate || todayKey());
      setAllDay(false);
      setStartTime('10:00');
      setEndTime('11:00');
      setMemberIds(members.filter((m) => m.kind === 'person').map((m) => m.id));
      setNotes('');
      setReminderMinutes(30);
    }
  }, [isOpen, editingEvent, initialDate, members]);

  if (!isOpen) return null;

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2F2F]/40 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FFFDF9] rounded-3xl border-2 border-[#F0E4D4] shadow-2xl overflow-hidden animate-pop-in max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#FFF4E8] border-b border-[#F0E4D4]">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{emoji}</span>
            <h2 className="text-xl font-bold text-[#3B2F2F]">
              {editingEvent ? 'Edit Event' : 'Add to Family Calendar'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#F5E4D3] text-[#7A6252] transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Title */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] mb-1.5">
              What’s happening?
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Dinner at Grandma’s, Vet Visit, Movie Night..."
              className="w-full px-4 py-3 text-base rounded-2xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none transition-colors"
            />
          </div>

          {/* Emoji Picker */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] mb-1.5">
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
                      ? 'bg-[#FFE5DA] ring-2 ring-[#E87A5D] scale-105'
                      : 'bg-[#FAF3EB] hover:bg-[#F3E5D5]'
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
              <label className="flex items-center gap-1.5 text-sm font-bold text-[#5C4738] mb-1.5">
                <CalendarIcon className="w-4 h-4 text-[#E87A5D]" />
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none font-semibold"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#FAF3EB] border-2 border-[#EADBC8] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="w-5 h-5 accent-[#E87A5D] rounded"
                />
                <span className="font-bold text-sm text-[#5C4738]">All-day event</span>
              </label>
            </div>
          </div>

          {!allDay && (
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-sm font-bold text-[#5C4738] mb-1.5">
                  <Clock className="w-4 h-4 text-[#63A375]" />
                  Starts at
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none font-semibold"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#5C4738] mb-1.5">
                  Ends at
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none font-semibold"
                />
              </div>
            </div>
          )}

          {/* Who is this for? */}
          <div>
            <label className="block text-sm font-bold text-[#5C4738] mb-1.5">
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
                        : 'bg-white border-[#EADBC8] text-[#7A6252] opacity-70 hover:opacity-100'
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
            <label className="flex items-center gap-1.5 text-sm font-bold text-[#5C4738] mb-1.5">
              <Bell className="w-4 h-4 text-[#E5A93B]" />
              Phone &amp; Desktop Reminder
            </label>
            <select
              value={reminderMinutes === null ? 'none' : String(reminderMinutes)}
              onChange={(e) => {
                const found = REMINDER_OPTIONS.find((o) => o.value === e.target.value);
                setReminderMinutes(found ? found.lead : 30);
              }}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none font-semibold text-[#3B2F2F]"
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
            <label className="block text-sm font-bold text-[#5C4738] mb-1.5">
              Helpful notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Address, what to bring, confirmation number..."
              className="w-full px-4 py-2.5 rounded-2xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none resize-none text-sm"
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
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-bold text-[#B83B3B] bg-[#FDECEC] hover:bg-[#FAD6D6] btn-cozy"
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
                className="px-4 py-2.5 rounded-2xl text-sm font-bold text-[#7A6252] hover:bg-[#F3E7D9] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-2xl text-sm font-bold text-white bg-[#E87A5D] hover:bg-[#DC6A4C] shadow-cozy-sm btn-cozy"
              >
                {editingEvent ? 'Save Changes' : 'Add to Calendar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
