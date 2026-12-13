export type MemberKind = 'person' | 'pet';

export type CozyColorKey =
  | 'coral'
  | 'sage'
  | 'honey'
  | 'sky'
  | 'lavender'
  | 'berry'
  | 'teal';

export interface MemberNotificationPrefs {
  enabled: boolean;
  quietHoursEnabled: boolean;
  quietStart: string; // "22:00"
  quietEnd: string;   // "07:00"
}

export interface HouseholdMember {
  id: string;
  name: string;
  kind: MemberKind;
  emoji: string;
  color: CozyColorKey;
  roleLabel: string; // e.g., "Partner", "Family", "Good Boy"
  notifications?: MemberNotificationPrefs;
}

export type ReminderLeadOption = null | 0 | 15 | 30 | 60 | 1440; // null=off, 0=at time, 15m, 30m, 1h, 1 day

export interface CalendarEvent {
  id: string;
  title: string;
  emoji: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string;   // HH:mm
  allDay: boolean;
  memberIds: string[]; // empty or ['family'] = Whole Family
  notes?: string;
  reminderMinutes: ReminderLeadOption;
  source?: 'local' | 'ics';
  icsUid?: string;
}

export type TaskRepeat = 'daily' | 'weekly' | 'once';

export interface DailyTask {
  id: string;
  title: string;
  emoji: string;
  repeat: TaskRepeat;
  weeklyDays?: number[]; // 0=Sun..6=Sat when repeat === 'weekly'
  dueDate?: string;      // YYYY-MM-DD when repeat === 'once'
  reminderTime?: string; // HH:mm optional reminder
  assignedTo: string;    // memberId or 'anyone'
  completedDates: string[]; // YYYY-MM-DD list (auto-resets every morning!)
  createdAt: string;
}

export interface PlanStep {
  id: string;
  text: string;
  done: boolean;
  dueDate?: string;
}

export interface LongTermPlan {
  id: string;
  title: string;
  emoji: string;
  targetDate: string; // YYYY-MM-DD
  color: CozyColorKey;
  notes?: string;
  reminderDaysBefore: number | null; // e.g. 1, 3, 7, 14
  steps: PlanStep[];
}

export interface DogActivityType {
  id: string;
  label: string;
  emoji: string;
  color: CozyColorKey;
  targetPerDay?: number;
  isCustom?: boolean;
}

export interface DogActivityLog {
  id: string;
  petId: string;
  activityTypeId: string;
  loggedByMemberId: string;
  timestamp: string; // ISO string
  note?: string;
}

export interface DogHealthItem {
  id: string;
  petId: string;
  title: string;
  emoji: string;
  nextDueDate: string; // YYYY-MM-DD
  repeatEveryDays: number; // e.g., 30, 42, 180, 365
  reminderDaysBefore: number; // e.g., 1 or 3
  lastCompletedDate?: string;
  lastCompletedBy?: string;
  notes?: string;
}

export interface HearthData {
  version: number;
  householdName: string;
  activeMemberId: string;
  members: HouseholdMember[];
  events: CalendarEvent[];
  tasks: DailyTask[];
  plans: LongTermPlan[];
  dogActivityTypes: DogActivityType[];
  dogLogs: DogActivityLog[];
  dogHealthItems: DogHealthItem[];
  firedReminderKeys: string[];
  updatedAt: string;
}

export interface ColorPaletteEntry {
  key: CozyColorKey;
  label: string;
  bg: string;
  bgSoft: string;
  border: string;
  text: string;
  dot: string;
  ring: string;
}

export const COZY_COLORS: Record<CozyColorKey, ColorPaletteEntry> = {
  coral: {
    key: 'coral',
    label: 'Warm Coral',
    bg: 'bg-[#E87A5D]',
    bgSoft: 'bg-[#FFF0EB]',
    border: 'border-[#F7C5B6]',
    text: 'text-[#A84329]',
    dot: 'bg-[#E87A5D]',
    ring: 'ring-[#E87A5D]',
  },
  sage: {
    key: 'sage',
    label: 'Sage Green',
    bg: 'bg-[#63A375]',
    bgSoft: 'bg-[#EDF7F0]',
    border: 'border-[#BCE0C6]',
    text: 'text-[#2D663E]',
    dot: 'bg-[#63A375]',
    ring: 'ring-[#63A375]',
  },
  honey: {
    key: 'honey',
    label: 'Honey Gold',
    bg: 'bg-[#E5A93B]',
    bgSoft: 'bg-[#FFF8E6]',
    border: 'border-[#F3D89B]',
    text: 'text-[#8C5E0B]',
    dot: 'bg-[#E5A93B]',
    ring: 'ring-[#E5A93B]',
  },
  sky: {
    key: 'sky',
    label: 'Soft Sky',
    bg: 'bg-[#5B9BD5]',
    bgSoft: 'bg-[#EDF5FC]',
    border: 'border-[#BDD8F2]',
    text: 'text-[#285B8C]',
    dot: 'bg-[#5B9BD5]',
    ring: 'ring-[#5B9BD5]',
  },
  lavender: {
    key: 'lavender',
    label: 'Cozy Lavender',
    bg: 'bg-[#947BD3]',
    bgSoft: 'bg-[#F4F0FC]',
    border: 'border-[#D3C6F2]',
    text: 'text-[#553D96]',
    dot: 'bg-[#947BD3]',
    ring: 'ring-[#947BD3]',
  },
  berry: {
    key: 'berry',
    label: 'Sweet Berry',
    bg: 'bg-[#D66B92]',
    bgSoft: 'bg-[#FDF0F5]',
    border: 'border-[#F2C2D4]',
    text: 'text-[#8F2E52]',
    dot: 'bg-[#D66B92]',
    ring: 'ring-[#D66B92]',
  },
  teal: {
    key: 'teal',
    label: 'Ocean Teal',
    bg: 'bg-[#48A9A6]',
    bgSoft: 'bg-[#EBFAF9]',
    border: 'border-[#B4E3E1]',
    text: 'text-[#1F6A68]',
    dot: 'bg-[#48A9A6]',
    ring: 'ring-[#48A9A6]',
  },
};

export const COZY_COLOR_LIST: ColorPaletteEntry[] = Object.values(COZY_COLORS);
