-- ==============================================================================
-- APEX VISA CRM & MANAGEMENT PORTAL - SUPABASE DATABASE MIGRATION
-- Prepared by Ghulam Mujtaba
-- Complete PostgreSQL Schema with Enums, Tables, Indexes, Triggers, and RLS Policies
-- ==============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";

-- ==============================================================================
-- 1. ENUMS
-- ==============================================================================

CREATE TYPE user_role AS ENUM (
  'master_admin',
  'manager',
  'counselor',
  'processing_officer',
  'finance_officer',
  'auditor'
);

CREATE TYPE department_type AS ENUM (
  'Executive',
  'Counseling & Sales',
  'Case Processing',
  'Finance & Accounts',
  'Quality & Compliance',
  'Operations'
);

CREATE TYPE client_priority AS ENUM ('Low', 'Normal', 'High', 'Urgent');

CREATE TYPE client_status AS ENUM (
  'New Lead',
  'In Consultation',
  'Active Processing',
  'Completed',
  'Archived'
);

CREATE TYPE visa_category AS ENUM (
  'Visit / Tourist',
  'Study / Student',
  'Business',
  'Work / Employment',
  'Family / Spouse',
  'Immigration / PR',
  'Golden Visa / Investor'
);

CREATE TYPE case_stage AS ENUM (
  'New Lead',
  'Initial Assessment',
  'Consultation',
  'Documents Pending',
  'Documents Under Review',
  'Application Preparation',
  'Ready for Submission',
  'Submitted',
  'Awaiting Decision',
  'Approved',
  'Refused',
  'Withdrawn',
  'Closed'
);

CREATE TYPE task_status AS ENUM (
  'Pending',
  'In Progress',
  'Completed',
  'Cancelled',
  'Overdue'
);

CREATE TYPE document_status AS ENUM (
  'Missing',
  'Uploaded',
  'Under Review',
  'Accepted',
  'Rejected'
);

CREATE TYPE payment_status AS ENUM (
  'Pending',
  'Partial',
  'Paid',
  'Refunded',
  'Overdue'
);

-- ==============================================================================
-- 2. TABLES
-- ==============================================================================

-- PROFILES (Users and Employees)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email CITEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'counselor',
  department department_type NOT NULL DEFAULT 'Counseling & Sales',
  reporting_manager_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- CLIENTS
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_ref TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email CITEXT NOT NULL,
  phone TEXT NOT NULL,
  country_of_residence TEXT NOT NULL,
  city TEXT,
  nationality TEXT NOT NULL,
  preferred_language TEXT DEFAULT 'English',
  date_of_birth DATE,
  passport_number TEXT,
  passport_expiry DATE,
  lead_source TEXT DEFAULT 'Website Inquiry',
  assigned_counselor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_processing_officer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  priority client_priority NOT NULL DEFAULT 'Normal',
  status client_status NOT NULL DEFAULT 'New Lead',
  internal_remarks TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- VISA APPLICATIONS
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  application_ref TEXT NOT NULL UNIQUE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  destination_country TEXT NOT NULL,
  visa_category visa_category NOT NULL,
  assigned_counselor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_processing_officer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  current_stage case_stage NOT NULL DEFAULT 'New Lead',
  priority client_priority NOT NULL DEFAULT 'Normal',
  target_submission_date DATE,
  appointment_date TIMESTAMPTZ,
  submission_date DATE,
  tracking_reference TEXT,
  decision_date DATE,
  decision_outcome TEXT DEFAULT 'Pending',
  refusal_reason TEXT,
  next_action TEXT,
  next_follow_up_date TIMESTAMPTZ,
  internal_notes TEXT,
  payment_status payment_status NOT NULL DEFAULT 'Pending',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- APPLICATION STAGE HISTORY & TIMELINE
CREATE TABLE IF NOT EXISTS public.application_timeline (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  from_stage case_stage,
  to_stage case_stage NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- DOCUMENTS
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  status document_status NOT NULL DEFAULT 'Uploaded',
  expiry_date DATE,
  rejection_reason TEXT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- TASKS & FOLLOW-UPS
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date TIMESTAMPTZ NOT NULL,
  priority client_priority NOT NULL DEFAULT 'Normal',
  status task_status NOT NULL DEFAULT 'Pending',
  outcome_notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- APPOINTMENTS / CONSULTATION SCHEDULES
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 45,
  meeting_mode TEXT NOT NULL DEFAULT 'Video Call',
  meeting_link TEXT,
  location TEXT,
  status TEXT NOT NULL DEFAULT 'Scheduled',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- INVOICES & PAYMENTS (Finance Module)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_ref TEXT NOT NULL UNIQUE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  status payment_status NOT NULL DEFAULT 'Pending',
  due_date DATE NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL,
  transaction_ref TEXT,
  payment_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  notification_type TEXT NOT NULL DEFAULT 'general',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- SYSTEM SETTINGS & CONFIGURATION
CREATE TABLE IF NOT EXISTS public.system_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  company_name TEXT NOT NULL DEFAULT 'Apex Visa Global Services',
  contact_email TEXT NOT NULL DEFAULT 'support@apexvisacrm.com',
  phone TEXT NOT NULL DEFAULT '+1 (800) 555-0199',
  address TEXT NOT NULL DEFAULT 'Suite 500, Financial Tower, London, UK',
  default_currency TEXT NOT NULL DEFAULT 'USD',
  configured_destinations JSONB NOT NULL DEFAULT '["United Kingdom", "United States", "Canada", "Australia", "Germany", "France", "United Arab Emirates", "Ireland", "New Zealand"]'::jsonb,
  configured_categories JSONB NOT NULL DEFAULT '["Visit / Tourist", "Study / Student", "Business", "Work / Employment", "Family / Spouse", "Immigration / PR", "Golden Visa / Investor"]'::jsonb,
  is_bootstrap_completed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- 3. INDEXES FOR PERFORMANCE
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_clients_ref ON public.clients(client_ref);
CREATE INDEX IF NOT EXISTS idx_clients_email ON public.clients(email);
CREATE INDEX IF NOT EXISTS idx_clients_assigned_counselor ON public.clients(assigned_counselor_id);
CREATE INDEX IF NOT EXISTS idx_clients_assigned_processing ON public.clients(assigned_processing_officer_id);
CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients(status);

CREATE INDEX IF NOT EXISTS idx_applications_ref ON public.applications(application_ref);
CREATE INDEX IF NOT EXISTS idx_applications_client_id ON public.applications(client_id);
CREATE INDEX IF NOT EXISTS idx_applications_stage ON public.applications(current_stage);
CREATE INDEX IF NOT EXISTS idx_applications_dest ON public.applications(destination_country);

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON public.tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON public.tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);

CREATE INDEX IF NOT EXISTS idx_documents_client_id ON public.documents(client_id);
CREATE INDEX IF NOT EXISTS idx_documents_app_id ON public.documents(application_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- ==============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Helper function: get current user role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Master Admin full access policy generator
CREATE POLICY master_admin_all_profiles ON public.profiles
  FOR ALL USING (public.current_user_role() = 'master_admin');

CREATE POLICY profiles_read_all ON public.profiles
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY clients_admin_manager ON public.clients
  FOR ALL USING (
    public.current_user_role() IN ('master_admin', 'manager')
    OR assigned_counselor_id = auth.uid()
    OR assigned_processing_officer_id = auth.uid()
  );

CREATE POLICY applications_role_access ON public.applications
  FOR ALL USING (
    public.current_user_role() IN ('master_admin', 'manager')
    OR assigned_counselor_id = auth.uid()
    OR assigned_processing_officer_id = auth.uid()
  );

CREATE POLICY documents_role_access ON public.documents
  FOR ALL USING (
    public.current_user_role() IN ('master_admin', 'manager', 'processing_officer')
    OR uploaded_by = auth.uid()
  );

CREATE POLICY tasks_access ON public.tasks
  FOR ALL USING (
    public.current_user_role() IN ('master_admin', 'manager')
    OR assigned_to = auth.uid()
    OR created_by = auth.uid()
  );

CREATE POLICY finance_invoices_access ON public.invoices
  FOR ALL USING (
    public.current_user_role() IN ('master_admin', 'finance_officer', 'manager')
  );

CREATE POLICY finance_payments_access ON public.payments
  FOR ALL USING (
    public.current_user_role() IN ('master_admin', 'finance_officer', 'manager')
  );

CREATE POLICY audit_logs_read ON public.audit_logs
  FOR SELECT USING (
    public.current_user_role() IN ('master_admin', 'auditor')
  );

CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY notifications_own ON public.notifications
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY settings_read_all ON public.system_settings
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY settings_update_admin ON public.system_settings
  FOR UPDATE USING (public.current_user_role() = 'master_admin');
