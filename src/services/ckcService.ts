import { CLUB_INFO } from '../data/clubData';
import {
  AdminInquiryRow,
  AdminOverviewResponse,
  AdminRegistrationRow,
  AdminWaitlistRow,
  AnnouncementCategory,
  AnnouncementItem,
  AuthSession,
  ContactInquiryPayload,
  PanelPermission,
  PaymentGatewayId,
  PlayerProfile,
  PlayerVerificationResponse,
  RegisterAccountPayload,
  TournamentCategory,
  TournamentInterestDraft,
  UserRole,
} from '../types/ckc';

const STORAGE_KEYS = {
  session: 'ckc_auth_session_v2',
} as const;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export function isValidCkcPlayerIdFormat(value: string): boolean {
  return CLUB_INFO.playerIdPattern.test(value.trim().toUpperCase());
}

export function hasStaffPanelAccess(user?: PlayerProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'player') return true;
  return Array.isArray(user.panelPermissions) && user.panelPermissions.length > 0;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const session = safeReadJson<AuthSession | null>(STORAGE_KEYS.session, null);
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${session.token}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message =
      typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export const ckcService = {
  getSession(): AuthSession | null {
    return safeReadJson<AuthSession | null>(STORAGE_KEYS.session, null);
  },

  async refreshSession(): Promise<AuthSession | null> {
    const existing = ckcService.getSession();
    if (!existing?.token) return null;
    try {
      const data = await apiRequest<{
        mode: 'live_backend';
        user: AuthSession['user'];
      }>('/api/auth/me');
      const updated: AuthSession = {
        mode: 'live_backend',
        token: existing.token,
        user: data.user,
      };
      safeWriteJson(STORAGE_KEYS.session, updated);
      return updated;
    } catch {
      ckcService.signOut();
      return null;
    }
  },

  async registerAccount(params: RegisterAccountPayload): Promise<AuthSession> {
    const data = await apiRequest<{
      mode: 'live_backend';
      token: string;
      user: AuthSession['user'];
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    const session: AuthSession = {
      mode: 'live_backend',
      token: data.token,
      user: data.user,
    };
    safeWriteJson(STORAGE_KEYS.session, session);
    return session;
  },

  async loginAccount(params: {
    identifier: string;
    password: string;
  }): Promise<AuthSession> {
    const data = await apiRequest<{
      mode: 'live_backend';
      token: string;
      user: AuthSession['user'];
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    const session: AuthSession = {
      mode: 'live_backend',
      token: data.token,
      user: data.user,
    };
    safeWriteJson(STORAGE_KEYS.session, session);
    return session;
  },

  signOut(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // Ignore
    }
  },

  async verifyPlayerId(ckcPlayerId: string): Promise<PlayerVerificationResponse> {
    const encoded = encodeURIComponent(ckcPlayerId.trim().toUpperCase());
    return apiRequest<PlayerVerificationResponse>(`/api/players/verify/${encoded}`);
  },

  async createTournamentRegistration(params: {
    categoryId: TournamentCategory['id'];
    playerName: string;
    email: string;
    phone: string;
    city: string;
    ckcPlayerIdInput?: string;
    preferredPaymentGateway: PaymentGatewayId;
  }): Promise<TournamentInterestDraft> {
    const data = await apiRequest<{ registration: TournamentInterestDraft }>(
      '/api/registrations',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    return data.registration;
  },

  async submitInquiry(
    payload: Omit<
      ContactInquiryPayload,
      'id' | 'submittedAtIso' | 'deliveryMode'
    >
  ): Promise<ContactInquiryPayload> {
    return apiRequest<ContactInquiryPayload>('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getAnnouncements(): Promise<AnnouncementItem[]> {
    const data = await apiRequest<{ announcements: AnnouncementItem[] }>(
      '/api/announcements'
    );
    return data.announcements;
  },

  adminApi: {
    getOverview(): Promise<AdminOverviewResponse> {
      return apiRequest<AdminOverviewResponse>('/api/admin/overview');
    },

    async getPlayers(): Promise<PlayerProfile[]> {
      const data = await apiRequest<{ players: PlayerProfile[] }>('/api/admin/players');
      return data.players;
    },

    async createPlayer(params: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      phone?: string;
      fatherName?: string;
      motherName?: string;
      dateOfBirth?: string;
      district?: string;
      state?: string;
      address?: string;
    }): Promise<PlayerProfile> {
      const data = await apiRequest<{ player: PlayerProfile }>('/api/admin/players', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return data.player;
    },

    async updatePlayer(
      userId: string,
      updates: Partial<{
        firstName: string;
        lastName: string;
        fatherName: string;
        motherName: string;
        dateOfBirth: string;
        district: string;
        state: string;
        address: string;
        phone: string;
        playerIdStatus: 'verified' | 'pending_verification';
        isActive: boolean;
      }>
    ): Promise<PlayerProfile> {
      const data = await apiRequest<{ player: PlayerProfile }>(
        `/api/admin/players/${encodeURIComponent(userId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(updates),
        }
      );
      return data.player;
    },

    getUploadUrl(userId: string, kind: 'player_photo' | 'aadhaar_photo'): string {
      const token = ckcService.getSession()?.token ?? '';
      return `/api/admin/uploads/${encodeURIComponent(userId)}/${kind}?token=${encodeURIComponent(token)}`;
    },

    async getRegistrations(): Promise<AdminRegistrationRow[]> {
      const data = await apiRequest<{ registrations: AdminRegistrationRow[] }>(
        '/api/admin/registrations'
      );
      return data.registrations;
    },

    createRegistration(params: {
      categoryId: TournamentCategory['id'];
      playerName: string;
      email: string;
      phone: string;
      city: string;
      ckcPlayerId?: string;
      paymentStatus: 'pending_payment' | 'paid_verified' | 'cancelled';
    }): Promise<{ ok: boolean; id: string }> {
      return apiRequest('/api/admin/registrations', {
        method: 'POST',
        body: JSON.stringify(params),
      });
    },

    updateRegistrationStatus(
      id: string,
      paymentStatus: 'pending_payment' | 'paid_verified' | 'cancelled'
    ): Promise<{ ok: boolean }> {
      return apiRequest(`/api/admin/registrations/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus }),
      });
    },

    async getInquiries(): Promise<AdminInquiryRow[]> {
      const data = await apiRequest<{ inquiries: AdminInquiryRow[] }>(
        '/api/admin/inquiries'
      );
      return data.inquiries;
    },

    updateInquiry(
      id: string,
      updates: { status?: AdminInquiryRow['status']; adminNote?: string }
    ): Promise<{ ok: boolean }> {
      return apiRequest(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    },

    deleteInquiry(id: string): Promise<{ ok: boolean }> {
      return apiRequest(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },

    async getWaitlist(): Promise<AdminWaitlistRow[]> {
      const data = await apiRequest<{ waitlist: AdminWaitlistRow[] }>(
        '/api/admin/waitlist'
      );
      return data.waitlist;
    },

    updateWaitlistStatus(
      id: string,
      status: AdminWaitlistRow['status']
    ): Promise<{ ok: boolean }> {
      return apiRequest(`/api/admin/waitlist/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },

    createAnnouncement(params: {
      category: AnnouncementCategory;
      title: string;
      dateLabel: string;
      statusTag: string;
      summary: string;
      details: string[];
    }): Promise<{ announcement: AnnouncementItem }> {
      return apiRequest('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(params),
      });
    },

    updateAnnouncement(
      id: string,
      updates: Partial<{
        category: AnnouncementCategory;
        title: string;
        dateLabel: string;
        statusTag: string;
        summary: string;
        details: string[];
      }>
    ): Promise<{ ok: boolean }> {
      return apiRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    },

    deleteAnnouncement(id: string): Promise<{ ok: boolean }> {
      return apiRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },

    async getTeamMembers(): Promise<PlayerProfile[]> {
      const data = await apiRequest<{ members: PlayerProfile[] }>('/api/admin/team');
      return data.members;
    },

    async createTeamMember(params: {
      fullName: string;
      username: string;
      email: string;
      password: string;
      role: Exclude<UserRole, 'player'>;
      panelPermissions: PanelPermission[];
      phone?: string;
    }): Promise<PlayerProfile> {
      const data = await apiRequest<{ member: PlayerProfile }>('/api/admin/team', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return data.member;
    },

    async updateTeamMember(
      id: string,
      updates: Partial<{
        role: UserRole;
        panelPermissions: PanelPermission[];
        isActive: boolean;
        newPassword: string;
      }>
    ): Promise<PlayerProfile> {
      const data = await apiRequest<{ member: PlayerProfile }>(
        `/api/admin/team/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(updates),
        }
      );
      return data.member;
    },
  },
};
