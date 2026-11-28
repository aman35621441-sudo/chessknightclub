import { allocateNextCkcPlayerId, getDb } from './db.ts';
import { type PanelPermission, type UserRole } from './security.ts';
import { getSupabaseAdmin } from './services/supabaseClient.ts';

export interface UserRecord {
  id: string;
  username: string | null;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  father_name: string | null;
  mother_name: string | null;
  date_of_birth: string | null;
  aadhaar_masked: string | null;
  aadhaar_hash: string | null;
  district: string | null;
  state: string | null;
  address: string | null;
  photo_path: string | null;
  aadhaar_photo_path: string | null;
  agreed_to_club_terms: boolean | number;
  agreed_at: string | null;
  email: string;
  password_hash: string;
  phone: string | null;
  city: string | null;
  birth_year: number | null;
  role: UserRole;
  panel_permissions: PanelPermission[] | string;
  is_active: boolean | number;
  ckc_player_id: string;
  player_id_status: string;
  created_at: string;
}

export interface RegistrationRecord {
  id: string;
  user_id: string | null;
  ckc_player_id: string | null;
  tournament_id: string;
  category_id: string;
  category_name: string;
  entry_fee_inr: number;
  player_name: string;
  email: string;
  phone: string;
  city: string;
  preferred_gateway: string;
  order_id: string | null;
  payment_id: string | null;
  payment_status: string;
  verification_mode: string;
  created_at: string;
  verified_at: string | null;
}

export interface InquiryRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  category: string;
  target_mailbox: string;
  message: string;
  mail_status: string;
  mail_error: string | null;
  status?: string;
  admin_note?: string | null;
  created_at: string;
}

export interface WaitlistRecord {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  program_id: string;
  notes: string | null;
  status: string;
  created_at: string;
}

export interface AnnouncementRecord {
  id: string;
  category: 'Tournaments' | 'Academy' | 'Platform';
  title: string;
  date_label: string;
  status_tag: string;
  summary: string;
  details: string[] | string;
  created_by: string | null;
  created_at: string;
}

export function parsePermissions(raw: PanelPermission[] | string | null | undefined): PanelPermission[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PanelPermission[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function parseStringArray(raw: string[] | string | null | undefined): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export const ckcRepository = {
  getEngine(): 'supabase_postgres' | 'sqlite_local' {
    return getSupabaseAdmin() ? 'supabase_postgres' : 'sqlite_local';
  },

  async testConnection(): Promise<{ ok: boolean; engine: string; detail?: string }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from('users').select('id', { count: 'exact', head: true });
      if (error) {
        return {
          ok: false,
          engine: 'supabase_postgres',
          detail: error.message,
        };
      }
      return { ok: true, engine: 'supabase_postgres' };
    }
    getDb();
    return { ok: true, engine: 'sqlite_local' };
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .select('*')
        .eq('email', email)
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as UserRecord | null) ?? null;
    }

    const row = getDb()
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as unknown as UserRecord | undefined;
    return row ?? null;
  },

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    const normalized = username.trim().toLowerCase();
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .select('*')
        .eq('username', normalized)
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as UserRecord | null) ?? null;
    }

    const row = getDb()
      .prepare('SELECT * FROM users WHERE LOWER(username) = ?')
      .get(normalized) as unknown as UserRecord | undefined;
    return row ?? null;
  },

  async findUserByIdentifier(identifier: string): Promise<UserRecord | null> {
    const clean = identifier.trim().toLowerCase();
    if (!clean) return null;
    if (clean.includes('@')) {
      const byEmail = await ckcRepository.findUserByEmail(clean);
      if (byEmail) return byEmail;
    }
    const byUsername = await ckcRepository.findUserByUsername(clean);
    if (byUsername) return byUsername;
    return ckcRepository.findUserByEmail(clean);
  },

  async findUserByAadhaarHash(aadhaarHash: string): Promise<UserRecord | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .select('*')
        .eq('aadhaar_hash', aadhaarHash)
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as UserRecord | null) ?? null;
    }

    const row = getDb()
      .prepare('SELECT * FROM users WHERE aadhaar_hash = ?')
      .get(aadhaarHash) as unknown as UserRecord | undefined;
    return row ?? null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as UserRecord | null) ?? null;
    }

    const row = getDb()
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as unknown as UserRecord | undefined;
    return row ?? null;
  },

  async findPublicPlayerByCkcId(ckcPlayerId: string): Promise<{
    full_name: string;
    city: string | null;
    district: string | null;
    state: string | null;
    player_id_status: string;
    created_at: string;
  } | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .select('full_name, city, district, state, player_id_status, created_at')
        .eq('ckc_player_id', ckcPlayerId)
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return data ?? null;
    }

    const row = getDb()
      .prepare(
        'SELECT full_name, city, district, state, player_id_status, created_at FROM users WHERE ckc_player_id = ?'
      )
      .get(ckcPlayerId) as
      | {
          full_name: string;
          city: string | null;
          district: string | null;
          state: string | null;
          player_id_status: string;
          created_at: string;
        }
      | undefined;
    return row ?? null;
  },

  async allocateCkcPlayerId(year = 2026): Promise<string> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.rpc('allocate_ckc_player_id', {
        p_year: year,
      });
      if (error || typeof data !== 'string') {
        throw new Error(
          `Failed to allocate CKC Player ID in Supabase: ${error?.message ?? 'unknown error'}`
        );
      }
      return data;
    }

    return allocateNextCkcPlayerId(getDb(), year);
  },

  async createUser(user: Omit<UserRecord, 'player_id_status'>): Promise<UserRecord> {
    const sb = getSupabaseAdmin();
    const permissions = parsePermissions(user.panel_permissions);

    if (sb) {
      const insertPayload = {
        ...user,
        panel_permissions: permissions,
        agreed_to_club_terms: Boolean(user.agreed_to_club_terms),
        is_active: user.is_active === undefined ? true : Boolean(user.is_active),
        player_id_status: 'verified',
      };
      const { data, error } = await sb
        .from('users')
        .insert(insertPayload)
        .select('*')
        .single();
      if (error) throw new Error(`Supabase insert user error: ${error.message}`);
      return data as UserRecord;
    }

    const record: UserRecord = {
      ...user,
      panel_permissions: JSON.stringify(permissions),
      agreed_to_club_terms: user.agreed_to_club_terms ? 1 : 0,
      is_active: user.is_active === undefined ? 1 : user.is_active ? 1 : 0,
      player_id_status: 'verified',
    };

    getDb()
      .prepare(
        `INSERT INTO users (
          id, username, full_name, first_name, last_name, father_name, mother_name,
          date_of_birth, aadhaar_masked, aadhaar_hash, district, state, address,
          photo_path, aadhaar_photo_path, agreed_to_club_terms, agreed_at,
          email, password_hash, phone, city, birth_year, role, panel_permissions,
          is_active, ckc_player_id, player_id_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', ?)`
      )
      .run(
        record.id,
        record.username,
        record.full_name,
        record.first_name,
        record.last_name,
        record.father_name,
        record.mother_name,
        record.date_of_birth,
        record.aadhaar_masked,
        record.aadhaar_hash,
        record.district,
        record.state,
        record.address,
        record.photo_path,
        record.aadhaar_photo_path,
        record.agreed_to_club_terms ? 1 : 0,
        record.agreed_at,
        record.email,
        record.password_hash,
        record.phone,
        record.city,
        record.birth_year,
        record.role,
        String(record.panel_permissions),
        record.is_active ? 1 : 0,
        record.ckc_player_id,
        record.created_at
      );

    return record;
  },

  async listAllUsers(): Promise<UserRecord[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as UserRecord[]) ?? [];
    }

    return getDb()
      .prepare('SELECT * FROM users ORDER BY created_at DESC')
      .all() as unknown as UserRecord[];
  },

  async updateUserByAdmin(
    userId: string,
    updates: Partial<{
      full_name: string;
      first_name: string | null;
      last_name: string | null;
      father_name: string | null;
      mother_name: string | null;
      date_of_birth: string | null;
      district: string | null;
      state: string | null;
      address: string | null;
      city: string | null;
      phone: string | null;
      role: UserRole;
      panel_permissions: PanelPermission[];
      is_active: boolean;
      player_id_status: 'pending_verification' | 'verified';
      password_hash: string;
      username: string | null;
    }>
  ): Promise<UserRecord | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('users')
        .update(updates)
        .eq('id', userId)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as UserRecord | null) ?? null;
    }

    const sets: string[] = [];
    const values: (string | number | null)[] = [];

    const push = (col: string, val: string | number | null) => {
      sets.push(`${col} = ?`);
      values.push(val);
    };

    if (updates.full_name !== undefined) push('full_name', updates.full_name);
    if (updates.first_name !== undefined) push('first_name', updates.first_name);
    if (updates.last_name !== undefined) push('last_name', updates.last_name);
    if (updates.father_name !== undefined) push('father_name', updates.father_name);
    if (updates.mother_name !== undefined) push('mother_name', updates.mother_name);
    if (updates.date_of_birth !== undefined) push('date_of_birth', updates.date_of_birth);
    if (updates.district !== undefined) push('district', updates.district);
    if (updates.state !== undefined) push('state', updates.state);
    if (updates.address !== undefined) push('address', updates.address);
    if (updates.city !== undefined) push('city', updates.city);
    if (updates.phone !== undefined) push('phone', updates.phone);
    if (updates.role !== undefined) push('role', updates.role);
    if (updates.panel_permissions !== undefined) {
      push('panel_permissions', JSON.stringify(updates.panel_permissions));
    }
    if (updates.is_active !== undefined) push('is_active', updates.is_active ? 1 : 0);
    if (updates.player_id_status !== undefined) {
      push('player_id_status', updates.player_id_status);
    }
    if (updates.password_hash !== undefined) {
      push('password_hash', updates.password_hash);
    }
    if (updates.username !== undefined) push('username', updates.username);

    if (sets.length === 0) {
      return ckcRepository.findUserById(userId);
    }

    values.push(userId);
    getDb()
      .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
      .run(...values);

    return ckcRepository.findUserById(userId);
  },

  async createRegistrationAndLedger(params: {
    registration: Omit<RegistrationRecord, 'payment_id' | 'verified_at'>;
    ledgerId: string;
  }): Promise<void> {
    const { registration, ledgerId } = params;
    const sb = getSupabaseAdmin();

    if (sb) {
      const { error: regErr } = await sb
        .from('tournament_registrations')
        .insert(registration);
      if (regErr) {
        throw new Error(`Supabase registration error: ${regErr.message}`);
      }

      const { error: ledErr } = await sb.from('finance_ledger').insert({
        id: ledgerId,
        registration_id: registration.id,
        gateway: registration.preferred_gateway,
        order_id: registration.order_id ?? '',
        amount_inr: registration.entry_fee_inr,
        status: registration.payment_status,
        verified_by_server: false,
        created_at: registration.created_at,
      });
      if (ledErr) {
        throw new Error(`Supabase ledger error: ${ledErr.message}`);
      }
      return;
    }

    const db = getDb();
    db.prepare(
      `INSERT INTO tournament_registrations (
        id, user_id, ckc_player_id, tournament_id, category_id, category_name,
        entry_fee_inr, player_name, email, phone, city, preferred_gateway,
        order_id, payment_status, verification_mode, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      registration.id,
      registration.user_id,
      registration.ckc_player_id,
      registration.tournament_id,
      registration.category_id,
      registration.category_name,
      registration.entry_fee_inr,
      registration.player_name,
      registration.email,
      registration.phone,
      registration.city,
      registration.preferred_gateway,
      registration.order_id,
      registration.payment_status,
      registration.verification_mode,
      registration.created_at
    );

    db.prepare(
      `INSERT INTO finance_ledger (
        id, registration_id, gateway, order_id, amount_inr, status, verified_by_server, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      ledgerId,
      registration.id,
      registration.preferred_gateway,
      registration.order_id ?? '',
      registration.entry_fee_inr,
      registration.payment_status,
      registration.created_at
    );
  },

  async findRegistrationByIdAndOrder(
    id: string,
    orderId: string
  ): Promise<RegistrationRecord | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('tournament_registrations')
        .select('*')
        .eq('id', id)
        .eq('order_id', orderId)
        .maybeSingle();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as RegistrationRecord | null) ?? null;
    }

    const row = getDb()
      .prepare('SELECT * FROM tournament_registrations WHERE id = ? AND order_id = ?')
      .get(id, orderId) as unknown as RegistrationRecord | undefined;
    return row ?? null;
  },

  async listRegistrationsForUser(userId: string, email: string): Promise<RegistrationRecord[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('tournament_registrations')
        .select('*')
        .or(`user_id.eq.${userId},email.eq.${email}`)
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as RegistrationRecord[]) ?? [];
    }

    return getDb()
      .prepare(
        `SELECT * FROM tournament_registrations
         WHERE user_id = ? OR email = ?
         ORDER BY created_at DESC`
      )
      .all(userId, email) as unknown as RegistrationRecord[];
  },

  async listAllRegistrations(): Promise<RegistrationRecord[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('tournament_registrations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as RegistrationRecord[]) ?? [];
    }

    return getDb()
      .prepare('SELECT * FROM tournament_registrations ORDER BY created_at DESC')
      .all() as unknown as RegistrationRecord[];
  },

  async markRegistrationPaymentVerified(params: {
    registrationId: string;
    paymentId: string;
    verifiedAt: string;
  }): Promise<void> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error: regErr } = await sb
        .from('tournament_registrations')
        .update({
          payment_id: params.paymentId,
          payment_status: 'paid_verified',
          verification_mode: 'server_hmac_verified',
          verified_at: params.verifiedAt,
        })
        .eq('id', params.registrationId);
      if (regErr) throw new Error(`Supabase error: ${regErr.message}`);

      const { error: ledErr } = await sb
        .from('finance_ledger')
        .update({
          payment_id: params.paymentId,
          status: 'paid_verified',
          verified_by_server: true,
        })
        .eq('registration_id', params.registrationId);
      if (ledErr) throw new Error(`Supabase error: ${ledErr.message}`);
      return;
    }

    const db = getDb();
    db.prepare(
      `UPDATE tournament_registrations
       SET payment_id = ?, payment_status = 'paid_verified', verification_mode = 'server_hmac_verified', verified_at = ?
       WHERE id = ?`
    ).run(params.paymentId, params.verifiedAt, params.registrationId);

    db.prepare(
      `UPDATE finance_ledger
       SET payment_id = ?, status = 'paid_verified', verified_by_server = 1
       WHERE registration_id = ?`
    ).run(params.paymentId, params.registrationId);
  },

  async updateRegistrationStatusByAdmin(params: {
    registrationId: string;
    nextStatus: string;
    verifiedAt: string | null;
  }): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('tournament_registrations')
        .update({
          payment_status: params.nextStatus,
          verification_mode: 'admin_reconciled',
          verified_at: params.verifiedAt,
        })
        .eq('id', params.registrationId)
        .select('id');
      if (error) throw new Error(`Supabase error: ${error.message}`);
      if (!data || data.length === 0) return false;

      await sb
        .from('finance_ledger')
        .update({
          status: params.nextStatus,
          verified_by_server: params.nextStatus === 'paid_verified',
        })
        .eq('registration_id', params.registrationId);
      return true;
    }

    const db = getDb();
    const res = db
      .prepare(
        `UPDATE tournament_registrations
         SET payment_status = ?, verification_mode = 'admin_reconciled', verified_at = ?
         WHERE id = ?`
      )
      .run(params.nextStatus, params.verifiedAt, params.registrationId);
    if (res.changes === 0) return false;

    db.prepare(
      `UPDATE finance_ledger SET status = ?, verified_by_server = ? WHERE registration_id = ?`
    ).run(params.nextStatus, params.nextStatus === 'paid_verified' ? 1 : 0, params.registrationId);
    return true;
  },

  async addAcademyWaitlist(entry: {
    id: string;
    user_id: string | null;
    full_name: string;
    email: string;
    phone: string | null;
    city: string | null;
    notes: string | null;
    created_at: string;
  }): Promise<void> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from('academy_waitlist').insert({
        ...entry,
        program_id: 'ckc-beginner-4week',
        status: 'waitlisted',
      });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return;
    }

    getDb()
      .prepare(
        `INSERT INTO academy_waitlist (
          id, user_id, full_name, email, phone, city, program_id, notes, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'ckc-beginner-4week', ?, 'waitlisted', ?)`
      )
      .run(
        entry.id,
        entry.user_id,
        entry.full_name,
        entry.email,
        entry.phone,
        entry.city,
        entry.notes,
        entry.created_at
      );
  },

  async listAllWaitlist(): Promise<WaitlistRecord[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('academy_waitlist')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as WaitlistRecord[]) ?? [];
    }

    return getDb()
      .prepare('SELECT * FROM academy_waitlist ORDER BY created_at DESC')
      .all() as unknown as WaitlistRecord[];
  },

  async updateWaitlistStatus(id: string, status: string): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('academy_waitlist')
        .update({ status })
        .eq('id', id)
        .select('id');
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return Boolean(data && data.length > 0);
    }

    const res = getDb()
      .prepare('UPDATE academy_waitlist SET status = ? WHERE id = ?')
      .run(status, id);
    return res.changes > 0;
  },

  async createInquiry(inquiry: InquiryRecord): Promise<void> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from('inquiries').insert({
        ...inquiry,
        status: inquiry.status ?? 'new',
        admin_note: inquiry.admin_note ?? null,
      });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return;
    }

    getDb()
      .prepare(
        `INSERT INTO inquiries (
          id, name, email, phone, organization, category, target_mailbox, message, mail_status, mail_error, status, admin_note, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        inquiry.id,
        inquiry.name,
        inquiry.email,
        inquiry.phone,
        inquiry.organization,
        inquiry.category,
        inquiry.target_mailbox,
        inquiry.message,
        inquiry.mail_status,
        inquiry.mail_error,
        inquiry.status ?? 'new',
        inquiry.admin_note ?? null,
        inquiry.created_at
      );
  },

  async listAllInquiries(): Promise<InquiryRecord[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('inquiries')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as InquiryRecord[]) ?? [];
    }

    return getDb()
      .prepare('SELECT * FROM inquiries ORDER BY created_at DESC')
      .all() as unknown as InquiryRecord[];
  },

  async updateInquiryByAdmin(
    id: string,
    updates: { status?: string; admin_note?: string | null }
  ): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('inquiries')
        .update(updates)
        .eq('id', id)
        .select('id');
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return Boolean(data && data.length > 0);
    }

    const sets: string[] = [];
    const values: (string | null)[] = [];
    if (updates.status !== undefined) {
      sets.push('status = ?');
      values.push(updates.status);
    }
    if (updates.admin_note !== undefined) {
      sets.push('admin_note = ?');
      values.push(updates.admin_note);
    }
    if (sets.length === 0) return true;
    values.push(id);
    const res = getDb()
      .prepare(`UPDATE inquiries SET ${sets.join(', ')} WHERE id = ?`)
      .run(...values);
    return res.changes > 0;
  },

  async deleteInquiryByAdmin(id: string): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('inquiries')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return Boolean(data && data.length > 0);
    }

    const res = getDb().prepare('DELETE FROM inquiries WHERE id = ?').run(id);
    return res.changes > 0;
  },

  async listAnnouncements(): Promise<AnnouncementRecord[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return (data as AnnouncementRecord[]) ?? [];
    }

    return getDb()
      .prepare('SELECT * FROM announcements ORDER BY created_at DESC')
      .all() as unknown as AnnouncementRecord[];
  },

  async createAnnouncement(ann: AnnouncementRecord): Promise<AnnouncementRecord> {
    const sb = getSupabaseAdmin();
    const detailsArr = parseStringArray(ann.details);

    if (sb) {
      const { data, error } = await sb
        .from('announcements')
        .insert({ ...ann, details: detailsArr })
        .select('*')
        .single();
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return data as AnnouncementRecord;
    }

    getDb()
      .prepare(
        `INSERT INTO announcements (
          id, category, title, date_label, status_tag, summary, details, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ann.id,
        ann.category,
        ann.title,
        ann.date_label,
        ann.status_tag,
        ann.summary,
        JSON.stringify(detailsArr),
        ann.created_by,
        ann.created_at
      );

    return { ...ann, details: detailsArr };
  },

  async updateAnnouncement(
    id: string,
    updates: Partial<{
      category: 'Tournaments' | 'Academy' | 'Platform';
      title: string;
      date_label: string;
      status_tag: string;
      summary: string;
      details: string[];
    }>
  ): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('announcements')
        .update(updates)
        .eq('id', id)
        .select('id');
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return Boolean(data && data.length > 0);
    }

    const sets: string[] = [];
    const values: string[] = [];
    if (updates.category !== undefined) {
      sets.push('category = ?');
      values.push(updates.category);
    }
    if (updates.title !== undefined) {
      sets.push('title = ?');
      values.push(updates.title);
    }
    if (updates.date_label !== undefined) {
      sets.push('date_label = ?');
      values.push(updates.date_label);
    }
    if (updates.status_tag !== undefined) {
      sets.push('status_tag = ?');
      values.push(updates.status_tag);
    }
    if (updates.summary !== undefined) {
      sets.push('summary = ?');
      values.push(updates.summary);
    }
    if (updates.details !== undefined) {
      sets.push('details = ?');
      values.push(JSON.stringify(updates.details));
    }
    if (sets.length === 0) return true;
    values.push(id);
    const res = getDb()
      .prepare(`UPDATE announcements SET ${sets.join(', ')} WHERE id = ?`)
      .run(...values);
    return res.changes > 0;
  },

  async deleteAnnouncement(id: string): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from('announcements')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw new Error(`Supabase error: ${error.message}`);
      return Boolean(data && data.length > 0);
    }

    const res = getDb().prepare('DELETE FROM announcements WHERE id = ?').run(id);
    return res.changes > 0;
  },

  async getAdminOverview() {
    const sb = getSupabaseAdmin();
    if (sb) {
      const [usersCountRes, regsRes, ledgerRes, inqRes, waitRes] = await Promise.all([
        sb.from('users').select('id', { count: 'exact', head: true }),
        sb
          .from('tournament_registrations')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(25),
        sb.from('finance_ledger').select('amount_inr, status'),
        sb
          .from('inquiries')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(25),
        sb.from('academy_waitlist').select('id', { count: 'exact', head: true }),
      ]);

      const ledgerRows = (ledgerRes.data ?? []) as {
        amount_inr: number;
        status: string;
      }[];

      const verifiedRevenueInr = ledgerRows
        .filter((r) => r.status === 'paid_verified')
        .reduce((sum, r) => sum + Number(r.amount_inr || 0), 0);
      const pendingRevenueInr = ledgerRows
        .filter((r) => r.status === 'pending_payment')
        .reduce((sum, r) => sum + Number(r.amount_inr || 0), 0);

      return {
        metrics: {
          totalPlayers: usersCountRes.count ?? 0,
          totalRegistrations: regsRes.count ?? 0,
          verifiedRevenueInr,
          pendingRevenueInr,
          totalInquiries: inqRes.count ?? 0,
          totalWaitlist: waitRes.count ?? 0,
        },
        recentRegistrations: regsRes.data ?? [],
        recentInquiries: inqRes.data ?? [],
      };
    }

    const db = getDb();
    const userCounts = db
      .prepare('SELECT COUNT(*) AS count FROM users')
      .get() as { count: number };
    const registrationCount = db
      .prepare('SELECT COUNT(*) AS count FROM tournament_registrations')
      .get() as { count: number };
    const verifiedRevenue = db
      .prepare(
        "SELECT COALESCE(SUM(amount_inr), 0) AS total FROM finance_ledger WHERE status = 'paid_verified'"
      )
      .get() as { total: number };
    const pendingRevenue = db
      .prepare(
        "SELECT COALESCE(SUM(amount_inr), 0) AS total FROM finance_ledger WHERE status = 'pending_payment'"
      )
      .get() as { total: number };
    const inquiryCount = db
      .prepare('SELECT COUNT(*) AS count FROM inquiries')
      .get() as { count: number };
    const waitlistCount = db
      .prepare('SELECT COUNT(*) AS count FROM academy_waitlist')
      .get() as { count: number };

    const recentRegistrations = db
      .prepare('SELECT * FROM tournament_registrations ORDER BY created_at DESC LIMIT 25')
      .all();

    const recentInquiries = db
      .prepare('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 25')
      .all();

    return {
      metrics: {
        totalPlayers: userCounts.count,
        totalRegistrations: registrationCount.count,
        verifiedRevenueInr: verifiedRevenue.total,
        pendingRevenueInr: pendingRevenue.total,
        totalInquiries: inquiryCount.count,
        totalWaitlist: waitlistCount.count,
      },
      recentRegistrations,
      recentInquiries,
    };
  },
};
