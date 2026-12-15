-- Anonymous player counts and the landing funnel. Still nothing personal: a player is only a salted
-- SHA-256 of the random id their browser keeps (never the id itself), and a visit keeps only where
-- it came from (a utm/ref tag or the referring site's name), never an IP, a cookie or a full URL.

-- One row per device that has joined a room.
CREATE TABLE players (
  hash TEXT PRIMARY KEY,           -- hex SHA-256 of (server salt + the device's random id)
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  games INTEGER NOT NULL DEFAULT 0 -- rooms joined (a new seat or spectator spot, not a reconnect)
);
CREATE INDEX players_first_seen ON players (first_seen);

-- player_joined: player (hash), creator (1 if they made the room), via (how they got there), first_seen (1 if new device).
-- visit: page ('landing' | 'room'), source (e.g. 'whatsapp', 'google', 'direct').
ALTER TABLE events ADD COLUMN player TEXT;
ALTER TABLE events ADD COLUMN creator INTEGER;
ALTER TABLE events ADD COLUMN via TEXT;
ALTER TABLE events ADD COLUMN first_seen INTEGER;
ALTER TABLE events ADD COLUMN page TEXT;
ALTER TABLE events ADD COLUMN source TEXT;
