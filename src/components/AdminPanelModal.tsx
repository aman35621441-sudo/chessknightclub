import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Eye,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ckcService } from '../services/ckcService';
import {
  AdminInquiryRow,
  AdminOverviewResponse,
  AdminRegistrationRow,
  AdminWaitlistRow,
  AnnouncementCategory,
  AnnouncementItem,
  AuthSession,
  PanelPermission,
  PlayerProfile,
  TournamentCategory,
  UserRole,
} from '../types/ckc';

interface AdminPanelModalProps {
  isOpen: boolean;
  session: AuthSession | null;
  onClose: () => void;
  onSignOut: () => void;
  onAnnouncementsChanged: () => void;
}

type AdminTabId =
  | 'overview'
  | 'players'
  | 'registrations'
  | 'inquiries'
  | 'academy'
  | 'announcements'
  | 'team';

const PERMISSION_LABELS: Record<PanelPermission, string> = {
  players: 'Players & KYC Directory',
  registrations: 'Tournament Registrations & Finance',
  inquiries: 'Contact Us Messages',
  academy: 'Academy Waitlist',
  announcements: 'Announcements CMS',
  team: 'Create & Manage Member Panels',
};

const ALL_PERMISSIONS: PanelPermission[] = [
  'players',
  'registrations',
  'inquiries',
  'academy',
  'announcements',
  'team',
];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  session,
  onClose,
  onSignOut,
  onAnnouncementsChanged,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [registrations, setRegistrations] = useState<AdminRegistrationRow[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryRow[]>([]);
  const [waitlist, setWaitlist] = useState<AdminWaitlistRow[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<PlayerProfile[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<PlayerProfile | null>(null);
  const [showAddPlayer, setShowAddPlayer] = useState(false);

  const [newPlayerForm, setNewPlayerForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    fatherName: '',
    motherName: '',
    dateOfBirth: '',
    district: '',
    state: '',
    address: '',
  });

  const [showAddReg, setShowAddReg] = useState(false);
  const [newRegForm, setNewRegForm] = useState({
    categoryId: 'open' as TournamentCategory['id'],
    playerName: '',
    email: '',
    phone: '',
    city: '',
    ckcPlayerId: '',
    paymentStatus: 'pending_payment' as AdminRegistrationRow['payment_status'],
  });

  const [editingInquiry, setEditingInquiry] = useState<AdminInquiryRow | null>(null);
  const [inquiryNoteInput, setInquiryNoteInput] = useState('');

  const [showAnnForm, setShowAnnForm] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annForm, setAnnForm] = useState({
    category: 'Tournaments' as AnnouncementCategory,
    title: '',
    dateLabel: 'Official Notice',
    statusTag: 'Active',
    summary: '',
    detailsText: '',
  });

  const [showAddTeam, setShowAddTeam] = useState(false);
  const [newTeamForm, setNewTeamForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    role: 'finance' as Exclude<UserRole, 'player'>,
    panelPermissions: ['registrations', 'players'] as PanelPermission[],
  });
  const [editingTeamMember, setEditingTeamMember] = useState<PlayerProfile | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const allowedPermissions: PanelPermission[] =
    session?.user.role === 'admin'
      ? ALL_PERMISSIONS
      : session?.user.panelPermissions ?? [];

  const canAccess = useCallback(
    (perm: PanelPermission) =>
      session?.user.role === 'admin' || allowedPermissions.includes(perm),
    [allowedPermissions, session?.user.role]
  );

  const loadPanelData = useCallback(async () => {
    if (!isOpen || !session) return;
    setLoading(true);
    setError('');
    try {
      const ov = await ckcService.adminApi.getOverview();
      setOverview(ov);

      const tasks: Promise<void>[] = [];
      if (canAccess('players')) {
        tasks.push(ckcService.adminApi.getPlayers().then(setPlayers));
      }
      if (canAccess('registrations')) {
        tasks.push(ckcService.adminApi.getRegistrations().then(setRegistrations));
      }
      if (canAccess('inquiries')) {
        tasks.push(ckcService.adminApi.getInquiries().then(setInquiries));
      }
      if (canAccess('academy')) {
        tasks.push(ckcService.adminApi.getWaitlist().then(setWaitlist));
      }
      if (canAccess('announcements')) {
        tasks.push(ckcService.getAnnouncements().then(setAnnouncements));
      }
      if (session.user.role === 'admin') {
        tasks.push(ckcService.adminApi.getTeamMembers().then(setTeamMembers));
      }

      await Promise.all(tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load panel data.');
    } finally {
      setLoading(false);
    }
  }, [canAccess, isOpen, session]);

  useEffect(() => {
    if (isOpen) {
      void loadPanelData();
    }
  }, [isOpen, loadPanelData]);

  if (!isOpen || !session) return null;

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 4000);
  };

  const filteredPlayers = players.filter((p) => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.ckcPlayerId.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      (p.district ?? '').toLowerCase().includes(q) ||
      (p.state ?? '').toLowerCase().includes(q)
    );
  });

  const handleSavePlayerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    setError('');
    try {
      const updated = await ckcService.adminApi.updatePlayer(editingPlayer.id, {
        firstName: editingPlayer.firstName,
        lastName: editingPlayer.lastName,
        fatherName: editingPlayer.fatherName,
        motherName: editingPlayer.motherName,
        dateOfBirth: editingPlayer.dateOfBirth,
        district: editingPlayer.district,
        state: editingPlayer.state,
        address: editingPlayer.address,
        phone: editingPlayer.phone,
        playerIdStatus:
          editingPlayer.playerIdStatus === 'pending_verification'
            ? 'pending_verification'
            : 'verified',
        isActive: editingPlayer.isActive,
      });
      setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditingPlayer(null);
      showToast(`Updated ${updated.fullName} (${updated.ckcPlayerId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update player.');
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = await ckcService.adminApi.createPlayer(newPlayerForm);
      setPlayers((prev) => [created, ...prev]);
      setShowAddPlayer(false);
      setNewPlayerForm({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        phone: '',
        fatherName: '',
        motherName: '',
        dateOfBirth: '',
        district: '',
        state: '',
        address: '',
      });
      showToast(`Created player ${created.fullName} (${created.ckcPlayerId}).`);
      void loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create player.');
    }
  };

  const handleCreateManualRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await ckcService.adminApi.createRegistration(newRegForm);
      setShowAddReg(false);
      setNewRegForm({
        categoryId: 'open',
        playerName: '',
        email: '',
        phone: '',
        city: '',
        ckcPlayerId: '',
        paymentStatus: 'pending_payment',
      });
      showToast('Tournament registration added.');
      await loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add registration.');
    }
  };

  const handleUpdateRegStatus = async (
    id: string,
    paymentStatus: AdminRegistrationRow['payment_status']
  ) => {
    setError('');
    try {
      await ckcService.adminApi.updateRegistrationStatus(id, paymentStatus);
      showToast('Registration payment status updated.');
      await loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleSaveInquiryUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInquiry) return;
    setError('');
    try {
      await ckcService.adminApi.updateInquiry(editingInquiry.id, {
        status: editingInquiry.status,
        adminNote: inquiryNoteInput,
      });
      setEditingInquiry(null);
      showToast('Contact inquiry updated.');
      await loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update inquiry.');
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    setError('');
    try {
      await ckcService.adminApi.deleteInquiry(id);
      showToast('Inquiry deleted.');
      await loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete inquiry.');
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const details = annForm.detailsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editingAnnId) {
        await ckcService.adminApi.updateAnnouncement(editingAnnId, {
          category: annForm.category,
          title: annForm.title,
          dateLabel: annForm.dateLabel,
          statusTag: annForm.statusTag,
          summary: annForm.summary,
          details,
        });
        showToast('Announcement updated on website.');
      } else {
        await ckcService.adminApi.createAnnouncement({
          category: annForm.category,
          title: annForm.title,
          dateLabel: annForm.dateLabel,
          statusTag: annForm.statusTag,
          summary: annForm.summary,
          details,
        });
        showToast('Announcement published to website.');
      }
      setShowAnnForm(false);
      setEditingAnnId(null);
      setAnnForm({
        category: 'Tournaments',
        title: '',
        dateLabel: 'Official Notice',
        statusTag: 'Active',
        summary: '',
        detailsText: '',
      });
      onAnnouncementsChanged();
      await loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save announcement.');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    setError('');
    try {
      await ckcService.adminApi.deleteAnnouncement(id);
      onAnnouncementsChanged();
      showToast('Announcement removed.');
      await loadPanelData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete announcement.');
    }
  };

  const handleCreateTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = await ckcService.adminApi.createTeamMember(newTeamForm);
      setTeamMembers((prev) => [created, ...prev]);
      setShowAddTeam(false);
      setNewTeamForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        phone: '',
        role: 'finance',
        panelPermissions: ['registrations', 'players'],
      });
      showToast(`Created member panel for ${created.username ?? created.fullName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create member panel.');
    }
  };

  const handleSaveTeamMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeamMember) return;
    setError('');
    try {
      const updated = await ckcService.adminApi.updateTeamMember(editingTeamMember.id, {
        role: editingTeamMember.role,
        panelPermissions: editingTeamMember.panelPermissions,
        isActive: editingTeamMember.isActive,
        newPassword: resetPasswordInput.trim() || undefined,
      });
      setTeamMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setEditingTeamMember(null);
      setResetPasswordInput('');
      showToast(`Updated panel access for ${updated.username ?? updated.fullName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member.');
    }
  };

  const navItems: {
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    badge?: number;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      id: 'players',
      label: 'Players & KYC',
      icon: Users,
      visible: canAccess('players'),
      badge: overview?.metrics.totalPlayers,
    },
    {
      id: 'registrations',
      label: 'Registrations & Finance',
      icon: Award,
      visible: canAccess('registrations'),
      badge: overview?.metrics.totalRegistrations,
    },
    {
      id: 'inquiries',
      label: 'Contact Us Messages',
      icon: MessageSquare,
      visible: canAccess('inquiries'),
      badge: overview?.metrics.totalInquiries,
    },
    {
      id: 'academy',
      label: 'Academy Waitlist',
      icon: GraduationCap,
      visible: canAccess('academy'),
      badge: overview?.metrics.totalWaitlist,
    },
    {
      id: 'announcements',
      label: 'Announcements CMS',
      icon: Megaphone,
      visible: canAccess('announcements'),
    },
    {
      id: 'team',
      label: 'Member Panels (Team)',
      icon: ShieldCheck,
      visible: session.user.role === 'admin',
    },
  ];

  return (
    <div
      className="bg-black/45 backdrop-blur-2xl fixed inset-0 z-50 flex flex-col text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Chess Knight Club Admin and Member Panel"
    >
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/70 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-white/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Website
          </button>
          <div>
            <p className="font-display text-base font-bold text-white">
              CKC {session.user.role === 'admin' ? 'Admin Control Panel' : 'Member Panel'}
            </p>
            <p className="font-mono-id text-[11px] text-zinc-400">
              Signed in as {session.user.username ?? session.user.email} • Role:{' '}
              {session.user.role.toUpperCase()} • Storage: {overview?.storageEngine ?? '...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadPanelData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-white/50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="inline-flex items-center gap-1.5 rounded bg-white hover:bg-zinc-200 px-3.5 py-1.5 text-xs font-bold text-black hover:opacity-90"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-white/10 bg-black/50 p-4 backdrop-blur-xl md:block">
          <nav className="space-y-1">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-white text-black'
                        : 'text-zinc-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono-id text-[10px] ${
                          active ? 'bg-black/25 text-black' : 'bg-white/10 text-zinc-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>
        </aside>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap gap-2 md:hidden">
            {navItems
              .filter((i) => i.visible)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${
                    activeTab === item.id
                      ? 'bg-white text-black'
                      : 'border border-white/15 bg-black/50 text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}
          {feedback && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-xs font-medium text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {feedback}
            </div>
          )}

          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <div className="liquid-glass rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase text-zinc-400">
                    Total Players
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {overview.metrics.totalPlayers}
                  </p>
                </div>
                <div className="liquid-glass rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase text-zinc-400">
                    Event Entries
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {overview.metrics.totalRegistrations}
                  </p>
                </div>
                <div className="liquid-glass rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase text-zinc-400">
                    Verified Revenue
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-emerald-400">
                    ₹{overview.metrics.verifiedRevenueInr.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="liquid-glass rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase text-zinc-400">
                    Pending Revenue
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-zinc-200">
                    ₹{overview.metrics.pendingRevenueInr.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="liquid-glass rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase text-zinc-400">
                    Contact Messages
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {overview.metrics.totalInquiries}
                  </p>
                </div>
                <div className="liquid-glass rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase text-zinc-400">
                    Academy Waitlist
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {overview.metrics.totalWaitlist}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {canAccess('inquiries') && (
                  <div className="liquid-glass rounded-xl p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-white">
                        Latest Contact Us Messages
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('inquiries')}
                        className="text-xs font-semibold text-white hover:underline"
                      >
                        Open All →
                      </button>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {overview.recentInquiries.length === 0 ? (
                        <p className="text-xs text-zinc-400">No inquiries yet.</p>
                      ) : (
                        overview.recentInquiries.slice(0, 5).map((inq) => (
                          <div
                            key={inq.id}
                            className="rounded-lg border border-white/10 bg-black/45 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <strong className="text-white">{inq.name}</strong>
                              <span className="rounded border border-white/15 bg-black/60 px-2 py-0.5 font-mono-id text-[10px] uppercase text-zinc-200">
                                {inq.status ?? 'new'}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-zinc-300">
                              {inq.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {canAccess('registrations') && (
                  <div className="liquid-glass rounded-xl p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-white">
                        Latest Tournament Registrations
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('registrations')}
                        className="text-xs font-semibold text-white hover:underline"
                      >
                        Open All →
                      </button>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {overview.recentRegistrations.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No tournament registrations yet.
                        </p>
                      ) : (
                        overview.recentRegistrations.slice(0, 5).map((reg) => (
                          <div
                            key={reg.id}
                            className="flex items-center justify-between rounded-lg border border-white/10 bg-black/45 p-3 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-white">
                                {reg.player_name} — {reg.category_name}
                              </p>
                              <p className="text-zinc-400">{reg.email}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono-id font-bold text-white">
                                ₹{reg.entry_fee_inr}
                              </p>
                              <span className="font-mono-id text-[10px] uppercase text-zinc-200">
                                {reg.payment_status}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. PLAYERS & KYC */}
          {activeTab === 'players' && canAccess('players') && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="search"
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Search by name, CKC ID, email, district, or state..."
                  className="w-full max-w-md rounded border border-white/15 bg-black/60 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-white/50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAddPlayer(true)}
                  className="inline-flex items-center gap-1.5 rounded bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-bold text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Player
                </button>
              </div>

              <div className="liquid-glass overflow-x-auto rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-black/50 text-[11px] uppercase text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">CKC ID</th>
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Parents</th>
                      <th className="px-4 py-3">DOB &amp; Aadhaar</th>
                      <th className="px-4 py-3">District / State</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredPlayers.map((p) => (
                      <tr key={p.id} className="hover:bg-white/5">
                        <td className="px-4 py-3 font-mono-id font-semibold text-zinc-200">
                          {p.ckcPlayerId}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{p.fullName}</p>
                          <p className="text-[11px] text-zinc-400">
                            Role: {p.role} • {p.playerIdStatus}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-zinc-200">
                          <p>F: {p.fatherName || '—'}</p>
                          <p>M: {p.motherName || '—'}</p>
                        </td>
                        <td className="px-4 py-3 font-mono-id text-[11px]">
                          <p className="text-white">{p.dateOfBirth || '—'}</p>
                          <p className="text-zinc-400">{p.aadhaarMasked || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-zinc-200">
                          {p.district || p.state
                            ? `${p.district ?? ''}, ${p.state ?? ''}`
                            : p.city || '—'}
                        </td>
                        <td className="px-4 py-3 text-[11px]">
                          <p className="text-white">{p.email}</p>
                          <p className="text-zinc-400">{p.phone || '—'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedPlayer(p)}
                              className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-white/50"
                            >
                              <Eye className="h-3 w-3" />
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPlayer(p)}
                              className="rounded bg-white px-2.5 py-1 text-[11px] font-bold text-black"
                            >
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredPlayers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-xs text-zinc-400">
                          No matching player accounts found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. REGISTRATIONS & FINANCE */}
          {activeTab === 'registrations' && canAccess('registrations') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">
                  Mind Masters Season 2 — Registrations &amp; Finance
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddReg(true)}
                  className="inline-flex items-center gap-1.5 rounded bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-bold text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Registration
                </button>
              </div>

              <div className="liquid-glass overflow-x-auto rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-black/50 text-[11px] uppercase text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Category &amp; Fee</th>
                      <th className="px-4 py-3">Order &amp; Gateway</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Change Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {registrations.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{r.player_name}</p>
                          <p className="text-[11px] text-zinc-400">
                            {r.email} • {r.phone} • {r.city}
                          </p>
                          {r.ckc_player_id && (
                            <p className="font-mono-id text-[10px] text-zinc-200">
                              {r.ckc_player_id}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{r.category_name}</p>
                          <p className="font-mono-id font-bold text-zinc-200">
                            ₹{r.entry_fee_inr}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono-id text-[11px]">
                          <p className="text-white">{r.order_id ?? '—'}</p>
                          <p className="uppercase text-zinc-400">{r.preferred_gateway}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded px-2.5 py-1 font-mono-id text-[10px] font-semibold uppercase ${
                              r.payment_status === 'paid_verified'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : r.payment_status === 'cancelled'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {r.payment_status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={r.payment_status}
                            onChange={(e) =>
                              void handleUpdateRegStatus(
                                r.id,
                                e.target.value as AdminRegistrationRow['payment_status']
                              )
                            }
                            className="rounded border border-white/15 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="pending_payment">pending_payment</option>
                            <option value="paid_verified">paid_verified</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {registrations.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs text-zinc-400">
                          No tournament registrations recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. CONTACT US MESSAGES */}
          {activeTab === 'inquiries' && canAccess('inquiries') && (
            <div className="space-y-4">
              <h3 className="font-display text-lg font-bold text-white">
                Contact Us Messages Inbox ({inquiries.length})
              </h3>
              <div className="grid gap-4">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="liquid-glass rounded-xl p-5 shadow-xl"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-white/25 bg-white/10 px-2.5 py-1 font-mono-id text-[10px] font-semibold uppercase text-zinc-200">
                            {inq.category}
                          </span>
                          <span className="rounded border border-white/15 bg-black/50 px-2.5 py-1 font-mono-id text-[10px] font-semibold uppercase text-white">
                            {inq.status ?? 'new'}
                          </span>
                          <span className="font-mono-id text-[11px] text-zinc-400">
                            {new Date(inq.created_at).toLocaleString()}
                          </span>
                        </div>
                        <h4 className="mt-2 font-display text-base font-bold text-white">
                          {inq.name} — {inq.email}
                        </h4>
                        <p className="text-xs text-zinc-300">
                          Phone: {inq.phone || 'N/A'} • Org: {inq.organization || 'N/A'} •
                          Dept: {inq.target_mailbox}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingInquiry(inq);
                            setInquiryNoteInput(inq.admin_note ?? '');
                          }}
                          className="rounded bg-white px-3 py-1.5 text-xs font-bold text-black"
                        >
                          Update Status / Note
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteInquiry(inq.id)}
                          className="rounded border border-rose-500/35 p-1.5 text-rose-400 hover:bg-rose-950/50"
                          title="Delete inquiry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap rounded-lg border border-white/10 bg-black/45 p-3.5 text-xs leading-relaxed text-zinc-200">
                      {inq.message}
                    </p>
                    {inq.admin_note && (
                      <p className="mt-2 text-xs text-zinc-200">
                        <strong>Admin Note:</strong> {inq.admin_note}
                      </p>
                    )}
                  </div>
                ))}
                {inquiries.length === 0 && (
                  <div className="liquid-glass rounded-xl p-8 text-center text-xs text-zinc-400">
                    No Contact Us messages received yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. ACADEMY WAITLIST */}
          {activeTab === 'academy' && canAccess('academy') && (
            <div className="space-y-4">
              <h3 className="font-display text-lg font-bold text-white">
                CKC Academy 4-Week Waitlist ({waitlist.length})
              </h3>
              <div className="liquid-glass overflow-x-auto rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-black/50 text-[11px] uppercase text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Applicant</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Notes</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {waitlist.map((w) => (
                      <tr key={w.id}>
                        <td className="px-4 py-3 font-semibold text-white">{w.full_name}</td>
                        <td className="px-4 py-3 text-[11px] text-zinc-200">
                          {w.email} • {w.phone || '—'} • {w.city || '—'}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-zinc-400">
                          {w.notes || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={w.status}
                            onChange={(e) => {
                              const next = e.target.value as AdminWaitlistRow['status'];
                              void ckcService.adminApi
                                .updateWaitlistStatus(w.id, next)
                                .then(() => {
                                  showToast('Waitlist status updated.');
                                  return loadPanelData();
                                });
                            }}
                            className="rounded border border-white/15 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="waitlisted">waitlisted</option>
                            <option value="enrolled">enrolled</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {waitlist.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-xs text-zinc-400">
                          No Academy waitlist entries yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. ANNOUNCEMENTS CMS */}
          {activeTab === 'announcements' && canAccess('announcements') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">
                  Website Announcements Manager
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAnnId(null);
                    setAnnForm({
                      category: 'Tournaments',
                      title: '',
                      dateLabel: 'Official Notice',
                      statusTag: 'Active',
                      summary: '',
                      detailsText: '',
                    });
                    setShowAnnForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-bold text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Announcement
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="liquid-glass rounded-xl p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded border border-white/25 bg-white/10 px-2.5 py-1 font-mono-id text-[10px] font-semibold uppercase text-zinc-200">
                        {a.category} • {a.statusTag}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAnnId(a.id);
                            setAnnForm({
                              category: a.category,
                              title: a.title,
                              dateLabel: a.dateLabel,
                              statusTag: a.statusTag,
                              summary: a.summary,
                              detailsText: a.details.join('\n'),
                            });
                            setShowAnnForm(true);
                          }}
                          className="rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-white/50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAnnouncement(a.id)}
                          className="rounded border border-rose-500/35 p-1 text-rose-400 hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <h4 className="mt-2.5 font-display text-sm font-bold text-white">
                      {a.title}
                    </h4>
                    <p className="mt-1.5 text-xs text-zinc-300">{a.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. TEAM & MEMBER PANELS CREATOR */}
          {activeTab === 'team' && session.user.role === 'admin' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    CKC Member Panels &amp; Credentials
                  </h3>
                  <p className="text-xs text-zinc-300">
                    Create usernames, passwords, and custom panel permissions for other
                    Chess Knight Club team members. They sign in via the same Sign In button.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddTeam(true)}
                  className="inline-flex items-center gap-1.5 rounded bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-bold text-black hover:opacity-90"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Member Panel
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {teamMembers.map((m) => (
                  <div
                    key={m.id}
                    className="liquid-glass rounded-xl p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-base font-bold text-white">
                          {m.fullName}
                        </p>
                        <p className="font-mono-id text-xs text-zinc-200">
                          Username: {m.username ?? '—'} • {m.email}
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-400">
                          Role: <strong className="uppercase text-white">{m.role}</strong> • Status:{' '}
                          <strong className={m.isActive ? 'text-emerald-400' : 'text-rose-400'}>
                            {m.isActive ? 'Active' : 'Disabled'}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTeamMember(m);
                          setResetPasswordInput('');
                        }}
                        className="rounded bg-white px-3 py-1.5 text-xs font-bold text-black"
                      >
                        Edit Access / Password
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(m.panelPermissions ?? []).map((perm) => (
                        <span
                          key={perm}
                          className="rounded border border-white/10 bg-black/50 px-2 py-0.5 font-mono-id text-[10px] text-zinc-200"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* INSPECT PLAYER MODAL */}
      {selectedPlayer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <div className="liquid-glass-modal relative my-8 w-full max-w-2xl rounded-2xl p-6 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedPlayer(null)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <p className="font-mono-id text-xs font-semibold text-zinc-200">
              {selectedPlayer.ckcPlayerId}
            </p>
            <h4 className="mt-1 font-display text-xl font-bold text-white">
              {selectedPlayer.fullName}
            </h4>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-white/10 bg-black/50 p-3 text-zinc-200">
                <p><strong className="text-white">Father&apos;s Name:</strong> {selectedPlayer.fatherName || '—'}</p>
                <p className="mt-1"><strong className="text-white">Mother&apos;s Name:</strong> {selectedPlayer.motherName || '—'}</p>
                <p className="mt-1"><strong className="text-white">DOB:</strong> {selectedPlayer.dateOfBirth || '—'}</p>
                <p className="mt-1"><strong className="text-white">Aadhaar:</strong> {selectedPlayer.aadhaarMasked || '—'}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/50 p-3 text-zinc-200">
                <p><strong className="text-white">Email:</strong> {selectedPlayer.email}</p>
                <p className="mt-1"><strong className="text-white">Phone:</strong> {selectedPlayer.phone || '—'}</p>
                <p className="mt-1"><strong className="text-white">District / State:</strong> {selectedPlayer.district || '—'}, {selectedPlayer.state || '—'}</p>
                <p className="mt-1"><strong className="text-white">Address:</strong> {selectedPlayer.address || '—'}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-white/10 bg-black/45 p-3">
                <p className="mb-2 text-xs font-semibold text-white">Player Photo</p>
                {selectedPlayer.photoUploaded ? (
                  <img
                    src={ckcService.adminApi.getUploadUrl(selectedPlayer.id, 'player_photo')}
                    alt="Uploaded player"
                    className="h-44 w-full rounded bg-black/60 object-contain"
                  />
                ) : (
                  <p className="text-xs text-zinc-400">No photo uploaded.</p>
                )}
              </div>
              <div className="rounded-lg border border-white/10 bg-black/45 p-3">
                <p className="mb-2 text-xs font-semibold text-white">Aadhaar Card Document</p>
                {selectedPlayer.aadhaarUploaded ? (
                  selectedPlayer.aadhaarPhotoPath?.endsWith('.pdf') ? (
                    <a
                      href={ckcService.adminApi.getUploadUrl(selectedPlayer.id, 'aadhaar_photo')}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block rounded bg-white px-3 py-2 text-xs font-bold text-black"
                    >
                      Open Uploaded Aadhaar PDF
                    </a>
                  ) : (
                    <img
                      src={ckcService.adminApi.getUploadUrl(selectedPlayer.id, 'aadhaar_photo')}
                      alt="Uploaded Aadhaar"
                      className="h-44 w-full rounded bg-black/60 object-contain"
                    />
                  )
                ) : (
                  <p className="text-xs text-zinc-400">No Aadhaar document uploaded.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PLAYER MODAL */}
      {editingPlayer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSavePlayerEdit}
            className="liquid-glass-modal relative my-8 w-full max-w-lg space-y-3 rounded-2xl p-6 text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setEditingPlayer(null)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">
              Edit Player ({editingPlayer.ckcPlayerId})
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={editingPlayer.firstName ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, firstName: e.target.value })
                }
                placeholder="First Name"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.lastName ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, lastName: e.target.value })
                }
                placeholder="Last Name"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.fatherName ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, fatherName: e.target.value })
                }
                placeholder="Father's Name"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.motherName ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, motherName: e.target.value })
                }
                placeholder="Mother's Name"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.dateOfBirth ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, dateOfBirth: e.target.value })
                }
                placeholder="DD/MM/YYYY"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.phone ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, phone: e.target.value })
                }
                placeholder="Phone"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.district ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, district: e.target.value })
                }
                placeholder="District"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={editingPlayer.state ?? ''}
                onChange={(e) =>
                  setEditingPlayer({ ...editingPlayer, state: e.target.value })
                }
                placeholder="State"
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
            </div>
            <textarea
              rows={2}
              value={editingPlayer.address ?? ''}
              onChange={(e) =>
                setEditingPlayer({ ...editingPlayer, address: e.target.value })
              }
              placeholder="Address"
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3 text-xs">
              <select
                value={editingPlayer.playerIdStatus}
                onChange={(e) =>
                  setEditingPlayer({
                    ...editingPlayer,
                    playerIdStatus: e.target.value as PlayerProfile['playerIdStatus'],
                  })
                }
                className="rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
              >
                <option value="verified">verified</option>
                <option value="pending_verification">pending_verification</option>
              </select>
              <label className="flex items-center gap-2 rounded border border-white/15 bg-black/60 px-3 py-2">
                <input
                  type="checkbox"
                  checked={editingPlayer.isActive !== false}
                  onChange={(e) =>
                    setEditingPlayer({ ...editingPlayer, isActive: e.target.checked })
                  }
                />
                <span>Account Active</span>
              </label>
            </div>
            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}

      {/* ADD PLAYER MODAL */}
      {showAddPlayer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreatePlayer}
            className="liquid-glass-modal relative my-8 w-full max-w-lg space-y-3 rounded-2xl p-6 text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowAddPlayer(false)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">Add New Player</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <input
                required
                placeholder="First Name *"
                value={newPlayerForm.firstName}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, firstName: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                required
                placeholder="Last Name *"
                value={newPlayerForm.lastName}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, lastName: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                required
                type="email"
                placeholder="Email *"
                value={newPlayerForm.email}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, email: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                required
                type="password"
                placeholder="Password (8+ chars) *"
                value={newPlayerForm.password}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, password: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                placeholder="Phone"
                value={newPlayerForm.phone}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, phone: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                placeholder="DOB (DD/MM/YYYY)"
                value={newPlayerForm.dateOfBirth}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, dateOfBirth: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                placeholder="District"
                value={newPlayerForm.district}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, district: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                placeholder="State"
                value={newPlayerForm.state}
                onChange={(e) =>
                  setNewPlayerForm({ ...newPlayerForm, state: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              Create Player &amp; Issue CKC ID
            </button>
          </form>
        </div>
      )}

      {/* ADD REGISTRATION MODAL */}
      {showAddReg && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateManualRegistration}
            className="liquid-glass-modal relative w-full max-w-md space-y-3 rounded-2xl p-6 text-xs text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowAddReg(false)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">Add Tournament Registration</h4>
            <select
              value={newRegForm.categoryId}
              onChange={(e) =>
                setNewRegForm({
                  ...newRegForm,
                  categoryId: e.target.value as TournamentCategory['id'],
                })
              }
              className="w-full rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
            >
              <option value="u19">Under 19 (₹300)</option>
              <option value="u15">Under 15 (₹300)</option>
              <option value="u13">Under 13 (₹300)</option>
              <option value="open">Open Category (₹400)</option>
            </select>
            <input
              required
              placeholder="Player Name *"
              value={newRegForm.playerName}
              onChange={(e) =>
                setNewRegForm({ ...newRegForm, playerName: e.target.value })
              }
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <input
              required
              type="email"
              placeholder="Email *"
              value={newRegForm.email}
              onChange={(e) => setNewRegForm({ ...newRegForm, email: e.target.value })}
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <input
              required
              placeholder="Phone *"
              value={newRegForm.phone}
              onChange={(e) => setNewRegForm({ ...newRegForm, phone: e.target.value })}
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <input
              placeholder="City"
              value={newRegForm.city}
              onChange={(e) => setNewRegForm({ ...newRegForm, city: e.target.value })}
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <select
              value={newRegForm.paymentStatus}
              onChange={(e) =>
                setNewRegForm({
                  ...newRegForm,
                  paymentStatus: e.target.value as AdminRegistrationRow['payment_status'],
                })
              }
              className="w-full rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
            >
              <option value="pending_payment">pending_payment</option>
              <option value="paid_verified">paid_verified</option>
              <option value="cancelled">cancelled</option>
            </select>
            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              Save Registration
            </button>
          </form>
        </div>
      )}

      {/* UPDATE INQUIRY MODAL */}
      {editingInquiry && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveInquiryUpdate}
            className="liquid-glass-modal relative w-full max-w-md space-y-3 rounded-2xl p-6 text-xs text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setEditingInquiry(null)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">
              Update Message ({editingInquiry.name})
            </h4>
            <select
              value={editingInquiry.status ?? 'new'}
              onChange={(e) =>
                setEditingInquiry({
                  ...editingInquiry,
                  status: e.target.value as AdminInquiryRow['status'],
                })
              }
              className="w-full rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
            >
              <option value="new">new</option>
              <option value="in_progress">in_progress</option>
              <option value="contacted">contacted</option>
              <option value="resolved">resolved</option>
            </select>
            <textarea
              rows={3}
              value={inquiryNoteInput}
              onChange={(e) => setInquiryNoteInput(e.target.value)}
              placeholder="Internal team follow-up note..."
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              Save Inquiry Update
            </button>
          </form>
        </div>
      )}

      {/* ADD / EDIT ANNOUNCEMENT MODAL */}
      {showAnnForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveAnnouncement}
            className="liquid-glass-modal relative w-full max-w-lg space-y-3 rounded-2xl p-6 text-xs text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowAnnForm(false)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">
              {editingAnnId ? 'Edit Website Announcement' : 'Add Website Announcement'}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={annForm.category}
                onChange={(e) =>
                  setAnnForm({
                    ...annForm,
                    category: e.target.value as AnnouncementCategory,
                  })
                }
                className="rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
              >
                <option value="Tournaments">Tournaments</option>
                <option value="Academy">Academy</option>
                <option value="Platform">Platform</option>
              </select>
              <input
                placeholder="Status Tag (e.g. Upcoming)"
                value={annForm.statusTag}
                onChange={(e) => setAnnForm({ ...annForm, statusTag: e.target.value })}
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
            </div>
            <input
              required
              placeholder="Headline *"
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <textarea
              required
              rows={2}
              placeholder="Summary *"
              value={annForm.summary}
              onChange={(e) => setAnnForm({ ...annForm, summary: e.target.value })}
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <textarea
              rows={3}
              placeholder="Bullet details (one per line)"
              value={annForm.detailsText}
              onChange={(e) => setAnnForm({ ...annForm, detailsText: e.target.value })}
              className="w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
            />
            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              {editingAnnId ? 'Save Changes' : 'Publish Announcement'}
            </button>
          </form>
        </div>
      )}

      {/* CREATE MEMBER PANEL MODAL */}
      {showAddTeam && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateTeamMember}
            className="liquid-glass-modal relative my-8 w-full max-w-lg space-y-3 rounded-2xl p-6 text-xs text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowAddTeam(false)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">
              Create CKC Member Panel
            </h4>
            <p className="text-zinc-300">
              Assign a username, password, role, and specific panel sections for another
              Chess Knight Club member. They sign in via the same Sign In button.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Member Full Name *"
                value={newTeamForm.fullName}
                onChange={(e) =>
                  setNewTeamForm({ ...newTeamForm, fullName: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                required
                placeholder="Username (e.g. rahul_finance) *"
                value={newTeamForm.username}
                onChange={(e) =>
                  setNewTeamForm({
                    ...newTeamForm,
                    username: e.target.value.toLowerCase(),
                  })
                }
                className="font-mono-id rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                required
                type="email"
                placeholder="Email *"
                value={newTeamForm.email}
                onChange={(e) => setNewTeamForm({ ...newTeamForm, email: e.target.value })}
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
              <input
                required
                type="password"
                placeholder="Password (8+ chars) *"
                value={newTeamForm.password}
                onChange={(e) =>
                  setNewTeamForm({ ...newTeamForm, password: e.target.value })
                }
                className="rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-zinc-200">Member Role</label>
              <select
                value={newTeamForm.role}
                onChange={(e) =>
                  setNewTeamForm({
                    ...newTeamForm,
                    role: e.target.value as Exclude<UserRole, 'player'>,
                  })
                }
                className="mt-1 w-full rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
              >
                <option value="finance">Finance Panel</option>
                <option value="marketing">Marketing &amp; Inquiries Panel</option>
                <option value="coach">Academy / Coach Panel</option>
                <option value="admin">Co-Admin (Full Access)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-zinc-200">
                Panel Sections Allowed
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALL_PERMISSIONS.map((perm) => {
                  const checked =
                    newTeamForm.role === 'admin' ||
                    newTeamForm.panelPermissions.includes(perm);
                  return (
                    <label
                      key={perm}
                      className="flex items-center gap-2 rounded border border-white/10 bg-black/45 p-2"
                    >
                      <input
                        type="checkbox"
                        disabled={newTeamForm.role === 'admin'}
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...newTeamForm.panelPermissions, perm]
                            : newTeamForm.panelPermissions.filter((p) => p !== perm);
                          setNewTeamForm({ ...newTeamForm, panelPermissions: next });
                        }}
                      />
                      <span>{PERMISSION_LABELS[perm]}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              Create Member Panel &amp; Credentials
            </button>
          </form>
        </div>
      )}

      {/* EDIT MEMBER PANEL MODAL */}
      {editingTeamMember && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveTeamMemberEdit}
            className="liquid-glass-modal relative my-8 w-full max-w-lg space-y-3 rounded-2xl p-6 text-xs text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setEditingTeamMember(null)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="font-display text-lg font-bold">
              Edit Access: {editingTeamMember.username ?? editingTeamMember.fullName}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={editingTeamMember.role}
                onChange={(e) =>
                  setEditingTeamMember({
                    ...editingTeamMember,
                    role: e.target.value as UserRole,
                  })
                }
                className="rounded border border-white/15 bg-zinc-950 px-3 py-2 text-white"
              >
                <option value="admin">admin</option>
                <option value="finance">finance</option>
                <option value="marketing">marketing</option>
                <option value="coach">coach</option>
                <option value="player">player</option>
              </select>
              <label className="flex items-center gap-2 rounded border border-white/15 bg-black/60 px-3 py-2">
                <input
                  type="checkbox"
                  checked={editingTeamMember.isActive !== false}
                  onChange={(e) =>
                    setEditingTeamMember({
                      ...editingTeamMember,
                      isActive: e.target.checked,
                    })
                  }
                />
                <span>Panel Active</span>
              </label>
            </div>

            <div>
              <label className="block font-semibold text-zinc-200">
                Reset Password (Optional)
              </label>
              <input
                type="password"
                placeholder="Leave blank to keep existing password"
                value={resetPasswordInput}
                onChange={(e) => setResetPasswordInput(e.target.value)}
                className="mt-1 w-full rounded border border-white/15 bg-black/60 px-3 py-2 text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_PERMISSIONS.map((perm) => {
                const current = editingTeamMember.panelPermissions ?? [];
                const checked =
                  editingTeamMember.role === 'admin' || current.includes(perm);
                return (
                  <label
                    key={perm}
                    className="flex items-center gap-2 rounded border border-white/10 bg-black/45 p-2"
                  >
                    <input
                      type="checkbox"
                      disabled={editingTeamMember.role === 'admin'}
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...current, perm]
                          : current.filter((p) => p !== perm);
                        setEditingTeamMember({
                          ...editingTeamMember,
                          panelPermissions: next,
                        });
                      }}
                    />
                    <span>{PERMISSION_LABELS[perm]}</span>
                  </label>
                );
              })}
            </div>

            <button
              type="submit"
              className="w-full rounded bg-white hover:bg-zinc-200 py-2.5 text-xs font-bold text-black"
            >
              Update Member Panel
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
