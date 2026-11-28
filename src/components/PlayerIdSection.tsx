import React, { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  Search,
  Shield,
  XCircle,
} from 'lucide-react';
import { CLUB_INFO } from '../data/clubData';
import { ckcService, isValidCkcPlayerIdFormat } from '../services/ckcService';
import { AuthSession, PlayerVerificationResponse } from '../types/ckc';

interface PlayerIdSectionProps {
  session: AuthSession | null;
  onOpenAuth: (mode: 'signin' | 'register') => void;
}

export const PlayerIdSection: React.FC<PlayerIdSectionProps> = ({
  session,
  onOpenAuth,
}) => {
  const [sampleName, setSampleName] = useState(
    session?.user.fullName ?? 'Aarav Sharma'
  );
  const [sampleCity, setSampleCity] = useState(
    session?.user.city ?? 'Bengaluru, India'
  );
  const [idToCheck, setIdToCheck] = useState<string>(
    session?.user.ckcPlayerId ?? CLUB_INFO.playerIdExample
  );
  const [lookupResult, setLookupResult] =
    useState<PlayerVerificationResponse | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [checking, setChecking] = useState(false);

  const trimmedCheck = idToCheck.trim().toUpperCase();
  const isValidFormat = isValidCkcPlayerIdFormat(trimmedCheck);
  const displayId = session?.user.ckcPlayerId ?? CLUB_INFO.playerIdExample;

  const handleVerifyInRegistry = async () => {
    setLookupError('');
    setChecking(true);
    try {
      const result = await ckcService.verifyPlayerId(trimmedCheck);
      setLookupResult(result);
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : 'Could not reach CKC registry endpoint.'
      );
      setLookupResult(null);
    } finally {
      setChecking(false);
    }
  };

  return (
    <section
      id="player-id"
      className="relative overflow-hidden border-t border-white/10 bg-transparent py-16 sm:py-20"
    >
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left: Explanation & Registry Lookup */}
          <div className="lg:col-span-6">
            <span className="font-mono-id text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400">
              Official Identity Architecture
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Permanent <span className="text-zinc-300">CKC Player ID</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
              Every registered player in the Chess Knight Club database receives a
              single permanent CKC Player ID issued sequentially by the server—following
              the standardized{' '}
              <code className="rounded border border-white/15 bg-white/10 px-2 py-0.5 font-mono-id text-xs font-semibold text-white">
                {CLUB_INFO.playerIdExample}
              </code>{' '}
              pattern.
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-zinc-300 sm:text-sm">
              <li className="flex items-start gap-2.5">
                <Fingerprint className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                <span>
                  Links tournament entries, age-category eligibility checks, certificates,
                  and future academy records under one permanent ID.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                <span>
                  Assigned atomically on the server (`CKC-YYYY-NNNNNN`) inside the
                  database so IDs can never collide or be spoofed on the client.
                </span>
              </li>
            </ul>

            {/* Interactive Live Registry Lookup */}
            <div className="liquid-glass mt-7 rounded-2xl p-5">
              <label
                htmlFor="player-id-validator"
                className="block font-mono-id text-[11px] font-semibold uppercase tracking-wider text-zinc-300"
              >
                Live CKC Player ID Registry Check
              </label>
              <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="player-id-validator"
                  type="text"
                  value={idToCheck}
                  onChange={(e) => {
                    setIdToCheck(e.target.value);
                    setLookupResult(null);
                  }}
                  placeholder="CKC-2026-000001"
                  className="liquid-glass-input font-mono-id w-full rounded-xl px-3.5 py-2.5 text-sm uppercase"
                />
                <button
                  type="button"
                  onClick={handleVerifyInRegistry}
                  disabled={checking}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-black hover:bg-zinc-200 disabled:opacity-60"
                >
                  <Search className="h-3.5 w-3.5" />
                  {checking ? 'Checking...' : 'Verify ID'}
                </button>
              </div>

              <div className="mt-3 flex items-start gap-2 text-xs">
                {lookupError ? (
                  <>
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300" />
                    <span className="text-zinc-300">{lookupError}</span>
                  </>
                ) : lookupResult ? (
                  lookupResult.registered ? (
                    <>
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                      <span className="text-white">
                        Verified in registry: <strong>{lookupResult.playerName}</strong> (
                        {lookupResult.city}) •{' '}
                        <span className="font-mono-id">{lookupResult.ckcPlayerId}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                      <span className="text-zinc-300">{lookupResult.message}</span>
                    </>
                  )
                ) : isValidFormat ? (
                  <>
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                    <span className="text-zinc-200">
                      Valid format (<span className="font-mono-id">{trimmedCheck}</span>
                      ). Click <strong>Verify ID</strong> to query the live CKC database.
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                    <span className="text-zinc-300">
                      Expected pattern: <span className="font-mono-id">CKC-YYYY-NNNNNN</span>{' '}
                      (example: {CLUB_INFO.playerIdExample}).
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Frosted Monochrome Glass Membership Card */}
          <div className="lg:col-span-6">
            <div className="editorial-taupe-frame relative overflow-hidden p-6 text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)] sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                <div>
                  <p className="font-mono-id text-[10px] uppercase tracking-[0.22em] text-zinc-400">
                    Chess Knight Club • Official ID
                  </p>
                  <p className="mt-1 font-display text-lg font-bold text-white">
                    Player Membership Card
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 font-mono-id text-[10px] font-semibold uppercase text-white">
                  <BadgeCheck className="h-3.5 w-3.5 text-white" />
                  {session ? 'Verified Backend ID' : 'Sample Preview'}
                </span>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                    CKC Player ID
                  </span>
                  <p className="font-mono-id mt-1 text-xl font-bold tracking-wider text-white">
                    {displayId}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Issuance Status
                  </span>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {session ? 'Active • Server Issued' : 'Register to Issue Yours'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Cardholder
                  </span>
                  <p className="mt-1 text-base font-semibold text-white">
                    {session?.user.fullName ?? (sampleName.trim() || 'Player Name')}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                    District &amp; State
                  </span>
                  <p className="mt-1 text-base font-medium text-zinc-200">
                    {session?.user.district && session?.user.state
                      ? `${session.user.district}, ${session.user.state}`
                      : session?.user.city ?? (sampleCity.trim() || 'India')}
                  </p>
                </div>
                {session && (
                  <>
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                        Date of Birth
                      </span>
                      <p className="font-mono-id mt-1 text-sm font-semibold text-white">
                        {session.user.dateOfBirth ?? '—'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                        Aadhaar &amp; Docs
                      </span>
                      <p className="font-mono-id mt-1 text-xs font-semibold text-zinc-200">
                        {session.user.aadhaarMasked ?? 'Verified'} •{' '}
                        {session.user.photoUploaded && session.user.aadhaarUploaded
                          ? 'KYC Uploaded'
                          : 'Pending'}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {!session && (
                <div className="mt-6 grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="specimen-name"
                      className="block text-[11px] font-medium text-zinc-400"
                    >
                      Try Specimen Name
                    </label>
                    <input
                      id="specimen-name"
                      type="text"
                      value={sampleName}
                      onChange={(e) => setSampleName(e.target.value)}
                      className="liquid-glass-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="specimen-city"
                      className="block text-[11px] font-medium text-zinc-400"
                    >
                      Try Specimen City
                    </label>
                    <input
                      id="specimen-city"
                      type="text"
                      value={sampleCity}
                      onChange={(e) => setSampleCity(e.target.value)}
                      className="liquid-glass-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="liquid-glass-subtle mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs text-zinc-300">
                <span>
                  {session
                    ? `Role: ${session.user.role} • Stored in CKC registry.`
                    : 'Register an account to receive your permanent CKC Player ID.'}
                </span>
                {!session && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="font-semibold text-white underline underline-offset-4 hover:text-zinc-200"
                  >
                    Register &amp; Issue ID →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
