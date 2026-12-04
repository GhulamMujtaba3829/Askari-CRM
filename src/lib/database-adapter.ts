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
import { getSupabaseClient } from './supabase';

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

class DatabaseAdapter {
  private listeners: Array<() => void> = [];

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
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

    // Cascade delete all linked records for this client
    const clientAppIds = new Set(
      this.getApplications().filter((a) => a.client_id === id).map((a) => a.id)
    );
    setStored(KEYS.APPLICATIONS, this.getApplications().filter((a) => a.client_id !== id));
    setStored(KEYS.TIMELINE, this.getTimeline().filter((t) => !clientAppIds.has(t.application_id)));
    setStored(KEYS.DOCUMENTS, this.getDocuments().filter((d) => d.client_id !== id));
    setStored(KEYS.TASKS, this.getTasks().filter((t) => t.client_id !== id));
    setStored(KEYS.APPOINTMENTS, this.getAppointments().filter((a) => a.client_id !== id));
    setStored(KEYS.INVOICES, this.getInvoices().filter((i) => i.client_id !== id));
    setStored(KEYS.PAYMENTS, this.getPayments().filter((p) => p.client_id !== id));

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

    // Reassign applications, documents, tasks, appointments, invoices to primary
    const apps = this.getApplications().map((a) => (a.client_id === duplicateId ? { ...a, client_id: primaryId } : a));
    setStored(KEYS.APPLICATIONS, apps);

    const docs = this.getDocuments().map((d) => (d.client_id === duplicateId ? { ...d, client_id: primaryId } : d));
    setStored(KEYS.DOCUMENTS, docs);

    const tasks = this.getTasks().map((t) => (t.client_id === duplicateId ? { ...t, client_id: primaryId } : t));
    setStored(KEYS.TASKS, tasks);

    const invs = this.getInvoices().map((i) => (i.client_id === duplicateId ? { ...i, client_id: primaryId } : i));
    setStored(KEYS.INVOICES, invs);

    // Remove duplicate client
    const updatedClients = clients.filter((c) => c.id !== duplicateId);
    setStored(KEYS.CLIENTS, updatedClients);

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

    setStored(KEYS.APPLICATIONS, applications.filter((a) => a.id !== id));
    setStored(KEYS.TIMELINE, this.getTimeline().filter((t) => t.application_id !== id));
    setStored(
      KEYS.TASKS,
      this.getTasks().map((t) => (t.application_id === id ? { ...t, application_id: undefined } : t))
    );
    setStored(
      KEYS.DOCUMENTS,
      this.getDocuments().map((d) => (d.application_id === id ? { ...d, application_id: undefined } : d))
    );
    setStored(
      KEYS.INVOICES,
      this.getInvoices().map((i) => (i.application_id === id ? { ...i, application_id: undefined } : i))
    );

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
    this.notify();
    return apts[index];
  }

  public deleteAppointment(id: string): boolean {
    const apts = this.getAppointments();
    const target = apts.find((a) => a.id === id);
    if (!target) return false;

    setStored(KEYS.APPOINTMENTS, apts.filter((a) => a.id !== id));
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

    setStored(KEYS.INVOICES, invoices.filter((i) => i.id !== id));
    setStored(KEYS.PAYMENTS, this.getPayments().filter((p) => p.invoice_id !== id));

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
      id: `adt-${Date.now().toString(36)}`,
      actor_id: currentUser?.id,
      actor_name: currentUser?.full_name || 'System Operator',
      actor_email: currentUser?.email || 'system@visaportal.com',
      action: entry.action,
      resource_type: entry.resource_type,
      resource_id: entry.resource_id,
      metadata: entry.metadata,
      ip_address: '192.168.1.1 (Authenticated)',
      created_at: new Date().toISOString(),
    };
    logs.unshift(newLog);
    // Keep last 500 audit logs
    if (logs.length > 500) logs.pop();
    setStored(KEYS.AUDIT_LOGS, logs);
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
    this.notify();
  }

  public markAllNotificationsAsRead(): void {
    const list = getStored<NotificationRecord[]>(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const currentId = this.getCurrentUserId();
    const updated = list.map((n) => (n.user_id === currentId || n.user_id === 'all' ? { ...n, is_read: true } : n));
    setStored(KEYS.NOTIFICATIONS, updated);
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
    this.notify();
  }
}

export const db = new DatabaseAdapter();

