import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  MailPlus,
  ShieldOff,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  CreatedGalleryInvitationResponse,
  GalleryInvitationSummary,
  GalleryMembership,
  GalleryRecord,
  InvitationType,
  PendingEmailAssignment,
  UserProfile,
} from '../types/gallery';
import { buildInviteUrl, formatEventDate } from '../utils/galleryUtils';

interface GalleryAccessModalProps {
  gallery: GalleryRecord;
  onClose: () => void;
}

interface AccessDetailsPayload {
  memberships: Array<GalleryMembership & { user: UserProfile | null }>;
  pendingAssignments: PendingEmailAssignment[];
  invitations: GalleryInvitationSummary[];
}

export function GalleryAccessModal({ gallery, onClose }: GalleryAccessModalProps) {
  const { getAuthHeaders, settings, pushToast } = useApp();

  const [tab, setTab] = useState<'members' | 'invitations'>('members');
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState<AccessDetailsPayload>({
    memberships: [],
    pendingAssignments: [],
    invitations: [],
  });
  const [error, setError] = useState<string | null>(null);

  // Grant by email state
  const [grantEmail, setGrantEmail] = useState('');
  const [grantExpiry, setGrantExpiry] = useState('');
  const [granting, setGranting] = useState(false);

  // Create invitation state
  const [invLabel, setInvLabel] = useState('');
  const [invType, setInvType] = useState<InvitationType>('single_use');
  const [invMaxRedemptions, setInvMaxRedemptions] = useState(150);
  const [invRestrictedEmail, setInvRestrictedEmail] = useState('');
  const [invExpiresAt, setInvExpiresAt] = useState('');
  const [creatingInv, setCreatingInv] = useState(false);
  const [latestInvite, setLatestInvite] = useState<CreatedGalleryInvitationResponse | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(gallery.id)}/access`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to load gallery access list.');
        return;
      }
      setDetails({
        memberships: data.memberships || [],
        pendingAssignments: data.pendingAssignments || [],
        invitations: data.invitations || [],
      });
    } catch {
      setError('Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }, [gallery.id, getAuthHeaders]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const copyText = async (value: string, key: string, toastLabel: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      pushToast(toastLabel, 'success');
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      pushToast('Select and copy the text manually.', 'info');
    }
  };

  const handleGrantByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!grantEmail.trim()) return;
    setGranting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(gallery.id)}/access/grant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          email: grantEmail.trim(),
          expiresAt: grantExpiry ? new Date(`${grantExpiry}T23:59:59Z`).toISOString() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to grant access.');
        return;
      }
      setGrantEmail('');
      setGrantExpiry('');
      pushToast(
        data.kind === 'membership'
          ? `Granted immediate gallery access to ${data.user.email}.`
          : `Added pending email assignment for ${data.assignment.normalizedEmail}. They will receive access once they verify their email.`,
        'success',
      );
      await loadDetails();
    } catch {
      setError('Unable to grant access right now.');
    } finally {
      setGranting(false);
    }
  };

  const handleRevokeMembership = async (userId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/galleries/${encodeURIComponent(gallery.id)}/access/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ userId }),
    });
    if (res.ok) {
      pushToast('Gallery access revoked.', 'info');
      await loadDetails();
    }
  };

  const handleRevokePending = async (assignmentId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/pending-assignments/${encodeURIComponent(assignmentId)}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      pushToast('Pending email assignment revoked.', 'info');
      await loadDetails();
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatingInv(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/galleries/${encodeURIComponent(gallery.id)}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          label: invLabel.trim() || undefined,
          invitationType: invType,
          maxRedemptions: invType === 'multi_use' ? invMaxRedemptions : 1,
          restrictedEmail: invRestrictedEmail.trim() || undefined,
          expiresAt: invExpiresAt ? new Date(`${invExpiresAt}T23:59:59Z`).toISOString() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to create invitation.');
        return;
      }
      setLatestInvite(data as CreatedGalleryInvitationResponse);
      setInvLabel('');
      setInvRestrictedEmail('');
      setInvExpiresAt('');
      pushToast('Private invitation generated. Copy the link or code now.', 'success');
      await loadDetails();
    } catch {
      setError('Unable to generate invitation.');
    } finally {
      setCreatingInv(false);
    }
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/invitations/${encodeURIComponent(invitationId)}/revoke`, {
      method: 'POST',
      headers,
    });
    if (res.ok) {
      pushToast('Invitation revoked for future redemptions.', 'info');
      await loadDetails();
    }
  };

  const handleRevokeInviteMemberships = async (invitationId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/admin/invitations/${encodeURIComponent(invitationId)}/revoke-memberships`,
      { method: 'POST', headers },
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      pushToast(
        `Revoked ${data.revokedCount || 0} client membership${data.revokedCount === 1 ? '' : 's'} granted by this invitation.`,
        'info',
      );
      await loadDetails();
    }
  };

  const activeMembers = details.memberships.filter((m) => m.status === 'active');
  const activePending = details.pendingAssignments.filter((p) => p.status === 'pending');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Manage access for ${gallery.eventName}`}
    >
      <div className="bg-[#F9F8F5] dark:bg-[#1A1918] text-[#191919] dark:text-[#F5F3EF] border border-[#191919]/12 dark:border-white/12 w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#191919]/10 dark:border-white/10 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#6E6A67] dark:text-[#A9A4A0]">
              Private Gallery Access
            </p>
            <h2 className="font-editorial text-2xl leading-tight mt-0.5">{gallery.eventName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manage access modal"
            className="w-9 h-9 flex items-center justify-center text-[#6E6A67] hover:text-[#191919] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 flex items-center gap-2 border-b border-[#191919]/8 dark:border-white/8">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 cursor-pointer ${
              tab === 'members'
                ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
                : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Authorized Clients ({activeMembers.length + activePending.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('invitations')}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 cursor-pointer ${
              tab === 'invitations'
                ? 'border-[#191919] dark:border-[#F5F3EF] text-[#191919] dark:text-[#F5F3EF]'
                : 'border-transparent text-[#6E6A67] dark:text-[#A9A4A0]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            Invitations &amp; Access Codes ({details.invitations.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="px-4 py-3 border border-[#B98094] bg-[#F3D5DE]/25 text-xs text-[#7A3E48] dark:text-[#F3D5DE]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#6E6A67]">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading access permissions…
            </div>
          ) : tab === 'members' ? (
            <>
              {/* Grant by Email Form */}
              <form
                onSubmit={handleGrantByEmail}
                className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#141413] p-4 space-y-3"
              >
                <p className="text-xs font-medium flex items-center gap-2">
                  <MailPlus className="w-3.5 h-3.5 text-[#B98094]" />
                  Assign Gallery by Client Email
                </p>
                <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">
                  Verified existing accounts receive instant access. New emails are saved as pending
                  assignments and claimed automatically once the client signs up and verifies their
                  email.
                </p>
                <div className="grid sm:grid-cols-12 gap-2.5">
                  <input
                    type="email"
                    required
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="sm:col-span-6 px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15 focus:outline-none focus:border-[#B98094]"
                  />
                  <input
                    type="date"
                    value={grantExpiry}
                    onChange={(e) => setGrantExpiry(e.target.value)}
                    aria-label="Optional access expiration date"
                    className="sm:col-span-3 px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15 focus:outline-none focus:border-[#B98094]"
                  />
                  <button
                    type="submit"
                    disabled={granting}
                    className="sm:col-span-3 px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {granting ? 'Assigning…' : 'Grant Access'}
                  </button>
                </div>
              </form>

              {/* Active Client Memberships */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-[#6E6A67] dark:text-[#A9A4A0]">
                  Authorized Client Accounts ({activeMembers.length})
                </h3>
                {activeMembers.length === 0 ? (
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] border border-dashed border-[#191919]/15 dark:border-white/15 p-4">
                    No client accounts have active membership yet. Assign an email above or generate
                    an invitation link in the next tab.
                  </p>
                ) : (
                  <div className="border border-[#191919]/10 dark:border-white/10 divide-y divide-[#191919]/8 dark:divide-white/8 bg-white dark:bg-[#141413]">
                    {activeMembers.map((m) => (
                      <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {m.user?.fullName || 'Client Account'}{' '}
                            <span className="font-normal text-[#6E6A67] dark:text-[#A9A4A0]">
                              ({m.user?.email || m.userId})
                            </span>
                          </p>
                          <p className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0] mt-0.5">
                            Via {m.accessSource.replace('_', ' ')} · Granted{' '}
                            {formatEventDate(m.grantedAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRevokeMembership(m.userId)}
                          className="px-3 py-1.5 text-[11px] font-medium border border-[#191919]/15 dark:border-white/15 text-red-700 dark:text-[#F3A6B4] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending Email Assignments */}
              {activePending.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-[#6E6A67] dark:text-[#A9A4A0]">
                    Pending Email Assignments ({activePending.length})
                  </h3>
                  <div className="border border-[#191919]/10 dark:border-white/10 divide-y divide-[#191919]/8 dark:divide-white/8 bg-white dark:bg-[#141413]">
                    {activePending.map((p) => (
                      <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{p.normalizedEmail}</p>
                          <p className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0]">
                            Awaiting sign-up &amp; email verification · Assigned{' '}
                            {formatEventDate(p.createdAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRevokePending(p.id)}
                          className="p-1.5 text-[#6E6A67] hover:text-red-600 cursor-pointer"
                          aria-label={`Revoke pending assignment for ${p.normalizedEmail}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Newly Generated One-Time Plaintext Token & Access Code Banner */}
              {latestInvite && (
                <div className="border border-[#B98094] bg-[#F3D5DE]/20 dark:bg-[#B98094]/10 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#191919] dark:text-[#F5F3EF] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#B98094]" />
                      New Private Invitation Ready (copy now — shown once)
                    </p>
                    <button
                      type="button"
                      onClick={() => setLatestInvite(null)}
                      className="text-xs text-[#6E6A67] hover:text-[#191919] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>

                  {(() => {
                    const inviteUrl = buildInviteUrl(settings.publicBaseUrl, latestInvite.token, origin);
                    const messageTemplate = `Your private gallery "${gallery.eventName}" from ${settings.businessName} is ready.\n\nOpen your invitation link: ${inviteUrl}\nOr enter access code: ${latestInvite.accessCode}`;
                    return (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={inviteUrl}
                            className="flex-1 px-3 py-2 font-mono text-[11px] bg-white dark:bg-[#141413] border border-[#191919]/15 dark:border-white/15"
                          />
                          <button
                            type="button"
                            onClick={() => void copyText(inviteUrl, 'url', 'Invitation link copied.')}
                            className="px-3 py-2 bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            {copiedField === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            Copy Link
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono px-3 py-1.5 bg-white dark:bg-[#141413] border border-[#191919]/15 dark:border-white/15">
                            Code: <strong>{latestInvite.accessCode}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(latestInvite.accessCode, 'code', 'Access code copied.')}
                            className="px-3 py-1.5 border border-[#191919]/15 dark:border-white/15 hover:bg-white/60 cursor-pointer"
                          >
                            Copy Code
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(messageTemplate, 'msg', 'Client invitation message copied.')
                            }
                            className="px-3 py-1.5 border border-[#191919]/15 dark:border-white/15 hover:bg-white/60 cursor-pointer"
                          >
                            Copy Client Message
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Create New Invitation Form */}
              <form
                onSubmit={handleCreateInvitation}
                className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#141413] p-4 space-y-3"
              >
                <p className="text-xs font-medium">Generate Private Invitation Link &amp; Access Code</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#6E6A67] mb-1">Label (optional)</label>
                    <input
                      type="text"
                      value={invLabel}
                      onChange={(e) => setInvLabel(e.target.value)}
                      placeholder="e.g., Bride & Groom or Photobooth QR"
                      className="w-full px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6E6A67] mb-1">Invitation Type</label>
                    <select
                      value={invType}
                      onChange={(e) => setInvType(e.target.value as InvitationType)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#1A1918] border border-[#191919]/15 dark:border-white/15"
                    >
                      <option value="single_use">Single-Use (1 client account)</option>
                      <option value="multi_use">Multi-Use (Event guests / Photobooth QR)</option>
                    </select>
                  </div>

                  {invType === 'multi_use' && (
                    <div>
                      <label className="block text-[11px] text-[#6E6A67] mb-1">Max Redemptions</label>
                      <input
                        type="number"
                        min={2}
                        max={5000}
                        value={invMaxRedemptions}
                        onChange={(e) => setInvMaxRedemptions(Number(e.target.value) || 100)}
                        className="w-full px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] text-[#6E6A67] mb-1">
                      Restrict to Email (optional)
                    </label>
                    <input
                      type="email"
                      value={invRestrictedEmail}
                      onChange={(e) => setInvRestrictedEmail(e.target.value)}
                      placeholder="Leave blank for any signed-in guest"
                      className="w-full px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#6E6A67] mb-1">
                      Expiration Date (optional)
                    </label>
                    <input
                      type="date"
                      value={invExpiresAt}
                      onChange={(e) => setInvExpiresAt(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-transparent border border-[#191919]/15 dark:border-white/15"
                    />
                  </div>
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingInv}
                    className="px-4 py-2 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {creatingInv ? 'Generating…' : 'Generate Invitation'}
                  </button>
                </div>
              </form>

              {/* Existing Invitations List */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-[#6E6A67] dark:text-[#A9A4A0]">
                  Issued Invitations ({details.invitations.length})
                </h3>
                {details.invitations.length === 0 ? (
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] border border-dashed border-[#191919]/15 dark:border-white/15 p-4">
                    No invitations generated for this gallery yet.
                  </p>
                ) : (
                  <div className="border border-[#191919]/10 dark:border-white/10 divide-y divide-[#191919]/8 dark:divide-white/8 bg-white dark:bg-[#141413]">
                    {details.invitations.map((inv) => (
                      <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="font-medium">
                              {inv.label || (inv.invitationType === 'single_use' ? 'Single-Use Invite' : 'Multi-Use Event Invite')}
                            </span>
                            <span className="font-mono text-[11px] text-[#6E6A67]">{inv.codePreview}</span>
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 border border-[#191919]/15 dark:border-white/15">
                              {inv.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6E6A67] dark:text-[#A9A4A0] tabular-nums">
                            Redeemed {inv.redemptionCount} / {inv.maxRedemptions}
                            {inv.restrictedEmail ? ` · Email locked: ${inv.restrictedEmail}` : ''}
                            {inv.expiresAt ? ` · Expires ${formatEventDate(inv.expiresAt)}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {inv.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeInvitation(inv.id)}
                              className="px-3 py-1.5 text-[11px] font-medium border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 cursor-pointer"
                            >
                              Revoke Link
                            </button>
                          )}
                          {inv.redemptionCount > 0 && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeInviteMemberships(inv.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium border border-red-300 dark:border-red-900/50 text-red-700 dark:text-[#F3A6B4] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            >
                              <ShieldOff className="w-3 h-3" />
                              Revoke Members
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
