-- A Guild's look (doc 15): its crest, frame and motto, picked when it is made. Old Guilds get the default look.
ALTER TABLE guilds ADD COLUMN style TEXT NOT NULL DEFAULT '{}';
