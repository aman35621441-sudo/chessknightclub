export type UserRole = 'player' | 'admin' | 'finance' | 'marketing' | 'coach';

export type PanelPermission =
  | 'players'
  | 'registrations'
  | 'inquiries'
  | 'academy'
  | 'announcements'
  | 'team';

export type PlayerIdStatus = 'preview' | 'pending_verification' | 'verified';

export interface PlayerProfile {
  id: string;
  username?: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  fatherName?: string;
  motherName?: string;
  dateOfBirth?: string;
  aadhaarMasked?: string;
  district?: string;
  state?: string;
  address?: string;
  photoUploaded?: boolean;
  aadhaarUploaded?: boolean;
  photoPath?: string;
  aadhaarPhotoPath?: string;
  agreedToClubTerms?: boolean;
  agreedAtIso?: string;
  email: string;
  phone?: string;
  city?: string;
  birthYear?: number;
  role: UserRole;
  panelPermissions?: PanelPermission[];
  isActive?: boolean;
  /** Official permanent IDs generated server-side (`CKC-YYYY-NNNNNN`). */
  ckcPlayerId: string;
  playerIdStatus: PlayerIdStatus;
  createdAtIso: string;
}

export interface RegisterAccountPayload {
  firstName: string;
  lastName: string;
  fatherName: string;
  motherName: string;
  dateOfBirth: string;
  aadhaarNumber: string;
  district: string;
  state: string;
  address: string;
  playerPhotoDataUrl: string;
  aadhaarPhotoDataUrl: string;
  email: string;
  phone: string;
  password: string;
  agreedToClubTerms: boolean;
}

export interface AuthSession {
  mode: 'frontend_preview' | 'live_backend';
  token?: string;
  user: PlayerProfile;
}

export type PaymentGatewayId = 'razorpay' | 'cashfree' | 'phonepe' | 'payu';

export type PaymentVerificationState =
  | 'not_connected_phase_1'
  | 'pending_payment'
  | 'paid_verified'
  | 'cancelled';

export interface PrizeTier {
  rankLabel: string;
  cashInr: number | null;
  extras: string[];
  highlighted?: boolean;
}

export interface TournamentCategory {
  id: 'u19' | 'u15' | 'u13' | 'open';
  dayLabel: string;
  name: string;
  eligibilityNote: string;
  entryFeeInr: number;
  categoryPrizePoolInr: number;
  top3Prizes: PrizeTier[];
  meritRecognition: string;
}

export interface TournamentDetails {
  id: string;
  title: string;
  seasonLabel: string;
  organizer: string;
  startDateLabel: string;
  startDateIso: string;
  formatSummary: string;
  publishedTotalPrizeSummaryInr: number;
  categorySumNote: string;
  venueStatus: string;
  timeControlStatus: string;
  roundsStatus: string;
  registrationPhaseStatus: string;
  categories: TournamentCategory[];
  top10RuleSummary: string;
}

export interface TournamentInterestDraft {
  id: string;
  tournamentId: string;
  categoryId: TournamentCategory['id'];
  categoryName: string;
  entryFeeInr: number;
  playerName: string;
  email: string;
  phone: string;
  city: string;
  ckcPlayerId?: string | null;
  preferredPaymentGateway: PaymentGatewayId;
  orderId?: string;
  paymentState: PaymentVerificationState;
  verificationMode?: string;
  gatewayConfigured?: boolean;
  gatewayMessage?: string;
  createdAtIso: string;
}

export interface PlayerVerificationResponse {
  ckcPlayerId: string;
  formatValid: boolean;
  registered: boolean;
  playerName?: string;
  city?: string;
  status?: string;
  issuedAtIso?: string;
  message: string;
}

export interface AcademyWeekModule {
  week: number;
  title: string;
  sessionsCount: number;
  topics: string[];
}

export interface AcademyProgram {
  id: string;
  title: string;
  level: string;
  durationWeeks: number;
  totalSessions: number;
  sessionsPerWeek: number;
  sessionDurationMinutes: string;
  deliveryMode: string;
  batchDateStatus: string;
  summary: string;
  modules: AcademyWeekModule[];
}

export type AnnouncementCategory = 'Tournaments' | 'Academy' | 'Platform';

export interface AnnouncementItem {
  id: string;
  category: AnnouncementCategory;
  title: string;
  dateLabel: string;
  statusTag: string;
  summary: string;
  details: string[];
}

export type InquiryCategory =
  | 'General Inquiry'
  | 'Tournament Query'
  | 'CKC Academy Waitlist'
  | 'School / College Partnership'
  | 'Sponsorship';

export type MailRouteTarget = 'business@chessknightclub.in' | 'chessknightc@gmail.com';

export interface ContactInquiryPayload {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  category: InquiryCategory;
  targetMailbox: MailRouteTarget;
  message: string;
  submittedAtIso: string;
  deliveryMode: 'database_saved' | 'backend_saved' | 'local_preview_and_mailto';
}

export interface PolicyDocument {
  id: 'terms' | 'privacy' | 'refund';
  title: string;
  lastUpdated: string;
  sections: {
    heading: string;
    body: string;
  }[];
}

export interface AdminRegistrationRow {
  id: string;
  user_id: string | null;
  ckc_player_id: string | null;
  category_id: string;
  category_name: string;
  entry_fee_inr: number;
  player_name: string;
  email: string;
  phone: string;
  city: string;
  preferred_gateway: string;
  order_id: string | null;
  payment_status: 'pending_payment' | 'paid_verified' | 'cancelled';
  verification_mode: string;
  created_at: string;
}

export interface AdminInquiryRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  category: string;
  target_mailbox: string;
  message: string;
  status: 'new' | 'in_progress' | 'contacted' | 'resolved';
  admin_note: string | null;
  created_at: string;
}

export interface AdminWaitlistRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  program_id: string;
  notes: string | null;
  status: 'waitlisted' | 'enrolled' | 'cancelled';
  created_at: string;
}

export interface AdminOverviewResponse {
  viewerRole: UserRole;
  viewerPermissions: PanelPermission[];
  storageEngine: string;
  metrics: {
    totalPlayers: number;
    totalRegistrations: number;
    verifiedRevenueInr: number;
    pendingRevenueInr: number;
    totalInquiries: number;
    totalWaitlist: number;
  };
  recentRegistrations: AdminRegistrationRow[];
  recentInquiries: AdminInquiryRow[];
}
