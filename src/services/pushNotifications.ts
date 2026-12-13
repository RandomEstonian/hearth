import { getCloudCredentials, normalizeHomeCode } from './cloudConfig';

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function detectDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/Android/i.test(ua)) return 'Android Phone';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'Browser Device';
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeDeviceToPush(
  householdCode: string,
  memberId: string
): Promise<{ ok: boolean; message: string }> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      message: 'This browser does not support background push notifications.',
    };
  }

  const { supabaseUrl, supabaseAnonKey, vapidPublicKey } = getCloudCredentials();
  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      message: 'Connect Cloud Sync first so your phone can receive background reminders.',
    };
  }
  if (!vapidPublicKey) {
    return {
      ok: false,
      message: 'Add your VAPID Public Key in Settings -> Cloud Sync (or Vercel env vars) to enable background Android push.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      message: 'Notification permission was not granted. Please allow notifications in browser settings.',
    };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = sub.toJSON();
    const p256dh = json.keys?.p256dh || '';
    const auth = json.keys?.auth || '';
    if (!sub.endpoint || !p256dh || !auth) {
      return { ok: false, message: 'Could not read push keys from this browser.' };
    }

    const cleanCode = normalizeHomeCode(householdCode);
    const headers: Record<string, string> = {
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    };
    if (supabaseAnonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }

    const res = await fetch(
      `${supabaseUrl}/rest/v1/push_subscriptions?on_conflict=endpoint`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          household_code: cleanCode,
          member_id: memberId,
          endpoint: sub.endpoint,
          p256dh,
          auth,
          device_label: detectDeviceLabel(),
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        message: `Could not register device with Supabase (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      message: `Background push notifications turned on for this ${detectDeviceLabel()}! 🔔`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Could not enable push notifications: ${String(err)}`,
    };
  }
}

export async function unsubscribeDeviceFromPush(): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const sub = await getCurrentPushSubscription();
    if (!sub) {
      return { ok: true, message: 'Background push was already off on this device.' };
    }

    const { supabaseUrl, supabaseAnonKey } = getCloudCredentials();
    if (supabaseUrl && supabaseAnonKey) {
      const delHeaders: Record<string, string> = { apikey: supabaseAnonKey };
      if (supabaseAnonKey.startsWith('eyJ')) {
        delHeaders.Authorization = `Bearer ${supabaseAnonKey}`;
      }
      await fetch(
        `${supabaseUrl}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`,
        {
          method: 'DELETE',
          headers: delHeaders,
        }
      ).catch(() => {});
    }

    await sub.unsubscribe();
    return { ok: true, message: 'Turned off background push notifications on this device.' };
  } catch (err) {
    return { ok: false, message: `Could not turn off push: ${String(err)}` };
  }
}

export async function triggerCloudTestPush(
  householdCode: string,
  senderName: string
): Promise<{ ok: boolean; message: string }> {
  const { supabaseUrl, supabaseAnonKey } = getCloudCredentials();
  if (!supabaseUrl || !supabaseAnonKey || !householdCode) {
    return { ok: false, message: 'Cloud Sync is not active yet.' };
  }

  try {
    const fnHeaders: Record<string, string> = {
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json',
    };
    if (supabaseAnonKey.startsWith('eyJ')) {
      fnHeaders.Authorization = `Bearer ${supabaseAnonKey}`;
    }
    const res = await fetch(`${supabaseUrl}/functions/v1/send-test-push`, {
      method: 'POST',
      headers: fnHeaders,
      body: JSON.stringify({
        householdCode: normalizeHomeCode(householdCode),
        senderName,
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        message: `Cloud push test returned HTTP ${res.status}. Make sure the send-test-push Edge Function is deployed.`,
      };
    }

    const json = (await res.json()) as { ok: boolean; delivered?: number; error?: string };
    if (!json.ok) {
      return { ok: false, message: json.error || 'Push test failed.' };
    }
    if (!json.delivered) {
      return {
        ok: true,
        message: 'Function ran, but 0 devices are subscribed yet. Tap "Enable Background Push on This Device" first!',
      };
    }
    return {
      ok: true,
      message: `Sent a live push notification to ${json.delivered} ${json.delivered === 1 ? 'device' : 'devices'}! 📱🔔`,
    };
  } catch (err) {
    return { ok: false, message: `Could not reach push function: ${String(err)}` };
  }
}
