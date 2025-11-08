/*
  # Agentic AI Compliance Officer - Database Schema

  ## Overview
  Complete database structure for regulatory compliance monitoring, document interpretation,
  automated reporting, and change tracking system.

  ## New Tables

  ### 1. `organizations`
  - `id` (uuid, primary key)
  - `name` (text) - Organization name
  - `industry` (text) - Industry sector
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 2. `users`
  - `id` (uuid, primary key, references auth.users)
  - `organization_id` (uuid, foreign key)
  - `email` (text)
  - `full_name` (text)
  - `role` (text) - admin, compliance_officer, viewer
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 3. `regulatory_frameworks`
  - `id` (uuid, primary key)
  - `name` (text) - e.g., "GDPR", "SOX", "HIPAA"
  - `description` (text)
  - `jurisdiction` (text) - Geographic scope
  - `effective_date` (date)
  - `last_updated` (timestamptz)
  - `status` (text) - active, archived, draft
  - `source_url` (text)
  - `created_at` (timestamptz)

  ### 4. `regulations`
  - `id` (uuid, primary key)
  - `framework_id` (uuid, foreign key)
  - `title` (text)
  - `reference_number` (text) - e.g., "Article 5.1(a)"
  - `content` (text) - Full regulation text
  - `interpretation` (text) - AI-generated interpretation
  - `obligation_type` (text) - mandatory, recommended, optional
  - `category` (text) - data_privacy, financial, operational, etc.
  - `effective_date` (date)
  - `last_reviewed` (timestamptz)
  - `embedding` (vector(1536)) - For semantic search
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 5. `compliance_requirements`
  - `id` (uuid, primary key)
  - `organization_id` (uuid, foreign key)
  - `regulation_id` (uuid, foreign key)
  - `status` (text) - compliant, non_compliant, in_progress, not_applicable
  - `risk_level` (text) - critical, high, medium, low
  - `assigned_to` (uuid, foreign key to users)
  - `due_date` (date)
  - `evidence` (jsonb) - Supporting documentation references
  - `notes` (text)
  - `last_assessed` (timestamptz)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 6. `regulation_changes`
  - `id` (uuid, primary key)
  - `regulation_id` (uuid, foreign key)
  - `change_type` (text) - amendment, new, deprecated, clarification
  - `previous_content` (text)
  - `new_content` (text)
  - `change_summary` (text) - AI-generated summary
  - `impact_assessment` (text)
  - `detected_at` (timestamptz)
  - `reviewed` (boolean)
  - `reviewed_by` (uuid, foreign key to users)
  - `reviewed_at` (timestamptz)
  - `created_at` (timestamptz)

  ### 7. `compliance_reports`
  - `id` (uuid, primary key)
  - `organization_id` (uuid, foreign key)
  - `title` (text)
  - `report_type` (text) - annual, quarterly, monthly, ad_hoc, audit
  - `period_start` (date)
  - `period_end` (date)
  - `format` (text) - pdf, excel, csv
  - `status` (text) - draft, pending, completed, approved
  - `generated_by` (uuid, foreign key to users)
  - `content` (jsonb) - Report data structure
  - `file_url` (text) - Storage path for generated file
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 8. `compliance_gaps`
  - `id` (uuid, primary key)
  - `organization_id` (uuid, foreign key)
  - `requirement_id` (uuid, foreign key)
  - `gap_description` (text)
  - `severity` (text) - critical, high, medium, low
  - `remediation_plan` (text)
  - `status` (text) - open, in_progress, resolved, accepted_risk
  - `identified_at` (timestamptz)
  - `target_resolution_date` (date)
  - `resolved_at` (timestamptz)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 9. `notifications`
  - `id` (uuid, primary key)
  - `user_id` (uuid, foreign key)
  - `organization_id` (uuid, foreign key)
  - `type` (text) - regulation_change, compliance_gap, report_due, deadline
  - `title` (text)
  - `message` (text)
  - `priority` (text) - urgent, high, normal, low
  - `read` (boolean)
  - `related_entity_type` (text)
  - `related_entity_id` (uuid)
  - `created_at` (timestamptz)

  ### 10. `audit_logs`
  - `id` (uuid, primary key)
  - `user_id` (uuid, foreign key)
  - `organization_id` (uuid, foreign key)
  - `action` (text)
  - `entity_type` (text)
  - `entity_id` (uuid)
  - `changes` (jsonb)
  - `ip_address` (text)
  - `created_at` (timestamptz)

  ### 11. `document_sources`
  - `id` (uuid, primary key)
  - `framework_id` (uuid, foreign key)
  - `source_name` (text)
  - `source_url` (text)
  - `document_type` (text) - official, guidance, commentary
  - `last_checked` (timestamptz)
  - `check_frequency` (interval)
  - `monitoring_enabled` (boolean)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## Security
  - RLS enabled on all tables
  - Policies restrict access based on organization membership and user roles
  - Audit logging for compliance trail
*/

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Organizations table
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Users table (extends auth.users) - created before policies that reference it
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'compliance_officer', 'viewer')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Now create organization policies
CREATE POLICY "Organizations are viewable by members"
  ON organizations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.organization_id = organizations.id
      AND users.id = auth.uid()
    )
  );

-- User policies
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can view organization members"
  ON users FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can insert users"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
      AND users.organization_id = users.organization_id
    )
  );

-- Regulatory frameworks table
CREATE TABLE IF NOT EXISTS regulatory_frameworks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  jurisdiction text,
  effective_date date,
  last_updated timestamptz DEFAULT now(),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'draft')),
  source_url text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE regulatory_frameworks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Frameworks are viewable by authenticated users"
  ON regulatory_frameworks FOR SELECT
  TO authenticated
  USING (true);

-- Regulations table
CREATE TABLE IF NOT EXISTS regulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_id uuid REFERENCES regulatory_frameworks(id) ON DELETE CASCADE,
  title text NOT NULL,
  reference_number text,
  content text NOT NULL,
  interpretation text,
  obligation_type text NOT NULL DEFAULT 'mandatory' CHECK (obligation_type IN ('mandatory', 'recommended', 'optional')),
  category text,
  effective_date date,
  last_reviewed timestamptz,
  embedding vector(1536),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE regulations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Regulations are viewable by authenticated users"
  ON regulations FOR SELECT
  TO authenticated
  USING (true);

-- Compliance requirements table
CREATE TABLE IF NOT EXISTS compliance_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  regulation_id uuid REFERENCES regulations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('compliant', 'non_compliant', 'in_progress', 'not_applicable')),
  risk_level text NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('critical', 'high', 'medium', 'low')),
  assigned_to uuid REFERENCES users(id) ON DELETE SET NULL,
  due_date date,
  evidence jsonb DEFAULT '[]'::jsonb,
  notes text,
  last_assessed timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE compliance_requirements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Requirements viewable by organization members"
  ON compliance_requirements FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Compliance officers can insert requirements"
  ON compliance_requirements FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_requirements.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

CREATE POLICY "Compliance officers can update requirements"
  ON compliance_requirements FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_requirements.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_requirements.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

-- Regulation changes table
CREATE TABLE IF NOT EXISTS regulation_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  regulation_id uuid REFERENCES regulations(id) ON DELETE CASCADE,
  change_type text NOT NULL CHECK (change_type IN ('amendment', 'new', 'deprecated', 'clarification')),
  previous_content text,
  new_content text NOT NULL,
  change_summary text,
  impact_assessment text,
  detected_at timestamptz DEFAULT now(),
  reviewed boolean DEFAULT false,
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE regulation_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Changes viewable by authenticated users"
  ON regulation_changes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Compliance officers can update changes"
  ON regulation_changes FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'compliance_officer')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

-- Compliance reports table
CREATE TABLE IF NOT EXISTS compliance_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  report_type text NOT NULL CHECK (report_type IN ('annual', 'quarterly', 'monthly', 'ad_hoc', 'audit')),
  period_start date NOT NULL,
  period_end date NOT NULL,
  format text NOT NULL DEFAULT 'pdf' CHECK (format IN ('pdf', 'excel', 'csv')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'completed', 'approved')),
  generated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  content jsonb DEFAULT '{}'::jsonb,
  file_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE compliance_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reports viewable by organization members"
  ON compliance_reports FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Compliance officers can insert reports"
  ON compliance_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_reports.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

CREATE POLICY "Compliance officers can update reports"
  ON compliance_reports FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_reports.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_reports.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

-- Compliance gaps table
CREATE TABLE IF NOT EXISTS compliance_gaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  requirement_id uuid REFERENCES compliance_requirements(id) ON DELETE CASCADE,
  gap_description text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
  remediation_plan text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'accepted_risk')),
  identified_at timestamptz DEFAULT now(),
  target_resolution_date date,
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE compliance_gaps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gaps viewable by organization members"
  ON compliance_gaps FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Compliance officers can insert gaps"
  ON compliance_gaps FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_gaps.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

CREATE POLICY "Compliance officers can update gaps"
  ON compliance_gaps FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_gaps.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_gaps.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

CREATE POLICY "Compliance officers can delete gaps"
  ON compliance_gaps FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = compliance_gaps.organization_id
      AND users.role IN ('admin', 'compliance_officer')
    )
  );

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('regulation_change', 'compliance_gap', 'report_due', 'deadline')),
  title text NOT NULL,
  message text NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('urgent', 'high', 'normal', 'low')),
  read boolean DEFAULT false,
  related_entity_type text,
  related_entity_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  changes jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view audit logs"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.organization_id = audit_logs.organization_id
      AND users.role = 'admin'
    )
  );

-- Document sources table
CREATE TABLE IF NOT EXISTS document_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_id uuid REFERENCES regulatory_frameworks(id) ON DELETE CASCADE,
  source_name text NOT NULL,
  source_url text NOT NULL,
  document_type text NOT NULL CHECK (document_type IN ('official', 'guidance', 'commentary')),
  last_checked timestamptz,
  check_frequency interval DEFAULT '1 day'::interval,
  monitoring_enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE document_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Document sources viewable by authenticated users"
  ON document_sources FOR SELECT
  TO authenticated
  USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_regulations_framework_id ON regulations(framework_id);
CREATE INDEX IF NOT EXISTS idx_regulations_category ON regulations(category);
CREATE INDEX IF NOT EXISTS idx_compliance_requirements_org_id ON compliance_requirements(organization_id);
CREATE INDEX IF NOT EXISTS idx_compliance_requirements_status ON compliance_requirements(status);
CREATE INDEX IF NOT EXISTS idx_regulation_changes_regulation_id ON regulation_changes(regulation_id);
CREATE INDEX IF NOT EXISTS idx_regulation_changes_reviewed ON regulation_changes(reviewed);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_organization_id ON audit_logs(organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_regulations_updated_at BEFORE UPDATE ON regulations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_compliance_requirements_updated_at BEFORE UPDATE ON compliance_requirements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_compliance_reports_updated_at BEFORE UPDATE ON compliance_reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_compliance_gaps_updated_at BEFORE UPDATE ON compliance_gaps
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_document_sources_updated_at BEFORE UPDATE ON document_sources
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();