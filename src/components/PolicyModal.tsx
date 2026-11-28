import React from 'react';
import { FileText, X } from 'lucide-react';
import { POLICY_DOCUMENTS } from '../data/clubData';
import { PolicyDocument } from '../types/ckc';

interface PolicyModalProps {
  policyId: PolicyDocument['id'] | null;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({ policyId, onClose }) => {
  if (!policyId) return null;

  const doc = POLICY_DOCUMENTS[policyId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
    >
      <div className="liquid-glass-modal relative my-8 w-full max-w-2xl rounded-3xl p-6 text-white shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          aria-label="Close policy modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
          <FileText className="h-4 w-4 text-white" />
          <span>Chess Knight Club • {doc.lastUpdated}</span>
        </div>
        <h3
          id="policy-modal-title"
          className="mt-1 font-display text-2xl font-bold text-white"
        >
          {doc.title}
        </h3>

        <div className="mt-5 max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          {doc.sections.map((section) => (
            <div
              key={section.heading}
              className="liquid-glass-subtle rounded-xl p-4"
            >
              <h4 className="font-display text-sm font-bold text-white">
                {section.heading}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                {section.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white px-6 py-2.5 text-xs font-bold text-black hover:bg-zinc-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
