/*
  # Campus Safety & Security System - Core Tables

  ## New Tables

  ### 1. `videos` - Uploaded video metadata
  ### 2. `events` - AI-detected incidents
  ### 3. `responses` - Host/admin actions
  ### 4. `analytics_summary` - Daily analytics aggregation

  ## Security
  - RLS enabled on all tables
  - Role-based access control
*/

-- Videos table
CREATE TABLE IF NOT EXISTS videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uploaded_by uuid REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  file_path text NOT NULL,
  file_size bigint DEFAULT 0,
  duration integer DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  uploaded_at timestamptz DEFAULT now(),
  processed_at timestamptz
);

ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own videos"
  ON videos FOR SELECT
  TO authenticated
  USING (uploaded_by = auth.uid());

CREATE POLICY "Admins and hosts can view all videos"
  ON videos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
    )
  );

CREATE POLICY "Users can insert own videos"
  ON videos FOR INSERT
  TO authenticated
  WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Users can update own videos"
  ON videos FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (uploaded_by = auth.uid());

-- Events table
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid REFERENCES videos(id) ON DELETE CASCADE,
  incident_type text NOT NULL CHECK (incident_type IN ('drinking', 'smoking', 'fighting', 'vandalism', 'theft', 'suspicious', 'other')),
  confidence decimal NOT NULL DEFAULT 0 CHECK (confidence >= 0 AND confidence <= 1),
  timestamp_in_video integer NOT NULL DEFAULT 0,
  bounding_box jsonb DEFAULT '{}'::jsonb,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description text,
  detected_at timestamptz DEFAULT now()
);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view events from own videos"
  ON events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM videos
      WHERE videos.id = events.video_id
      AND videos.uploaded_by = auth.uid()
    )
  );

CREATE POLICY "Admins and hosts can view all events"
  ON events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
    )
  );

CREATE POLICY "System can insert events"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Responses table
CREATE TABLE IF NOT EXISTS responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  responded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  action_taken text NOT NULL CHECK (action_taken IN ('viewed', 'investigating', 'resolved')),
  notes text,
  resolved boolean DEFAULT false,
  responded_at timestamptz DEFAULT now()
);

ALTER TABLE responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and hosts can view all responses"
  ON responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
    )
  );

CREATE POLICY "Admins and hosts can insert responses"
  ON responses FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
      AND users.id = responses.responded_by
    )
  );

CREATE POLICY "Admins and hosts can update responses"
  ON responses FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
    )
  );

-- Analytics summary table
CREATE TABLE IF NOT EXISTS analytics_summary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
  total_videos integer DEFAULT 0,
  total_events integer DEFAULT 0,
  critical_events integer DEFAULT 0,
  resolved_events integer DEFAULT 0,
  pending_events integer DEFAULT 0,
  active_users integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE analytics_summary ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and hosts can view analytics"
  ON analytics_summary FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'host')
    )
  );

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_videos_uploaded_by ON videos(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_videos_status ON videos(status);
CREATE INDEX IF NOT EXISTS idx_videos_uploaded_at ON videos(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_events_video_id ON events(video_id);
CREATE INDEX IF NOT EXISTS idx_events_incident_type ON events(incident_type);
CREATE INDEX IF NOT EXISTS idx_events_severity ON events(severity);
CREATE INDEX IF NOT EXISTS idx_events_detected_at ON events(detected_at);
CREATE INDEX IF NOT EXISTS idx_responses_event_id ON responses(event_id);
CREATE INDEX IF NOT EXISTS idx_responses_resolved ON responses(resolved);

-- Function to update analytics
CREATE OR REPLACE FUNCTION update_analytics_summary()
RETURNS void AS $$
BEGIN
  INSERT INTO analytics_summary (
    date,
    total_videos,
    total_events,
    critical_events,
    resolved_events,
    pending_events,
    active_users
  )
  SELECT
    CURRENT_DATE,
    (SELECT COUNT(*) FROM videos WHERE DATE(uploaded_at) = CURRENT_DATE),
    (SELECT COUNT(*) FROM events WHERE DATE(detected_at) = CURRENT_DATE),
    (SELECT COUNT(*) FROM events WHERE DATE(detected_at) = CURRENT_DATE AND severity = 'critical'),
    (SELECT COUNT(DISTINCT event_id) FROM responses WHERE DATE(responded_at) = CURRENT_DATE AND resolved = true),
    (SELECT COUNT(*) FROM events WHERE DATE(detected_at) = CURRENT_DATE AND id NOT IN (SELECT event_id FROM responses WHERE resolved = true)),
    (SELECT COUNT(DISTINCT uploaded_by) FROM videos WHERE DATE(uploaded_at) = CURRENT_DATE)
  ON CONFLICT (date)
  DO UPDATE SET
    total_videos = EXCLUDED.total_videos,
    total_events = EXCLUDED.total_events,
    critical_events = EXCLUDED.critical_events,
    resolved_events = EXCLUDED.resolved_events,
    pending_events = EXCLUDED.pending_events,
    active_users = EXCLUDED.active_users;
END;
$$ LANGUAGE plpgsql;