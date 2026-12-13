import { HearthData } from '../types/hearth';
import {
  detectLocalTimezone,
  getCloudCredentials,
  normalizeHomeCode,
} from './cloudConfig';

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline' | 'error';

export interface CloudHouseholdRow {
  code: string;
  timezone: string;
  data: HearthData;
  updated_at: string;
}

function getHeaders(apiKey: string, extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    apikey: apiKey,
    'Content-Type': 'application/json',
    ...extra,
  };
  // Legacy JWT anon keys work in Authorization; modern sb_publishable_ keys only use apikey
  if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

/**
 * Fetches a household snapshot from Supabase by its Home Code.
 * Returns null if the code does not exist yet.
 */
export async function fetchCloudHousehold(
  homeCode: string
): Promise<CloudHouseholdRow | null> {
  const { supabaseUrl, supabaseAnonKey } = getCloudCredentials();
  if (!supabaseUrl || !supabaseAnonKey) return null;

  const clean = normalizeHomeCode(homeCode);
  const url = `${supabaseUrl}/rest/v1/households?code=eq.${encodeURIComponent(clean)}&select=code,timezone,data,updated_at`;
  const res = await fetch(url, {
    method: 'GET',
    headers: getHeaders(supabaseAnonKey),
  });

  if (!res.ok) {
    throw new Error(`Supabase fetch failed (${res.status})`);
  }

  const rows = (await res.json()) as CloudHouseholdRow[];
  return rows[0] || null;
}

/**
 * Creates or updates a household snapshot in Supabase.
 */
export async function upsertCloudHousehold(
  homeCode: string,
  data: HearthData
): Promise<void> {
  const { supabaseUrl, supabaseAnonKey } = getCloudCredentials();
  if (!supabaseUrl || !supabaseAnonKey) return;

  const clean = normalizeHomeCode(homeCode);
  const url = `${supabaseUrl}/rest/v1/households?on_conflict=code`;

  const payload = {
    code: clean,
    timezone: detectLocalTimezone(),
    data,
    updated_at: data.updatedAt || new Date().toISOString(),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: getHeaders(supabaseAnonKey, {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase save failed (${res.status}): ${errText}`);
  }
}

/**
 * Tests whether the Supabase URL + Anon Key can reach the `households` table.
 */
export async function testCloudConnection(): Promise<{ ok: boolean; message: string }> {
  const { supabaseUrl, supabaseAnonKey } = getCloudCredentials();
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, message: 'Add your Supabase URL and Anon Key first.' };
  }
  try {
    const url = `${supabaseUrl}/rest/v1/households?select=code&limit=1`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getHeaders(supabaseAnonKey),
    });
    if (res.ok) {
      return { ok: true, message: 'Connected to Supabase cloud!' };
    }
    if (res.status === 404) {
      return {
        ok: false,
        message: 'Connected to Supabase, but the tables are not created yet. Run supabase/schema.sql in SQL Editor.',
      };
    }
    return {
      ok: false,
      message: `Supabase returned HTTP ${res.status}. Double-check your URL and Anon Key.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Could not reach Supabase (${String(err)}). Check your internet connection.`,
    };
  }
}
