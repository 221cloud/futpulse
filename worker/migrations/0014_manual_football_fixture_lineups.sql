CREATE TABLE IF NOT EXISTS manual_football_fixture_lineups (
  id TEXT PRIMARY KEY,
  fixture_id TEXT NOT NULL,
  team_side TEXT NOT NULL CHECK (team_side IN ('home', 'away')),
  formation TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (fixture_id) REFERENCES manual_football_fixtures(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE RESTRICT,
  UNIQUE (fixture_id, team_side),
  CHECK (length(formation) <= 20)
);

CREATE TABLE IF NOT EXISTS manual_football_fixture_lineup_players (
  id TEXT PRIMARY KEY,
  lineup_id TEXT NOT NULL,
  player_name TEXT NOT NULL,
  shirt_number INTEGER,
  position TEXT NOT NULL DEFAULT '',
  player_role TEXT NOT NULL CHECK (player_role IN ('starter', 'substitute')),
  display_order INTEGER NOT NULL DEFAULT 0,
  grid_row INTEGER,
  grid_column INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (lineup_id) REFERENCES manual_football_fixture_lineups(id) ON DELETE CASCADE,
  CHECK (length(player_name) BETWEEN 1 AND 100),
  CHECK (shirt_number IS NULL OR (shirt_number >= 1 AND shirt_number <= 99)),
  CHECK (length(position) <= 30),
  CHECK (display_order >= 0),
  CHECK (grid_row IS NULL OR (grid_row >= 1 AND grid_row <= 6)),
  CHECK (grid_column IS NULL OR (grid_column >= 1 AND grid_column <= 7))
);

CREATE INDEX IF NOT EXISTS idx_manual_fixture_lineups_fixture
  ON manual_football_fixture_lineups (fixture_id, team_side);

CREATE INDEX IF NOT EXISTS idx_manual_fixture_lineup_players_order
  ON manual_football_fixture_lineup_players (lineup_id, player_role, display_order);
