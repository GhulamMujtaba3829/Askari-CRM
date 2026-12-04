import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  UserProfile,
  ClientRecord,
  ApplicationRecord,
  TimelineEvent,
  DocumentRecord,
  TaskRecord,
  AppointmentRecord,
  InvoiceRecord,
  PaymentRecord,
  AuditLogRecord,
  NotificationRecord,
  SystemSettings,
  CaseStage,
  PerformanceTargetRecord,
  InquiryRecord,
  DailyEodReportRecord,
} from '../types/crm';
import {
  INITIAL_PROFILES,
  INITIAL_CLIENTS,
  INITIAL_APPLICATIONS,
  INITIAL_TIMELINE,
  INITIAL_DOCUMENTS,
  INITIAL_TASKS,
  INITIAL_APPOINTMENTS,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SYSTEM_SETTINGS,
  INITIAL_PERFORMANCE_TARGETS,
  INITIAL_INQUIRIES,
  INITIAL_DAILY_REPORTS,
} from './seed-data';
import {
  clearSupabaseCredentials,
  getSupabaseClient,
  getSupabaseCredentials,
  SupabaseCredentialSource,
} from './supabase';

// Local storage keys
const STORAGE_PREFIX = 'askari_ops_v7_';
const KEYS = {
  PROFILES: `${STORAGE_PREFIX}profiles`,
  CLIENTS: `${STORAGE_PREFIX}clients`,
  APPLICATIONS: `${STORAGE_PREFIX}applications`,
  TIMELINE: `${STORAGE_PREFIX}timeline`,
  DOCUMENTS: `${STORAGE_PREFIX}documents`,
  TASKS: `${STORAGE_PREFIX}tasks`,
  APPOINTMENTS: `${STORAGE_PREFIX}appointments`,
  INVOICES: `${STORAGE_PREFIX}invoices`,
  PAYMENTS: `${STORAGE_PREFIX}payments`,
  TARGETS: `${STORAGE_PREFIX}targets`,
  INQUIRIES: `${STORAGE_PREFIX}inquiries`,
  DAILY_REPORTS: `${STORAGE_PREFIX}daily_reports`,
  AUDIT_LOGS: `${STORAGE_PREFIX}audit_logs`,
  NOTIFICATIONS: `${STORAGE_PREFIX}notifications`,
  SETTINGS: `${STORAGE_PREFIX}settings`,
  CURRENT_USER_ID: `${STORAGE_PREFIX}current_user_id`,
};

type CrmCollection =
  | 'profiles'
  | 'clients'
  | 'applications'
  | 'timeline'
  | 'documents'
  | 'tasks'
  | 'appointments'
  | 'invoices'
  | 'payments'
  | 'targets'
  | 'inquiries'
  | 'daily_reports'
  | 'audit_logs'
  | 'notifications'
  | 'settings';

const COLLECTION_KEY_MAP: Record<CrmCollection, string> = {
  profiles: KEYS.PROFILES,
  clients: KEYS.CLIENTS,
  applications: KEYS.APPLICATIONS,
  timeline: KEYS.TIMELINE,
  documents: KEYS.DOCUMENTS,
  tasks: KEYS.TASKS,
  appointments: KEYS.APPOINTMENTS,
  invoices: KEYS.INVOICES,
  payments: KEYS.PAYMENTS,
  targets: KEYS.TARGETS,
  inquiries: KEYS.INQUIRIES,
  daily_reports: KEYS.DAILY_REPORTS,
  audit_logs: KEYS.AUDIT_LOGS,
  notifications: KEYS.NOTIFICATIONS,
  settings: KEYS.SETTINGS,
};

const OPERATIONAL_COLLECTIONS: CrmCollection[] = [
  'clients',
  'applications',
  'timeline',
  'documents',
  'tasks',
  'appointments',
  'invoices',
  'payments',
  'targets',
  'inquiries',
  'daily_reports',
  'audit_logs',
  'notifications',
];

export interface SyncStatus {
  configured: boolean;
  source: SupabaseCredentialSource;
  tableReady: boolean;
  syncing: boolean;
  lastSyncedAt?: string;
  error?: string;
}

function getStored<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(defaultValue));
      return defaultValue;
    }
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

function setStored<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to store data for key ${key}`, err);
  }
}

function sortRecordsDesc<T extends { created_at?: string; updated_at?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const tA = new Date(a.created_at || a.updated_at || 0).getTime();
    const tB = new Date(b.created_at || b.updated_at || 0).getTime();
    return tB - tA;
  });
}

class DatabaseAdapter {
  private listeners: Array<() => void> = [];
  private syncStatus: SyncStatus = {
    configured: getSupabaseCredentials().isConfigured,
    source: getSupabaseCredentials().source,
    tableReady: false,
    syncing: false,
  };
  private syncPromise: Promise<boolean> | null = null;
  private pendingWrites = 0;
  private hasUnsyncedWrites = false;
  private realtimeChannel: RealtimeChannel | null = null;
  private realtimeClientRef: SupabaseClient | null = null;
  private realtimeTimer: number | null = null;
  private backgroundHooksRegistered = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.registerBackgroundSyncHooks();
      if (getSupabaseCredentials().isConfigured) {
        void this.initSupabaseSync(false);
      }
    }
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  public getSyncStatus(): SyncStatus {
    const creds = getSupabaseCredentials();
    return {
      ...this.syncStatus,
      configured: creds.isConfigured,
      source: creds.source,
    };
  }

  private registerBackgroundSyncHooks() {
    if (this.backgroundHooksRegistered || typeof window === 'undefined') return;
    this.backgroundHooksRegistered = true;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && getSupabaseCredentials().isConfigured) {
        if (this.hasUnsyncedWrites) {
          void this.initSupabaseSync(true);
        } else {
          void this.pullFromSupabase();
        }
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        getSupabaseCredentials().isConfigured &&
        this.pendingWrites === 0
      ) {
        if (this.hasUnsyncedWrites) {
          void this.initSupabaseSync(true);
        } else {
          void this.pullFromSupabase();
        }
      }
    }, 10000);
  }

  private setupRealtime(client: SupabaseClient) {
    if (this.realtimeClientRef === client && this.realtimeChannel) {
      return;
    }

    if (this.realtimeChannel && this.realtimeClientRef) {
      try {
        void this.realtimeClientRef.removeChannel(this.realtimeChannel);
      } catch {
        // Ignore cleanup errors
      }
      this.realtimeChannel = null;
    }

    this.realtimeClientRef = client;
    this.realtimeChannel = client
      .channel('askari_crm_records_sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'crm_records' },
        () => {
          if (this.pendingWrites > 0) return;
          if (this.realtimeTimer) {
            window.clearTimeout(this.realtimeTimer);
          }
          this.realtimeTimer = window.setTimeout(() => {
            void this.pullFromSupabase();
          }, 250);
        }
      )
      .subscribe();
  }

  private formatSupabaseError(error: { code?: string; message?: string }): {
    tableReady: boolean;
    message: string;
  } {
    const code = error.code || '';
    const msg = error.message || 'Supabase sync error';

    if (
      code === '42P01' ||
      code === 'PGRST205' ||
      msg.includes('Could not find the table') ||
      msg.includes('does not exist')
    ) {
      return {
        tableReady: false,
        message:
          'Connected to Supabase, but the "crm_records" table is not created yet. Run the SQL Setup Script in Supabase SQL Editor.',
      };
    }

    if (
      code === '42501' ||
      msg.toLowerCase().includes('permission denied') ||
      msg.toLowerCase().includes('row-level security')
    ) {
      return {
        tableReady: false,
        message:
          'Supabase permissions/RLS blocked access to "crm_records". Re-run the SQL Setup Script in Supabase SQL Editor.',
      };
    }

    return { tableReady: true, message: msg };
  }

  private async fetchAllRows(client: SupabaseClient): Promise<{
    rows: Array<{ collection: string; id: string; payload: unknown; updated_at?: string }>;
    error?: { code?: string; message?: string };
  }> {
    const allRows: Array<{ collection: string; id: string; payload: unknown; updated_at?: string }> = [];
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data, error } = await client
        .from('crm_records')
        .select('collection, id, payload, updated_at')
        .range(from, from + pageSize - 1);

      if (error) {
        return { rows: [], error };
      }

      if (!data || data.length === 0) {
        break;
      }

      allRows.push(...data);
      if (data.length < pageSize) {
        break;
      }
      from += pageSize;
    }

    return { rows: allRows };
  }

  private collectLocalRows(collections: CrmCollection[]): Array<{
    collection: CrmCollection;
    id: string;
    payload: unknown;
    updated_at: string;
  }> {
    const nowIso = new Date().toISOString();
    const rows: Array<{
      collection: CrmCollection;
      id: string;
      payload: unknown;
      updated_at: string;
    }> = [];

    for (const col of collections) {
      if (col === 'settings') {
        const settings = this.getSettings();
        rows.push({
          collection: 'settings',
          id: settings.id || 'primary',
          payload: settings,
          updated_at: settings.updated_at || nowIso,
        });
        continue;
      }

      const items = getStored<Array<{ id: string; updated_at?: string; created_at?: string }>>(
        COLLECTION_KEY_MAP[col],
        []
      );
      for (const item of items) {
        if (!item?.id) continue;
        rows.push({
          collection: col,
          id: item.id,
          payload: item,
          updated_at: item.updated_at || item.created_at || nowIso,
        });
      }
    }

    return rows;
  }

  private async upsertRowsChunked(
    client: SupabaseClient,
    rows: Array<{ collection: CrmCollection; id: string; payload: unknown; updated_at: string }>
  ): Promise<{ error?: { code?: string; message?: string } }> {
    const chunkSize = 200;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = await client
        .from('crm_records')
        .upsert(chunk, { onConflict: 'collection,id' });
      if (error) {
        return { error };
      }
    }
    return {};
  }

  public async initSupabaseSync(pushMissingLocalOnConnect = false): Promise<boolean> {
    if (this.syncPromise) {
      return this.syncPromise;
    }

    const client = getSupabaseClient();
    const creds = getSupabaseCredentials();
    if (!client) {
      this.syncStatus = {
        configured: false,
        source: creds.source,
        tableReady: false,
        syncing: false,
      };
      this.notify();
      return false;
    }

    this.syncStatus = {
      ...this.syncStatus,
      configured: true,
      source: creds.source,
      syncing: true,
      error: undefined,
    };
    this.notify();

    this.syncPromise = (async () => {
      try {
        const { rows, error } = await this.fetchAllRows(client);
        if (error) {
          const parsed = this.formatSupabaseError(error);
          this.syncStatus = {
            configured: true,
            source: creds.source,
            tableReady: parsed.tableReady,
            syncing: false,
            error: parsed.message,
          };
          this.notify();
          return false;
        }

        // Prevent overwriting local optimistic mutations if a write started mid-fetch
        if (!pushMissingLocalOnConnect && this.pendingWrites > 0) {
          this.syncStatus = {
            ...this.syncStatus,
            configured: true,
            source: creds.source,
            tableReady: true,
            syncing: false,
          };
          return false;
        }

        if (rows.length === 0) {
          // Fresh Supabase table: seed with current local workspace data
          const allLocalRows = this.collectLocalRows([
            'profiles',
            'settings',
            ...OPERATIONAL_COLLECTIONS,
          ]);
          if (allLocalRows.length > 0) {
            const { error: upsertErr } = await this.upsertRowsChunked(client, allLocalRows);
            if (upsertErr) {
              const parsed = this.formatSupabaseError(upsertErr);
              this.syncStatus = {
                configured: true,
                source: creds.source,
                tableReady: parsed.tableReady,
                syncing: false,
                error: parsed.message,
              };
              this.notify();
              return false;
            }
          }
        } else {
          const grouped = new Map<CrmCollection, Map<string, unknown>>();
          for (const row of rows) {
            const col = row.collection as CrmCollection;
            if (!COLLECTION_KEY_MAP[col]) continue;
            if (!grouped.has(col)) {
              grouped.set(col, new Map());
            }
            grouped.get(col)!.set(row.id, row.payload);
          }

          if (pushMissingLocalOnConnect) {
            const localToPush: Array<{
              collection: CrmCollection;
              id: string;
              payload: unknown;
              updated_at: string;
            }> = [];

            const localRows = this.collectLocalRows([
              'profiles',
              'settings',
              ...OPERATIONAL_COLLECTIONS,
            ]);

            for (const item of localRows) {
              const remoteMap = grouped.get(item.collection);
              const remoteHasCollection = remoteMap && remoteMap.size > 0;
              if (item.collection === 'settings' && remoteHasCollection) {
                continue;
              }
              if (!remoteMap || !remoteMap.has(item.id)) {
                localToPush.push(item);
                if (!grouped.has(item.collection)) {
                  grouped.set(item.collection, new Map());
                }
                grouped.get(item.collection)!.set(item.id, item.payload);
              }
            }

            if (localToPush.length > 0) {
              await this.upsertRowsChunked(client, localToPush);
            }
          }

          // Hydrate local cache from Supabase
          const remoteProfiles = Array.from(grouped.get('profiles')?.values() || []) as UserProfile[];
          if (remoteProfiles.length > 0) {
            setStored(KEYS.PROFILES, remoteProfiles);
          } else {
            const profileRows = this.collectLocalRows(['profiles']);
            if (profileRows.length > 0) {
              await this.upsertRowsChunked(client, profileRows);
            }
          }

          const remoteSettingsMap = grouped.get('settings');
          if (remoteSettingsMap && remoteSettingsMap.size > 0) {
            const primarySettings =
              (remoteSettingsMap.get('primary') as SystemSettings | undefined) ||
              (Array.from(remoteSettingsMap.values())[0] as SystemSettings);
            if (primarySettings) {
              setStored(KEYS.SETTINGS, primarySettings);
            }
          } else {
            const settingsRows = this.collectLocalRows(['settings']);
            if (settingsRows.length > 0) {
              await this.upsertRowsChunked(client, settingsRows);
            }
          }

          for (const col of OPERATIONAL_COLLECTIONS) {
            const items = Array.from(grouped.get(col)?.values() || []) as Array<{
              created_at?: string;
              updated_at?: string;
            }>;
            setStored(COLLECTION_KEY_MAP[col], sortRecordsDesc(items));
          }
        }

        this.setupRealtime(client);
        this.hasUnsyncedWrites = false;
        this.syncStatus = {
          configured: true,
          source: creds.source,
          tableReady: true,
          syncing: false,
          lastSyncedAt: new Date().toISOString(),
          error: undefined,
        };
        this.notify();
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to sync with Supabase';
        this.syncStatus = {
          configured: true,
          source: creds.source,
          tableReady: false,
          syncing: false,
          error: message,
        };
        this.notify();
        return false;
      } finally {
        this.syncPromise = null;
      }
    })();

    return this.syncPromise;
  }

  public async pullFromSupabase(): Promise<boolean> {
    if (this.pendingWrites > 0) return false;
    if (this.hasUnsyncedWrites) {
      return this.initSupabaseSync(true);
    }
    return this.initSupabaseSync(false);
  }

  public async syncNow(): Promise<boolean> {
    return this.initSupabaseSync(true);
  }

  public disconnectSupabase(): void {
    if (this.realtimeChannel && this.realtimeClientRef) {
      try {
        void this.realtimeClientRef.removeChannel(this.realtimeChannel);
      } catch {
        // Ignore cleanup errors
      }
    }
    this.realtimeChannel = null;
    this.realtimeClientRef = null;
    clearSupabaseCredentials();
    const creds = getSupabaseCredentials();
    this.syncStatus = {
      configured: creds.isConfigured,
      source: creds.source,
      tableReady: false,
      syncing: false,
      lastSyncedAt: undefined,
      error: undefined,
    };
    if (creds.isConfigured) {
      void this.initSupabaseSync(false);
    }
    this.notify();
  }

  private syncUpsert(collection: CrmCollection, items: unknown[], quiet = false): void {
    const client = getSupabaseClient();
    if (!client || items.length === 0) return;

    const nowIso = new Date().toISOString();
    const rows = items
      .map((item) => {
        const rec = item as { id?: string; updated_at?: string; created_at?: string };
        if (!rec?.id) return null;
        return {
          collection,
          id: rec.id,
          payload: item,
          updated_at: rec.updated_at || rec.created_at || nowIso,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length === 0) return;

    this.pendingWrites += 1;
    void (async () => {
      try {
        const { error } = await this.upsertRowsChunked(client, rows);
        if (error) {
          this.hasUnsyncedWrites = true;
          const parsed = this.formatSupabaseError(error);
          this.syncStatus = {
            ...this.syncStatus,
            configured: true,
            tableReady: parsed.tableReady,
            error: parsed.message,
          };
          this.notify();
        } else {
          this.syncStatus = {
            ...this.syncStatus,
            configured: true,
            tableReady: true,
            lastSyncedAt: new Date().toISOString(),
            error: undefined,
          };
          if (!quiet) {
            this.notify();
          }
        }
      } catch (err) {
        this.hasUnsyncedWrites = true;
        const message = err instanceof Error ? err.message : 'Failed to save to Supabase';
        this.syncStatus = {
          ...this.syncStatus,
          configured: true,
          error: message,
        };
        this.notify();
      } finally {
        this.pendingWrites = Math.max(0, this.pendingWrites - 1);
      }
    })();
  }

  private syncDelete(collection: CrmCollection, ids: string[]): void {
    const client = getSupabaseClient();
    if (!client || ids.length === 0) return;

    this.pendingWrites += 1;
    void (async () => {
      try {
        const { error } = await client
          .from('crm_records')
          .delete()
          .eq('collection', collection)
          .in('id', ids);

        if (error) {
          const parsed = this.formatSupabaseError(error);
          this.syncStatus = {
            ...this.syncStatus,
            configured: true,
            tableReady: parsed.tableReady,
            error: parsed.message,
          };
          this.notify();
        } else {
          this.syncStatus = {
            ...this.syncStatus,
            configured: true,
            tableReady: true,
            lastSyncedAt: new Date().toISOString(),
            error: undefined,
          };
          this.notify();
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete from Supabase';
        this.syncStatus = {
          ...this.syncStatus,
          configured: true,
          error: message,
        };
        this.notify();
      } finally {
        this.pendingWrites = Math.max(0, this.pendingWrites - 1);
      }
    })();
  }

  // --- CURRENT AUTH / ACTIVE USER ---
  public getCurrentUserId(): string {
    return getStored(KEYS.CURRENT_USER_ID, INITIAL_PROFILES[0].id);
  }

  public setCurrentUserId(userId: string): void {
    setStored(KEYS.CURRENT_USER_ID, userId);
    this.logAudit({
      action: 'USER_SWITCHED_SESSION',
      resource_type: 'AUTH',
      resource_id: userId,
      metadata: { new_user_id: userId },
    });
    this.notify();
  }

  public getCurrentUser(): UserProfile {
    const profiles = this.getProfiles();
    const currentId = this.getCurrentUserId();
    const found = profiles.find((p) => p.id === currentId);
    return found || profiles[0] || INITIAL_PROFILES[0];
  }

  // --- PROFILES & STAFF ---
  public getProfiles(): UserProfile[] {
    const profiles = getStored<UserProfile[]>(KEYS.PROFILES, INITIAL_PROFILES);
    const hasViewer = profiles.some((p) => p.role === 'viewer' || p.id === 'usr-viewer-01');
    if (!hasViewer) {
      const viewerSeed = INITIAL_PROFILES.find((p) => p.role === 'viewer');
      if (viewerSeed) {
        const updated = [...profiles, viewerSeed];
        setStored(KEYS.PROFILES, updated);
        return updated;
      }
    }
    return profiles;
  }

  public getProfileById(id: string): UserProfile | undefined {
    return this.getProfiles().find((p) => p.id === id);
  }

  public createProfile(profile: Omit<UserProfile, 'id' | 'created_at'>): UserProfile {
    const profiles = this.getProfiles();
    const newProfile: UserProfile = {
      ...profile,
      id: `usr-${Date.now().toString(36)}`,
      created_at: new Date().toISOString(),
    };
    profiles.push(newProfile);
    setStored(KEYS.PROFILES, profiles);
    this.syncUpsert('profiles', [newProfile]);

    this.logAudit({
      action: 'STAFF_ACCOUNT_CREATED',
      resource_type: 'USER',
      resource_id: newProfile.id,
      metadata: { email: newProfile.email, role: newProfile.role },
    });

    this.notify();
    return newProfile;
  }

  public updateProfile(id: string, updates: Partial<UserProfile>): UserProfile | null {
    const profiles = this.getProfiles();
    const index = profiles.findIndex((p) => p.id === id);
    if (index === -1) return null;

    profiles[index] = {
      ...profiles[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.PROFILES, profiles);
    this.syncUpsert('profiles', [profiles[index]]);

    this.logAudit({
      action: 'STAFF_ACCOUNT_UPDATED',
      resource_type: 'USER',
      resource_id: id,
      metadata: updates,
    });

    this.notify();
    return profiles[index];
  }

  public deleteProfile(id: string): boolean {
    const profiles = this.getProfiles();
    const target = profiles.find((p) => p.id === id);
    if (!target) return false;

    // Prevent deleting the primary master admin
    if (target.role === 'master_admin') {
      return false;
    }

    setStored(KEYS.PROFILES, profiles.filter((p) => p.id !== id));
    this.syncDelete('profiles', [id]);

    this.logAudit({
      action: 'STAFF_ACCOUNT_DELETED',
      resource_type: 'USER',
      resource_id: id,
      metadata: { full_name: target.full_name, email: target.email, role: target.role },
    });

    this.notify();
    return true;
  }

  // --- CLIENTS ---
  public getClients(): ClientRecord[] {
    return getStored<ClientRecord[]>(KEYS.CLIENTS, INITIAL_CLIENTS);
  }

  public getClientById(id: string): ClientRecord | undefined {
    return this.getClients().find((c) => c.id === id);
  }

  public createClient(client: Omit<ClientRecord, 'id' | 'client_ref' | 'created_at' | 'updated_at'>): ClientRecord {
    const clients = this.getClients();
    const currentUser = this.getCurrentUser();
    const refNum = 1000 + clients.length + 1;
    const newClient: ClientRecord = {
      ...client,
      id: `clt-${Date.now().toString(36)}`,
      client_ref: `CLT-2026-${refNum}`,
      created_by: currentUser.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    clients.unshift(newClient);
    setStored(KEYS.CLIENTS, clients);
    this.syncUpsert('clients', [newClient]);

    this.logAudit({
      action: 'CLIENT_CREATED',
      resource_type: 'CLIENT',
      resource_id: newClient.id,
      metadata: { name: newClient.full_name, client_ref: newClient.client_ref },
    });

    this.notify();
    return newClient;
  }

  public updateClient(id: string, updates: Partial<ClientRecord>): ClientRecord | null {
    const clients = this.getClients();
    const index = clients.findIndex((c) => c.id === id);
    if (index === -1) return null;

    clients[index] = {
      ...clients[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.CLIENTS, clients);
    this.syncUpsert('clients', [clients[index]]);

    this.logAudit({
      action: 'CLIENT_UPDATED',
      resource_type: 'CLIENT',
      resource_id: id,
      metadata: updates,
    });

    this.notify();
    return clients[index];
  }

  public deleteClient(id: string): boolean {
    const clients = this.getClients();
    const target = clients.find((c) => c.id === id);
    if (!target) return false;

    setStored(KEYS.CLIENTS, clients.filter((c) => c.id !== id));

    const allApps = this.getApplications();
    const clientAppIds = new Set(allApps.filter((a) => a.client_id === id).map((a) => a.id));
    const allTimeline = this.getTimeline();
    const removedTimelineIds = allTimeline.filter((t) => clientAppIds.has(t.application_id)).map((t) => t.id);
    const allDocs = this.getDocuments();
    const removedDocIds = allDocs.filter((d) => d.client_id === id).map((d) => d.id);
    const allTasks = this.getTasks();
    const removedTaskIds = allTasks.filter((t) => t.client_id === id).map((t) => t.id);
    const allApts = this.getAppointments();
    const removedAptIds = allApts.filter((a) => a.client_id === id).map((a) => a.id);
    const allInvs = this.getInvoices();
    const removedInvIds = allInvs.filter((i) => i.client_id === id).map((i) => i.id);
    const allPays = this.getPayments();
    const removedPayIds = allPays.filter((p) => p.client_id === id).map((p) => p.id);

    setStored(KEYS.APPLICATIONS, allApps.filter((a) => a.client_id !== id));
    setStored(KEYS.TIMELINE, allTimeline.filter((t) => !clientAppIds.has(t.application_id)));
    setStored(KEYS.DOCUMENTS, allDocs.filter((d) => d.client_id !== id));
    setStored(KEYS.TASKS, allTasks.filter((t) => t.client_id !== id));
    setStored(KEYS.APPOINTMENTS, allApts.filter((a) => a.client_id !== id));
    setStored(KEYS.INVOICES, allInvs.filter((i) => i.client_id !== id));
    setStored(KEYS.PAYMENTS, allPays.filter((p) => p.client_id !== id));

    this.syncDelete('clients', [id]);
    this.syncDelete('applications', Array.from(clientAppIds));
    this.syncDelete('timeline', removedTimelineIds);
    this.syncDelete('documents', removedDocIds);
    this.syncDelete('tasks', removedTaskIds);
    this.syncDelete('appointments', removedAptIds);
    this.syncDelete('invoices', removedInvIds);
    this.syncDelete('payments', removedPayIds);

    this.logAudit({
      action: 'CLIENT_DELETED',
      resource_type: 'CLIENT',
      resource_id: id,
      metadata: { name: target.full_name, client_ref: target.client_ref },
    });

    this.notify();
    return true;
  }

  public mergeClients(primaryId: string, duplicateId: string): boolean {
    const clients = this.getClients();
    const primary = clients.find((c) => c.id === primaryId);
    const duplicate = clients.find((c) => c.id === duplicateId);
    if (!primary || !duplicate) return false;

    const apps = this.getApplications().map((a) => (a.client_id === duplicateId ? { ...a, client_id: primaryId } : a));
    setStored(KEYS.APPLICATIONS, apps);
    this.syncUpsert('applications', apps.filter((a) => a.client_id === primaryId));

    const docs = this.getDocuments().map((d) => (d.client_id === duplicateId ? { ...d, client_id: primaryId } : d));
    setStored(KEYS.DOCUMENTS, docs);
    this.syncUpsert('documents', docs.filter((d) => d.client_id === primaryId));

    const tasks = this.getTasks().map((t) => (t.client_id === duplicateId ? { ...t, client_id: primaryId } : t));
    setStored(KEYS.TASKS, tasks);
    this.syncUpsert('tasks', tasks.filter((t) => t.client_id === primaryId));

    const invs = this.getInvoices().map((i) => (i.client_id === duplicateId ? { ...i, client_id: primaryId } : i));
    setStored(KEYS.INVOICES, invs);
    this.syncUpsert('invoices', invs.filter((i) => i.client_id === primaryId));

    const updatedClients = clients.filter((c) => c.id !== duplicateId);
    setStored(KEYS.CLIENTS, updatedClients);
    this.syncDelete('clients', [duplicateId]);

    this.logAudit({
      action: 'CLIENT_DUPLICATE_MERGED',
      resource_type: 'CLIENT',
      resource_id: primaryId,
      metadata: { merged_from: duplicateId, duplicate_ref: duplicate.client_ref },
    });

    this.notify();
    return true;
  }

  // --- APPLICATIONS ---
  public getApplications(): ApplicationRecord[] {
    return getStored<ApplicationRecord[]>(KEYS.APPLICATIONS, INITIAL_APPLICATIONS);
  }

  public getApplicationById(id: string): ApplicationRecord | undefined {
    return this.getApplications().find((a) => a.id === id);
  }

  public createApplication(app: Omit<ApplicationRecord, 'id' | 'application_ref' | 'created_at' | 'updated_at'>): ApplicationRecord {
    const applications = this.getApplications();
    const currentUser = this.getCurrentUser();
    const countryPrefix = app.destination_country.slice(0, 2).toUpperCase();
    const refNum = 100 + applications.length + 1;

    const newApp: ApplicationRecord = {
      ...app,
      id: `app-${Date.now().toString(36)}`,
      application_ref: `APP-${countryPrefix}-2026-${refNum}`,
      created_by: currentUser.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    applications.unshift(newApp);
    setStored(KEYS.APPLICATIONS, applications);
    this.syncUpsert('applications', [newApp]);

    // Initial timeline record
    this.addTimelineEvent({
      application_id: newApp.id,
      from_stage: null,
      to_stage: newApp.current_stage,
      note: 'Application case initiated.',
    });

    this.logAudit({
      action: 'APPLICATION_CREATED',
      resource_type: 'APPLICATION',
      resource_id: newApp.id,
      metadata: { ref: newApp.application_ref, country: newApp.destination_country },
    });

    this.notify();
    return newApp;
  }

  public updateApplicationStage(id: string, newStage: CaseStage, note?: string): ApplicationRecord | null {
    const applications = this.getApplications();
    const index = applications.findIndex((a) => a.id === id);
    if (index === -1) return null;

    const prevStage = applications[index].current_stage;
    applications[index] = {
      ...applications[index],
      current_stage: newStage,
      decision_outcome:
        newStage === 'Approved'
          ? 'Approved'
          : newStage === 'Refused'
          ? 'Refused'
          : newStage === 'Withdrawn'
          ? 'Withdrawn'
          : newStage === 'Closed'
          ? 'Closed'
          : applications[index].decision_outcome,
      decision_date: ['Approved', 'Refused'].includes(newStage) ? new Date().toISOString().split('T')[0] : applications[index].decision_date,
      submission_date: newStage === 'Submitted' && !applications[index].submission_date ? new Date().toISOString().split('T')[0] : applications[index].submission_date,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.APPLICATIONS, applications);
    this.syncUpsert('applications', [applications[index]]);

    // Add timeline event
    this.addTimelineEvent({
      application_id: id,
      from_stage: prevStage,
      to_stage: newStage,
      note: note || `Stage updated from ${prevStage} to ${newStage}`,
    });

    this.logAudit({
      action: 'APPLICATION_STAGE_CHANGED',
      resource_type: 'APPLICATION',
      resource_id: id,
      metadata: { from_stage: prevStage, to_stage: newStage, ref: applications[index].application_ref },
    });

    this.notify();
    return applications[index];
  }

  public updateApplication(id: string, updates: Partial<ApplicationRecord>): ApplicationRecord | null {
    const applications = this.getApplications();
    const index = applications.findIndex((a) => a.id === id);
    if (index === -1) return null;

    applications[index] = {
      ...applications[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.APPLICATIONS, applications);
    this.syncUpsert('applications', [applications[index]]);

    this.logAudit({
      action: 'APPLICATION_UPDATED',
      resource_type: 'APPLICATION',
      resource_id: id,
      metadata: updates,
    });

    this.notify();
    return applications[index];
  }

  public deleteApplication(id: string): boolean {
    const applications = this.getApplications();
    const target = applications.find((a) => a.id === id);
    if (!target) return false;

    const allTimeline = this.getTimeline();
    const removedTimelineIds = allTimeline.filter((t) => t.application_id === id).map((t) => t.id);

    const updatedTasks = this.getTasks().map((t) =>
      t.application_id === id ? { ...t, application_id: undefined } : t
    );
    const affectedTasks = updatedTasks.filter((t) => !t.application_id);

    const updatedDocs = this.getDocuments().map((d) =>
      d.application_id === id ? { ...d, application_id: undefined } : d
    );
    const affectedDocs = updatedDocs.filter((d) => !d.application_id);

    const updatedInvs = this.getInvoices().map((i) =>
      i.application_id === id ? { ...i, application_id: undefined } : i
    );
    const affectedInvs = updatedInvs.filter((i) => !i.application_id);

    setStored(KEYS.APPLICATIONS, applications.filter((a) => a.id !== id));
    setStored(KEYS.TIMELINE, allTimeline.filter((t) => t.application_id !== id));
    setStored(KEYS.TASKS, updatedTasks);
    setStored(KEYS.DOCUMENTS, updatedDocs);
    setStored(KEYS.INVOICES, updatedInvs);

    this.syncDelete('applications', [id]);
    this.syncDelete('timeline', removedTimelineIds);
    this.syncUpsert('tasks', affectedTasks);
    this.syncUpsert('documents', affectedDocs);
    this.syncUpsert('invoices', affectedInvs);

    this.logAudit({
      action: 'APPLICATION_DELETED',
      resource_type: 'APPLICATION',
      resource_id: id,
      metadata: { ref: target.application_ref, country: target.destination_country },
    });

    this.notify();
    return true;
  }

  // --- TIMELINE ---
  public getTimeline(applicationId?: string): TimelineEvent[] {
    const list = getStored<TimelineEvent[]>(KEYS.TIMELINE, INITIAL_TIMELINE);
    if (!applicationId) return list;
    return list.filter((t) => t.application_id === applicationId).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public addTimelineEvent(event: Omit<TimelineEvent, 'id' | 'created_at' | 'changed_by' | 'changer_name'>): TimelineEvent {
    const list = getStored<TimelineEvent[]>(KEYS.TIMELINE, INITIAL_TIMELINE);
    const currentUser = this.getCurrentUser();
    const newEvent: TimelineEvent = {
      ...event,
      id: `tml-${Date.now().toString(36)}`,
      changed_by: currentUser.id,
      changer_name: currentUser.full_name,
      created_at: new Date().toISOString(),
    };
    list.unshift(newEvent);
    setStored(KEYS.TIMELINE, list);
    this.syncUpsert('timeline', [newEvent], true);
    return newEvent;
  }

  // --- DOCUMENTS ---
  public getDocuments(): DocumentRecord[] {
    return getStored<DocumentRecord[]>(KEYS.DOCUMENTS, INITIAL_DOCUMENTS);
  }

  public createDocument(doc: Omit<DocumentRecord, 'id' | 'created_at' | 'uploaded_by'>): DocumentRecord {
    const docs = this.getDocuments();
    const currentUser = this.getCurrentUser();
    const newDoc: DocumentRecord = {
      ...doc,
      id: `doc-${Date.now().toString(36)}`,
      uploaded_by: currentUser.id,
      created_at: new Date().toISOString(),
    };
    docs.unshift(newDoc);
    setStored(KEYS.DOCUMENTS, docs);
    this.syncUpsert('documents', [newDoc]);

    this.logAudit({
      action: 'DOCUMENT_UPLOADED',
      resource_type: 'DOCUMENT',
      resource_id: newDoc.id,
      metadata: { name: newDoc.name, category: newDoc.category, client_id: newDoc.client_id },
    });

    this.notify();
    return newDoc;
  }

  public updateDocumentStatus(id: string, status: DocumentRecord['status'], rejectionReason?: string): DocumentRecord | null {
    const docs = this.getDocuments();
    const index = docs.findIndex((d) => d.id === id);
    if (index === -1) return null;

    const currentUser = this.getCurrentUser();
    docs[index] = {
      ...docs[index],
      status,
      rejection_reason: rejectionReason,
      reviewed_by: currentUser.id,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.DOCUMENTS, docs);
    this.syncUpsert('documents', [docs[index]]);

    this.logAudit({
      action: 'DOCUMENT_STATUS_CHANGED',
      resource_type: 'DOCUMENT',
      resource_id: id,
      metadata: { status, name: docs[index].name },
    });

    this.notify();
    return docs[index];
  }

  public deleteDocument(id: string): boolean {
    const docs = this.getDocuments();
    const target = docs.find((d) => d.id === id);
    if (!target) return false;

    setStored(KEYS.DOCUMENTS, docs.filter((d) => d.id !== id));
    this.syncDelete('documents', [id]);

    this.logAudit({
      action: 'DOCUMENT_DELETED',
      resource_type: 'DOCUMENT',
      resource_id: id,
      metadata: { name: target.name },
    });

    this.notify();
    return true;
  }

  // --- TASKS ---
  public getTasks(): TaskRecord[] {
    return getStored<TaskRecord[]>(KEYS.TASKS, INITIAL_TASKS);
  }

  public createTask(task: Omit<TaskRecord, 'id' | 'created_at' | 'updated_at' | 'created_by'>): TaskRecord {
    const tasks = this.getTasks();
    const currentUser = this.getCurrentUser();
    const newTask: TaskRecord = {
      ...task,
      id: `tsk-${Date.now().toString(36)}`,
      created_by: currentUser.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    tasks.unshift(newTask);
    setStored(KEYS.TASKS, tasks);
    this.syncUpsert('tasks', [newTask]);

    this.logAudit({
      action: 'TASK_CREATED',
      resource_type: 'TASK',
      resource_id: newTask.id,
      metadata: { title: newTask.title, due_date: newTask.due_date, assigned_to: newTask.assigned_to },
    });

    this.notify();
    return newTask;
  }

  public updateTaskStatus(id: string, status: TaskRecord['status'], outcomeNotes?: string): TaskRecord | null {
    const tasks = this.getTasks();
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return null;

    tasks[index] = {
      ...tasks[index],
      status,
      outcome_notes: outcomeNotes || tasks[index].outcome_notes,
      completed_at: status === 'Completed' ? new Date().toISOString() : undefined,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.TASKS, tasks);
    this.syncUpsert('tasks', [tasks[index]]);

    this.logAudit({
      action: 'TASK_STATUS_UPDATED',
      resource_type: 'TASK',
      resource_id: id,
      metadata: { status, title: tasks[index].title },
    });

    this.notify();
    return tasks[index];
  }

  public updateTask(id: string, updates: Partial<TaskRecord>): TaskRecord | null {
    const tasks = this.getTasks();
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return null;

    const nextStatus = updates.status ?? tasks[index].status;
    tasks[index] = {
      ...tasks[index],
      ...updates,
      completed_at:
        nextStatus === 'Completed'
          ? tasks[index].completed_at || new Date().toISOString()
          : undefined,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.TASKS, tasks);
    this.syncUpsert('tasks', [tasks[index]]);

    this.logAudit({
      action: 'TASK_UPDATED',
      resource_type: 'TASK',
      resource_id: id,
      metadata: { title: tasks[index].title, status: tasks[index].status },
    });

    this.notify();
    return tasks[index];
  }

  public deleteTask(id: string): boolean {
    const tasks = this.getTasks();
    const target = tasks.find((t) => t.id === id);
    if (!target) return false;

    setStored(KEYS.TASKS, tasks.filter((t) => t.id !== id));
    this.syncDelete('tasks', [id]);

    this.logAudit({
      action: 'TASK_DELETED',
      resource_type: 'TASK',
      resource_id: id,
      metadata: { title: target.title },
    });

    this.notify();
    return true;
  }

  public dismissTaskReminder(id: string): boolean {
    const tasks = this.getTasks();
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return false;

    tasks[index] = { ...tasks[index], reminder_dismissed: true };
    setStored(KEYS.TASKS, tasks);
    this.syncUpsert('tasks', [tasks[index]]);
    this.notify();
    return true;
  }

  public authenticate(email: string, password?: string): UserProfile | null {
    const profiles = this.getProfiles();
    const found = profiles.find((p) => p.email.toLowerCase() === email.toLowerCase().trim() && p.is_active);
    if (!found) return null;
    if (found.password && password && found.password !== password.trim()) {
      return null;
    }
    return found;
  }

  // --- APPOINTMENTS ---
  public getAppointments(): AppointmentRecord[] {
    return getStored<AppointmentRecord[]>(KEYS.APPOINTMENTS, INITIAL_APPOINTMENTS);
  }

  public createAppointment(apt: Omit<AppointmentRecord, 'id' | 'created_at'>): AppointmentRecord {
    const apts = this.getAppointments();
    const newApt: AppointmentRecord = {
      ...apt,
      id: `apt-${Date.now().toString(36)}`,
      created_at: new Date().toISOString(),
    };
    apts.unshift(newApt);
    setStored(KEYS.APPOINTMENTS, apts);
    this.syncUpsert('appointments', [newApt]);

    this.logAudit({
      action: 'APPOINTMENT_SCHEDULED',
      resource_type: 'APPOINTMENT',
      resource_id: newApt.id,
      metadata: { title: newApt.title, scheduled_at: newApt.scheduled_at },
    });

    this.notify();
    return newApt;
  }

  public updateAppointment(id: string, updates: Partial<AppointmentRecord>): AppointmentRecord | null {
    const apts = this.getAppointments();
    const index = apts.findIndex((a) => a.id === id);
    if (index === -1) return null;

    apts[index] = {
      ...apts[index],
      ...updates,
    };
    setStored(KEYS.APPOINTMENTS, apts);
    this.syncUpsert('appointments', [apts[index]]);
    this.notify();
    return apts[index];
  }

  public deleteAppointment(id: string): boolean {
    const apts = this.getAppointments();
    const target = apts.find((a) => a.id === id);
    if (!target) return false;

    setStored(KEYS.APPOINTMENTS, apts.filter((a) => a.id !== id));
    this.syncDelete('appointments', [id]);

    this.logAudit({
      action: 'APPOINTMENT_DELETED',
      resource_type: 'APPOINTMENT',
      resource_id: id,
      metadata: { title: target.title },
    });

    this.notify();
    return true;
  }

  // --- INVOICES & PAYMENTS ---
  public getInvoices(): InvoiceRecord[] {
    return getStored<InvoiceRecord[]>(KEYS.INVOICES, INITIAL_INVOICES);
  }

  public getPayments(): PaymentRecord[] {
    return getStored<PaymentRecord[]>(KEYS.PAYMENTS, INITIAL_PAYMENTS);
  }

  public createInvoice(invoice: Omit<InvoiceRecord, 'id' | 'invoice_ref' | 'paid_amount' | 'created_at' | 'updated_at' | 'created_by'>): InvoiceRecord {
    const invoices = this.getInvoices();
    const currentUser = this.getCurrentUser();
    const refNum = 100 + invoices.length + 1;
    const newInvoice: InvoiceRecord = {
      ...invoice,
      id: `inv-${Date.now().toString(36)}`,
      invoice_ref: `INV-2026-${refNum}`,
      paid_amount: 0,
      created_by: currentUser.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    invoices.unshift(newInvoice);
    setStored(KEYS.INVOICES, invoices);
    this.syncUpsert('invoices', [newInvoice]);

    this.logAudit({
      action: 'INVOICE_GENERATED',
      resource_type: 'INVOICE',
      resource_id: newInvoice.id,
      metadata: { invoice_ref: newInvoice.invoice_ref, amount: newInvoice.total_amount },
    });

    this.notify();
    return newInvoice;
  }

  public recordPayment(payment: Omit<PaymentRecord, 'id' | 'created_at' | 'recorded_by'>): PaymentRecord {
    const payments = this.getPayments();
    const invoices = this.getInvoices();
    const currentUser = this.getCurrentUser();

    const newPayment: PaymentRecord = {
      ...payment,
      id: `pay-${Date.now().toString(36)}`,
      recorded_by: currentUser.id,
      created_at: new Date().toISOString(),
    };
    payments.unshift(newPayment);
    setStored(KEYS.PAYMENTS, payments);
    this.syncUpsert('payments', [newPayment]);

    // Update corresponding invoice
    const invIndex = invoices.findIndex((i) => i.id === payment.invoice_id);
    if (invIndex !== -1) {
      const inv = invoices[invIndex];
      const newPaid = Number(inv.paid_amount) + Number(payment.amount);
      const newStatus = newPaid >= inv.total_amount ? 'Paid' : newPaid > 0 ? 'Partial' : 'Pending';

      invoices[invIndex] = {
        ...inv,
        paid_amount: newPaid,
        status: newStatus,
        updated_at: new Date().toISOString(),
      };
      setStored(KEYS.INVOICES, invoices);
      this.syncUpsert('invoices', [invoices[invIndex]]);

      // Also update linked application payment status if exists
      if (inv.application_id) {
        this.updateApplication(inv.application_id, {
          payment_status: newStatus,
        });
      }
    }

    this.logAudit({
      action: 'PAYMENT_RECORDED',
      resource_type: 'PAYMENT',
      resource_id: newPayment.id,
      metadata: { invoice_id: payment.invoice_id, amount: payment.amount, method: payment.payment_method },
    });

    this.notify();
    return newPayment;
  }

  public deleteInvoice(id: string): boolean {
    const invoices = this.getInvoices();
    const target = invoices.find((i) => i.id === id);
    if (!target) return false;

    const allPayments = this.getPayments();
    const removedPaymentIds = allPayments.filter((p) => p.invoice_id === id).map((p) => p.id);

    setStored(KEYS.INVOICES, invoices.filter((i) => i.id !== id));
    setStored(KEYS.PAYMENTS, allPayments.filter((p) => p.invoice_id !== id));

    this.syncDelete('invoices', [id]);
    this.syncDelete('payments', removedPaymentIds);

    if (target.application_id) {
      this.updateApplication(target.application_id, { payment_status: 'Pending' });
    }

    this.logAudit({
      action: 'INVOICE_DELETED',
      resource_type: 'INVOICE',
      resource_id: id,
      metadata: { invoice_ref: target.invoice_ref, total_amount: target.total_amount },
    });

    this.notify();
    return true;
  }

  public deletePayment(id: string): boolean {
    const payments = this.getPayments();
    const target = payments.find((p) => p.id === id);
    if (!target) return false;

    const remainingPayments = payments.filter((p) => p.id !== id);
    setStored(KEYS.PAYMENTS, remainingPayments);
    this.syncDelete('payments', [id]);

    // Recalculate parent invoice paid_amount & status
    const invoices = this.getInvoices();
    const invIndex = invoices.findIndex((i) => i.id === target.invoice_id);
    if (invIndex !== -1) {
      const inv = invoices[invIndex];
      const recalculatedPaid = remainingPayments
        .filter((p) => p.invoice_id === inv.id)
        .reduce((sum, p) => sum + Number(p.amount), 0);
      const newStatus =
        recalculatedPaid >= inv.total_amount
          ? 'Paid'
          : recalculatedPaid > 0
          ? 'Partial'
          : 'Pending';

      invoices[invIndex] = {
        ...inv,
        paid_amount: recalculatedPaid,
        status: newStatus,
        updated_at: new Date().toISOString(),
      };
      setStored(KEYS.INVOICES, invoices);
      this.syncUpsert('invoices', [invoices[invIndex]]);

      if (inv.application_id) {
        this.updateApplication(inv.application_id, { payment_status: newStatus });
      }
    }

    this.logAudit({
      action: 'PAYMENT_DELETED',
      resource_type: 'PAYMENT',
      resource_id: id,
      metadata: { invoice_id: target.invoice_id, amount: target.amount },
    });

    this.notify();
    return true;
  }

  // --- AUDIT LOGS ---
  public getAuditLogs(): AuditLogRecord[] {
    return getStored<AuditLogRecord[]>(KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS);
  }

  public logAudit(entry: {
    action: string;
    resource_type: string;
    resource_id?: string;
    metadata?: Record<string, unknown>;
  }): void {
    const logs = this.getAuditLogs();
    const currentUser = this.getCurrentUser();
    const newLog: AuditLogRecord = {
      id: `adt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      actor_id: currentUser?.id,
      actor_name: currentUser?.full_name || 'System Operator',
      actor_email: currentUser?.email || 'system@visaportal.com',
      action: entry.action,
      resource_type: entry.resource_type,
      resource_id: entry.resource_id,
      metadata: entry.metadata,
      ip_address: 'Web Session (Authenticated)',
      created_at: new Date().toISOString(),
    };
    logs.unshift(newLog);
    if (logs.length > 500) {
      const trimmed = logs.slice(500).map((l) => l.id);
      this.syncDelete('audit_logs', trimmed);
      logs.length = 500;
    }
    setStored(KEYS.AUDIT_LOGS, logs);
    this.syncUpsert('audit_logs', [newLog], true);
  }

  // --- NOTIFICATIONS ---
  public getNotifications(userId?: string): NotificationRecord[] {
    const list = getStored<NotificationRecord[]>(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const targetUser = userId || this.getCurrentUserId();
    return list.filter((n) => n.user_id === targetUser || n.user_id === 'all');
  }

  public markNotificationAsRead(id: string): void {
    const list = getStored<NotificationRecord[]>(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const updated = list.map((n) => (n.id === id ? { ...n, is_read: true } : n));
    setStored(KEYS.NOTIFICATIONS, updated);
    const changed = updated.find((n) => n.id === id);
    if (changed) {
      this.syncUpsert('notifications', [changed]);
    }
    this.notify();
  }

  public markAllNotificationsAsRead(): void {
    const list = getStored<NotificationRecord[]>(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const currentId = this.getCurrentUserId();
    const changed: NotificationRecord[] = [];
    const updated = list.map((n) => {
      if ((n.user_id === currentId || n.user_id === 'all') && !n.is_read) {
        const next = { ...n, is_read: true };
        changed.push(next);
        return next;
      }
      return n;
    });
    setStored(KEYS.NOTIFICATIONS, updated);
    if (changed.length > 0) {
      this.syncUpsert('notifications', changed);
    }
    this.notify();
  }

  // --- SYSTEM SETTINGS ---
  public getSettings(): SystemSettings {
    return getStored<SystemSettings>(KEYS.SETTINGS, INITIAL_SYSTEM_SETTINGS);
  }

  public updateSettings(updates: Partial<SystemSettings>): SystemSettings {
    const current = this.getSettings();
    const updated = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.SETTINGS, updated);
    this.syncUpsert('settings', [updated]);

    this.logAudit({
      action: 'SYSTEM_SETTINGS_UPDATED',
      resource_type: 'SETTINGS',
      resource_id: 'primary',
      metadata: updates,
    });

    this.notify();
    return updated;
  }

  // --- REAL CALCULATED METRICS ---
  public getKpis() {
    const clients = this.getClients();
    const apps = this.getApplications();
    const tasks = this.getTasks();
    const profiles = this.getProfiles();
    const invoices = this.getInvoices();
    const payments = this.getPayments();

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    const totalClients = clients.length;
    const newLeads = clients.filter((c) => c.status === 'New Lead').length;
    const activeApplications = apps.filter((a) => !['Approved', 'Refused', 'Withdrawn', 'Closed'].includes(a.current_stage)).length;
    const applicationsSubmitted = apps.filter((a) => a.current_stage === 'Submitted').length;
    const approvedApplications = apps.filter((a) => a.current_stage === 'Approved').length;
    const refusedApplications = apps.filter((a) => a.current_stage === 'Refused').length;
    const casesAwaitingDocuments = apps.filter((a) => ['Documents Pending', 'Documents Under Review'].includes(a.current_stage)).length;

    const overdueFollowups = tasks.filter((t) => t.status !== 'Completed' && new Date(t.due_date) < now).length;
    const tasksDueToday = tasks.filter((t) => t.status !== 'Completed' && t.due_date.startsWith(todayStr)).length;

    const totalRecordedRevenue = payments.reduce((acc, p) => acc + Number(p.amount), 0);
    const totalInvoiced = invoices.reduce((acc, i) => acc + Number(i.total_amount), 0);
    const totalOutstandingPayments = Math.max(0, totalInvoiced - totalRecordedRevenue);

    const activeEmployees = profiles.filter((p) => p.is_active).length;

    return {
      totalClients,
      newLeads,
      activeApplications,
      applicationsSubmitted,
      approvedApplications,
      refusedApplications,
      casesAwaitingDocuments,
      overdueFollowups,
      tasksDueToday,
      totalOutstandingPayments,
      totalRecordedRevenue,
      activeEmployees,
    };
  }

  // --- PERFORMANCE TARGETS ---
  public getTargets(): PerformanceTargetRecord[] {
    return getStored<PerformanceTargetRecord[]>(KEYS.TARGETS, INITIAL_PERFORMANCE_TARGETS);
  }

  public createTarget(
    target: Omit<PerformanceTargetRecord, 'id' | 'created_at' | 'updated_at'>
  ): PerformanceTargetRecord {
    const targets = this.getTargets();
    const newTarget: PerformanceTargetRecord = {
      ...target,
      id: `tgt-${Date.now().toString(36)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    targets.unshift(newTarget);
    setStored(KEYS.TARGETS, targets);
    this.syncUpsert('targets', [newTarget]);

    this.logAudit({
      action: 'TARGET_CREATED',
      resource_type: 'TARGET',
      resource_id: newTarget.id,
      metadata: {
        title: newTarget.title,
        metric: newTarget.metric_type,
        target_value: newTarget.target_value,
      },
    });

    this.notify();
    return newTarget;
  }

  public updateTarget(
    id: string,
    updates: Partial<PerformanceTargetRecord>
  ): PerformanceTargetRecord | null {
    const targets = this.getTargets();
    const index = targets.findIndex((t) => t.id === id);
    if (index === -1) return null;

    targets[index] = {
      ...targets[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.TARGETS, targets);
    this.syncUpsert('targets', [targets[index]]);

    this.logAudit({
      action: 'TARGET_UPDATED',
      resource_type: 'TARGET',
      resource_id: id,
      metadata: { title: targets[index].title, target_value: targets[index].target_value },
    });

    this.notify();
    return targets[index];
  }

  public deleteTarget(id: string): boolean {
    const targets = this.getTargets();
    const target = targets.find((t) => t.id === id);
    if (!target) return false;

    setStored(
      KEYS.TARGETS,
      targets.filter((t) => t.id !== id)
    );
    this.syncDelete('targets', [id]);

    this.logAudit({
      action: 'TARGET_DELETED',
      resource_type: 'TARGET',
      resource_id: id,
      metadata: { title: target.title },
    });

    this.notify();
    return true;
  }

  public computeTargetProgress(target: PerformanceTargetRecord): {
    achieved: number;
    percentage: number;
    remaining: number;
    status: 'Achieved' | 'On Track' | 'At Risk';
  } {
    let achieved = Number(target.achieved_value || 0);

    if (target.auto_track && target.metric_type !== 'Custom Metric') {
      const start = target.start_date || '1970-01-01';
      const end = target.end_date || '2999-12-31';
      const inRange = (isoOrDate?: string) => {
        if (!isoOrDate) return false;
        const d = isoOrDate.slice(0, 10);
        return d >= start && d <= end;
      };

      if (target.metric_type === 'Revenue Collected') {
        achieved = this.getPayments()
          .filter((p) => inRange(p.payment_date || p.created_at))
          .reduce((sum, p) => sum + Number(p.amount), 0);
      } else if (target.metric_type === 'Visas Approved') {
        achieved = this.getApplications().filter(
          (a) =>
            (a.decision_outcome === 'Approved' || a.current_stage === 'Approved') &&
            inRange(a.decision_date || a.updated_at)
        ).length;
      } else if (target.metric_type === 'Cases Submitted') {
        achieved = this.getApplications().filter(
          (a) =>
            ['Submitted', 'Awaiting Decision', 'Approved', 'Refused'].includes(a.current_stage) &&
            inRange(a.submission_date || a.updated_at)
        ).length;
      } else if (target.metric_type === 'New Clients Registered') {
        achieved = this.getClients().filter((c) => inRange(c.created_at)).length;
      } else if (target.metric_type === 'Consultations Completed') {
        achieved = this.getAppointments().filter(
          (apt) => apt.status === 'Completed' && inRange(apt.scheduled_at)
        ).length;
      }
    }

    const goal = Math.max(1, Number(target.target_value || 1));
    const percentage = Math.min(999, Math.round((achieved / goal) * 100));
    const remaining = Math.max(0, Number(target.target_value || 0) - achieved);

    let status: 'Achieved' | 'On Track' | 'At Risk' = 'On Track';
    if (achieved >= target.target_value) {
      status = 'Achieved';
    } else if (percentage < 50) {
      status = 'At Risk';
    }

    return { achieved, percentage, remaining, status };
  }

  // --- DAILY INQUIRIES & CALLS (WITH CARE OF / REFERENCE) ---
  public getInquiries(): InquiryRecord[] {
    return getStored<InquiryRecord[]>(KEYS.INQUIRIES, INITIAL_INQUIRIES);
  }

  public createInquiry(
    inquiry: Omit<InquiryRecord, 'id' | 'inquiry_ref' | 'created_at' | 'updated_at'>
  ): InquiryRecord {
    const list = this.getInquiries();
    const refNum = 100 + list.length + 1;
    const newInquiry: InquiryRecord = {
      ...inquiry,
      id: `inq-${Date.now().toString(36)}`,
      inquiry_ref: `INQ-2026-${refNum}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    list.unshift(newInquiry);
    setStored(KEYS.INQUIRIES, list);
    this.syncUpsert('inquiries', [newInquiry]);

    this.logAudit({
      action: 'INQUIRY_LOGGED',
      resource_type: 'INQUIRY',
      resource_id: newInquiry.id,
      metadata: {
        ref: newInquiry.inquiry_ref,
        caller: newInquiry.caller_name,
        channel: newInquiry.channel,
        care_of_reference: newInquiry.care_of_reference || 'Direct',
      },
    });

    this.notify();
    return newInquiry;
  }

  public updateInquiry(id: string, updates: Partial<InquiryRecord>): InquiryRecord | null {
    const list = this.getInquiries();
    const index = list.findIndex((i) => i.id === id);
    if (index === -1) return null;

    list[index] = {
      ...list[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    setStored(KEYS.INQUIRIES, list);
    this.syncUpsert('inquiries', [list[index]]);

    this.logAudit({
      action: 'INQUIRY_UPDATED',
      resource_type: 'INQUIRY',
      resource_id: id,
      metadata: { ref: list[index].inquiry_ref, status: list[index].status },
    });

    this.notify();
    return list[index];
  }

  public deleteInquiry(id: string): boolean {
    const list = this.getInquiries();
    const target = list.find((i) => i.id === id);
    if (!target) return false;

    setStored(
      KEYS.INQUIRIES,
      list.filter((i) => i.id !== id)
    );
    this.syncDelete('inquiries', [id]);

    this.logAudit({
      action: 'INQUIRY_DELETED',
      resource_type: 'INQUIRY',
      resource_id: id,
      metadata: { ref: target.inquiry_ref, caller: target.caller_name },
    });

    this.notify();
    return true;
  }

  public convertInquiryToClient(inquiryId: string): ClientRecord | null {
    const inquiries = this.getInquiries();
    const inq = inquiries.find((i) => i.id === inquiryId);
    if (!inq) return null;

    if (inq.converted_client_id) {
      const existing = this.getClientById(inq.converted_client_id);
      if (existing) return existing;
    }

    const newClient = this.createClient({
      full_name: inq.caller_name,
      email: inq.email?.trim() || `${inq.caller_name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@inquiry.local`,
      phone: inq.phone,
      country_of_residence: 'Pakistan',
      city: inq.city || '',
      nationality: 'Pakistani',
      preferred_language: 'English',
      lead_source: inq.care_of_reference?.trim()
        ? `Care Of / Ref: ${inq.care_of_reference.trim()}`
        : inq.channel,
      care_of_reference: inq.care_of_reference?.trim() || undefined,
      priority: 'Normal',
      status: 'In Consultation',
      internal_remarks: `Converted from ${inq.inquiry_ref} (${inq.service_type} — ${inq.destination_interest}). ${inq.query_details}`,
    });

    this.updateInquiry(inquiryId, {
      status: 'Converted',
      converted_client_id: newClient.id,
    });

    return newClient;
  }

  // --- DAILY CEO EOD REPORTS ---
  public getDailyReports(): DailyEodReportRecord[] {
    return getStored<DailyEodReportRecord[]>(KEYS.DAILY_REPORTS, INITIAL_DAILY_REPORTS);
  }

  public getDailySummaryForDate(dateStr: string) {
    const targetDate = dateStr.slice(0, 10);
    const inquiries = this.getInquiries().filter(
      (i) => (i.inquiry_date || i.created_at).slice(0, 10) === targetDate
    );
    const referenceInquiries = inquiries.filter((i) => Boolean(i.care_of_reference?.trim()));

    const clients = this.getClients().filter((c) => c.created_at.slice(0, 10) === targetDate);
    const applications = this.getApplications().filter(
      (a) =>
        a.created_at.slice(0, 10) === targetDate ||
        a.updated_at.slice(0, 10) === targetDate ||
        a.submission_date === targetDate ||
        a.decision_date === targetDate
    );
    const submittedCases = this.getApplications().filter(
      (a) =>
        a.submission_date === targetDate ||
        (a.current_stage === 'Submitted' && a.updated_at.slice(0, 10) === targetDate)
    );
    const approvedCases = this.getApplications().filter(
      (a) =>
        (a.decision_outcome === 'Approved' || a.current_stage === 'Approved') &&
        (a.decision_date === targetDate || a.updated_at.slice(0, 10) === targetDate)
    );

    const allTasks = this.getTasks();
    const tasksCompleted = allTasks.filter(
      (t) =>
        t.status === 'Completed' &&
        (t.completed_at?.slice(0, 10) === targetDate || t.updated_at.slice(0, 10) === targetDate)
    );
    const tasksPending = allTasks.filter(
      (t) => t.status !== 'Completed' && t.due_date.slice(0, 10) <= targetDate
    );

    const appointments = this.getAppointments().filter(
      (apt) => apt.scheduled_at.slice(0, 10) === targetDate
    );

    const payments = this.getPayments().filter(
      (p) => (p.payment_date || p.created_at).slice(0, 10) === targetDate
    );
    const invoices = this.getInvoices().filter((inv) => inv.created_at.slice(0, 10) === targetDate);

    const revenueCollectedPkr = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const invoicedTodayPkr = invoices.reduce((sum, inv) => sum + Number(inv.total_amount), 0);

    return {
      date: targetDate,
      inquiries,
      referenceInquiries,
      clients,
      applications,
      submittedCases,
      approvedCases,
      tasksCompleted,
      tasksPending,
      appointments,
      payments,
      invoices,
      revenueCollectedPkr,
      invoicedTodayPkr,
    };
  }

  public saveDailyReport(
    report: Omit<DailyEodReportRecord, 'id' | 'report_ref' | 'created_at' | 'updated_at'> & { id?: string }
  ): DailyEodReportRecord {
    const reports = this.getDailyReports();
    const nowIso = new Date().toISOString();
    const existingIndex = report.id
      ? reports.findIndex((r) => r.id === report.id)
      : reports.findIndex((r) => r.report_date === report.report_date);

    if (existingIndex !== -1) {
      const updated: DailyEodReportRecord = {
        ...reports[existingIndex],
        ...report,
        id: reports[existingIndex].id,
        report_ref: reports[existingIndex].report_ref,
        submitted_at:
          report.ceo_submission_status === 'Submitted to CEO'
            ? reports[existingIndex].submitted_at || nowIso
            : reports[existingIndex].submitted_at,
        updated_at: nowIso,
      };
      reports[existingIndex] = updated;
      setStored(KEYS.DAILY_REPORTS, reports);
      this.syncUpsert('daily_reports', [updated]);

      this.logAudit({
        action:
          report.ceo_submission_status === 'Submitted to CEO'
            ? 'CEO_EOD_REPORT_SUBMITTED'
            : 'CEO_EOD_REPORT_SAVED',
        resource_type: 'REPORT',
        resource_id: updated.id,
        metadata: { date: updated.report_date, status: updated.ceo_submission_status },
      });

      this.notify();
      return updated;
    }

    const compactDate = report.report_date.replace(/-/g, '');
    const created: DailyEodReportRecord = {
      ...report,
      id: `eod-${Date.now().toString(36)}`,
      report_ref: `EOD-${compactDate}`,
      submitted_at: report.ceo_submission_status === 'Submitted to CEO' ? nowIso : undefined,
      created_at: nowIso,
      updated_at: nowIso,
    };
    reports.unshift(created);
    setStored(KEYS.DAILY_REPORTS, reports);
    this.syncUpsert('daily_reports', [created]);

    this.logAudit({
      action:
        report.ceo_submission_status === 'Submitted to CEO'
          ? 'CEO_EOD_REPORT_SUBMITTED'
          : 'CEO_EOD_REPORT_SAVED',
      resource_type: 'REPORT',
      resource_id: created.id,
      metadata: { date: created.report_date, status: created.ceo_submission_status },
    });

    this.notify();
    return created;
  }

  public deleteDailyReport(id: string): boolean {
    const reports = this.getDailyReports();
    const target = reports.find((r) => r.id === id);
    if (!target) return false;

    setStored(
      KEYS.DAILY_REPORTS,
      reports.filter((r) => r.id !== id)
    );
    this.syncDelete('daily_reports', [id]);

    this.logAudit({
      action: 'CEO_EOD_REPORT_DELETED',
      resource_type: 'REPORT',
      resource_id: id,
      metadata: { ref: target.report_ref, date: target.report_date },
    });

    this.notify();
    return true;
  }

  public resetToSeed(): void {
    setStored(KEYS.PROFILES, INITIAL_PROFILES);
    setStored(KEYS.CLIENTS, INITIAL_CLIENTS);
    setStored(KEYS.APPLICATIONS, INITIAL_APPLICATIONS);
    setStored(KEYS.TIMELINE, INITIAL_TIMELINE);
    setStored(KEYS.DOCUMENTS, INITIAL_DOCUMENTS);
    setStored(KEYS.TASKS, INITIAL_TASKS);
    setStored(KEYS.APPOINTMENTS, INITIAL_APPOINTMENTS);
    setStored(KEYS.INVOICES, INITIAL_INVOICES);
    setStored(KEYS.PAYMENTS, INITIAL_PAYMENTS);
    setStored(KEYS.TARGETS, INITIAL_PERFORMANCE_TARGETS);
    setStored(KEYS.INQUIRIES, INITIAL_INQUIRIES);
    setStored(KEYS.DAILY_REPORTS, INITIAL_DAILY_REPORTS);
    setStored(KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS);
    setStored(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    setStored(KEYS.SETTINGS, INITIAL_SYSTEM_SETTINGS);
    setStored(KEYS.CURRENT_USER_ID, INITIAL_PROFILES[0].id);

    const client = getSupabaseClient();
    if (client) {
      this.pendingWrites += 1;
      void (async () => {
        try {
          await client.from('crm_records').delete().in('collection', OPERATIONAL_COLLECTIONS);
          const seedRows = this.collectLocalRows(['profiles', 'settings']);
          await this.upsertRowsChunked(client, seedRows);
        } catch (err) {
          console.error('Failed to reset Supabase records:', err);
        } finally {
          this.pendingWrites = Math.max(0, this.pendingWrites - 1);
        }
      })();
    }

    this.notify();
  }
}

export const db = new DatabaseAdapter();
