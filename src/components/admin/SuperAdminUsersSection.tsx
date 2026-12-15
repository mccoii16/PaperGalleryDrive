import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Eye,
  Layers,
  Loader2,
  MoreHorizontal,
  Search,
  Shield,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { PlanDefinition, SuperAdminUserSummary } from '../../types/gallery';
import { getUserInitials } from '../../utils/masonryLayout';

interface SuperAdminUsersSectionProps {
  users: SuperAdminUserSummary[];
  plans: PlanDefinition[];
  currentUserUid: string;
  busyUserId: string | null;
  onUpdateUser: (
    uid: string,
    patch: { status?: 'active' | 'suspended'; planId?: string },
  ) => Promise<boolean>;
  onDeleteUser: (uid: string) => Promise<boolean>;
}

type SortKey = 'newest' | 'name' | 'galleries' | 'visits';

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function SuperAdminUsersSection({
  users,
  plans,
  currentUserUid,
  busyUserId,
  onUpdateUser,
  onDeleteUser,
}: SuperAdminUsersSectionProps) {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [openMenuUid, setOpenMenuUid] = useState<string | null>(null);
  const [drawerUserUid, setDrawerUserUid] = useState<string | null>(null);
  const [drawerPlanId, setDrawerPlanId] = useState<string>('');
  const [confirmSuspendUser, setConfirmSuspendUser] = useState<SuperAdminUserSummary | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<SuperAdminUserSummary | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const planNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const pl of plans) {
      map.set(pl.id, pl.name);
    }
    return map;
  }, [plans]);

  const drawerUser = useMemo(
    () => users.find((u) => u.profile.uid === drawerUserUid) || null,
    [users, drawerUserUid],
  );

  useEffect(() => {
    if (drawerUser) {
      setDrawerPlanId(drawerUser.profile.planId);
    }
  }, [drawerUser]);

  useEffect(() => {
    if (!openMenuUid && !drawerUserUid && !confirmSuspendUser && !confirmDeleteUser) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuUid(null);
        if (confirmDeleteUser) {
          if (!busyUserId) {
            setConfirmDeleteUser(null);
            setDeleteConfirmText('');
          }
        } else if (confirmSuspendUser) {
          if (!busyUserId) setConfirmSuspendUser(null);
        } else {
          setDrawerUserUid(null);
        }
      }
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (openMenuUid && !(e.target as HTMLElement).closest('[data-user-menu-root]')) {
        setOpenMenuUid(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [openMenuUid, drawerUserUid, confirmSuspendUser, confirmDeleteUser, busyUserId]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = users.filter((u) => {
      if (statusFilter !== 'all' && u.profile.status !== statusFilter) return false;
      if (planFilter !== 'all' && u.profile.planId !== planFilter) return false;
      if (!q) return true;
      const planLabel = (planNameMap.get(u.profile.planId) || u.profile.planId).toLowerCase();
      return (
        u.profile.email.toLowerCase().includes(q) ||
        u.profile.fullName.toLowerCase().includes(q) ||
        planLabel.includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'name') {
        return (a.profile.fullName || a.profile.email).localeCompare(
          b.profile.fullName || b.profile.email,
        );
      }
      if (sortBy === 'galleries') {
        return b.galleryCount - a.galleryCount;
      }
      if (sortBy === 'visits') {
        return b.totalVisits - a.totalVisits;
      }
      return Date.parse(b.profile.createdAt || '') - Date.parse(a.profile.createdAt || '');
    });
  }, [users, search, planFilter, statusFilter, sortBy, planNameMap]);

  const handleConfirmToggleStatus = async () => {
    if (!confirmSuspendUser) return;
    const p = confirmSuspendUser.profile;
    const nextStatus = p.status === 'active' ? 'suspended' : 'active';
    const ok = await onUpdateUser(p.uid, { status: nextStatus });
    if (ok) {
      setConfirmSuspendUser(null);
    }
  };

  const openDeleteDialog = (user: SuperAdminUserSummary) => {
    setOpenMenuUid(null);
    setDeleteConfirmText('');
    setConfirmDeleteUser(user);
  };

  const handleConfirmDeleteUser = async () => {
    if (!confirmDeleteUser) return;
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    const targetUid = confirmDeleteUser.profile.uid;
    const ok = await onDeleteUser(targetUid);
    if (ok) {
      setConfirmDeleteUser(null);
      setDeleteConfirmText('');
      if (drawerUserUid === targetUid) {
        setDrawerUserUid(null);
      }
    }
  };

  return (
    <div data-testid="super-admin-users-section" className="space-y-6 pc-panel-enter">
      {/* Heading */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-3">
          <h1 className="text-[36px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.06] text-[#111114] dark:text-[#F4F4F8]">
            Users
          </h1>
          <span className="px-2.5 py-1 rounded-full text-[13px] font-semibold tabular-nums bg-[#F4F4F8] dark:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2]">
            {users.length.toLocaleString()}
          </span>
        </div>
        <p className="text-[15px] text-[#60606F] dark:text-[#A1A1B2]">
          Manage accounts, plans, and workspace access.
        </p>
      </div>

      {/* Toolbar: Search, Plan filter, Status filter, Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#858591] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search platform users"
            className="w-full h-11 pl-10 pr-4 rounded-[10px] text-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#858591] focus:border-[#7020F8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            aria-label="Filter by plan"
            className="h-11 px-3.5 rounded-[10px] text-[13.5px] font-medium bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
          >
            <option value="all">All plans</option>
            {plans.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name}
              </option>
            ))}
          </select>

          <div
            role="tablist"
            aria-label="Filter users by account status"
            className="inline-flex items-center p-1 rounded-[12px] bg-[#F4F4F8] dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730]"
          >
            {(['all', 'active', 'suspended'] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`h-9 px-3 rounded-[9px] text-[13px] capitalize transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#252632] text-[#7020F8] dark:text-[#D8C4FF] shadow-[0_1px_2px_rgba(17,17,20,0.08)] font-semibold'
                      : 'text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white font-medium'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort users"
            className="h-11 px-3.5 rounded-[10px] text-[13.5px] font-medium bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
          >
            <option value="newest">Newest first</option>
            <option value="name">Name (A–Z)</option>
            <option value="galleries">Most galleries</option>
            <option value="visits">Most visits</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filteredUsers.length === 0 ? (
        <div className="rounded-[16px] border border-[#E5E5EC] dark:border-[#262730] bg-white dark:bg-[#17181E] p-10 text-center space-y-1.5">
          <p className="text-[15px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
            No matching accounts found
          </p>
          <p className="text-[13.5px] text-[#60606F] dark:text-[#A1A1B2]">
            Try adjusting your search or active filters.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] overflow-visible shadow-[0_1px_3px_rgba(17,17,20,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5EC] dark:border-[#262730] bg-[#FAFAFC] dark:bg-[#14151B] text-[12.5px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                    <th className="py-3.5 px-5 first:rounded-tl-[15px]">User</th>
                    <th className="py-3.5 px-4">Current plan</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Active galleries</th>
                    <th className="py-3.5 px-4">Registered</th>
                    <th className="py-3.5 px-4">Last activity</th>
                    <th className="py-3.5 px-5 text-right last:rounded-tr-[15px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFF5] dark:divide-[#262730] text-[13.5px]">
                  {filteredUsers.map((u) => {
                    const p = u.profile;
                    const isSelf = p.uid === currentUserUid;
                    const busy = busyUserId === p.uid;
                    const isMenuOpen = openMenuUid === p.uid;
                    const initials = getUserInitials(p.fullName || p.email, p.email);
                    const planName = planNameMap.get(p.planId) || p.planId;

                    return (
                      <tr
                        key={p.uid}
                        className="hover:bg-[#FAFAFC] dark:hover:bg-[#1C1D24] transition-colors"
                      >
                        <td className="py-3.5 px-5 align-middle">
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <span className="w-9 h-9 rounded-full bg-[#ECE3FF] dark:bg-[#2C1F52] text-[#5B21B6] dark:text-[#D8C4FF] text-[12.5px] font-semibold flex items-center justify-center shrink-0">
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-[14px] text-[#111114] dark:text-[#F4F4F8] truncate max-w-[200px]">
                                  {p.fullName || 'Unnamed user'}
                                </p>
                                {p.role === 'super_admin' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF] shrink-0">
                                    <Shield className="w-3 h-3" aria-hidden="true" />
                                    Admin
                                  </span>
                                )}
                              </div>
                              <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] truncate max-w-[220px]">
                                {p.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4F4F8] dark:bg-[#22232D] text-[#111114] dark:text-[#E8E8F0]">
                            {planName}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                              p.status === 'active'
                                ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                                : 'bg-[#FEF2F2] dark:bg-[#3A161A] text-[#DC2626] dark:text-[#F87171]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                p.status === 'active' ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                              }`}
                              aria-hidden="true"
                            />
                            {p.status === 'active' ? 'Active' : 'Suspended'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 align-middle tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                            {u.publishedGalleryCount}
                          </span>
                          <span className="text-[#858591] dark:text-[#9898A8]">
                            {' '}
                            / {u.galleryCount} total
                          </span>
                        </td>

                        <td className="py-3.5 px-4 align-middle tabular-nums text-[#60606F] dark:text-[#A1A1B2] whitespace-nowrap">
                          {formatShortDate(p.createdAt)}
                        </td>

                        <td className="py-3.5 px-4 align-middle tabular-nums text-[#60606F] dark:text-[#A1A1B2] whitespace-nowrap">
                          {formatShortDate(p.lastLoginAt)}
                        </td>

                        <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                          <div className="relative inline-block" data-user-menu-root>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setOpenMenuUid(isMenuOpen ? null : p.uid)}
                              aria-label={`Manage ${p.fullName || p.email}`}
                              aria-haspopup="menu"
                              aria-expanded={isMenuOpen}
                              className="w-9 h-9 rounded-[9px] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] text-[#60606F] dark:text-[#A1A1B2] hover:text-[#111114] dark:hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
                            >
                              {busy ? (
                                <Loader2 className="w-4 h-4 animate-spin text-[#7020F8]" />
                              ) : (
                                <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>

                            {isMenuOpen && (
                              <div
                                role="menu"
                                className="pc-menu-pop absolute right-0 mt-1.5 w-48 rounded-[12px] bg-white dark:bg-[#1D1E26] border border-[#E5E5EC] dark:border-[#2E303D] shadow-[0_14px_36px_rgba(17,17,20,0.14)] py-1.5 z-40 text-left"
                              >
                                <button
                                  role="menuitem"
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuUid(null);
                                    setDrawerUserUid(p.uid);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#272833] cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                                  <span>View details</span>
                                </button>
                                <button
                                  role="menuitem"
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuUid(null);
                                    setDrawerUserUid(p.uid);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#111114] dark:text-[#F4F4F8] hover:bg-[#F5F5F9] dark:hover:bg-[#272833] cursor-pointer"
                                >
                                  <Layers className="w-3.5 h-3.5 text-[#60606F]" aria-hidden="true" />
                                  <span>Change plan</span>
                                </button>
                                {!isSelf && (
                                  <>
                                    <div className="my-1 border-t border-[#EFEFF5] dark:border-[#2E303D]" />
                                    <button
                                      role="menuitem"
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuUid(null);
                                        setConfirmSuspendUser(u);
                                      }}
                                      className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium cursor-pointer ${
                                        p.status === 'active'
                                          ? 'text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60'
                                          : 'text-[#16A34A] dark:text-[#4ADE80] hover:bg-[#ECFDF3] dark:hover:bg-[#0F2E1E]/60'
                                      }`}
                                    >
                                      {p.status === 'active' ? (
                                        <>
                                          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Suspend account</span>
                                        </>
                                      ) : (
                                        <>
                                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Reactivate account</span>
                                        </>
                                      )}
                                    </button>
                                    {p.role !== 'super_admin' && (
                                      <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => openDeleteDialog(u)}
                                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Delete account</span>
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-3">
            {filteredUsers.map((u) => {
              const p = u.profile;
              const isSelf = p.uid === currentUserUid;
              const initials = getUserInitials(p.fullName || p.email, p.email);
              const planName = planNameMap.get(p.planId) || p.planId;

              return (
                <article
                  key={p.uid}
                  className="rounded-[14px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#262730] p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#ECE3FF] dark:bg-[#2C1F52] text-[#5B21B6] dark:text-[#D8C4FF] text-[12.5px] font-semibold flex items-center justify-center shrink-0">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate">
                          {p.fullName || 'Unnamed user'}
                        </p>
                        <p className="text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] truncate">
                          {p.email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold shrink-0 ${
                        p.status === 'active'
                          ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                          : 'bg-[#FEF2F2] dark:bg-[#3A161A] text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      {p.status === 'active' ? 'Active' : 'Suspended'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#60606F] dark:text-[#A1A1B2] tabular-nums">
                    <span>Plan: {planName}</span>
                    <span>
                      {u.publishedGalleryCount} active ({u.galleryCount} total)
                    </span>
                    <span>Joined {formatShortDate(p.createdAt)}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#EFEFF5] dark:border-[#262730]">
                    <button
                      type="button"
                      onClick={() => setDrawerUserUid(p.uid)}
                      className="flex-1 h-10 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[13px] font-semibold text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
                    >
                      View details
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmSuspendUser(u)}
                          className={`h-10 px-3.5 rounded-[10px] border text-[13px] font-semibold cursor-pointer ${
                            p.status === 'active'
                              ? 'border-[#FECACA] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171]'
                              : 'border-[#BBF7D0] dark:border-[#14532D] text-[#16A34A] dark:text-[#4ADE80]'
                          }`}
                        >
                          {p.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                        {p.role !== 'super_admin' && (
                          <button
                            type="button"
                            onClick={() => openDeleteDialog(u)}
                            aria-label={`Delete ${p.fullName || p.email}`}
                            className="h-10 w-10 rounded-[10px] border border-[#FECACA] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60 inline-flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Slide-Over User Details Drawer */}
      {drawerUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-[#111114]/40 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerUserUid(null);
          }}
        >
          <div className="w-[420px] max-w-[92vw] h-full bg-white dark:bg-[#17181E] border-l border-[#E5E5EC] dark:border-[#262730] shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-3 pb-5 border-b border-[#EFEFF5] dark:border-[#262730]">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-full bg-[#ECE3FF] dark:bg-[#2C1F52] text-[#5B21B6] dark:text-[#D8C4FF] text-[14px] font-semibold flex items-center justify-center shrink-0">
                    {getUserInitials(
                      drawerUser.profile.fullName || drawerUser.profile.email,
                      drawerUser.profile.email,
                    )}
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="user-drawer-title"
                      className="text-[19px] font-semibold text-[#111114] dark:text-[#F4F4F8] truncate"
                    >
                      {drawerUser.profile.fullName || 'Unnamed user'}
                    </h2>
                    <p className="text-[13px] text-[#60606F] dark:text-[#A1A1B2] truncate">
                      {drawerUser.profile.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerUserUid(null)}
                  aria-label="Close user details"
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#60606F] hover:bg-[#F5F5F9] dark:hover:bg-[#22232D] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Status & Role Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                    drawerUser.profile.status === 'active'
                      ? 'bg-[#ECFDF3] dark:bg-[#0F2E1E] text-[#16A34A] dark:text-[#4ADE80]'
                      : 'bg-[#FEF2F2] dark:bg-[#3A161A] text-[#DC2626] dark:text-[#F87171]'
                  }`}
                >
                  {drawerUser.profile.status === 'active' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span className="capitalize">{drawerUser.profile.status}</span>
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#F4EFFF] dark:bg-[#2C1F52] text-[#7020F8] dark:text-[#D8C4FF]">
                  {drawerUser.profile.role === 'super_admin' ? 'Super Admin' : 'Photographer'}
                </span>
              </div>

              {/* Activity Metrics */}
              <dl className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Active galleries', value: drawerUser.publishedGalleryCount },
                  { label: 'Total galleries', value: drawerUser.galleryCount },
                  { label: 'Photos synced', value: drawerUser.photoCount },
                  { label: 'Gallery visits', value: drawerUser.totalVisits },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-3.5 rounded-[12px] bg-[#FAFAFC] dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#262730]"
                  >
                    <dt className="text-[12px] text-[#60606F] dark:text-[#A1A1B2]">{stat.label}</dt>
                    <dd className="mt-1 text-[22px] font-bold tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                      {stat.value.toLocaleString()}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Change Plan */}
              <div className="space-y-2.5 pt-2 border-t border-[#EFEFF5] dark:border-[#262730]">
                <label className="block space-y-1.5">
                  <span className="text-[13.5px] font-semibold text-[#111114] dark:text-[#F4F4F8]">
                    Assigned plan
                  </span>
                  <select
                    value={drawerPlanId}
                    disabled={busyUserId === drawerUser.profile.uid}
                    onChange={(e) => setDrawerPlanId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8]"
                  >
                    {plans.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={
                    busyUserId === drawerUser.profile.uid ||
                    drawerPlanId === drawerUser.profile.planId
                  }
                  onClick={() =>
                    void onUpdateUser(drawerUser.profile.uid, { planId: drawerPlanId })
                  }
                  className="w-full h-11 rounded-[10px] bg-[#7020F8] hover:bg-[#5814D4] disabled:opacity-45 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {busyUserId === drawerUser.profile.uid && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>Save plan assignment</span>
                </button>
              </div>

              {/* Account Dates */}
              <dl className="space-y-2.5 pt-2 border-t border-[#EFEFF5] dark:border-[#262730] text-[13.5px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Registered</dt>
                  <dd className="font-medium tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                    {formatShortDate(drawerUser.profile.createdAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Last activity</dt>
                  <dd className="font-medium tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                    {formatShortDate(drawerUser.profile.lastLoginAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#60606F] dark:text-[#A1A1B2]">Downloads</dt>
                  <dd className="font-medium tabular-nums text-[#111114] dark:text-[#F4F4F8]">
                    {drawerUser.totalDownloads.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>

            {drawerUser.profile.uid !== currentUserUid && (
              <div className="p-6 border-t border-[#EFEFF5] dark:border-[#262730] space-y-2.5">
                <button
                  type="button"
                  disabled={busyUserId === drawerUser.profile.uid}
                  onClick={() => setConfirmSuspendUser(drawerUser)}
                  className={`w-full h-11 rounded-[10px] border text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 ${
                    drawerUser.profile.status === 'active'
                      ? 'border-[#FECACA] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161A]/60'
                      : 'border-[#BBF7D0] dark:border-[#14532D] text-[#16A34A] dark:text-[#4ADE80] hover:bg-[#ECFDF3] dark:hover:bg-[#0F2E1E]/60'
                  }`}
                >
                  {drawerUser.profile.status === 'active' ? (
                    <>
                      <Ban className="w-4 h-4" aria-hidden="true" />
                      <span>Suspend account</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Reactivate account</span>
                    </>
                  )}
                </button>
                {drawerUser.profile.role !== 'super_admin' && (
                  <button
                    type="button"
                    disabled={busyUserId === drawerUser.profile.uid}
                    onClick={() => openDeleteDialog(drawerUser)}
                    className="w-full h-11 rounded-[10px] bg-[#FEF2F2] hover:bg-[#FEE2E2] dark:bg-[#3A161A]/50 dark:hover:bg-[#3A161A] border border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Delete account</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Suspend / Reactivate Confirmation Modal */}
      {confirmSuspendUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-confirm-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#111114]/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyUserId) setConfirmSuspendUser(null);
          }}
        >
          <div className="pc-menu-pop w-full max-w-[420px] rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-[0_24px_60px_rgba(17,17,20,0.22)] p-6 space-y-5">
            <div className="space-y-1.5">
              <h3
                id="suspend-confirm-title"
                className="text-[19px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]"
              >
                {confirmSuspendUser.profile.status === 'active'
                  ? 'Suspend this account?'
                  : 'Reactivate this account?'}
              </h3>
              <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                {confirmSuspendUser.profile.status === 'active'
                  ? `${confirmSuspendUser.profile.fullName || confirmSuspendUser.profile.email} will lose workspace access until reactivated.`
                  : `${confirmSuspendUser.profile.fullName || confirmSuspendUser.profile.email} will immediately regain access to their workspace.`}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busyUserId === confirmSuspendUser.profile.uid}
                onClick={() => setConfirmSuspendUser(null)}
                className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyUserId === confirmSuspendUser.profile.uid}
                onClick={() => void handleConfirmToggleStatus()}
                className={`h-11 px-5 rounded-[10px] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                  confirmSuspendUser.profile.status === 'active'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#16A34A] hover:bg-[#15803D]'
                }`}
              >
                {busyUserId === confirmSuspendUser.profile.uid && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {confirmSuspendUser.profile.status === 'active' ? 'Suspend' : 'Reactivate'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete User Confirmation Modal */}
      {confirmDeleteUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#111114]/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyUserId) {
              setConfirmDeleteUser(null);
              setDeleteConfirmText('');
            }
          }}
        >
          <div className="pc-menu-pop w-full max-w-[440px] rounded-[16px] bg-white dark:bg-[#17181E] border border-[#E5E5EC] dark:border-[#2A2B35] shadow-[0_24px_60px_rgba(17,17,20,0.24)] p-6 space-y-5">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-full bg-[#FEF2F2] dark:bg-[#3A161A] border border-[#FECACA] dark:border-[#7F1D1D] flex items-center justify-center">
                <Trash2 className="w-4 h-4 text-[#DC2626] dark:text-[#F87171]" aria-hidden="true" />
              </div>
              <h3
                id="delete-confirm-title"
                className="text-[19px] font-semibold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8]"
              >
                Delete this account permanently?
              </h3>
              <p className="text-[14px] text-[#60606F] dark:text-[#A1A1B2] leading-relaxed">
                This will permanently remove{' '}
                <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  {confirmDeleteUser.profile.fullName || confirmDeleteUser.profile.email}
                </span>{' '}
                ({confirmDeleteUser.profile.email}), along with{' '}
                <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">
                  {confirmDeleteUser.galleryCount}{' '}
                  {confirmDeleteUser.galleryCount === 1 ? 'gallery' : 'galleries'}
                </span>
                , settings, analytics, and feedback submissions from Piclaya. Their original Google
                Drive files will not be affected.
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#60606F] dark:text-[#A1A1B2]">
                Type <span className="font-semibold text-[#111114] dark:text-[#F4F4F8]">DELETE</span> to confirm
              </span>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                autoFocus
                disabled={busyUserId === confirmDeleteUser.profile.uid}
                className="w-full h-11 px-3.5 rounded-[10px] text-[14px] bg-white dark:bg-[#111216] border border-[#E5E5EC] dark:border-[#2A2B35] text-[#111114] dark:text-[#F4F4F8] placeholder:text-[#858591] focus:border-[#DC2626]"
              />
            </label>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busyUserId === confirmDeleteUser.profile.uid}
                onClick={() => {
                  setConfirmDeleteUser(null);
                  setDeleteConfirmText('');
                }}
                className="h-11 px-4 rounded-[10px] border border-[#E5E5EC] dark:border-[#2A2B35] text-[14px] font-medium text-[#111114] dark:text-[#F4F4F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  busyUserId === confirmDeleteUser.profile.uid ||
                  deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                }
                onClick={() => void handleConfirmDeleteUser()}
                className="h-11 px-5 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-45 text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {busyUserId === confirmDeleteUser.profile.uid && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>Delete permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
