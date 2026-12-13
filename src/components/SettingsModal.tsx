import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Users,
  Bell,
  Calendar,
  Cloud,
  Plus,
  Trash2,
  Upload,
  Download,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Moon,
  Share2,
  Copy,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import {
  COZY_COLOR_LIST,
  COZY_COLORS,
  CozyColorKey,
  HearthData,
  HouseholdMember,
  MemberKind,
} from '../types/hearth';
import {
  getBrowserNotificationStatus,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '../services/reminders';
import {
  buildInviteLink,
  generateCozyHomeCode,
  getCloudCredentials,
  hasEnvCloudCredentials,
  isCloudConfigured,
  normalizeHomeCode,
  saveManualCloudCredentials,
} from '../services/cloudConfig';
import { SyncStatus, testCloudConnection } from '../services/cloudSync';
import {
  detectDeviceLabel,
  getCurrentPushSubscription,
  isWebPushSupported,
  subscribeDeviceToPush,
  triggerCloudTestPush,
  unsubscribeDeviceFromPush,
} from '../services/pushNotifications';

export type SettingsTabId = 'family' | 'sync' | 'reminders' | 'calendar';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTabId;
  data: HearthData;
  activeMemberId: string;
  homeCode: string;
  syncStatus: SyncStatus;
  onClose: () => void;
  onUpdateHouseholdName: (name: string) => void;
  onAddMember: (member: Omit<HouseholdMember, 'id'>) => void;
  onUpdateMember: (member: HouseholdMember) => void;
  onDeleteMember: (id: string) => void;
  onConnectHomeCode: (code: string, mode: 'create' | 'join') => Promise<void>;
  onDisconnectCloudHome: () => void;
  onForceSyncNow: () => Promise<void>;
  onImportIcsText: (icsText: string) => number;
  onExportIcs: () => void;
  onResetSampleData: () => void;
  onStartFresh: () => void;
  onShowToast: (msg: string) => void;
}

const PERSON_EMOJIS = ['😊', '🌻', '🧢', '🌟', '🎨', '🦊', '👧', '👦', '🏡', '💛'];
const PET_EMOJIS = ['🐶', '🐕', '🐩', '🦴', '🐾', '🐱', '🐰'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  initialTab = 'family',
  data,
  activeMemberId,
  homeCode,
  syncStatus,
  onClose,
  onUpdateHouseholdName,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onConnectHomeCode,
  onDisconnectCloudHome,
  onForceSyncNow,
  onImportIcsText,
  onExportIcs,
  onResetSampleData,
  onStartFresh,
  onShowToast,
}) => {
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const [householdDraft, setHouseholdDraft] = useState(data.householdName);
  const [notifStatus, setNotifStatus] = useState(() =>
    getBrowserNotificationStatus()
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  // Cloud Sync state
  const existingCreds = getCloudCredentials();
  const [supaUrl, setSupaUrl] = useState(existingCreds.supabaseUrl);
  const [supaAnon, setSupaAnon] = useState(existingCreds.supabaseAnonKey);
  const [vapidPub, setVapidPub] = useState(existingCreds.vapidPublicKey);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);

  // Add new member state
  const [showAddMember, setShowAddMember] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<MemberKind>('person');
  const [newEmoji, setNewEmoji] = useState('🌟');
  const [newColor, setNewColor] = useState<CozyColorKey>('sage');
  const [newRole, setNewRole] = useState('Family');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setHouseholdDraft(data.householdName);
      setNotifStatus(getBrowserNotificationStatus());
      const c = getCloudCredentials();
      setSupaUrl(c.supabaseUrl);
      setSupaAnon(c.supabaseAnonKey);
      setVapidPub(c.vapidPublicKey);
      void getCurrentPushSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
    }
  }, [isOpen, initialTab, data.householdName]);

  if (!isOpen) return null;

  const people = data.members.filter((m) => m.kind === 'person');
  const activePerson = people.find((p) => p.id === activeMemberId) || people[0];
  const cloudReady = isCloudConfigured();
  const envManaged = hasEnvCloudCredentials();
  const inviteLink = homeCode ? buildInviteLink(homeCode) : '';

  const handleSaveHouseholdName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdDraft.trim()) return;
    onUpdateHouseholdName(householdDraft.trim());
    onShowToast('Saved your home name! 🏡');
  };

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddMember({
      name: newName.trim(),
      kind: newKind,
      emoji: newEmoji,
      color: newColor,
      roleLabel: newRole.trim() || (newKind === 'pet' ? 'Pet' : 'Family'),
      notifications:
        newKind === 'person'
          ? {
              enabled: true,
              quietHoursEnabled: true,
              quietStart: '22:00',
              quietEnd: '07:00',
            }
          : undefined,
    });
    setNewName('');
    setShowAddMember(false);
    onShowToast(`Welcomed ${newName.trim()} to ${data.householdName}! 🎉`);
  };

  const handleSaveCloudCreds = async (e: React.FormEvent) => {
    e.preventDefault();
    saveManualCloudCredentials({
      supabaseUrl: supaUrl,
      supabaseAnonKey: supaAnon,
      vapidPublicKey: vapidPub,
    });
    setSyncBusy(true);
    const result = await testCloudConnection();
    setSyncBusy(false);
    onShowToast(result.message);
  };

  const handleCreateCloudHome = async () => {
    const newCode = generateCozyHomeCode();
    setSyncBusy(true);
    await onConnectHomeCode(newCode, 'create');
    setSyncBusy(false);
  };

  const handleJoinCloudHome = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeHomeCode(joinCodeInput);
    if (clean.length < 6) {
      onShowToast('Please enter a valid Home Code (like SUNNY-PAWS-4821).');
      return;
    }
    setSyncBusy(true);
    await onConnectHomeCode(clean, 'join');
    setSyncBusy(false);
    setJoinCodeInput('');
  };

  const handleCopyInvite = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      onShowToast('Copied wife’s invite link! Paste it in a text message 📱');
    } catch {
      onShowToast(`Share this link: ${inviteLink}`);
    }
  };

  const handleNativeShare = async () => {
    if (!inviteLink) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${data.householdName} — Hearth`,
          text: `Tap to join our family calendar & dog tracker! Home Code: ${homeCode}`,
          url: inviteLink,
        });
        return;
      } catch {
        // user cancelled share sheet
      }
    }
    await handleCopyInvite();
  };

  const handleRequestNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setNotifStatus(res);
    if (res === 'granted') {
      showBrowserNotification(
        '🏡 Hearth Reminders Ready!',
        'You will now get gentle alerts for upcoming events & tasks.'
      );
      onShowToast('Desktop & phone reminders enabled! 🔔');
    } else if (res === 'denied') {
      onShowToast(
        'Notifications were blocked by the browser. You can allow them in browser site settings.'
      );
    }
  };

  const handleToggleBackgroundPush = async () => {
    setPushBusy(true);
    if (pushSubscribed) {
      const res = await unsubscribeDeviceFromPush();
      setPushSubscribed(false);
      onShowToast(res.message);
    } else {
      const res = await subscribeDeviceToPush(homeCode, activeMemberId);
      if (res.ok) setPushSubscribed(true);
      onShowToast(res.message);
    }
    setPushBusy(false);
  };

  const handleCloudPushTest = async () => {
    setPushBusy(true);
    const res = await triggerCloudTestPush(homeCode, activePerson?.name || 'Family');
    setPushBusy(false);
    onShowToast(res.message);
  };

  const handleTestReminder = () => {
    const sent = showBrowserNotification(
      '📅 Test Reminder from Hearth',
      'Upcoming events & scheduled tasks will pop up just like this!'
    );
    if (sent) {
      onShowToast('Sent a test notification! Check your desktop corner 🔔');
    } else {
      onShowToast(
        'Test reminder triggered in-app! Click "Turn On Browser Notifications" above for system popups.'
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const count = onImportIcsText(text);
      if (count > 0) {
        onShowToast(`Imported ${count} calendar ${count === 1 ? 'event' : 'events'}! 📅`);
      } else {
        onShowToast('No events found in that .ics file. Make sure it is a standard calendar export.');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2F2F]/40 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFDF9] rounded-3xl border-2 border-[#EFE2D2] shadow-2xl overflow-hidden animate-pop-in max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#FFF4E8] border-b border-[#EFE2D2] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🏡</span>
            <div>
              <h2 className="text-xl font-bold text-[#3B2F2F]">
                Home &amp; App Settings
              </h2>
              <p className="text-xs font-semibold text-[#8C705C]">
                Family roster, cloud phone sync, reminders &amp; calendar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#F5E4D3] text-[#7A6252]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2 bg-[#FFFDF9] border-b border-[#EFE2D2] flex gap-1.5 overflow-x-auto">
          {(
            [
              ['family', 'Family & Pets', Users],
              ['sync', 'Cloud & Phones', Cloud],
              ['reminders', 'Reminders', Bell],
              ['calendar', 'Calendar & Data', Calendar],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all btn-cozy ${
                tab === id
                  ? 'bg-[#E87A5D] text-white shadow-xs'
                  : 'bg-[#FAF3EB] text-[#6E5646] hover:bg-[#F3E5D5]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* TAB 1: FAMILY & PETS */}
          {tab === 'family' && (
            <>
              <form
                onSubmit={handleSaveHouseholdName}
                className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#EADBC8] flex flex-wrap items-end gap-2.5"
              >
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#8C705C] mb-1">
                    Home Name
                  </label>
                  <input
                    type="text"
                    value={householdDraft}
                    onChange={(e) => setHouseholdDraft(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border-2 border-[#EADBC8] focus:border-[#E87A5D] focus:outline-none text-sm font-bold"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#3B2F2F] text-white text-sm font-bold btn-cozy"
                >
                  Save Name
                </button>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-base text-[#3B2F2F]">
                    Household Roster
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddMember((v) => !v)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#63A375] text-white text-xs font-bold btn-cozy"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Person or Pet
                  </button>
                </div>

                {showAddMember && (
                  <form
                    onSubmit={handleCreateMember}
                    className="p-4 rounded-2xl bg-[#F3FAF5] border-2 border-[#BCE0C6] space-y-3 animate-pop-in"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNewKind('person');
                          setNewEmoji('🌟');
                          setNewRole('Family');
                        }}
                        className={`py-2 rounded-xl text-xs font-extrabold border-2 ${
                          newKind === 'person'
                            ? 'bg-white border-[#63A375] text-[#2D663E]'
                            : 'bg-transparent border-transparent text-[#6E5646]'
                        }`}
                      >
                        😊 Family Member
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewKind('pet');
                          setNewEmoji('🐶');
                          setNewRole('Good Pup');
                        }}
                        className={`py-2 rounded-xl text-xs font-extrabold border-2 ${
                          newKind === 'pet'
                            ? 'bg-white border-[#63A375] text-[#2D663E]'
                            : 'bg-transparent border-transparent text-[#6E5646]'
                        }`}
                      >
                        🐶 Dog / Pet
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        autoFocus
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder={
                          newKind === 'pet'
                            ? 'Pet name (e.g., Daisy)'
                            : 'Name (e.g., Emma)'
                        }
                        className="px-3.5 py-2 rounded-xl bg-white border-2 border-[#EADBC8] text-sm font-bold"
                      />
                      <input
                        type="text"
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value)}
                        placeholder="Label (e.g., Partner, Kid, Pup)"
                        className="px-3.5 py-2 rounded-xl bg-white border-2 border-[#EADBC8] text-sm font-semibold"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {(newKind === 'pet' ? PET_EMOJIS : PERSON_EMOJIS).map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setNewEmoji(em)}
                          className={`w-8 h-8 rounded-xl text-base flex items-center justify-center ${
                            newEmoji === em
                              ? 'bg-white ring-2 ring-[#63A375]'
                              : 'bg-white/60'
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
                            onClick={() => setNewColor(c.key)}
                            className={`w-6 h-6 rounded-full ${c.bg} ${
                              newColor === c.key
                                ? 'ring-2 ring-offset-2 ring-[#3B2F2F]'
                                : ''
                            }`}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#63A375] text-white text-xs font-bold btn-cozy"
                      >
                        Add to Home
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5">
                  {data.members.map((m) => {
                    const c = COZY_COLORS[m.color];
                    const canDelete =
                      m.kind === 'pet' ||
                      data.members.filter((x) => x.kind === 'person').length > 1;
                    return (
                      <div
                        key={m.id}
                        className={`p-3.5 rounded-2xl border-2 flex flex-wrap items-center gap-3 ${c.bgSoft} ${c.border}`}
                      >
                        <select
                          value={m.emoji}
                          onChange={(e) =>
                            onUpdateMember({ ...m, emoji: e.target.value })
                          }
                          className="w-12 h-10 rounded-xl bg-white border border-[#EADBC8] text-xl text-center font-bold"
                          aria-label="Member emoji"
                        >
                          {[
                            ...new Set([
                              m.emoji,
                              ...(m.kind === 'pet' ? PET_EMOJIS : PERSON_EMOJIS),
                            ]),
                          ].map((em) => (
                            <option key={em} value={em}>
                              {em}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={m.name}
                          onChange={(e) =>
                            onUpdateMember({ ...m, name: e.target.value })
                          }
                          className="flex-1 min-w-[120px] px-3 py-2 rounded-xl bg-white border border-[#EADBC8] text-sm font-bold text-[#3B2F2F]"
                        />

                        <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/80 text-[#7A6252]">
                          {m.kind === 'pet' ? 'Pet' : 'Person'}
                        </span>

                        <div className="flex items-center gap-1">
                          {COZY_COLOR_LIST.map((col) => (
                            <button
                              key={col.key}
                              type="button"
                              onClick={() =>
                                onUpdateMember({ ...m, color: col.key })
                              }
                              className={`w-5 h-5 rounded-full ${col.bg} ${
                                m.color === col.key
                                  ? 'ring-2 ring-offset-1 ring-[#3B2F2F]'
                                  : 'opacity-70 hover:opacity-100'
                              }`}
                              title={col.label}
                            />
                          ))}
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteMember(m.id)}
                            className="p-2 rounded-xl text-[#B83B3B] hover:bg-white/80"
                            title="Remove member"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: CLOUD SYNC & PHONES */}
          {tab === 'sync' && (
            <div className="space-y-4">
              {/* Live Sync Status Card */}
              <div
                className={`p-4 rounded-2xl border-2 space-y-3 ${
                  syncStatus === 'synced'
                    ? 'bg-[#EDF7F0] border-[#BCE0C6]'
                    : 'bg-[#EDF5FC] border-[#BDD8F2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-5 h-5 text-[#2D663E]" />
                    <div>
                      <h3 className="font-display font-bold text-base text-[#3B2F2F]">
                        {homeCode && cloudReady
                          ? 'Live Family Cloud Sync Active'
                          : 'Sync Windows PC + Both Android Phones'}
                      </h3>
                      <p className="text-xs font-semibold text-[#5C6B62]">
                        {homeCode && cloudReady
                          ? 'Changes automatically sync every few seconds across every connected device.'
                          : 'Connect free Supabase cloud once, then share a 1-tap invite link with your wife.'}
                      </p>
                    </div>
                  </div>

                  {homeCode && cloudReady && (
                    <button
                      type="button"
                      onClick={() => void onForceSyncNow()}
                      className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#BCE0C6] text-xs font-bold text-[#2D663E] btn-cozy"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Sync Now
                    </button>
                  )}
                </div>

                {/* Connected Home Code & Share Invite Link */}
                {cloudReady && homeCode && (
                  <div className="p-3.5 rounded-2xl bg-white border border-[#BCE0C6] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C705C]">
                          Your Family Home Code
                        </div>
                        <div className="font-display font-bold text-xl text-[#C85536] tracking-wide">
                          {homeCode}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleNativeShare}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E87A5D] hover:bg-[#DC6A4C] text-white text-xs font-bold btn-cozy"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Share Wife’s Invite Link
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyInvite}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF3EB] hover:bg-[#F3E5D5] text-[#5C4738] text-xs font-bold btn-cozy"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copy Link
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] font-semibold text-[#7A6252] bg-[#FAF5EE] px-3 py-2 rounded-xl break-all">
                      Invite link: <span className="font-bold text-[#3B2F2F]">{inviteLink}</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#8C705C]">
                      <span>
                        When your wife taps this link on Android, she just taps her name once — no passwords needed!
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onDisconnectCloudHome();
                          onShowToast('Switched this device back to local-only mode.');
                        }}
                        className="shrink-0 ml-2 font-bold text-[#B83B3B] hover:underline"
                      >
                        Disconnect
                      </button>
                    </div>
                  </div>
                )}

                {/* Create or Join a Home Code when cloud credentials are ready */}
                {cloudReady && !homeCode && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-3.5 rounded-2xl bg-white border border-[#BDD8F2] space-y-2">
                      <div className="font-display font-bold text-sm text-[#285B8C]">
                        1. Start Our Family Cloud Home
                      </div>
                      <p className="text-xs text-[#6E5646]">
                        Creates a private Home Code &amp; uploads your current calendar and dog tracker.
                      </p>
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={handleCreateCloudHome}
                        className="w-full py-2.5 rounded-xl bg-[#63A375] hover:bg-[#539064] text-white text-xs font-bold btn-cozy disabled:opacity-60"
                      >
                        {syncBusy ? 'Creating...' : 'Create Family Home Code'}
                      </button>
                    </div>

                    <form
                      onSubmit={handleJoinCloudHome}
                      className="p-3.5 rounded-2xl bg-white border border-[#BDD8F2] space-y-2"
                    >
                      <div className="font-display font-bold text-sm text-[#285B8C]">
                        2. Join Existing Home Code
                      </div>
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value)}
                        placeholder="e.g., SUNNY-PAWS-4821"
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border-2 border-[#EADBC8] text-xs font-bold uppercase"
                      />
                      <button
                        type="submit"
                        disabled={syncBusy}
                        className="w-full py-2 rounded-xl bg-[#5B9BD5] hover:bg-[#498AC6] text-white text-xs font-bold btn-cozy disabled:opacity-60"
                      >
                        {syncBusy ? 'Joining...' : 'Join Family Home'}
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Supabase Credentials Form (hidden if managed by Vercel env vars) */}
              {!envManaged && (
                <form
                  onSubmit={handleSaveCloudCreds}
                  className="p-4 rounded-2xl bg-white border-2 border-[#EFE2D2] space-y-3"
                >
                  <div>
                    <h4 className="font-display font-bold text-sm text-[#3B2F2F]">
                      Supabase Cloud Connection (Free Tier — $0/month)
                    </h4>
                    <p className="text-xs text-[#7A6252] mt-0.5">
                      When deployed on Vercel, these are set automatically via Environment Variables. You can also paste them right here to test cloud sync from Windows!
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-bold text-[#6E5646] mb-1">
                        Supabase Project URL
                      </label>
                      <input
                        type="url"
                        value={supaUrl}
                        onChange={(e) => setSupaUrl(e.target.value)}
                        placeholder="https://your-project-ref.supabase.co"
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border-2 border-[#EADBC8] text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6E5646] mb-1">
                        Supabase Anon (Public) Key
                      </label>
                      <input
                        type="password"
                        value={supaAnon}
                        onChange={(e) => setSupaAnon(e.target.value)}
                        placeholder="eyJhbGciOi..."
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border-2 border-[#EADBC8] text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6E5646] mb-1">
                        VAPID Public Key (for background Android push — optional)
                      </label>
                      <input
                        type="text"
                        value={vapidPub}
                        onChange={(e) => setVapidPub(e.target.value)}
                        placeholder="Generated via node scripts/generate-vapid-keys.mjs"
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border-2 border-[#EADBC8] text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={syncBusy}
                    className="px-4 py-2 rounded-xl bg-[#3B2F2F] text-white text-xs font-bold btn-cozy disabled:opacity-60"
                  >
                    {syncBusy ? 'Testing connection...' : 'Save & Test Cloud Connection'}
                  </button>
                </form>
              )}

              {/* Android 2-Tap Install Tip */}
              <div className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#EADBC8] flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#E87A5D] shrink-0 mt-0.5" />
                <div className="text-xs text-[#6E5646] space-y-1">
                  <div className="font-extrabold text-[#3B2F2F]">
                    Installing on Your &amp; Your Wife’s Android Phones (2 taps)
                  </div>
                  <p>
                    Open your deployed Vercel link in <strong>Chrome</strong> on Android → tap the <strong>⋮ menu</strong> (top-right) → tap <strong>“Add to Home screen”</strong> → <strong>“Install”</strong>. Hearth will appear right on your home screen with its own cozy icon and push notifications!
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: REMINDERS */}
          {tab === 'reminders' && (
            <div className="space-y-4">
              {/* Background Cloud Push Section */}
              <div className="p-4 rounded-2xl bg-[#EDF7F0] border-2 border-[#BCE0C6] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-base text-[#2D663E] flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4" />
                      Background Android &amp; Windows Push
                    </h3>
                    <p className="text-xs font-semibold text-[#4E6E58] mt-0.5">
                      Sends upcoming event &amp; task alerts to this{' '}
                      <strong>{detectDeviceLabel()}</strong> even when the app is closed.
                    </p>
                  </div>
                  {pushSubscribed && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#2D663E] text-xs font-extrabold border border-[#BCE0C6]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Subscribed
                    </span>
                  )}
                </div>

                {isWebPushSupported() ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={pushBusy || !cloudReady || !homeCode}
                      onClick={handleToggleBackgroundPush}
                      className={`px-4 py-2 rounded-xl text-xs font-bold btn-cozy disabled:opacity-50 ${
                        pushSubscribed
                          ? 'bg-white border-2 border-[#BCE0C6] text-[#2D663E]'
                          : 'bg-[#63A375] hover:bg-[#539064] text-white'
                      }`}
                    >
                      {pushBusy
                        ? 'Updating...'
                        : pushSubscribed
                          ? 'Turn Off Background Push on This Device'
                          : `Enable Background Push on This ${detectDeviceLabel()}`}
                    </button>

                    {cloudReady && homeCode && (
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={handleCloudPushTest}
                        className="px-4 py-2 rounded-xl bg-white border-2 border-[#BCE0C6] text-[#2D663E] text-xs font-bold btn-cozy disabled:opacity-50"
                      >
                        Send Live Push Test to Phones
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-[#6E5646]">
                    Background push requires HTTPS (Chrome on Android or Edge/Chrome on Windows).
                  </p>
                )}

                {(!cloudReady || !homeCode) && (
                  <p className="text-[11px] font-bold text-[#4E6E58]">
                    Tip: Connect Cloud Sync in the “Cloud &amp; Phones” tab first to activate background Android push!
                  </p>
                )}
              </div>

              {/* Local Browser Reminder Card */}
              <div className="p-4 rounded-2xl bg-[#FFF8E6] border-2 border-[#F3D89B] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-base text-[#8C5E0B] flex items-center gap-1.5">
                      <Bell className="w-4 h-4" />
                      In-Browser Reminders (While Open)
                    </h3>
                    <p className="text-xs font-semibold text-[#7A6252] mt-0.5">
                      No noisy spam — only reminders for upcoming events, timed tasks, and due dog health care.
                    </p>
                  </div>
                  {notifStatus === 'granted' && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDF7F0] text-[#2D663E] text-xs font-extrabold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Allowed
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={handleRequestNotifications}
                      className="px-4 py-2 rounded-xl bg-[#E5A93B] hover:bg-[#D49729] text-white text-xs font-bold btn-cozy"
                    >
                      Allow Browser Notifications
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleTestReminder}
                    className="px-4 py-2 rounded-xl bg-white border-2 border-[#EADBC8] hover:border-[#E5A93B] text-[#5C4738] text-xs font-bold btn-cozy"
                  >
                    Send Quick Local Test
                  </button>
                </div>
              </div>

              {/* Per-person switches & Quiet Hours */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#8C705C]">
                  Per-Person Settings &amp; Quiet Hours
                </h4>
                {people.map((person) => {
                  const prefs = person.notifications || {
                    enabled: true,
                    quietHoursEnabled: true,
                    quietStart: '22:00',
                    quietEnd: '07:00',
                  };
                  return (
                    <div
                      key={person.id}
                      className="p-4 rounded-2xl bg-white border-2 border-[#EFE2D2] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold text-sm text-[#3B2F2F]">
                          <span className="text-xl">{person.emoji}</span>
                          <span>{person.name}</span>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <span className="text-xs font-bold text-[#7A6252]">
                            {prefs.enabled ? 'Reminders On' : 'Muted'}
                          </span>
                          <input
                            type="checkbox"
                            checked={prefs.enabled}
                            onChange={(e) =>
                              onUpdateMember({
                                ...person,
                                notifications: {
                                  ...prefs,
                                  enabled: e.target.checked,
                                },
                              })
                            }
                            className="w-5 h-5 accent-[#63A375]"
                          />
                        </label>
                      </div>

                      {prefs.enabled && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F4EAE0]">
                          <label className="flex items-center gap-2 text-xs font-bold text-[#5C4738] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={prefs.quietHoursEnabled}
                              onChange={(e) =>
                                onUpdateMember({
                                  ...person,
                                  notifications: {
                                    ...prefs,
                                    quietHoursEnabled: e.target.checked,
                                  },
                                })
                              }
                              className="w-4 h-4 accent-[#947BD3]"
                            />
                            <Moon className="w-3.5 h-3.5 text-[#947BD3]" />
                            Quiet Hours (no alerts overnight)
                          </label>

                          {prefs.quietHoursEnabled && (
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#7A6252]">
                              <input
                                type="time"
                                value={prefs.quietStart}
                                onChange={(e) =>
                                  onUpdateMember({
                                    ...person,
                                    notifications: {
                                      ...prefs,
                                      quietStart: e.target.value,
                                    },
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-[#FAF5EE] border border-[#EADBC8]"
                              />
                              <span>to</span>
                              <input
                                type="time"
                                value={prefs.quietEnd}
                                onChange={(e) =>
                                  onUpdateMember({
                                    ...person,
                                    notifications: {
                                      ...prefs,
                                      quietEnd: e.target.value,
                                    },
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-[#FAF5EE] border border-[#EADBC8]"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: CALENDAR IMPORT / EXPORT & DATA */}
          {tab === 'calendar' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EDF5FC] border-2 border-[#BDD8F2] space-y-3">
                <h3 className="font-display font-bold text-base text-[#285B8C]">
                  Google / Apple Calendar Import &amp; Export (.ics)
                </h3>
                <p className="text-xs font-semibold text-[#4E6C88]">
                  Bring in events from Google Calendar or holidays in one tap, or download your Hearth family calendar to share or back up.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".ics,text/calendar"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#5B9BD5] hover:bg-[#498AC6] text-white text-xs font-bold btn-cozy"
                  >
                    <Upload className="w-4 h-4" />
                    Import Calendar (.ics)
                  </button>
                  <button
                    type="button"
                    onClick={onExportIcs}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#BDD8F2] text-[#285B8C] text-xs font-bold btn-cozy"
                  >
                    <Download className="w-4 h-4" />
                    Export Family Calendar (.ics)
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF4EC] border-2 border-[#EADBC8] space-y-3">
                <h3 className="font-display font-bold text-base text-[#5C4738]">
                  Starter Examples &amp; Clean Slate
                </h3>
                <p className="text-xs font-semibold text-[#7A6252]">
                  Ready to enter your real family schedule? Clear the demo items while keeping your household members &amp; dog buttons!
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onStartFresh();
                      onShowToast('Cleared demo items — ready for your real schedule! ✨');
                    }}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E87A5D] hover:bg-[#DC6A4C] text-white text-xs font-bold btn-cozy"
                  >
                    <Sparkles className="w-4 h-4" />
                    Clear Demo Items (Start Fresh)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetSampleData();
                      onShowToast('Restored cozy starter examples! 🏡');
                    }}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border-2 border-[#EADBC8] text-[#5C4738] text-xs font-bold btn-cozy"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Restore Demo Examples
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
