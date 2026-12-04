-- ==============================================================================
-- APEX VISA CRM & MANAGEMENT PORTAL - SEED DATA
-- Prepared by Ghulam Mujtaba
-- Development & Initial Setup Mock Database Population
-- ==============================================================================

-- 1. Initial System Settings
INSERT INTO public.system_settings (id, company_name, contact_email, phone, address, default_currency, is_bootstrap_completed)
VALUES (
  'primary',
  'Apex Visa Global Consultancy',
  'contact@apexvisacrm.com',
  '+1 (800) 555-0199',
  'Financial District Tower 4, London, UK & Dubai Hub',
  'USD',
  true
)
ON CONFLICT (id) DO UPDATE SET
  company_name = EXCLUDED.company_name;
