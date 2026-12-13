import { HearthData } from '../types/hearth';
import { createSeedData } from '../data/seedData';
import {
  getSavedHomeCode,
  isCloudConfigured,
} from './cloudConfig';
import {
  fetchCloudHousehold,
  SyncStatus,
  upsertCloudHousehold,
} from './cloudSync';

const STORAGE_KEY = 'hearth_family_hub_v1';

export interface StorageAdapter {
  readonly mode: 'local' | 'cloud';
  load(): Promise<HearthData>;
  save(data: HearthData): Promise<void>;
  subscribe?(onExternalChange: (data: HearthData) => void): () => void;
}

class HybridStorageAdapter implements StorageAdapter {
  private statusListeners = new Set<(status: SyncStatus) => void>();
  private currentStatus: SyncStatus = 'local';
  private lastKnownTimestamp = '';
  private saveTimer: number | null = null;

  get mode(): 'local' | 'cloud' {
    return isCloudConfigured() && Boolean(getSavedHomeCode()) ? 'cloud' : 'local';
  }

  getStatus(): SyncStatus {
    return this.currentStatus;
  }

  onStatusChange(listener: (status: SyncStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.currentStatus);
    return () => this.statusListeners.delete(listener);
  }

  private emitStatus(status: SyncStatus) {
    this.currentStatus = status;
    for (const fn of this.statusListeners) fn(status);
  }

  loadLocalSync(): HearthData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HearthData;
        if (parsed && Array.isArray(parsed.members)) {
          this.lastKnownTimestamp = parsed.updatedAt || '';
          return parsed;
        }
      }
    } catch {
      // fall through to seed
    }
    const seed = createSeedData();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    this.lastKnownTimestamp = seed.updatedAt;
    return seed;
  }

  saveLocalSync(data: HearthData): HearthData {
    const payload: HearthData = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.lastKnownTimestamp = payload.updatedAt;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('Failed to persist local Hearth data:', err);
    }
    return payload;
  }

  async load(): Promise<HearthData> {
    const local = this.loadLocalSync();
    const homeCode = getSavedHomeCode();

    if (!isCloudConfigured() || !homeCode) {
      this.emitStatus('local');
      return local;
    }

    this.emitStatus('syncing');
    try {
      const remote = await fetchCloudHousehold(homeCode);
      if (remote && remote.data && Array.isArray(remote.data.members)) {
        const remoteTime = remote.data.updatedAt || remote.updated_at || '';
        if (!local.updatedAt || remoteTime >= local.updatedAt) {
          this.lastKnownTimestamp = remoteTime;
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remote.data));
          this.emitStatus('synced');
          return remote.data;
        }
        // Local is newer — push up to cloud
        await upsertCloudHousehold(homeCode, local);
        this.emitStatus('synced');
        return local;
      }

      // Household does not exist yet on cloud — create it from local data
      await upsertCloudHousehold(homeCode, local);
      this.emitStatus('synced');
      return local;
    } catch (err) {
      console.warn('Cloud load failed, continuing with local cache:', err);
      this.emitStatus(navigator.onLine ? 'error' : 'offline');
      return local;
    }
  }

  async save(data: HearthData): Promise<void> {
    const saved = this.saveLocalSync(data);
    const homeCode = getSavedHomeCode();

    if (!isCloudConfigured() || !homeCode) {
      this.emitStatus('local');
      return;
    }

    // Debounce rapid consecutive edits (e.g. typing a name in Settings)
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.emitStatus('syncing');
    this.saveTimer = window.setTimeout(async () => {
      try {
        await upsertCloudHousehold(homeCode, saved);
        this.emitStatus('synced');
      } catch (err) {
        console.warn('Cloud save failed:', err);
        this.emitStatus(navigator.onLine ? 'error' : 'offline');
      }
    }, 350);
  }

  async forcePullNow(): Promise<HearthData | null> {
    const homeCode = getSavedHomeCode();
    if (!isCloudConfigured() || !homeCode) return null;
    try {
      const remote = await fetchCloudHousehold(homeCode);
      if (remote && remote.data && Array.isArray(remote.data.members)) {
        const remoteTime = remote.data.updatedAt || remote.updated_at || '';
        if (remoteTime > this.lastKnownTimestamp) {
          this.lastKnownTimestamp = remoteTime;
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remote.data));
          this.emitStatus('synced');
          return remote.data;
        }
        this.emitStatus('synced');
      }
    } catch {
      this.emitStatus(navigator.onLine ? 'error' : 'offline');
    }
    return null;
  }

  subscribe(onExternalChange: (data: HearthData) => void): () => void {
    // 1. Cross-tab sync on the same browser
    const storageHandler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as HearthData;
          this.lastKnownTimestamp = parsed.updatedAt || '';
          onExternalChange(parsed);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', storageHandler);

    // 2. Cloud sync polling + wake-up refresh for real-time phone <-> PC sync
    const pullIfCloud = async () => {
      if (document.visibilityState === 'hidden') return;
      if (!isCloudConfigured() || !getSavedHomeCode()) return;
      const updated = await this.forcePullNow();
      if (updated) onExternalChange(updated);
    };

    const intervalId = window.setInterval(pullIfCloud, 5000);
    const visHandler = () => {
      if (document.visibilityState === 'visible') void pullIfCloud();
    };
    const onlineHandler = () => {
      void pullIfCloud();
    };

    document.addEventListener('visibilitychange', visHandler);
    window.addEventListener('online', onlineHandler);

    return () => {
      window.removeEventListener('storage', storageHandler);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', visHandler);
      window.removeEventListener('online', onlineHandler);
    };
  }
}

export const storageAdapter = new HybridStorageAdapter();
