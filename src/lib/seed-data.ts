import {
  UserProfile,
  ClientRecord,
  ApplicationRecord,
  TaskRecord,
  AppointmentRecord,
  InvoiceRecord,
  PaymentRecord,
  DocumentRecord,
  AuditLogRecord,
  NotificationRecord,
  SystemSettings,
  TimelineEvent,
  PerformanceTargetRecord,
  InquiryRecord,
  DailyEodReportRecord,
} from '../types/crm';

export const INITIAL_SYSTEM_SETTINGS: SystemSettings = {
  id: 'primary',
  company_name: 'Askari Travels & Tours',
  contact_email: 'mujtabaqureshi3829@gmail.com',
  phone: '+92 300 1234567',
  address: 'Executive Tower, Financial District & Global Immigration Center',
  default_currency: 'PKR',
  configured_destinations: [
    'United Kingdom',
    'United States',
    'Canada',
    'Australia',
    'Germany',
    'France',
    'Italy',
    'United Arab Emirates',
    'Ireland',
    'New Zealand',
    'Schengen Area',
  ],
  configured_categories: [
    'Visit / Tourist',
    'Study / Student',
    'Business',
    'Work / Employment',
    'Family / Spouse',
    'Immigration / PR',
    'Golden Visa / Investor',
  ],
  is_bootstrap_completed: true,
  updated_at: '2026-12-03T09:00:00Z',
};

// Owner + Read-Only Dashboard & Report Viewer Accounts
export const INITIAL_PROFILES: UserProfile[] = [
  {
    id: 'usr-admin-01',
    email: 'mujtabaqureshi3829@gmail.com',
    full_name: 'Ghulam Mujtaba',
    role: 'master_admin',
    department: 'Executive',
    phone: '+92 300 9998877',
    password: '14112001',
    avatar_url: '',
    is_active: true,
    last_active_at: '2026-12-03T09:00:00Z',
    created_at: '2026-12-03T08:00:00Z',
  },
  {
    id: 'usr-viewer-01',
    email: 'viewer@askari.pk',
    full_name: 'CEO / Dashboard Viewer',
    role: 'viewer',
    department: 'Executive',
    phone: '',
    password: 'askari2026',
    avatar_url: '',
    is_active: true,
    last_active_at: '2026-12-03T09:00:00Z',
    created_at: '2026-12-03T08:00:00Z',
  },
];

// Clean zero-default workspace: all operational records start empty
export const INITIAL_CLIENTS: ClientRecord[] = [];
export const INITIAL_APPLICATIONS: ApplicationRecord[] = [];
export const INITIAL_TIMELINE: TimelineEvent[] = [];
export const INITIAL_DOCUMENTS: DocumentRecord[] = [];
export const INITIAL_TASKS: TaskRecord[] = [];
export const INITIAL_APPOINTMENTS: AppointmentRecord[] = [];
export const INITIAL_INVOICES: InvoiceRecord[] = [];
export const INITIAL_PAYMENTS: PaymentRecord[] = [];
export const INITIAL_AUDIT_LOGS: AuditLogRecord[] = [];
export const INITIAL_NOTIFICATIONS: NotificationRecord[] = [];
export const INITIAL_PERFORMANCE_TARGETS: PerformanceTargetRecord[] = [];
export const INITIAL_INQUIRIES: InquiryRecord[] = [];
export const INITIAL_DAILY_REPORTS: DailyEodReportRecord[] = [];
