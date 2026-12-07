import React, { useEffect, useState } from 'react';
import { X, KeyRound } from 'lucide-react';
import {
  ClaimRecord,
  ClaimSubmissionReceipt,
  DemoUserSession,
  FoundItem,
} from '../types';
import { ADMIN_EMAIL } from '../data/preloadedItems';

interface ClaimItemModalProps {
  item: FoundItem | null;
  matchScore?: number;
  keyDetailsToVerify?: string[];
  session: DemoUserSession | null;
  onClose: () => void;
  onRequireLogin: (reason: string) => void;
  onClaimSubmitted: (receipt: ClaimSubmissionReceipt) => void;
}

export const ClaimItemModal: React.FC<ClaimItemModalProps> = ({
  item,
  matchScore = 100,
  keyDetailsToVerify = [],
  session,
  onClose,
  onRequireLogin,
  onClaimSubmitted,
}) => {
  const [claimantName, setClaimantName] = useState('');
  const [claimantEmail, setClaimantEmail] = useState('');
  const [claimantScholarId, setClaimantScholarId] = useState('');
  const [claimantPhone, setClaimantPhone] = useState('');
  const [verificationNote, setVerificationNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setError(null);
      setSubmitting(false);
      setVerificationNote('');
      setClaimantName(session?.fullName || '');
      setClaimantEmail(session?.email || '');
      setClaimantScholarId(session?.scholarId || '');
    }
  }, [item, session]);

  if (!item) return null;

  const buildFallbackMailto = (claimId: string) => {
    const targetEmail = item.posterEmail || ADMIN_EMAIL;
    const subject = `[Campus Lost & Found] New Claim Request: ${item.title}`;
    const body = [
      `Claim Reference: ${claimId}`,
      `Item: ${item.title} (ID: ${item.id})`,
      `Location Found: ${item.locationFound}`,
      `Claimant: ${claimantName.trim()} (${claimantScholarId.trim() || 'N/A'})`,
      `Email: ${claimantEmail.trim()}`,
      `Verification Details: ${verificationNote.trim()}`,
    ].join('\n');
    return `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!session) {
      onRequireLogin('Please sign in with your Name and Scholar ID to submit a claim.');
      return;
    }

    if (!claimantName.trim()) {
      setError('Please enter your Full Name.');
      return;
    }
    if (!claimantEmail.trim() || !claimantEmail.includes('@')) {
      setError('Please enter a valid Campus Email address.');
      return;
    }
    if (verificationNote.trim().length < 5) {
      setError(
        'Please enter at least 5 characters explaining how you can verify ownership of this item.'
      );
      return;
    }

    setSubmitting(true);
    const claimId = `claim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    let recipientEmail = item.posterEmail || ADMIN_EMAIL;
    let deliveryMethod: 'smtp' | 'recorded_fallback' = 'recorded_fallback';
    let deliveryStatus: 'sent' | 'recorded' = 'recorded';
    let mailtoUrl = buildFallbackMailto(claimId);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);

    try {
      const notifyResp = await fetch('/api/notify-claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          claimId,
          itemId: item.id,
          itemTitle: item.title,
          locationFound: item.locationFound,
          claimantName: claimantName.trim(),
          claimantEmail: claimantEmail.trim(),
          claimantScholarId: claimantScholarId.trim(),
          claimantPhone: claimantPhone.trim(),
          verificationNote: verificationNote.trim(),
          recipientEmail: item.posterEmail || '',
        }),
      });

      if (notifyResp.ok) {
        const notifyData = (await notifyResp.json()) as {
          recipientEmail: string;
          deliveryMethod: 'smtp' | 'recorded_fallback';
          deliveryStatus: 'sent' | 'recorded';
          mailtoUrl: string;
        };
        recipientEmail = notifyData.recipientEmail || recipientEmail;
        deliveryMethod = notifyData.deliveryMethod || 'recorded_fallback';
        deliveryStatus = notifyData.deliveryStatus || 'recorded';
        mailtoUrl = notifyData.mailtoUrl || mailtoUrl;
      }
    } catch {
      // Never block or freeze the user's claim if SMTP or network times out; record cleanly locally
    } finally {
      window.clearTimeout(timer);
    }

    const notificationLabel =
      deliveryStatus === 'sent'
        ? `Email sent to ${recipientEmail}`
        : `Notification logged for ${recipientEmail}`;

    const newClaim: ClaimRecord = {
      id: claimId,
      itemId: item.id,
      itemTitle: item.title,
      claimantName: claimantName.trim(),
      claimantEmail: claimantEmail.trim(),
      claimantScholarId: claimantScholarId.trim(),
      claimantPhone: claimantPhone.trim(),
      verificationNote: verificationNote.trim(),
      matchScore: Math.max(0, Math.min(100, Math.round(matchScore))),
      status: 'Pending',
      notificationStatus: notificationLabel,
      createdAtIso: new Date().toISOString(),
    };

    setSubmitting(false);
    onClaimSubmitted({
      claim: newClaim,
      item,
      recipientEmail,
      deliveryMethod,
      deliveryStatus,
      mailtoUrl,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
    >
      <div className="w-full max-w-lg archival-panel rounded-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#C89D54]/20">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-[#C89D54] shrink-0" />
            <h2 id="claim-modal-title" className="font-display text-lg font-bold text-[#F3EAD8]">
              Claim Archival Item
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close claim dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#CBBBA0] hover:text-[#F3EAD8] hover:bg-[#16110E] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto">
          <div className="p-4 rounded-lg bg-[#16110E] border border-[#C89D54]/25 mb-5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#C89D54]">
              {item.category} · {item.color} · {item.size}
            </p>
            <h3 className="font-display text-base font-bold text-[#F3EAD8] mt-1">
              {item.title}
            </h3>
            <p className="text-xs text-[#CBBBA0] mt-1">
              Found at {item.locationFound} · Held at {item.heldLocation}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {!session && (
              <div className="p-3.5 rounded-lg bg-[#16110E] border border-[#C89D54]/35 flex items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-[#F3EAD8]">
                  Sign in with your Name and Scholar ID to submit this claim.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onRequireLogin('Sign in with your Scholar ID to claim this item.')
                  }
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#C89D54] text-[#16110E] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[#5C2A2D] border border-[#C89D54]/40 text-xs sm:text-sm text-[#F3EAD8]"
              >
                {error}
              </div>
            )}

            {keyDetailsToVerify.length > 0 && (
              <div className="p-3.5 rounded-lg bg-[#16110E] border border-[#C89D54]/25">
                <p className="text-xs font-semibold tracking-wider uppercase text-[#C89D54] mb-1.5">
                  Key Identifying Details to Verify:
                </p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-[#CBBBA0]">
                  {keyDetailsToVerify.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={claimantName}
                  onChange={(e) => setClaimantName(e.target.value)}
                  maxLength={100}
                  placeholder="Your full name"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                  Scholar ID
                </label>
                <input
                  type="text"
                  value={claimantScholarId}
                  onChange={(e) => setClaimantScholarId(e.target.value)}
                  maxLength={40}
                  placeholder="e.g., 2026CS104"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm font-mono-tabular text-[#F3EAD8] placeholder:font-sans placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                  Campus Email *
                </label>
                <input
                  type="email"
                  value={claimantEmail}
                  onChange={(e) => setClaimantEmail(e.target.value)}
                  maxLength={160}
                  placeholder="scholar@campus.edu"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={claimantPhone}
                  onChange={(e) => setClaimantPhone(e.target.value)}
                  maxLength={30}
                  placeholder="Optional contact number"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Proof of Ownership / Identifying Clues *
              </label>
              <textarea
                rows={3}
                value={verificationNote}
                onChange={(e) => setVerificationNote(e.target.value)}
                maxLength={600}
                placeholder="Describe unique marks, contents, lockscreen, engravings, or exact time you last had the item..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm font-medium text-[#CBBBA0] hover:text-[#F3EAD8] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting Claim...' : 'Submit Claim & Notify Desk'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
