import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { serverConfig } from './config.ts';
import { ckcRepository } from './repository.ts';
import { ALL_PANEL_PERMISSIONS, hashPassword } from './security.ts';
import { createApp } from './app.ts';

const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'ann-mm-s2-2027',
    category: 'Tournaments' as const,
    title: 'Mind Masters Open Chess Tournament — Season 2 Scheduled for 3rd January 2027',
    date_label: 'Official Event Notice',
    status_tag: 'Upcoming • 4-Day Format',
    summary:
      'Chess Knight Club announces Mind Masters Open Chess Tournament — Season 2 starting 3rd January 2027 across Under 19, Under 15, Under 13, and Open categories.',
    details: [
      'Schedule order: Day 1 (Under 19), Day 2 (Under 15), Day 3 (Under 13), and Day 4 (Open Category).',
      'Entry fees: ₹300 for Under 19 / Under 15 / Under 13 and ₹400 for the Open Category.',
      'Open Category 1st Prize is ₹4,000 (out of ₹8,500 Open category pool). Youth categories each feature ₹3,000 in top-3 cash prizes, plus medals & certificates through 10th place.',
      'Venue, round count, and time control will be published in the official circular once finalized.',
    ],
  },
  {
    id: 'ann-player-id-arch',
    category: 'Platform' as const,
    title: 'CKC Player ID System & Official Registration Portal Live',
    date_label: 'Platform Update',
    status_tag: 'Active Registry',
    summary:
      'Every registered member receives a backend-generated permanent CKC Player ID following the CKC-2026-000001 format.',
    details: [
      'Players submit verified profile details, Date of Birth (DD/MM/YYYY), Aadhaar details, and document uploads during registration.',
      'CKC Player IDs can be verified publicly against the official club registry.',
    ],
  },
  {
    id: 'ann-academy-concept',
    category: 'Academy' as const,
    title: 'CKC Academy 4-Week Beginner Program Concept & Waitlist Open',
    date_label: 'Academy Notice',
    status_tag: 'Batch Dates Pending Launch',
    summary:
      'Interested learners and parents can now register interest for our 12-session live online beginner program (3 sessions/week, 45–60 minutes each).',
    details: [
      'Designed for newcomers building strong tactical habits and competitive confidence.',
      'Active batch start dates and seat confirmations will be shared directly with waitlisted applicants upon launch.',
    ],
  },
  {
    id: 'ann-partnerships',
    category: 'Platform' as const,
    title: 'Institutional Partnerships & Sponsorship Desk Now Accepting Inquiries',
    date_label: 'Partnerships',
    status_tag: 'Schools • Colleges • Sponsors',
    summary:
      'Schools, colleges, and community sponsors looking to collaborate with Chess Knight Club can reach our partnerships desk directly.',
    details: [
      'Write to business@chessknightclub.in for school/college workshops, inter-institutional tournaments, or Mind Masters Season 2 sponsorship inquiries.',
      'General player queries can also be sent to chessknightc@gmail.com.',
    ],
  },
];

async function ensureBootstrapAdmin() {
  const adminUsername = process.env.CKC_BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
  const adminEmail =
    process.env.CKC_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase() ||
    (adminUsername ? `${adminUsername}@chessknightclub.in` : '');
  const adminPassword = process.env.CKC_BOOTSTRAP_ADMIN_PASSWORD?.trim();
  if (!adminPassword || (!adminUsername && !adminEmail)) return;

  try {
    const existingByUsername = adminUsername
      ? await ckcRepository.findUserByUsername(adminUsername)
      : null;
    const existingByEmail = adminEmail
      ? await ckcRepository.findUserByEmail(adminEmail)
      : null;
    const existing = existingByUsername ?? existingByEmail;

    if (!existing) {
      const ckcPlayerId = await ckcRepository.allocateCkcPlayerId(2026);
      const nowIso = new Date().toISOString();
      await ckcRepository.createUser({
        id: `usr_admin_${Date.now()}`,
        username: adminUsername ?? null,
        full_name: 'CKC Administrator',
        first_name: 'CKC',
        last_name: 'Administrator',
        father_name: null,
        mother_name: null,
        date_of_birth: null,
        aadhaar_masked: null,
        aadhaar_hash: null,
        district: null,
        state: null,
        address: null,
        photo_path: null,
        aadhaar_photo_path: null,
        agreed_to_club_terms: true,
        agreed_at: nowIso,
        email: adminEmail,
        password_hash: hashPassword(adminPassword),
        phone: null,
        city: null,
        birth_year: null,
        role: 'admin',
        panel_permissions: ALL_PANEL_PERMISSIONS,
        is_active: true,
        ckc_player_id: ckcPlayerId,
        created_at: nowIso,
      });
      console.log(`[CKC] Bootstrap admin account ready (${ckcPlayerId}).`);
    } else {
      // Ensure role, username, active status, and permissions stay synced with bootstrap config
      await ckcRepository.updateUserByAdmin(existing.id, {
        username: adminUsername ?? existing.username,
        role: 'admin',
        panel_permissions: ALL_PANEL_PERMISSIONS,
        is_active: true,
        password_hash: hashPassword(adminPassword),
      });
    }
  } catch (err) {
    console.warn(
      '[CKC] Admin bootstrap skipped:',
      err instanceof Error ? err.message : err
    );
  }
}

async function ensureDefaultAnnouncements() {
  try {
    const existing = await ckcRepository.listAnnouncements();
    if (existing.length > 0) return;
    const now = Date.now();
    for (let i = 0; i < DEFAULT_ANNOUNCEMENTS.length; i++) {
      const item = DEFAULT_ANNOUNCEMENTS[i];
      await ckcRepository.createAnnouncement({
        ...item,
        created_by: null,
        created_at: new Date(now - i * 1000).toISOString(),
      });
    }
  } catch (err) {
    console.warn(
      '[CKC] Announcement seed skipped:',
      err instanceof Error ? err.message : err
    );
  }
}

async function ensureDefaultTournaments() {
  try {
    const existing = await ckcRepository.listTournaments({
      includeUnpublished: true,
      includeArchived: true,
    });
    if (existing.length > 0) return;

    const nowIso = new Date().toISOString();
    await ckcRepository.createTournamentWithCategories(
      {
        id: 'mind-masters-open-s2',
        slug: 'mind-masters-open-season-2',
        title: 'Mind Masters Open Chess Tournament',
        season_label: 'Season 2',
        description:
          '4-Day Format over-the-board chess tournament featuring U19, U15, U13, and Open categories with Top 10 recognition in every category.',
        organizer: 'Chess Knight Club',
        contact_email: serverConfig.emails.support,
        contact_phone: null,
        poster_path: null,
        gallery_paths: [],
        start_date_label: '3rd January 2027',
        start_date_iso: '2027-01-03',
        registration_open_at: null,
        registration_close_at: null,
        venue: 'To be confirmed',
        format_summary: '4-Day Format • 4 Categories (1 Category Featured Per Day)',
        time_control: 'To be confirmed',
        rounds: 'To be confirmed',
        rules_text:
          'Top 10 recognition in every category: 1st–3rd place receive Cash Prize + Medal + Certificate; 4th–10th place receive Medal + Certificate (no cash prize).',
        eligibility_text: 'Open to eligible youth (U13 / U15 / U19) and Open category players.',
        capacity: null,
        default_fee_inr: 300,
        prize_pool_inr: 16000,
        prize_summary_note:
          'Published total prize pool summary is ₹16,000 (the four individual category breakdowns below sum to ₹16,500: ₹8,500 + ₹3,000 + ₹3,000 + ₹3,000).',
        sponsors: [],
        status: 'registration_open',
        is_published: true,
        is_featured: true,
        is_archived: false,
        created_by: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      [
        {
          id: 'mind-masters-open-s2__u19',
          tournament_id: 'mind-masters-open-s2',
          category_key: 'u19',
          name: 'Under 19',
          day_label: 'Day 1 • Starts 3rd January 2027',
          event_date: '2027-01-03',
          schedule_text: 'Day 1 Schedule TBA',
          registration_deadline: null,
          entry_fee_inr: 300,
          max_seats: null,
          min_age: null,
          max_age: 19,
          eligibility_note: 'Youth category for players meeting Under-19 tournament cutoff rules.',
          category_prize_pool_inr: 3000,
          first_prize_inr: 1500,
          second_prize_inr: 1000,
          third_prize_inr: 500,
          merit_recognition: '4th – 10th Place: Medal + Certificate (no cash prize)',
          is_enabled: true,
          registration_open: true,
          sort_order: 1,
          updated_at: nowIso,
        },
        {
          id: 'mind-masters-open-s2__u15',
          tournament_id: 'mind-masters-open-s2',
          category_key: 'u15',
          name: 'Under 15',
          day_label: 'Day 2',
          event_date: '2027-01-04',
          schedule_text: 'Day 2 Schedule TBA',
          registration_deadline: null,
          entry_fee_inr: 300,
          max_seats: null,
          min_age: null,
          max_age: 15,
          eligibility_note: 'Junior category for players meeting Under-15 tournament cutoff rules.',
          category_prize_pool_inr: 3000,
          first_prize_inr: 1500,
          second_prize_inr: 1000,
          third_prize_inr: 500,
          merit_recognition: '4th – 10th Place: Medal + Certificate (no cash prize)',
          is_enabled: true,
          registration_open: true,
          sort_order: 2,
          updated_at: nowIso,
        },
        {
          id: 'mind-masters-open-s2__u13',
          tournament_id: 'mind-masters-open-s2',
          category_key: 'u13',
          name: 'Under 13',
          day_label: 'Day 3',
          event_date: '2027-01-05',
          schedule_text: 'Day 3 Schedule TBA',
          registration_deadline: null,
          entry_fee_inr: 300,
          max_seats: null,
          min_age: null,
          max_age: 13,
          eligibility_note: 'Sub-junior category for players meeting Under-13 tournament cutoff rules.',
          category_prize_pool_inr: 3000,
          first_prize_inr: 1500,
          second_prize_inr: 1000,
          third_prize_inr: 500,
          merit_recognition: '4th – 10th Place: Medal + Certificate (no cash prize)',
          is_enabled: true,
          registration_open: true,
          sort_order: 3,
          updated_at: nowIso,
        },
        {
          id: 'mind-masters-open-s2__open',
          tournament_id: 'mind-masters-open-s2',
          category_key: 'open',
          name: 'Open Category',
          day_label: 'Day 4',
          event_date: '2027-01-06',
          schedule_text: 'Day 4 Schedule TBA',
          registration_deadline: null,
          entry_fee_inr: 400,
          max_seats: null,
          min_age: null,
          max_age: null,
          eligibility_note: 'Open to all eligible players across age groups.',
          category_prize_pool_inr: 8500,
          first_prize_inr: 4000,
          second_prize_inr: 3000,
          third_prize_inr: 1500,
          merit_recognition: '4th – 10th Place: Medal + Certificate (no cash prize)',
          is_enabled: true,
          registration_open: true,
          sort_order: 4,
          updated_at: nowIso,
        },
      ]
    );
    console.log('[CKC] Seeded Mind Masters Open Season 2 & 4 categories.');
  } catch (err) {
    console.warn(
      '[CKC] Tournament seed skipped:',
      err instanceof Error ? err.message : err
    );
  }
}

const app = createApp();
void ensureBootstrapAdmin()
  .then(() => ensureDefaultAnnouncements())
  .then(() => ensureDefaultTournaments());

// Serve built frontend in production if dist/ exists
const distPath = path.resolve(process.cwd(), 'dist');
if (serverConfig.nodeEnv === 'production' && fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(serverConfig.port, '127.0.0.1', () => {
  const engine = ckcRepository.getEngine();
  console.log(
    `[CKC API] Running on http://127.0.0.1:${serverConfig.port} (Storage: ${
      engine === 'supabase_postgres'
        ? `Supabase Postgres (${serverConfig.supabase.url})`
        : `Local SQLite fallback (${serverConfig.dbPath})`
    })`
  );
  if (!serverConfig.hasExplicitJwtSecret) {
    console.log(
      '[CKC API] Using ephemeral dev JWT secret. Set CKC_JWT_SECRET in .env for persistent sessions across restarts.'
    );
  }
});
