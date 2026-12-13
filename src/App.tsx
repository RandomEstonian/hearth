import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  Sparkles,
  PawPrint,
  Settings,
  Plus,
  Bell,
  Download,
  Cloud,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import {
  CalendarEvent,
  COZY_COLORS,
  DailyTask,
  DogActivityType,
  DogHealthItem,
  HearthData,
  HouseholdMember,
  LongTermPlan,
} from './types/hearth';
import { storageAdapter } from './services/storage';
import {
  clearInviteCodeFromUrl,
  getDeviceMemberId,
  getInviteCodeFromUrl,
  getSavedHomeCode,
  isCloudConfigured,
  normalizeHomeCode,
  saveDeviceMemberId,
  saveHomeCode,
} from './services/cloudConfig';
import {
  fetchCloudHousehold,
  SyncStatus,
  upsertCloudHousehold,
} from './services/cloudSync';
import {
  getCurrentPushSubscription,
  subscribeDeviceToPush,
} from './services/pushNotifications';
import { createBlankData, createSeedData } from './data/seedData';
import { WallCalendar } from './components/WallCalendar';
import { DailyTasksPanel } from './components/DailyTasksPanel';
import { LongTermPlansPanel } from './components/LongTermPlansPanel';
import { DogTrackerPanel } from './components/DogTrackerPanel';
import { EventModal } from './components/EventModal';
import { SettingsModal, SettingsTabId } from './components/SettingsModal';
import { WelcomeDeviceModal } from './components/WelcomeDeviceModal';
import { exportToIcs, parseIcsToEvents } from './utils/icsUtils';
import {
  evaluateDueReminders,
  showBrowserNotification,
} from './services/reminders';
import { addDays, isTaskScheduledForDate, todayKey } from './utils/dateUtils';

type SideTab = 'dog' | 'tasks' | 'plans';
type MobileTab = 'calendar' | 'dog' | 'tasks' | 'plans';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [data, setData] = useState<HearthData | null>(null);
  const [activeMemberId, setActiveMemberId] = useState<string>(() => getDeviceMemberId());
  const [homeCode, setHomeCode] = useState<string>(() => getSavedHomeCode());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => storageAdapter.getStatus());

  const [sideTab, setSideTab] = useState<SideTab>('dog');
  const [mobileTab, setMobileTab] = useState<MobileTab>('calendar');
  const [highlightedPlanId, setHighlightedPlanId] = useState<string | null>(null);

  // Modals
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventModalDate, setEventModalDate] = useState<string>(todayKey());
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('family');
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  // Toast feedback & PWA install prompt
  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Listen to storage sync status
  useEffect(() => {
    return storageAdapter.onStatusChange((st) => setSyncStatus(st));
  }, []);

  // Initial load + URL invite link (?home=CODE) handling + realtime sync subscription
  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      const inviteCode = getInviteCodeFromUrl();
      if (inviteCode && isCloudConfigured()) {
        saveHomeCode(inviteCode);
        if (mounted) setHomeCode(inviteCode);
        clearInviteCodeFromUrl();
      }

      const loaded = await storageAdapter.load();
      if (!mounted) return;
      setData(loaded);

      // Ensure activeMemberId is valid for this device
      const people = loaded.members.filter((m) => m.kind === 'person');
      const savedMember = getDeviceMemberId();
      const validMember = people.find((p) => p.id === savedMember)
        ? savedMember
        : loaded.activeMemberId || people[0]?.id || '';
      setActiveMemberId(validMember);
      saveDeviceMemberId(validMember);

      // If this device just joined via an invite link, show the friendly "Who are you?" picker!
      if (inviteCode) {
        setWelcomeOpen(true);
      }
    };

    void bootstrap();

    const unsub = storageAdapter.subscribe?.((external) => {
      if (mounted) setData(external);
    });
    return () => {
      mounted = false;
      unsub?.();
    };
  }, []);

  // Capture PWA Install prompt (Windows Edge/Chrome + Android Chrome)
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Persist helper
  const updateData = useCallback((updater: (prev: HearthData) => HearthData) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void storageAdapter.save(next);
      return next;
    });
  }, []);

  // Select active person (stored per-device so husband & wife never overwrite each other!)
  const handleSelectActiveMember = useCallback(
    (memberId: string) => {
      setActiveMemberId(memberId);
      saveDeviceMemberId(memberId);
      // If background push is active on this device, update its assigned member in Supabase
      if (homeCode && isCloudConfigured()) {
        void getCurrentPushSubscription().then((sub) => {
          if (sub) {
            void subscribeDeviceToPush(homeCode, memberId);
          }
        });
      }
    },
    [homeCode]
  );

  // Reminder polling loop (every 30 seconds for open desktop/browser window)
  useEffect(() => {
    if (!data) return;
    const check = () => {
      const activeMember = data.members.find((m) => m.id === activeMemberId);
      const due = evaluateDueReminders(data, activeMember);
      if (due.length === 0) return;
      for (const r of due) {
        showBrowserNotification(r.title, r.body);
        showToast(`${r.title} — ${r.body}`);
      }
      updateData((prev) => ({
        ...prev,
        firedReminderKeys: [
          ...(prev.firedReminderKeys || []).slice(-120),
          ...due.map((r) => r.key),
        ],
      }));
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => window.clearInterval(id);
  }, [data, activeMemberId, showToast, updateData]);

  const people = useMemo(
    () => (data ? data.members.filter((m) => m.kind === 'person') : []),
    [data]
  );
  const pets = useMemo(
    () => (data ? data.members.filter((m) => m.kind === 'pet') : []),
    [data]
  );

  const today = todayKey();
  const remainingTodayTasks = useMemo(() => {
    if (!data) return 0;
    return data.tasks.filter(
      (t) =>
        isTaskScheduledForDate(t.repeat, today, t.weeklyDays, t.dueDate) &&
        !t.completedDates.includes(today)
    ).length;
  }, [data, today]);

  if (!data) {
    return (
      <div className="min-h-screen bg-cozy-dots flex items-center justify-center">
        <div className="text-center space-y-2 animate-pop-in">
          <div className="text-5xl">🏡</div>
          <p className="font-display font-bold text-xl text-[#5C4738]">
            Warming up Hearth...
          </p>
        </div>
      </div>
    );
  }

  // Cloud Home Code connect / join handlers
  const handleConnectHomeCode = async (rawCode: string, mode: 'create' | 'join') => {
    const clean = normalizeHomeCode(rawCode);
    try {
      if (mode === 'join') {
        const existing = await fetchCloudHousehold(clean);
        if (!existing) {
          showToast(`No home found with code "${clean}". Double-check the spelling!`);
          return;
        }
        saveHomeCode(clean);
        setHomeCode(clean);
        storageAdapter.saveLocalSync(existing.data);
        setData(existing.data);
        setSettingsOpen(false);
        setWelcomeOpen(true);
        return;
      }

      // Create new cloud home from current local data
      const stamped: HearthData = {
        ...data,
        updatedAt: new Date().toISOString(),
      };
      await upsertCloudHousehold(clean, stamped);
      saveHomeCode(clean);
      setHomeCode(clean);
      storageAdapter.saveLocalSync(stamped);
      setData(stamped);
      showToast(`Created family cloud home ${clean}! Share the invite link with your wife 📱`);
    } catch (err) {
      showToast(`Could not connect to cloud: ${String(err)}`);
    }
  };

  const handleDisconnectCloudHome = () => {
    saveHomeCode('');
    setHomeCode('');
    setSyncStatus('local');
  };

  const handleForceSyncNow = async () => {
    const updated = await storageAdapter.forcePullNow();
    if (updated) {
      setData(updated);
      showToast('Synced latest changes from your family! ☁️');
    } else {
      showToast('Everything is already up to date! ✓');
    }
  };

  // Handlers: Events
  const handleOpenAddEvent = (dateKey: string) => {
    setEditingEvent(null);
    setEventModalDate(dateKey);
    setEventModalOpen(true);
  };

  const handleOpenEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEventModalDate(ev.date);
    setEventModalOpen(true);
  };

  const handleSaveEvent = (evInput: Omit<CalendarEvent, 'id'> & { id?: string }) => {
    updateData((prev) => {
      if (evInput.id) {
        return {
          ...prev,
          events: prev.events.map((e) =>
            e.id === evInput.id ? { ...evInput, id: evInput.id } : e
          ),
        };
      }
      const created: CalendarEvent = {
        ...evInput,
        id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return { ...prev, events: [...prev.events, created] };
    });
    showToast(evInput.id ? 'Updated calendar event! ✨' : 'Added to family calendar! 📅');
  };

  const handleDeleteEvent = (id: string) => {
    updateData((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
    showToast('Removed event from calendar');
  };

  // Handlers: Daily Tasks
  const handleToggleTask = (taskId: string, dateKey: string) => {
    updateData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const exists = t.completedDates.includes(dateKey);
        return {
          ...t,
          completedDates: exists
            ? t.completedDates.filter((d) => d !== dateKey)
            : [...t.completedDates, dateKey],
        };
      }),
    }));
  };

  const handleAddTask = (
    taskInput: Omit<DailyTask, 'id' | 'completedDates' | 'createdAt'>
  ) => {
    const newTask: DailyTask = {
      ...taskInput,
      id: `task-${Date.now()}`,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    updateData((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
    showToast(`Added "${taskInput.title}"! ✅`);
  };

  const handleDeleteTask = (taskId: string) => {
    updateData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  // Handlers: Long-Term Plans
  const handleSelectPlanFromCalendar = (planId: string) => {
    setHighlightedPlanId(planId);
    setSideTab('plans');
    setMobileTab('plans');
    window.setTimeout(() => setHighlightedPlanId(null), 3500);
  };

  const handleAddPlan = (planInput: Omit<LongTermPlan, 'id'>) => {
    const created: LongTermPlan = { ...planInput, id: `plan-${Date.now()}` };
    updateData((prev) => ({ ...prev, plans: [...prev.plans, created] }));
    showToast(`Added big plan "${planInput.title}" to your calendar! ✨`);
  };

  const handleTogglePlanStep = (planId: string, stepId: string) => {
    updateData((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id !== planId
          ? p
          : {
              ...p,
              steps: p.steps.map((s) =>
                s.id === stepId ? { ...s, done: !s.done } : s
              ),
            }
      ),
    }));
  };

  const handleAddPlanStep = (planId: string, text: string) => {
    updateData((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id !== planId
          ? p
          : {
              ...p,
              steps: [
                ...p.steps,
                { id: `step-${Date.now()}`, text, done: false },
              ],
            }
      ),
    }));
  };

  const handleDeletePlanStep = (planId: string, stepId: string) => {
    updateData((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id !== planId
          ? p
          : { ...p, steps: p.steps.filter((s) => s.id !== stepId) }
      ),
    }));
  };

  const handleDeletePlan = (planId: string) => {
    updateData((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== planId),
    }));
    showToast('Removed plan');
  };

  // Handlers: Dog Activity Tracker
  const handleLogDogActivity = (
    petId: string,
    activityTypeId: string,
    note?: string
  ): string => {
    const newId = `doglog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const actorId = activeMemberId || people[0]?.id || 'member-you';
    updateData((prev) => ({
      ...prev,
      dogLogs: [
        {
          id: newId,
          petId,
          activityTypeId,
          loggedByMemberId: actorId,
          timestamp: new Date().toISOString(),
          note,
        },
        ...prev.dogLogs,
      ],
    }));
    return newId;
  };

  const handleUpdateDogLogNote = (logId: string, note: string) => {
    updateData((prev) => ({
      ...prev,
      dogLogs: prev.dogLogs.map((l) => (l.id === logId ? { ...l, note } : l)),
    }));
    showToast('Saved note on dog log! 🐾');
  };

  const handleDeleteDogLog = (logId: string) => {
    updateData((prev) => ({
      ...prev,
      dogLogs: prev.dogLogs.filter((l) => l.id !== logId),
    }));
  };

  const handleAddDogActivityType = (typeInput: Omit<DogActivityType, 'id'>) => {
    updateData((prev) => ({
      ...prev,
      dogActivityTypes: [
        ...prev.dogActivityTypes,
        { ...typeInput, id: `dog-act-${Date.now()}` },
      ],
    }));
    showToast(`Added "${typeInput.label}" button! 🐾`);
  };

  const handleDeleteDogActivityType = (typeId: string) => {
    updateData((prev) => ({
      ...prev,
      dogActivityTypes: prev.dogActivityTypes.filter((t) => t.id !== typeId),
    }));
  };

  const handleCompleteDogHealth = (itemId: string) => {
    const activePerson = data.members.find((m) => m.id === activeMemberId);
    const targetItem = data.dogHealthItems.find((h) => h.id === itemId);
    updateData((prev) => ({
      ...prev,
      dogHealthItems: prev.dogHealthItems.map((h) => {
        if (h.id !== itemId) return h;
        const nextDue = addDays(todayKey(), h.repeatEveryDays);
        return {
          ...h,
          lastCompletedDate: todayKey(),
          lastCompletedBy: activePerson?.name || 'Family',
          nextDueDate: nextDue,
        };
      }),
    }));
    if (targetItem) {
      showToast(
        `${targetItem.emoji} Marked "${targetItem.title}" done! Next due in ${targetItem.repeatEveryDays} days.`
      );
    }
  };

  const handleAddDogHealthItem = (itemInput: Omit<DogHealthItem, 'id'>) => {
    updateData((prev) => ({
      ...prev,
      dogHealthItems: [
        ...prev.dogHealthItems,
        { ...itemInput, id: `health-${Date.now()}` },
      ],
    }));
    showToast(`Added "${itemInput.title}" to dog care & calendar! 🐾`);
  };

  const handleDeleteDogHealthItem = (itemId: string) => {
    updateData((prev) => ({
      ...prev,
      dogHealthItems: prev.dogHealthItems.filter((h) => h.id !== itemId),
    }));
  };

  // Handlers: Settings, Household, ICS
  const handleAddMember = (memberInput: Omit<HouseholdMember, 'id'>) => {
    const created: HouseholdMember = {
      ...memberInput,
      id: `${memberInput.kind}-${Date.now()}`,
    };
    updateData((prev) => ({ ...prev, members: [...prev.members, created] }));
  };

  const handleUpdateMember = (updated: HouseholdMember) => {
    updateData((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === updated.id ? updated : m)),
    }));
  };

  const handleDeleteMember = (id: string) => {
    updateData((prev) => {
      const remaining = prev.members.filter((m) => m.id !== id);
      if (activeMemberId === id) {
        const fallback = remaining.find((m) => m.kind === 'person')?.id || '';
        setActiveMemberId(fallback);
        saveDeviceMemberId(fallback);
      }
      return { ...prev, members: remaining };
    });
  };

  const handleImportIcsText = (icsText: string): number => {
    const defaultMemberIds = people.map((p) => p.id);
    const parsed = parseIcsToEvents(icsText, defaultMemberIds);
    if (parsed.length === 0) return 0;
    updateData((prev) => {
      const existingUids = new Set(
        prev.events.map((e) => e.icsUid).filter(Boolean)
      );
      const fresh = parsed.filter((p) => !p.icsUid || !existingUids.has(p.icsUid));
      return { ...prev, events: [...prev.events, ...fresh] };
    });
    return parsed.length;
  };

  const handleExportIcs = () => {
    const ics = exportToIcs(
      data.events,
      data.plans,
      data.dogHealthItems,
      data.householdName
    );
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.householdName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-hearth.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded your family calendar (.ics)! 📅');
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      showToast('Hearth is installed! Look for it on your home screen or Start menu 🏡');
    }
    setInstallPrompt(null);
  };

  const openSettingsAt = (tab: SettingsTabId) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const renderSyncBadge = () => {
    if (syncStatus === 'synced') {
      return (
        <button
          type="button"
          onClick={() => openSettingsAt('sync')}
          className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[#EDF7F0] border border-[#BCE0C6] text-[#2D663E] text-xs font-extrabold btn-cozy"
          title="Cloud Sync active — click to share wife's invite link"
        >
          <Cloud className="w-3.5 h-3.5" />
          <span>Synced</span>
        </button>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <button
          type="button"
          onClick={() => openSettingsAt('sync')}
          className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[#EDF5FC] border border-[#BDD8F2] text-[#285B8C] text-xs font-extrabold"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>Syncing</span>
        </button>
      );
    }
    if (syncStatus === 'offline' || syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={() => openSettingsAt('sync')}
          className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[#FFF3EE] border border-[#F4B8A5] text-[#A84329] text-xs font-extrabold"
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span>{syncStatus === 'offline' ? 'Offline' : 'Sync retry'}</span>
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => openSettingsAt('sync')}
        className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[#FAF3EB] hover:bg-[#F3E5D5] border border-[#EADBC8] text-[#7A6252] text-xs font-bold btn-cozy"
        title="Set up Cloud Sync for both phones"
      >
        <Cloud className="w-3.5 h-3.5" />
        <span>Cloud Sync</span>
      </button>
    );
  };

  const renderSidePanelContent = (activePanel: SideTab) => {
    if (activePanel === 'dog') {
      return (
        <DogTrackerPanel
          pets={pets}
          members={data.members}
          activeMemberId={activeMemberId}
          activityTypes={data.dogActivityTypes}
          logs={data.dogLogs}
          healthItems={data.dogHealthItems}
          onLogActivity={handleLogDogActivity}
          onUpdateLogNote={handleUpdateDogLogNote}
          onDeleteLog={handleDeleteDogLog}
          onAddActivityType={handleAddDogActivityType}
          onDeleteActivityType={handleDeleteDogActivityType}
          onCompleteHealthItem={handleCompleteDogHealth}
          onAddHealthItem={handleAddDogHealthItem}
          onDeleteHealthItem={handleDeleteDogHealthItem}
        />
      );
    }
    if (activePanel === 'tasks') {
      return (
        <DailyTasksPanel
          tasks={data.tasks}
          members={data.members}
          onToggleTask={handleToggleTask}
          onAddTask={handleAddTask}
          onDeleteTask={handleDeleteTask}
        />
      );
    }
    return (
      <LongTermPlansPanel
        plans={data.plans}
        highlightedPlanId={highlightedPlanId}
        onAddPlan={handleAddPlan}
        onToggleStep={handleTogglePlanStep}
        onAddStep={handleAddPlanStep}
        onDeleteStep={handleDeletePlanStep}
        onDeletePlan={handleDeletePlan}
      />
    );
  };

  return (
    <div className="min-h-screen bg-cozy-dots flex flex-col">
      {/* Top Cozy Header */}
      <header className="sticky top-0 z-30 bg-[#FFFBF5]/92 backdrop-blur-md border-b-2 border-[#EFE2D2] px-3 sm:px-6 py-2.5">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => openSettingsAt('family')}
            className="flex items-center gap-2.5 text-left group"
            title="Edit Home Name & Settings"
          >
            <img
              src="/icons/hearth-icon.svg"
              alt="Hearth"
              className="w-10 h-10 rounded-2xl shadow-cozy-sm group-hover:scale-105 transition-transform"
            />
            <div className="leading-tight">
              <div className="font-display font-bold text-lg sm:text-xl text-[#3B2F2F] tracking-tight">
                {data.householdName}
              </div>
              <div className="text-[11px] font-bold text-[#9C806B] hidden sm:block">
                Hearth · Family Calendar &amp; Dog Tracker
              </div>
            </div>
          </button>

          {/* Active Person Switcher (per-device!) */}
          <div className="flex items-center gap-1.5 bg-white border-2 border-[#EADBC8] rounded-full p-1 shadow-xs overflow-x-auto max-w-[48vw]">
            <span className="hidden xl:inline text-[11px] font-extrabold uppercase tracking-wider text-[#9C806B] pl-2.5 pr-1">
              Using as:
            </span>
            {people.map((person) => {
              const active = person.id === activeMemberId;
              const c = COZY_COLORS[person.color];
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => handleSelectActiveMember(person.id)}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all btn-cozy ${
                    active
                      ? `${c.bg} text-white shadow-xs`
                      : 'text-[#6E5646] hover:bg-[#FAF3EB]'
                  }`}
                >
                  <span>{person.emoji}</span>
                  <span>{person.name}</span>
                </button>
              );
            })}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {renderSyncBadge()}

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#63A375] hover:bg-[#539064] text-white text-xs font-bold shadow-cozy-sm btn-cozy"
              >
                <Download className="w-4 h-4" />
                Install App
              </button>
            )}

            <button
              type="button"
              onClick={() => handleOpenAddEvent(today)}
              className="sm:hidden p-2.5 rounded-2xl bg-[#E87A5D] text-white shadow-cozy-sm btn-cozy"
              aria-label="Add Event"
            >
              <Plus className="w-5 h-5 stroke-[2.8]" />
            </button>

            <button
              type="button"
              onClick={() => openSettingsAt('family')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white hover:bg-[#FAF3EB] border-2 border-[#EADBC8] text-[#5C4738] text-xs sm:text-sm font-bold btn-cozy"
              title="Household, Cloud Sync, Reminders & Calendar Settings"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-6">
        {/* DESKTOP SPLIT LAYOUT */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <WallCalendar
              members={data.members}
              events={data.events}
              tasks={data.tasks}
              plans={data.plans}
              dogHealthItems={data.dogHealthItems}
              onAddEvent={handleOpenAddEvent}
              onEditEvent={handleOpenEditEvent}
              onSelectPlan={handleSelectPlanFromCalendar}
              onCompleteDogHealth={handleCompleteDogHealth}
              onToggleTask={handleToggleTask}
            />
          </div>

          <aside className="lg:col-span-4 bg-[#FFFDF9] rounded-3xl border-2 border-[#EFE2D2] shadow-cozy overflow-hidden flex flex-col max-h-[calc(100vh-110px)] sticky top-[76px]">
            <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-[#FAF3EB] border-b border-[#EFE2D2]">
              <button
                type="button"
                onClick={() => setSideTab('dog')}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl text-xs font-extrabold transition-all btn-cozy ${
                  sideTab === 'dog'
                    ? 'bg-[#E5A93B] text-white shadow-xs'
                    : 'text-[#6E5646] hover:bg-white/70'
                }`}
              >
                <PawPrint className="w-4 h-4" />
                <span>Dog Care</span>
              </button>

              <button
                type="button"
                onClick={() => setSideTab('tasks')}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl text-xs font-extrabold transition-all btn-cozy ${
                  sideTab === 'tasks'
                    ? 'bg-[#63A375] text-white shadow-xs'
                    : 'text-[#6E5646] hover:bg-white/70'
                }`}
              >
                <CheckSquare className="w-4 h-4" />
                <span>Tasks</span>
                {remainingTodayTasks > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      sideTab === 'tasks'
                        ? 'bg-white/25 text-white'
                        : 'bg-[#E87A5D] text-white'
                    }`}
                  >
                    {remainingTodayTasks}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSideTab('plans')}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl text-xs font-extrabold transition-all btn-cozy ${
                  sideTab === 'plans'
                    ? 'bg-[#947BD3] text-white shadow-xs'
                    : 'text-[#6E5646] hover:bg-white/70'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Big Plans</span>
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {renderSidePanelContent(sideTab)}
            </div>
          </aside>
        </div>

        {/* MOBILE / TABLET SINGLE-PANE LAYOUT */}
        <div className="lg:hidden">
          {mobileTab === 'calendar' && (
            <WallCalendar
              members={data.members}
              events={data.events}
              tasks={data.tasks}
              plans={data.plans}
              dogHealthItems={data.dogHealthItems}
              onAddEvent={handleOpenAddEvent}
              onEditEvent={handleOpenEditEvent}
              onSelectPlan={handleSelectPlanFromCalendar}
              onCompleteDogHealth={handleCompleteDogHealth}
              onToggleTask={handleToggleTask}
            />
          )}
          {mobileTab === 'dog' && renderSidePanelContent('dog')}
          {mobileTab === 'tasks' && renderSidePanelContent('tasks')}
          {mobileTab === 'plans' && renderSidePanelContent('plans')}
        </div>
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFDF9]/96 backdrop-blur-md border-t-2 border-[#EFE2D2] px-2 pt-2 pb-safe">
        <div className="grid grid-cols-4 gap-1 max-w-lg mx-auto">
          {(
            [
              ['calendar', 'Calendar', CalendarIcon, 'text-[#E87A5D]', 'bg-[#FFF0EB]'],
              ['dog', 'Dog', PawPrint, 'text-[#B57B14]', 'bg-[#FFF8E6]'],
              ['tasks', 'Tasks', CheckSquare, 'text-[#2D663E]', 'bg-[#EDF7F0]'],
              ['plans', 'Plans', Sparkles, 'text-[#553D96]', 'bg-[#F4F0FC]'],
            ] as const
          ).map(([id, label, Icon, activeText, activeBg]) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className={`relative flex flex-col items-center justify-center py-2 rounded-2xl transition-all btn-cozy ${
                  active ? `${activeBg} ${activeText}` : 'text-[#8C705C]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[11px] font-extrabold mt-0.5">{label}</span>
                {id === 'tasks' && remainingTodayTasks > 0 && (
                  <span className="absolute top-1 right-4 w-4 h-4 rounded-full bg-[#E87A5D] text-white text-[10px] font-extrabold flex items-center justify-center">
                    {remainingTodayTasks}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Cozy Toast Notification Banner */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-[#3B2F2F] text-[#FFFBF5] text-sm font-bold shadow-xl flex items-center gap-2 animate-pop-in max-w-[92vw]">
          <Bell className="w-4 h-4 text-[#F2B84B] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Event Add/Edit Modal */}
      <EventModal
        isOpen={eventModalOpen}
        initialDate={eventModalDate}
        editingEvent={editingEvent}
        members={data.members}
        onClose={() => setEventModalOpen(false)}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
      />

      {/* Settings / Family / Cloud Sync / ICS Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        initialTab={settingsTab}
        data={data}
        activeMemberId={activeMemberId}
        homeCode={homeCode}
        syncStatus={syncStatus}
        onClose={() => setSettingsOpen(false)}
        onUpdateHouseholdName={(householdName) =>
          updateData((prev) => ({ ...prev, householdName }))
        }
        onAddMember={handleAddMember}
        onUpdateMember={handleUpdateMember}
        onDeleteMember={handleDeleteMember}
        onConnectHomeCode={handleConnectHomeCode}
        onDisconnectCloudHome={handleDisconnectCloudHome}
        onForceSyncNow={handleForceSyncNow}
        onImportIcsText={handleImportIcsText}
        onExportIcs={handleExportIcs}
        onResetSampleData={() => {
          const fresh = createSeedData();
          setData(fresh);
          void storageAdapter.save(fresh);
        }}
        onStartFresh={() => {
          updateData((prev) => {
            const blank = createBlankData(prev.householdName);
            return {
              ...blank,
              members: prev.members,
              activeMemberId: prev.activeMemberId,
              dogActivityTypes: prev.dogActivityTypes,
            };
          });
        }}
        onShowToast={showToast}
      />

      {/* Friendly "Who are you?" modal when wife opens an invite link */}
      <WelcomeDeviceModal
        isOpen={welcomeOpen}
        householdName={data.householdName}
        homeCode={homeCode}
        people={people}
        onComplete={(chosenId, msg) => {
          if (chosenId) handleSelectActiveMember(chosenId);
          setWelcomeOpen(false);
          if (msg) showToast(msg);
        }}
      />
    </div>
  );
}

export default App;
