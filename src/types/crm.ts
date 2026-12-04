export type UserRole =
  | 'master_admin'
  | 'manager'
  | 'counselor'
  | 'processing_officer'
  | 'finance_officer'
  | 'auditor'
  | 'viewer';

export type DepartmentType =
  | 'Executive'
  | 'Counseling & Sales'
  | 'Case Processing'
  | 'Finance & Accounts'
  | 'Quality & Compliance'
  | 'Operations';

export type ClientPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type ClientStatus =
  | 'New Lead'
  | 'In Consultation'
  | 'Active Processing'
  | 'Completed'
  | 'Archived';

export type VisaCategory =
  | 'Visit / Tourist'
  | 'Study / Student'
  | 'Business'
  | 'Work / Employment'
  | 'Family / Spouse'
  | 'Immigration / PR'
  | 'Golden Visa / Investor';

export type CaseStage =
  | 'New Lead'
  | 'Initial Assessment'
  | 'Consultation'
  | 'Documents Pending'
  | 'Documents Under Review'
  | 'Application Preparation'
  | 'Ready for Submission'
  | 'Submitted'
  | 'Awaiting Decision'
  | 'Approved'
  | 'Refused'
  | 'Withdrawn'
  | 'Closed';

export type TaskStatus =
  | 'Pending'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'Overdue';

export type DocumentStatus =
  | 'Missing'
  | 'Uploaded'
  | 'Under Review'
  | 'Accepted'
  | 'Rejected';

export type PaymentStatus =
  | 'Pending'
  | 'Partial'
  | 'Paid'
  | 'Refunded'
  | 'Overdue';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: DepartmentType;
  reporting_manager_id?: string | null;
  phone?: string;
  password?: string;
  avatar_url?: string;
  is_active: boolean;
  last_active_at?: string;
  created_at: string;
  updated_at?: string;
}

export interface ClientRecord {
  id: string;
  client_ref: string;
  full_name: string;
  email: string;
  phone: string;
  country_of_residence: string;
  city?: string;
  nationality: string;
  preferred_language?: string;
  date_of_birth?: string;
  passport_number?: string;
  passport_expiry?: string;
  lead_source: string;
  care_of_reference?: string;
  assigned_counselor_id?: string;
  assigned_processing_officer_id?: string;
  priority: ClientPriority;
  status: ClientStatus;
  internal_remarks?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface ApplicationRecord {
  id: string;
  application_ref: string;
  client_id: string;
  destination_country: string;
  visa_category: VisaCategory;
  care_of_reference?: string;
  assigned_counselor_id?: string;
  assigned_processing_officer_id?: string;
  current_stage: CaseStage;
  priority: ClientPriority;
  target_submission_date?: string;
  appointment_date?: string;
  submission_date?: string;
  tracking_reference?: string;
  decision_date?: string;
  decision_outcome?: 'Pending' | 'Approved' | 'Refused' | 'Withdrawn' | 'Closed';
  refusal_reason?: string;
  next_action?: string;
  next_follow_up_date?: string;
  internal_notes?: string;
  payment_status: PaymentStatus;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface TimelineEvent {
  id: string;
  application_id: string;
  from_stage?: CaseStage | null;
  to_stage: CaseStage;
  changed_by?: string;
  changer_name?: string;
  note?: string;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  client_id: string;
  application_id?: string;
  name: string;
  category: string;
  storage_path: string;
  file_size: number;
  file_type: string;
  status: DocumentStatus;
  expiry_date?: string;
  rejection_reason?: string;
  uploaded_by?: string;
  reviewed_by?: string;
  created_at: string;
  updated_at?: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  description?: string;
  client_id?: string;
  application_id?: string;
  assigned_to?: string;
  due_date: string;
  priority: ClientPriority;
  status: TaskStatus;
  reminder_minutes?: number; // e.g. 15, 60, 1440
  reminder_dismissed?: boolean;
  outcome_notes?: string;
  created_by?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AppointmentRecord {
  id: string;
  client_id: string;
  application_id?: string;
  staff_id?: string;
  title: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_mode: 'In-Person' | 'Video Call' | 'Phone Call';
  meeting_link?: string;
  location?: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | 'Rescheduled';
  notes?: string;
  created_at: string;
}

export interface InvoiceRecord {
  id: string;
  invoice_ref: string;
  client_id: string;
  application_id?: string;
  description: string;
  total_amount: number;
  paid_amount: number;
  currency: string;
  status: PaymentStatus;
  due_date: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  id: string;
  invoice_id: string;
  client_id: string;
  amount: number;
  payment_method: 'Bank Transfer' | 'Credit Card' | 'Cash' | 'Cheque' | 'Online Gateway';
  transaction_ref?: string;
  payment_date: string;
  notes?: string;
  recorded_by?: string;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_id?: string;
  actor_name: string;
  actor_email: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  metadata?: Record<string, unknown>;
  ip_address?: string;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  link?: string;
  is_read: boolean;
  notification_type: 'case' | 'task' | 'document' | 'payment' | 'general';
  created_at: string;
}

export interface SystemSettings {
  id: string;
  company_name: string;
  contact_email: string;
  phone: string;
  address: string;
  default_currency: string;
  configured_destinations: string[];
  configured_categories: string[];
  is_bootstrap_completed: boolean;
  updated_at: string;
}

export type TargetMetricType =
  | 'Revenue Collected'
  | 'Visas Approved'
  | 'Cases Submitted'
  | 'New Clients Registered'
  | 'Consultations Completed'
  | 'Custom Metric';

export type TargetPeriodType = 'Monthly' | 'Quarterly' | 'Annual' | 'Custom Range';

export interface PerformanceTargetRecord {
  id: string;
  title: string;
  metric_type: TargetMetricType;
  period_type: TargetPeriodType;
  period_label: string;
  start_date: string;
  end_date: string;
  target_value: number;
  achieved_value: number;
  auto_track: boolean;
  unit: 'PKR' | 'USD' | 'Cases' | 'Clients' | 'Sessions' | 'Count';
  notes?: string;
  created_at: string;
  updated_at: string;
}

export type InquiryChannel =
  | 'Phone Call'
  | 'WhatsApp'
  | 'Walk-In'
  | 'Email'
  | 'Social Media'
  | 'Reference / C/O';

export type InquiryStatus = 'New' | 'Follow-Up' | 'Quoted' | 'Converted' | 'Closed';

export interface InquiryRecord {
  id: string;
  inquiry_ref: string;
  inquiry_date: string;
  inquiry_time?: string;
  caller_name: string;
  phone: string;
  email?: string;
  city?: string;
  channel: InquiryChannel;
  destination_interest: string;
  service_type: string;
  care_of_reference?: string;
  query_details: string;
  quoted_amount?: number;
  follow_up_date?: string;
  status: InquiryStatus;
  converted_client_id?: string;
  created_at: string;
  updated_at: string;
}

export interface DailyEodReportRecord {
  id: string;
  report_ref: string;
  report_date: string;
  submitted_by: string;
  submitted_to: string;
  total_inquiries: number;
  reference_inquiries: number;
  new_clients: number;
  cases_handled: number;
  visas_submitted: number;
  visas_approved: number;
  tasks_completed: number;
  pending_followups: number;
  appointments_count: number;
  revenue_collected_pkr: number;
  invoiced_today_pkr: number;
  key_highlights: string;
  challenges_or_pending: string;
  next_day_plan: string;
  ceo_submission_status: 'Draft' | 'Submitted to CEO';
  submitted_at?: string;
  created_at: string;
  updated_at: string;
}
