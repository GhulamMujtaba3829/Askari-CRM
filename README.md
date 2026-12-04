# Apex Visa CRM & Management Portal

**Product Type:** Enterprise Visa Consultancy CRM & Business Operations Management Portal  
**Project Credit:** Prepared by Ghulam Mujtaba  
**Database:** Supabase PostgreSQL  
**Authentication:** Supabase Auth with RBAC  
**Frontend Hosting:** Vercel  
**Design Standard:** Premium International Enterprise SaaS  

---

## 1. Executive Summary

Apex Visa CRM is a complete multi-user operational portal engineered for international visa consultancies, education advisers, and global immigration legal practices. It enables counselors, processing officers, accounts officers, and managers to work remotely with complete centralized administration.

---

## 2. Core Modules Implemented

1. **Executive Overview Dashboard**: 12 live calculated KPI cards, destination distribution, visa category breakdown, lifecycle pipeline funnel, and live audit event feed.
2. **Client Relationship Management (CRM)**: Unique client reference codes, contact credentials, nationality, passport identification, 11-section client dossiers, and controlled duplicate merging.
3. **Visa Case Management**: Configurable lifecycle workflows (New Lead → Assessment → Consultation → Documents Pending/Review → Preparation → Ready → Submitted → Decision: Approved/Refused). Visual milestone timeline and tracking codes (VFS, TLS, Embassy).
4. **Task & Follow-up Center**: Deadline schedules, outcome logging, overdue alert indicators, and staff assignment.
5. **Document Vault**: File categorization (Passport, Bank statements, Employment, Educational, Invitations, Evidence, Refusal letters), compliance review verification (Under Review, Accepted, Rejected), and signed encrypted URL simulation.
6. **Consultation Calendar**: Scheduled pre-biometrics meetings, mock visa interviews, and video call link dispatching.
7. **Team & Staff Administration**: Granular Role-Based Access Control (RBAC: Master Admin, Manager, Counselor, Processing Officer, Finance Officer, Auditor), account activation/deactivation, and password recovery tokens.
8. **Staff Performance Monitoring**: Auditable staff compliance rates, on-time follow-ups, active case counts, and last meaningful activity tracking.
9. **Reports & Exports**: Destination analytics, conversion rates, and CSV exports with audit logging.
10. **Finance & Billing Ledger**: Invoicing, payment collection (Bank wire, Credit card, Online gateway), remaining balance calculations, and audit receipts.
11. **System Audit Logs**: Immutable chronological security event history tracking actors, timestamps, action codes, and metadata.
12. **Light & Dark Themes**: Handcrafted dual theme system with warm neutrals/deep navy in light mode and near-black charcoal/gold highlights in dark mode.

---

## 3. Local Development Setup

### Prerequisites
- Node.js 18+ or 20+
- npm or pnpm

### Quick Start
```bash
# 1. Clone repository and install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Start development server on port 3000
npm run dev
```

---

## 4. Supabase Database Configuration & Migrations

### Setting Up Supabase
1. Create a project at [https://supabase.com](https://supabase.com).
2. Go to **Project Settings** → **API**.
3. Copy **Project URL** and **anon public key**.
4. In the app:
   - Go to **Settings** → **Supabase PostgreSQL & Cloud Auth Integration**.
   - Paste `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - Click **Save & Test Supabase**.
5. Alternatively, populate `.env`:
   ```env
   VITE_SUPABASE_URL="https://your-project.supabase.co"
   VITE_SUPABASE_ANON_KEY="your-anon-public-key"
   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
   ```

### Applying Database Migrations
1. Open your Supabase Dashboard → **SQL Editor**.
2. Open `/supabase/migrations/20261013000000_init_schema.sql` from this repository.
3. Run the SQL script to create all tables, enums, triggers, indexes, and Row Level Security (RLS) policies.
4. (Optional) Run `/supabase/seed.sql` to populate sample configurations.

---

## 5. Deployment to Vercel

1. Push your repository to GitHub, GitLab, or Bitbucket.
2. Log in to [Vercel](https://vercel.com) and click **Add New Project**.
3. Select your repository.
4. Configure Build & Development Settings:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
5. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key
   - `INITIAL_ADMIN_EMAIL` = `sunshineenterprisespakistan@gmail.com`
6. Click **Deploy**.

---

## 6. Multi-User RBAC Testing Instructions

To test role enforcement and data isolation:
1. In the top navigation bar header, click on the **User Profile Switcher** (top right).
2. Switch between:
   - **Ghulam Mujtaba (Master Admin)**: Full administrative visibility, user creation, financial ledger, and system settings.
   - **Sarah Jenkins (Manager)**: Workload management, case stage approvals, duplicate merge capabilities.
   - **Tariq Mansoor (Counselor)**: Lead registration, consultations, and client record updates.
   - **Bilal Ahmed (Processing Officer)**: Case preparation, checklist compliance, and document verification.
   - **Zainab Malik (Finance Officer)**: Billing, invoices, payments, and financial summaries.
   - **Marcus Vance (Auditor)**: Read-only access to audit logs and compliance reports.

---

## 7. Project Ownership & Credits

**Prepared by Ghulam Mujtaba**  
*Apex Visa Global Operations Portal · Enterprise Edition*
