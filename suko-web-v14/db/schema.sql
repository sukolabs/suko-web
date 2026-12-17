-- Apply once to the approved support database. Do not grant public access.
CREATE TABLE IF NOT EXISTS suko_website_tickets (
  ticket_id uuid PRIMARY KEY,
  request_id uuid UNIQUE NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 180),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 5000),
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','closed'))
);
REVOKE ALL ON suko_website_tickets FROM PUBLIC;
CREATE INDEX IF NOT EXISTS suko_ticket_recent ON suko_website_tickets (lower(email),submitted_at DESC);
CREATE INDEX IF NOT EXISTS suko_ticket_queue ON suko_website_tickets (status,submitted_at);

-- A ticket remains available to staff even if an optional notification fails.
ALTER TABLE suko_website_tickets ADD COLUMN IF NOT EXISTS notification_sent_at timestamptz;
