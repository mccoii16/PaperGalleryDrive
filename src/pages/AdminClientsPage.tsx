import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailPlus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  GalleryInvitationSummary,
  GalleryMembership,
  PendingEmailAssignment,
  UserProfile,
} from '../types/gallery';
import { formatEventDate } from '../utils/galleryUtils';

interface AdminClientRow extends UserProfile {
  galleries: Array<{
    galleryId: string;
    slug: string;
    eventName: string;
    membershipStatus: GalleryMembership['status'];
    accessSource: GalleryMembership['accessSource'];
    grantedAt: string;
  }>;
}

interface AdminClientsPayload {
  users: AdminClientRow[];
  pendingAssignments: Array<PendingEmailAssignment & { galleryName: string; gallerySlug: string }>;
  invitations: Array<GalleryInvitationSummary & { galleryName: string; gallerySlug: string }>;
}

export function AdminClientsPage() {
  const { galleries, getAuthHeaders, pushToast } = useApp();

  const [tab, setTab] = useState<'clients' | 'pending' | 'invitations'>('clients');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminClientsPayload>({
    users: [],
    pendingAssignments: [],
    invitations: [],
  });
  const [search, setSearch] = useState('');
  const [selectedGalleryByUser, setSelectedGalleryByUser] = useState<Record<string, string>>({});

  // Quick Pre-Assign Email form
  const [assignEmail, setAssignEmail] = useState('');
  const [assignGalleryId, setAssignGalleryId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/clients', { headers, cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as AdminClientsPayload;
      setData({
        users: json.users || [],
        pendingAssignments: json.pendingAssignments || [],
        invitations: json.invitations || [],
      });
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (!assignGalleryId && galleries.length > 0) {
      setAssignGalleryId(galleries[0].id);
    }
  }, [galleries, assignGalleryId]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.galleries.some((g) => g.eventName.toLowerCase().includes(q)),
    );
  }, [data.users, search]);

  const handleToggleAccountStatus = async (user: AdminClientRow) => {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/clients/${encodeURIComponent(user.uid)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ status: nextStatus }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      pushToast(body.error || 'Unable to update account status.', 'error');
      return;
    }
    pushToast(
      nextStatus === 'disabled'
        ? `Disabled access for ${user.email}.`
        : `Re-enabled access for ${user.email}.`,
      'info',
    );
    await loadClients();
  };

  const handleGrantUserGallery = async (userId: string) => {
    const galleryId = selectedGalleryByUser[userId] || galleries[0]?.id;
    if (!galleryId) return;
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/galleries/${encodeURIComponent(galleryId)}/access/grant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ userId }),
    });
    if (res.ok) {
      pushToast('Granted gallery access to client.', 'success');
      await loadClients();
    }
  };

  const handleRevokeUserGallery = async (galleryId: string, userId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/galleries/${encodeURIComponent(galleryId)}/access/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ userId }),
    });
    if (res.ok) {
      pushToast('Revoked gallery access.', 'info');
      await loadClients();
    }
  };

  const handlePreAssignEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignEmail.trim() || !assignGalleryId) return;
    setAssigning(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/admin/galleries/${encodeURIComponent(assignGalleryId)}/access/grant`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ email: assignEmail.trim() }),
        },
      );
      const body = await res.json();
      if (!res.ok) {
        pushToast(body.error || 'Unable to assign email.', 'error');
        return;
      }
      setAssignEmail('');
      pushToast(
        body.kind === 'membership'
          ? `Granted immediate gallery access to ${body.user.email}.`
          : `Saved pending email assignment for ${body.assignment.normalizedEmail}.`,
        'success',
      );
      await loadClients();
    } finally {
      setAssigning(false);
    }
  };

  const handleRevokePending = async (id: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/pending-assignments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      pushToast('Pending assignment revoked.', 'info');
      await loadClients();
    }
  };

  const handleRevokeInvitation = async (id: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/invitations/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      headers,
    });
    if (res.ok) {
      pushToast('Invitation revoked.', 'info');
      await loadClients();
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#191919]/10 dark:border-white/10">
        <div>
          <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Private Gallery Access · <span className="tabular-nums">{data.users.length}</span> accounts
          </p>
          <h1 className="font-editorial text-4xl font-medium">Clients &amp; Access</h1>
        </div>

        <div className="flex items-center gap-1 border border-[#191919]/12 dark:border-white/12 p-1 bg-white dark:bg-[#1A1918]">
          {[
            { id: 'clients', label: `Clients (${data.users.length})`, icon: Users },
            {
              id: 'pending',
              label: `Pending Emails (${data.pendingAssignments.filter((p) => p.status === 'pending').length})`,
              icon: MailPlus,
            },
            { id: 'invitations', label: `Invitations (${data.invitations.length})`, icon: KeyRound },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919]'
                    : 'text-[#6E6A67] dark:text-[#A9A4A0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Pre-Assign Email Bar */}
      <form
        onSubmit={handlePreAssignEmail}
        className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-5 grid md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-5">
          <label className="block text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Grant or Pre-Assign Client Email
          </label>
          <input
            type="email"
            required
            value={assignEmail}
            onChange={(e) => setAssignEmail(e.target.value)}
            placeholder="client@example.com"
            className="w-full px-3.5 py-2 text-sm bg-transparent border border-[#191919]/15 dark:border-white/15 focus:outline-none focus:border-[#B98094]"
          />
        </div>
        <div className="md:col-span-5">
          <label className="block text-xs text-[#6E6A67] dark:text-[#A9A4A0] mb-1">
            Target Private Gallery
          </label>
          <select
            value={assignGalleryId}
            onChange={(e) => setAssignGalleryId(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#141413] border border-[#191919]/15 dark:border-white/15 focus:outline-none focus:border-[#B98094]"
          >
            {galleries.map((g) => (
              <option key={g.id} value={g.id}>
                {g.eventName} (/g/{g.slug})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={assigning || galleries.length === 0}
            className="w-full px-4 py-2.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {assigning ? 'Assigning…' : 'Grant Access'}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#6E6A67]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading client accounts…
        </div>
      ) : tab === 'clients' ? (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#96918E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client name, email, or gallery…"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#1A1918] border border-[#191919]/12 dark:border-white/12 focus:outline-none focus:border-[#B98094]"
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-10 text-center text-sm text-[#6E6A67]">
              No matching client accounts yet. Clients appear automatically once they register or
              sign in to PaperGallery.
            </div>
          ) : (
            <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] divide-y divide-[#191919]/8 dark:divide-white/8">
              {filteredUsers.map((user) => {
                const activeGalleries = user.galleries.filter((g) => g.membershipStatus === 'active');
                return (
                  <div key={user.uid} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <p className="text-sm font-medium">{user.fullName}</p>
                        <span className="text-xs text-[#6E6A67] dark:text-[#A9A4A0]">{user.email}</span>
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 border border-[#191919]/15 dark:border-white/15">
                          {user.role}
                        </span>
                        {user.emailVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <span className="text-[11px] text-amber-700 dark:text-amber-400">
                            Unverified
                          </span>
                        )}
                        {user.status === 'disabled' && (
                          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300">
                            Disabled
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeGalleries.length === 0 ? (
                          <span className="text-xs text-[#96918E]">No active gallery assignments</span>
                        ) : (
                          activeGalleries.map((g) => (
                            <span
                              key={g.galleryId}
                              className="inline-flex items-center gap-2 px-2.5 py-1 text-xs border border-[#191919]/12 dark:border-white/12 bg-[#F9F8F5] dark:bg-[#141413]"
                            >
                              <span>{g.eventName}</span>
                              <button
                                type="button"
                                onClick={() => void handleRevokeUserGallery(g.galleryId, user.uid)}
                                className="text-[#6E6A67] hover:text-red-600 cursor-pointer"
                                aria-label={`Revoke ${g.eventName} from ${user.email}`}
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {galleries.length > 0 && (
                        <>
                          <select
                            value={selectedGalleryByUser[user.uid] || galleries[0].id}
                            onChange={(e) =>
                              setSelectedGalleryByUser((prev) => ({
                                ...prev,
                                [user.uid]: e.target.value,
                              }))
                            }
                            aria-label={`Select gallery to grant to ${user.email}`}
                            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#141413] border border-[#191919]/15 dark:border-white/15 max-w-[200px]"
                          >
                            {galleries.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.eventName}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleGrantUserGallery(user.uid)}
                            className="px-3 py-1.5 text-xs font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] cursor-pointer"
                          >
                            + Grant
                          </button>
                        </>
                      )}

                      {user.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => void handleToggleAccountStatus(user)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                            user.status === 'active'
                              ? 'border-red-300 text-red-700 dark:border-red-900/60 dark:text-[#F3A6B4]'
                              : 'border-emerald-300 text-emerald-700 dark:border-emerald-900/60 dark:text-emerald-300'
                          }`}
                        >
                          {user.status === 'active' ? (
                            <>
                              <Ban className="w-3.5 h-3.5" /> Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> Enable
                            </>
                          )}
                        </button>
                      )}
                      {user.role === 'admin' && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#6E6A67] px-2">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#B98094]" /> Studio Admin
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'pending' ? (
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] divide-y divide-[#191919]/8 dark:divide-white/8">
          {data.pendingAssignments.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#6E6A67]">
              No pending email assignments yet. Use the form above to pre-assign a gallery to a
              client email before they create an account.
            </p>
          ) : (
            data.pendingAssignments.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">
                    {p.normalizedEmail}{' '}
                    <span className="text-xs font-normal text-[#6E6A67]">→ {p.galleryName}</span>
                  </p>
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-0.5 capitalize">
                    Status: {p.status} · Created {formatEventDate(p.createdAt)}
                  </p>
                </div>
                {p.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void handleRevokePending(p.id)}
                    className="p-2 text-[#6E6A67] hover:text-red-600 cursor-pointer"
                    aria-label="Revoke pending assignment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] divide-y divide-[#191919]/8 dark:divide-white/8">
          {data.invitations.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#6E6A67]">
              No gallery invitations issued yet. Open Manage Access or QR Share on any gallery to
              generate single-use or multi-use invitations.
            </p>
          ) : (
            data.invitations.map((inv) => (
              <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    {inv.galleryName}{' '}
                    <span className="text-xs font-normal text-[#6E6A67]">
                      · {inv.label || (inv.invitationType === 'single_use' ? 'Single-use' : 'Multi-use')}
                    </span>
                  </p>
                  <p className="text-xs text-[#6E6A67] dark:text-[#A9A4A0] mt-0.5 tabular-nums">
                    Code {inv.codePreview} · Status: <span className="capitalize">{inv.status}</span> ·{' '}
                    Redeemed {inv.redemptionCount} / {inv.maxRedemptions}
                  </p>
                </div>
                {inv.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => void handleRevokeInvitation(inv.id)}
                    className="px-3 py-1.5 text-xs border border-[#191919]/15 dark:border-white/15 hover:bg-[#191919]/5 cursor-pointer self-start sm:self-auto"
                  >
                    Revoke Invitation
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
