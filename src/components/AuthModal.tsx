import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileImage,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { CLUB_INFO } from '../data/clubData';
import { ckcService } from '../services/ckcService';
import { AuthSession } from '../types/ckc';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'signin' | 'register';
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

function formatDobInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function isValidDobDdMmYyyy(dob: string): boolean {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dob.trim());
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1920 || year > 2025 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function formatAadhaarInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>(initialMode);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [address, setAddress] = useState('');
  const [playerPhotoDataUrl, setPlayerPhotoDataUrl] = useState('');
  const [playerPhotoName, setPlayerPhotoName] = useState('');
  const [aadhaarPhotoDataUrl, setAadhaarPhotoDataUrl] = useState('');
  const [aadhaarPhotoName, setAadhaarPhotoName] = useState('');
  const [email, setEmail] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [agreedToClubTerms, setAgreedToClubTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const handlePhotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'player' | 'aadhaar'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const maxBytes = 2.5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(
        `${kind === 'player' ? 'Player Photo' : 'Aadhaar Card Photo'} must be 2.5 MB or smaller.`
      );
      return;
    }

    const allowedPlayer = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const allowedAadhaar = [...allowedPlayer, 'application/pdf'];
    const allowed = kind === 'player' ? allowedPlayer : allowedAadhaar;

    if (!allowed.includes(file.type.toLowerCase())) {
      setError(
        kind === 'player'
          ? 'Player Photo must be JPG, PNG, or WEBP.'
          : 'Aadhaar Card upload must be JPG, PNG, WEBP, or PDF.'
      );
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (kind === 'player') {
        setPlayerPhotoDataUrl(dataUrl);
        setPlayerPhotoName(file.name);
      } else {
        setAadhaarPhotoDataUrl(dataUrl);
        setAadhaarPhotoName(file.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signin') {
      if (loginIdentifier.trim().length < 2) {
        setError('Please enter your email or username.');
        return;
      }
      if (password.length < 6) {
        setError('Please enter your password.');
        return;
      }

      setSubmitting(true);
      try {
        const session = await ckcService.loginAccount({
          identifier: loginIdentifier.trim(),
          password,
        });
        onAuthenticated(session);
        onClose();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to CKC backend service.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (firstName.trim().length < 2 || lastName.trim().length < 1) {
      setError('Please enter both First Name and Last Name.');
      return;
    }
    if (fatherName.trim().length < 2 || motherName.trim().length < 2) {
      setError("Please enter both Father's Name and Mother's Name.");
      return;
    }
    if (!isValidDobDdMmYyyy(dateOfBirth)) {
      setError('Please enter a valid Date of Birth in DD/MM/YYYY format.');
      return;
    }
    const aadhaarDigits = aadhaarInput.replace(/\D/g, '');
    if (!/^\d{12}$/.test(aadhaarDigits)) {
      setError('Aadhaar Card Number must be exactly 12 digits.');
      return;
    }
    if (district.trim().length < 2 || !stateName.trim()) {
      setError('Please enter your District and select your State.');
      return;
    }
    if (address.trim().length < 8) {
      setError('Please enter your complete residential Address.');
      return;
    }
    if (!playerPhotoDataUrl) {
      setError('Please upload your Player Photo.');
      return;
    }
    if (!aadhaarPhotoDataUrl) {
      setError('Please upload your Aadhaar Card Photo.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^[+\d\s()-]{10,16}$/.test(phone.trim())) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (!agreedToClubTerms) {
      setError(
        'Please tick the agreement box confirming you agree with Chess Knight Club agreement and their decisions.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const session = await ckcService.registerAccount({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        dateOfBirth: dateOfBirth.trim(),
        aadhaarNumber: aadhaarDigits,
        district: district.trim(),
        state: stateName.trim(),
        address: address.trim(),
        playerPhotoDataUrl,
        aadhaarPhotoDataUrl,
        email: email.trim(),
        phone: phone.trim(),
        password,
        agreedToClubTerms,
      });
      onAuthenticated(session);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete registration with CKC backend.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className={`liquid-glass-modal relative my-6 w-full rounded-3xl p-6 text-white sm:p-8 ${
          mode === 'register' ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Close authentication modal"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Centered Frosted Monochrome Header & Tab Switcher matching video reference */}
        <p className="text-center font-mono-id text-[10px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
          Chess Knight Club ♘
        </p>

        <div
          id="auth-modal-title"
          className="mt-3 flex items-center justify-center gap-8 border-b border-white/10 pb-3"
        >
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`relative pb-1 font-display text-2xl font-bold tracking-tight transition-colors ${
              mode === 'signin'
                ? 'text-white'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Sign In
            {mode === 'signin' && (
              <span className="mx-auto mt-1.5 block h-0.5 w-12 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.65)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`relative pb-1 font-display text-2xl font-bold tracking-tight transition-colors ${
              mode === 'register'
                ? 'text-white'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Register
            {mode === 'register' && (
              <span className="mx-auto mt-1.5 block h-0.5 w-12 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.65)]" />
            )}
          </button>
        </div>

        <div className="liquid-glass-subtle mt-4 flex items-start gap-2.5 rounded-2xl p-3 text-xs leading-relaxed text-zinc-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-white" />
          <span>
            {mode === 'register' ? (
              <>
                Complete all player &amp; identity details below to receive your
                permanent backend-issued CKC Player ID (format:{' '}
                <span className="font-mono-id font-semibold text-white">
                  {CLUB_INFO.playerIdExample}
                </span>
                ). Aadhaar numbers are masked and hashed securely on the server.
              </>
            ) : (
              <>
                Sign in with your registered email or username and password to access
                your Chess Knight Club account.
              </>
            )}
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-4 max-h-[65vh] space-y-4 overflow-y-auto pr-1"
          noValidate
        >
          {mode === 'register' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    First Name *
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Father&apos;s Name *
                  </label>
                  <input
                    type="text"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="Father's full name"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Mother&apos;s Name *
                  </label>
                  <input
                    type="text"
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    placeholder="Mother's full name"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Date of Birth (DD/MM/YYYY) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(formatDobInput(e.target.value))}
                    placeholder="DD/MM/YYYY"
                    className="liquid-glass-input font-mono-id mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Aadhaar Card Number (12 Digits) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={aadhaarInput}
                    onChange={(e) => setAadhaarInput(formatAadhaarInput(e.target.value))}
                    placeholder="XXXX XXXX XXXX"
                    className="liquid-glass-input font-mono-id mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    District *
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Enter district"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    State / UT *
                  </label>
                  <select
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <option value="" className="bg-zinc-950 text-white">
                      Select State / UT
                    </option>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option
                        key={st}
                        value={st}
                        className="bg-zinc-950 text-white"
                      >
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-200">
                  Address *
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/Flat No., Street, Area, PIN Code"
                  className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="liquid-glass-subtle rounded-xl border border-dashed border-white/25 p-3">
                  <label className="block text-xs font-semibold text-white">
                    Player Photo Upload *
                  </label>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Passport-style JPG/PNG/WEBP (max 2.5 MB)
                  </p>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:border-white/50 hover:bg-white/15">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{playerPhotoDataUrl ? 'Change Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handlePhotoSelect(e, 'player')}
                      className="hidden"
                    />
                  </label>
                  {playerPhotoDataUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      <img
                        src={playerPhotoDataUrl}
                        alt="Player preview"
                        className="h-10 w-10 rounded border border-white/25 object-cover"
                      />
                      <span className="truncate text-[11px] font-medium text-white">
                        <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
                        {playerPhotoName}
                      </span>
                    </div>
                  )}
                </div>

                <div className="liquid-glass-subtle rounded-xl border border-dashed border-white/25 p-3">
                  <label className="block text-xs font-semibold text-white">
                    Aadhaar Card Photo Upload *
                  </label>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Clear front/masked image or PDF (max 2.5 MB)
                  </p>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:border-white/50 hover:bg-white/15">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {aadhaarPhotoDataUrl ? 'Change Aadhaar' : 'Upload Aadhaar'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => void handlePhotoSelect(e, 'aadhaar')}
                      className="hidden"
                    />
                  </label>
                  {aadhaarPhotoDataUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      {aadhaarPhotoDataUrl.startsWith('data:image/') ? (
                        <img
                          src={aadhaarPhotoDataUrl}
                          alt="Aadhaar preview"
                          className="h-10 w-14 rounded border border-white/25 object-cover"
                        />
                      ) : (
                        <FileImage className="h-7 w-7 text-white" />
                      )}
                      <span className="truncate text-[11px] font-medium text-white">
                        <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
                        {aadhaarPhotoName}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="player@example.com"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-200">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-200">
                  Account Password * (min 8 characters)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <label className="liquid-glass-subtle flex cursor-pointer items-start gap-2.5 rounded-xl p-3 text-xs leading-relaxed text-zinc-200">
                <input
                  type="checkbox"
                  checked={agreedToClubTerms}
                  onChange={(e) => setAgreedToClubTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-white"
                />
                <span>
                  I agree with <strong className="text-white">Chess Knight Club</strong>{' '}
                  agreement and their decisions.
                </span>
              </label>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-zinc-200">
                  Email or Username *
                </label>
                <input
                  type="text"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="Enter your email or username"
                  autoComplete="username"
                  className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-200">
                  Password *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="liquid-glass-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            </>
          )}

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full border border-white/40 bg-white/95 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_24px_rgba(255,255,255,0.2)] transition-all hover:bg-white disabled:opacity-60"
          >
            {submitting
              ? 'Submitting to CKC Server...'
              : mode === 'signin'
                ? 'Sign In'
                : 'Complete Registration & Issue CKC Player ID'}
          </button>
        </form>
      </div>
    </div>
  );
};
