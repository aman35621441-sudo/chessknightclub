import React from 'react';
import { Globe, Mail } from 'lucide-react';
import { CLUB_INFO } from '../data/clubData';
import { PolicyDocument } from '../types/ckc';
import { CkcLogo } from './Logo';

interface FooterProps {
  onOpenPolicy: (policyId: PolicyDocument['id']) => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenPolicy }) => {
  return (
    <footer className="border-t border-white/10 bg-black/55 pb-10 pt-14 text-zinc-400 backdrop-blur-2xl">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 border-b border-white/10 pb-10 md:grid-cols-12">
          {/* Brand */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <CkcLogo size="lg" />
              <div>
                <p className="font-display text-lg font-bold text-white">
                  {CLUB_INFO.name}
                </p>
                <p className="font-mono-id text-[11px] uppercase tracking-[0.2em] text-zinc-300">
                  chessknightclub.in
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-zinc-400">
              Building structured chess tournaments, beginner coaching concepts, and
              institutional partnerships with transparent rules and player-first
              clarity.
            </p>
          </div>

          {/* Navigation */}
          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-white">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <a href="#home" className="hover:text-white">
                  Home
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-white">
                  About CKC
                </a>
              </li>
              <li>
                <a href="#tournaments" className="hover:text-white">
                  Mind Masters Season 2
                </a>
              </li>
              <li>
                <a href="#academy" className="hover:text-white">
                  CKC Academy
                </a>
              </li>
              <li>
                <a href="#player-id" className="hover:text-white">
                  CKC Player ID
                </a>
              </li>
              <li>
                <a href="#announcements" className="hover:text-white">
                  Announcements
                </a>
              </li>
            </ul>
          </div>

          {/* Official Emails & Policies */}
          <div className="md:col-span-4">
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-white">
              Official Channels &amp; Policies
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs">
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-white" />
                <a
                  href={`mailto:${CLUB_INFO.emails.business}`}
                  className="font-mono-id font-medium text-zinc-200 hover:text-white"
                >
                  {CLUB_INFO.emails.business}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-white" />
                <a
                  href={`mailto:${CLUB_INFO.emails.general}`}
                  className="font-mono-id font-medium text-zinc-200 hover:text-white"
                >
                  {CLUB_INFO.emails.general}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Globe className="h-3.5 w-3.5 text-white" />
                <a
                  href={CLUB_INFO.domain}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  https://chessknightclub.in
                </a>
              </li>
            </ul>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onOpenPolicy('terms')}
                className="text-xs font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline"
              >
                Terms &amp; Conditions
              </button>
              <span className="text-white/25">•</span>
              <button
                type="button"
                onClick={() => onOpenPolicy('privacy')}
                className="text-xs font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline"
              >
                Privacy Policy
              </button>
              <span className="text-white/25">•</span>
              <button
                type="button"
                onClick={() => onOpenPolicy('refund')}
                className="text-xs font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline"
              >
                Refund Policy
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 text-[11px] text-zinc-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Chess Knight Club (CKC). All rights reserved.</p>
          <p>Official CKC Player IDs &amp; structured competitive pathways.</p>
        </div>
      </div>
    </footer>
  );
};
