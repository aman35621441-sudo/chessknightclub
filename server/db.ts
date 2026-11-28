import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { serverConfig } from './config.ts';

let dbInstance: DatabaseSync | null = null;

function ensureColumns(db: DatabaseSync): void {
  const userCols = new Set(
    (db.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name)
  );

  const userAdditions: [string, string][] = [
    ['username', 'TEXT'],
    ['first_name', 'TEXT'],
    ['last_name', 'TEXT'],
    ['father_name', 'TEXT'],
    ['mother_name', 'TEXT'],
    ['date_of_birth', 'TEXT'],
    ['aadhaar_masked', 'TEXT'],
    ['aadhaar_hash', 'TEXT'],
    ['district', 'TEXT'],
    ['state', 'TEXT'],
    ['address', 'TEXT'],
    ['photo_path', 'TEXT'],
    ['aadhaar_photo_path', 'TEXT'],
    ['agreed_to_club_terms', 'INTEGER NOT NULL DEFAULT 0'],
    ['agreed_at', 'TEXT'],
    ['panel_permissions', "TEXT NOT NULL DEFAULT '[]'"],
    ['is_active', 'INTEGER NOT NULL DEFAULT 1'],
  ];

  for (const [col, definition] of userAdditions) {
    if (!userCols.has(col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${definition};`);
    }
  }

  const inqCols = new Set(
    (db.prepare('PRAGMA table_info(inquiries)').all() as { name: string }[]).map((c) => c.name)
  );
  if (!inqCols.has('status')) {
    db.exec("ALTER TABLE inquiries ADD COLUMN status TEXT NOT NULL DEFAULT 'new';");
  }
  if (!inqCols.has('admin_note')) {
    db.exec('ALTER TABLE inquiries ADD COLUMN admin_note TEXT;');
  }

  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_aadhaar_hash_unique ON users (aadhaar_hash) WHERE aadhaar_hash IS NOT NULL;'
  );
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users (username) WHERE username IS NOT NULL;'
  );
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbDir = path.dirname(serverConfig.dbPath);
  fs.mkdirSync(dbDir, { recursive: true });

  const db = new DatabaseSync(serverConfig.dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE,
      full_name TEXT NOT NULL,
      first_name TEXT,
      last_name TEXT,
      father_name TEXT,
      mother_name TEXT,
      date_of_birth TEXT,
      aadhaar_masked TEXT,
      aadhaar_hash TEXT UNIQUE,
      district TEXT,
      state TEXT,
      address TEXT,
      photo_path TEXT,
      aadhaar_photo_path TEXT,
      agreed_to_club_terms INTEGER NOT NULL DEFAULT 0,
      agreed_at TEXT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT,
      city TEXT,
      birth_year INTEGER,
      role TEXT NOT NULL DEFAULT 'player',
      panel_permissions TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      ckc_player_id TEXT NOT NULL UNIQUE,
      player_id_status TEXT NOT NULL DEFAULT 'verified',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_id_sequences (
      year INTEGER PRIMARY KEY,
      last_seq INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_registrations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      ckc_player_id TEXT,
      tournament_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_name TEXT NOT NULL,
      entry_fee_inr INTEGER NOT NULL,
      player_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      city TEXT NOT NULL,
      preferred_gateway TEXT NOT NULL,
      order_id TEXT,
      payment_id TEXT,
      payment_status TEXT NOT NULL DEFAULT 'pending_payment',
      verification_mode TEXT NOT NULL DEFAULT 'awaiting_gateway_credentials',
      created_at TEXT NOT NULL,
      verified_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS finance_ledger (
      id TEXT PRIMARY KEY,
      registration_id TEXT NOT NULL,
      gateway TEXT NOT NULL,
      order_id TEXT NOT NULL,
      payment_id TEXT,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL,
      verified_by_server INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (registration_id) REFERENCES tournament_registrations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS academy_waitlist (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      city TEXT,
      program_id TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'waitlisted',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      organization TEXT,
      category TEXT NOT NULL,
      target_mailbox TEXT NOT NULL,
      message TEXT NOT NULL,
      mail_status TEXT NOT NULL,
      mail_error TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      admin_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      date_label TEXT NOT NULL,
      status_tag TEXT NOT NULL,
      summary TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '[]',
      created_by TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  ensureColumns(db);

  dbInstance = db;
  return db;
}

export function allocateNextCkcPlayerId(db: DatabaseSync, year = 2026): string {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const existing = db
      .prepare('SELECT last_seq FROM player_id_sequences WHERE year = ?')
      .get(year) as { last_seq: number } | undefined;

    const nextSeq = existing ? existing.last_seq + 1 : 1;

    if (existing) {
      db.prepare('UPDATE player_id_sequences SET last_seq = ? WHERE year = ?').run(
        nextSeq,
        year
      );
    } else {
      db.prepare(
        'INSERT INTO player_id_sequences (year, last_seq) VALUES (?, ?)'
      ).run(year, nextSeq);
    }

    db.exec('COMMIT;');
    return `CKC-${year}-${String(nextSeq).padStart(6, '0')}`;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
