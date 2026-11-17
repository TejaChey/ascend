-- Cheyme Guilds schema (doc 12 §6.5, §11). Everything a phone shares, nothing more (doc 12 §5).

CREATE TABLE players (
  id        TEXT PRIMARY KEY,           -- random, made by the phone; never derived from anything personal
  spki      TEXT NOT NULL,              -- the phone's P-256 public key (base64url SPKI); the only credential
  recovery  TEXT NOT NULL,              -- SHA-256 of the recovery code (hex), to move to a new phone
  name      TEXT NOT NULL,
  card      TEXT NOT NULL DEFAULT '{}', -- the Hunter Card JSON (doc 12 §2.1), validated
  card_hash TEXT NOT NULL DEFAULT '',
  tz        INTEGER NOT NULL DEFAULT 0, -- minutes east of UTC, for each player's own 04:00 day
  rank      TEXT NOT NULL DEFAULT 'E',  -- Hunter Rank from the last 28 days, computed on write
  seq       INTEGER NOT NULL DEFAULT 0, -- last request counter: blocks replays
  rl_hour   INTEGER NOT NULL DEFAULT 0, -- rate limit window (hour number) and count
  rl_count  INTEGER NOT NULL DEFAULT 0,
  created   INTEGER NOT NULL,
  updated   INTEGER NOT NULL
);
CREATE UNIQUE INDEX players_recovery ON players(recovery);

-- Only cleared, off and focus-only days are stored. A missed day with nothing done is simply absent (doc 12 §5).
CREATE TABLE days (
  pid        TEXT NOT NULL,
  date       TEXT NOT NULL,             -- the player's own game date (04:00 to 04:00), YYYY-MM-DD
  status     TEXT NOT NULL CHECK (status IN ('c', 'o', 'f')),   -- cleared; off (Lantern or rest: indistinguishable); focus only (a Gate, no clear)
  cleared_at INTEGER,                   -- epoch ms, for cleared days
  focus      INTEGER NOT NULL DEFAULT 0,-- Gate focus minutes that day, capped at 180
  received   INTEGER NOT NULL,
  PRIMARY KEY (pid, date)
);

CREATE TABLE guilds (
  id       TEXT PRIMARY KEY,            -- made by the phone, so creating twice is harmless
  name     TEXT NOT NULL,
  colour   TEXT NOT NULL,
  founder  TEXT NOT NULL,
  rev      INTEGER NOT NULL DEFAULT 1,  -- bumps on any change a board would show
  created  INTEGER NOT NULL
);

CREATE TABLE members (
  gid    TEXT NOT NULL,
  pid    TEXT NOT NULL,
  joined INTEGER NOT NULL,
  PRIMARY KEY (gid, pid)
);
CREATE INDEX members_pid ON members(pid);

CREATE TABLE invites (
  code    TEXT PRIMARY KEY,
  gid     TEXT NOT NULL,
  expires INTEGER NOT NULL
);

CREATE TABLE salutes (
  from_id TEXT NOT NULL,
  to_id   TEXT NOT NULL,
  date    TEXT NOT NULL,                -- the sender's game date: one salute per pair per day
  created INTEGER NOT NULL,
  PRIMARY KEY (from_id, to_id, date)
);
CREATE INDEX salutes_to ON salutes(to_id, created);

CREATE TABLE duels (
  id      TEXT PRIMARY KEY,             -- made by the challenger's phone
  gid     TEXT NOT NULL,
  a       TEXT NOT NULL,                -- challenger
  b       TEXT NOT NULL,
  start   TEXT NOT NULL,                -- first game date (the challenger's tomorrow)
  status  TEXT NOT NULL CHECK (status IN ('pending', 'active', 'declined', 'cancelled', 'done')),
  winner  TEXT,                         -- player id, 'draw', or null
  created INTEGER NOT NULL
);
CREATE INDEX duels_a ON duels(a);
CREATE INDEX duels_b ON duels(b);

-- Finished weeks, computed once (doc 12 §11.2): crowns and Seasons read from here.
CREATE TABLE weeks (
  gid       TEXT NOT NULL,
  week      TEXT NOT NULL,              -- the Monday, YYYY-MM-DD
  standings TEXT NOT NULL,              -- JSON [{pid, place, cleared, counted, focus}]
  PRIMARY KEY (gid, week)
);
