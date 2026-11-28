import { useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AcademySection } from './components/AcademySection';
import { AdminPanelModal } from './components/AdminPanelModal';
import { AnnouncementsSection } from './components/AnnouncementsSection';
import { AuthModal } from './components/AuthModal';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { MarqueeStrip } from './components/MarqueeStrip';
import { Navbar } from './components/Navbar';
import { PlayerIdSection } from './components/PlayerIdSection';
import { PolicyModal } from './components/PolicyModal';
import { TournamentRegisterModal } from './components/TournamentRegisterModal';
import { TournamentsSection } from './components/TournamentsSection';
import { ckcService, hasStaffPanelAccess } from './services/ckcService';
import {
  AuthSession,
  InquiryCategory,
  PolicyDocument,
  TournamentCategory,
} from './types/ckc';

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() =>
    ckcService.getSession()
  );
  const [authModalState, setAuthModalState] = useState<{
    isOpen: boolean;
    mode: 'signin' | 'register';
  }>({ isOpen: false, mode: 'register' });

  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [announcementsRefreshKey, setAnnouncementsRefreshKey] = useState(0);

  const [regModalState, setRegModalState] = useState<{
    isOpen: boolean;
    categoryId: TournamentCategory['id'];
  }>({ isOpen: false, categoryId: 'open' });

  const [policyModalId, setPolicyModalId] =
    useState<PolicyDocument['id'] | null>(null);

  const [inquiryPreset, setInquiryPreset] = useState<{
    category?: InquiryCategory;
    message?: string;
  }>({});

  useEffect(() => {
    void ckcService.refreshSession().then((refreshed) => {
      setSession(refreshed);
    });
  }, []);

  const handleOpenAuth = (mode: 'signin' | 'register') => {
    setAuthModalState({ isOpen: true, mode });
  };

  const handleAuthenticated = (newSession: AuthSession) => {
    setSession(newSession);
    if (hasStaffPanelAccess(newSession.user)) {
      setIsAdminPanelOpen(true);
    }
  };

  const handleSignOut = () => {
    ckcService.signOut();
    setSession(null);
    setIsAdminPanelOpen(false);
  };

  const handleOpenTournamentRegister = (
    categoryId: TournamentCategory['id'] = 'open'
  ) => {
    setRegModalState({ isOpen: true, categoryId });
  };

  const handleSelectInquiryShortcut = (
    category: InquiryCategory,
    prefillNote: string
  ) => {
    setInquiryPreset({ category, message: prefillNote });
    const contactEl = document.getElementById('contact');
    contactEl?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-white">
      {/* Global Pure Black + Liquid Chrome Blur-Motion Background Stage */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black"
        aria-hidden="true"
      >
        {/* Slowly panning monochrome chessboard reflection grid */}
        <div className="bg-chess-motion-grid absolute inset-0 opacity-65" />

        {/* Subtle monochrome chess knight photography drifting gently */}
        <img
          src="/images/playerid-bg.jpg"
          alt=""
          className="animate-chrome-b absolute inset-0 h-full w-full object-cover opacity-30 grayscale contrast-150"
        />

        {/* Sculpted Liquid-Chrome / Silver-White Motion Orbs visible through frosted glass */}
        <div
          className="animate-chrome-a absolute -left-24 top-[-8%] h-[460px] w-[460px] rounded-full opacity-55 blur-[70px]"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, rgba(255,255,255,0.85) 0%, rgba(161,161,170,0.35) 38%, rgba(24,24,27,0.05) 72%, transparent 80%)',
          }}
        />
        <div
          className="animate-chrome-b absolute -right-20 top-[24%] h-[520px] w-[520px] rounded-full opacity-50 blur-[80px]"
          style={{
            background:
              'radial-gradient(circle at 60% 40%, rgba(255,255,255,0.8) 0%, rgba(212,212,216,0.28) 40%, transparent 74%)',
          }}
        />
        <div
          className="animate-chrome-a absolute bottom-[-10%] left-[28%] h-[440px] w-[440px] rounded-full opacity-45 blur-[85px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.75) 0%, rgba(113,113,122,0.25) 45%, transparent 75%)',
          }}
        />

        {/* Drifting Metallic Chrome Chess Piece Silhouettes */}
        <div className="animate-chess-float absolute right-[8%] top-[12%] select-none text-[180px] leading-none text-white/[0.08] blur-[1px] sm:text-[260px]">
          ♘
        </div>
        <div className="animate-chrome-b absolute left-[6%] top-[52%] select-none text-[160px] leading-none text-white/[0.06] blur-[2px] sm:text-[230px]">
          ♔
        </div>
        <div className="animate-chrome-a absolute bottom-[8%] right-[14%] select-none text-[140px] leading-none text-white/[0.07] blur-[1.5px] sm:text-[200px]">
          ♕
        </div>
      </div>

      {/* Foreground Content Layer */}
      <div className="relative z-10">
        <Navbar
          session={session}
          onOpenAuth={handleOpenAuth}
          onOpenPanel={() => setIsAdminPanelOpen(true)}
          onSignOut={handleSignOut}
        />

        <main>
          <HeroSection
            session={session}
            onOpenTournamentRegister={handleOpenTournamentRegister}
            onOpenAuth={handleOpenAuth}
          />

          <MarqueeStrip />

          <AboutSection />

          <TournamentsSection onOpenRegister={handleOpenTournamentRegister} />

          <AcademySection onSelectInquiryShortcut={handleSelectInquiryShortcut} />

          <PlayerIdSection session={session} onOpenAuth={handleOpenAuth} />

          <AnnouncementsSection refreshKey={announcementsRefreshKey} />

          <ContactSection
            presetCategory={inquiryPreset.category}
            presetMessage={inquiryPreset.message}
          />
        </main>

        <Footer onOpenPolicy={(id) => setPolicyModalId(id)} />
      </div>

      <AuthModal
        isOpen={authModalState.isOpen}
        initialMode={authModalState.mode}
        onClose={() => setAuthModalState((prev) => ({ ...prev, isOpen: false }))}
        onAuthenticated={handleAuthenticated}
      />

      <TournamentRegisterModal
        isOpen={regModalState.isOpen}
        initialCategoryId={regModalState.categoryId}
        session={session}
        onClose={() => setRegModalState((prev) => ({ ...prev, isOpen: false }))}
      />

      <PolicyModal
        policyId={policyModalId}
        onClose={() => setPolicyModalId(null)}
      />

      <AdminPanelModal
        isOpen={isAdminPanelOpen}
        session={session}
        onClose={() => setIsAdminPanelOpen(false)}
        onSignOut={handleSignOut}
        onAnnouncementsChanged={() =>
          setAnnouncementsRefreshKey((prev) => prev + 1)
        }
      />
    </div>
  );
}

export default App;
