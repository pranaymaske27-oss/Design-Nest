import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const ROOT_DIR = process.cwd();
export const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.resolve(DATA_DIR, 'design_nest.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      preferred_style TEXT NOT NULL DEFAULT 'modern-minimalist',
      default_budget_inr INTEGER NOT NULL DEFAULT 250000,
      theme_preference TEXT NOT NULL DEFAULT 'light',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      admin_passcode_hash TEXT,
      claimed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS interior_styles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      palette_json TEXT NOT NULL,
      materials_json TEXT NOT NULL,
      lighting_notes TEXT NOT NULL,
      sample_image TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS furniture_catalog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      style_slug TEXT NOT NULL,
      description TEXT NOT NULL,
      estimated_price_inr INTEGER NOT NULL,
      dimensions TEXT NOT NULL,
      material TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      model_type TEXT NOT NULL,
      image_url TEXT,
      is_sample INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      room_category TEXT NOT NULL DEFAULT 'Living Room',
      source_type TEXT NOT NULL DEFAULT 'upload',
      image_path TEXT NOT NULL,
      width_ft REAL,
      length_ft REAL,
      height_ft REAL,
      analysis_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS designs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      room_type TEXT NOT NULL,
      style_slug TEXT NOT NULL,
      color_theme TEXT NOT NULL,
      budget_inr INTEGER NOT NULL DEFAULT 200000,
      requirements TEXT NOT NULL DEFAULT '',
      concept_summary TEXT NOT NULL,
      palette_json TEXT NOT NULL,
      lighting_plan_json TEXT NOT NULL,
      floor_plan_json TEXT NOT NULL,
      scene_3d_json TEXT NOT NULL,
      image_status TEXT NOT NULL DEFAULT 'snapshot_only',
      image_message TEXT,
      rendered_image_path TEXT,
      is_saved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS design_variations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      design_id INTEGER NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      variation_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      concept_notes TEXT NOT NULL,
      palette_json TEXT NOT NULL,
      scene_3d_json TEXT NOT NULL,
      rendered_image_path TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      design_id INTEGER NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      furniture_id INTEGER REFERENCES furniture_catalog(id) ON DELETE SET NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      rationale TEXT NOT NULL,
      estimated_price_inr INTEGER NOT NULL,
      dimensions TEXT NOT NULL,
      style_match TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      design_id INTEGER REFERENCES designs(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      budget_limit_inr INTEGER NOT NULL DEFAULT 250000,
      items_json TEXT NOT NULL,
      total_inr INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      design_id INTEGER REFERENCES designs(id) ON DELETE SET NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      commands_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_requests_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      endpoint TEXT NOT NULL,
      model_name TEXT NOT NULL,
      status TEXT NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
