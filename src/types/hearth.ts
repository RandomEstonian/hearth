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

export type ReminderLeadOption = null | 0 | 15 | 30 | 60 | 1440 | 4320 | 10080; // null=off, 0=at time, 15m, 30m, 1h, 1d, 3d, 1w

export type CalendarEventType = 'event' | 'birthday';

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
  eventType?: CalendarEventType;
  repeatYearly?: boolean;
  giftLink?: string;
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
    bg: 'bg-[#E87A5D] dark:bg-[#F07D5E]',
    bgSoft: 'bg-[#FFF0EB] dark:bg-[#F07D5E]/16',
    border: 'border-[#F7C5B6] dark:border-[#F07D5E]/40',
    text: 'text-[#A84329] dark:text-[#FFAD94]',
    dot: 'bg-[#E87A5D] dark:bg-[#FF8E70]',
    ring: 'ring-[#E87A5D] dark:ring-[#FF8E70]',
  },
  sage: {
    key: 'sage',
    label: 'Sage Green',
    bg: 'bg-[#63A375] dark:bg-[#3FC17E]',
    bgSoft: 'bg-[#EDF7F0] dark:bg-[#3FC17E]/15',
    border: 'border-[#BCE0C6] dark:border-[#3FC17E]/38',
    text: 'text-[#2D663E] dark:text-[#7CEAB1]',
    dot: 'bg-[#63A375] dark:bg-[#4ED690]',
    ring: 'ring-[#63A375] dark:ring-[#4ED690]',
  },
  honey: {
    key: 'honey',
    label: 'Honey Gold',
    bg: 'bg-[#E5A93B] dark:bg-[#F2B53F]',
    bgSoft: 'bg-[#FFF8E6] dark:bg-[#F2B53F]/15',
    border: 'border-[#F3D89B] dark:border-[#F2B53F]/40',
    text: 'text-[#8C5E0B] dark:text-[#FFD67A]',
    dot: 'bg-[#E5A93B] dark:bg-[#FFC65C]',
    ring: 'ring-[#E5A93B] dark:ring-[#FFC65C]',
  },
  sky: {
    key: 'sky',
    label: 'Soft Sky',
    bg: 'bg-[#5B9BD5] dark:bg-[#4FA3F7]',
    bgSoft: 'bg-[#EDF5FC] dark:bg-[#4FA3F7]/15',
    border: 'border-[#BDD8F2] dark:border-[#4FA3F7]/40',
    text: 'text-[#285B8C] dark:text-[#96CBFF]',
    dot: 'bg-[#5B9BD5] dark:bg-[#66B2FF]',
    ring: 'ring-[#5B9BD5] dark:ring-[#66B2FF]',
  },
  lavender: {
    key: 'lavender',
    label: 'Cozy Lavender',
    bg: 'bg-[#947BD3] dark:bg-[#A682FA]',
    bgSoft: 'bg-[#F4F0FC] dark:bg-[#A682FA]/16',
    border: 'border-[#D3C6F2] dark:border-[#A682FA]/42',
    text: 'text-[#553D96] dark:text-[#CEBAFF]',
    dot: 'bg-[#947BD3] dark:bg-[#B494FF]',
    ring: 'ring-[#947BD3] dark:ring-[#B494FF]',
  },
  berry: {
    key: 'berry',
    label: 'Sweet Berry',
    bg: 'bg-[#D66B92] dark:bg-[#F0689F]',
    bgSoft: 'bg-[#FDF0F5] dark:bg-[#F0689F]/16',
    border: 'border-[#F2C2D4] dark:border-[#F0689F]/40',
    text: 'text-[#8F2E52] dark:text-[#FFA3C8]',
    dot: 'bg-[#D66B92] dark:bg-[#FF7CB0]',
    ring: 'ring-[#D66B92] dark:ring-[#FF7CB0]',
  },
  teal: {
    key: 'teal',
    label: 'Ocean Teal',
    bg: 'bg-[#48A9A6] dark:bg-[#32C5BE]',
    bgSoft: 'bg-[#EBFAF9] dark:bg-[#32C5BE]/15',
    border: 'border-[#B4E3E1] dark:border-[#32C5BE]/40',
    text: 'text-[#1F6A68] dark:text-[#7CEEE7]',
    dot: 'bg-[#48A9A6] dark:bg-[#47DDD6]',
    ring: 'ring-[#48A9A6] dark:ring-[#47DDD6]',
  },
};

export const COZY_COLOR_LIST: ColorPaletteEntry[] = Object.values(COZY_COLORS);
