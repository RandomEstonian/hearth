export interface CloudCredentials {
  supabaseUrl: string;
  supabaseAnonKey: string;
  vapidPublicKey: string;
}

const CREDS_KEY = 'hearth_cloud_creds_v1';
const HOME_CODE_KEY = 'hearth_home_code_v1';
const DEVICE_MEMBER_KEY = 'hearth_device_member_v1';

const ADJECTIVES = ['SUNNY', 'COZY', 'WARM', 'HAPPY', 'SWEET', 'BRIGHT', 'MAPLE', 'HONEY'];
const NOUNS = ['PAWS', 'HOME', 'NEST', 'HEARTH', 'CABIN', 'PORCH', 'PUPPY', 'TRAIL'];

export function generateCozyHomeCode(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${adj}-${noun}-${num}`;
}

export function normalizeHomeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

/**
 * Resolves cloud credentials from Vercel/Vite env vars first,
 * falling back to credentials saved in localStorage via Settings.
 */
export function getCloudCredentials(): CloudCredentials {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  const envVapid = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() || '';

  if (envUrl && envKey) {
    return {
      supabaseUrl: envUrl.replace(/\/+$/, ''),
      supabaseAnonKey: envKey,
      vapidPublicKey: envVapid,
    };
  }

  try {
    const raw = window.localStorage.getItem(CREDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudCredentials>;
      return {
        supabaseUrl: (parsed.supabaseUrl || '').trim().replace(/\/+$/, ''),
        supabaseAnonKey: (parsed.supabaseAnonKey || '').trim(),
        vapidPublicKey: (parsed.vapidPublicKey || '').trim(),
      };
    }
  } catch {
    // ignore storage errors
  }

  return { supabaseUrl: '', supabaseAnonKey: '', vapidPublicKey: '' };
}

export function hasEnvCloudCredentials(): boolean {
  return Boolean(
    (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() &&
      (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
  );
}

export function isCloudConfigured(): boolean {
  const c = getCloudCredentials();
  return Boolean(c.supabaseUrl && c.supabaseAnonKey);
}

export function saveManualCloudCredentials(creds: CloudCredentials): void {
  window.localStorage.setItem(
    CREDS_KEY,
    JSON.stringify({
      supabaseUrl: creds.supabaseUrl.trim().replace(/\/+$/, ''),
      supabaseAnonKey: creds.supabaseAnonKey.trim(),
      vapidPublicKey: creds.vapidPublicKey.trim(),
    })
  );
}

export function getSavedHomeCode(): string {
  try {
    return normalizeHomeCode(window.localStorage.getItem(HOME_CODE_KEY) || '');
  } catch {
    return '';
  }
}

export function saveHomeCode(code: string): void {
  const clean = normalizeHomeCode(code);
  if (clean) {
    window.localStorage.setItem(HOME_CODE_KEY, clean);
  } else {
    window.localStorage.removeItem(HOME_CODE_KEY);
  }
}

export function getDeviceMemberId(): string {
  try {
    return window.localStorage.getItem(DEVICE_MEMBER_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDeviceMemberId(memberId: string): void {
  try {
    if (memberId) {
      window.localStorage.setItem(DEVICE_MEMBER_KEY, memberId);
    } else {
      window.localStorage.removeItem(DEVICE_MEMBER_KEY);
    }
  } catch {
    // ignore
  }
}

export function getInviteCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeHomeCode(params.get('home') || '');
  } catch {
    return '';
  }
}

export function clearInviteCodeFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('home')) {
      url.searchParams.delete('home');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore
  }
}

export function buildInviteLink(homeCode: string): string {
  const clean = normalizeHomeCode(homeCode);
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://your-hearth-app.vercel.app';
  return `${origin}/?home=${encodeURIComponent(clean)}`;
}

export function detectLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
  } catch {
    return 'America/New_York';
  }
}
