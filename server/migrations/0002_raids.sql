-- Guild Raids (doc 12 §2.5): a Guild fights one boss for 14 days; every member's cleared days are the damage.
-- Nobody loses anything by not taking part.
CREATE TABLE raids (
  id      TEXT PRIMARY KEY,             -- made by the founder's phone, so starting twice is harmless
  gid     TEXT NOT NULL,
  boss    TEXT NOT NULL,                -- a key of RAID_BOSSES in score.js
  start   TEXT NOT NULL,                -- first game date (the founder's)
  hp      INTEGER NOT NULL,             -- fixed at the start, from the Guild's size
  status  TEXT NOT NULL CHECK (status IN ('active', 'won', 'lost')),
  ended   TEXT,                         -- game date it was won: damage stops counting after it
  winners TEXT,                         -- JSON [pid]: everyone with at least one cleared day, when it fell
  created INTEGER NOT NULL
);
CREATE INDEX raids_gid ON raids(gid, created);
