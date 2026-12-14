import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Database,
  HardDrive,
  Layers,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLoadingIndicator, PiclayaLogo } from '../components/PiclayaLogo';
import type {
  DriveProviderStatus,
  PersistenceStatus,
  PlanDefinition,
  PlatformSettings,
  SuperAdminOverview,
  SuperAdminUserSummary,
} from '../types/gallery';

type AdminSection = 'overview' | 'users' | 'plans' | 'settings';

export function SuperAdminPage() {
  const navigate = useNavigate();
  const { authReady, currentUser, userProfile, isSuperAdmin, getAuthHeaders, pushToast } = useApp();

  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [driveStatus, setDriveStatus] = useState<DriveProviderStatus | null>(null);
  const [persistence, setPersistence] = useState<PersistenceStatus | null>(null);
  const [users, setUsers] = useState<SuperAdminUserSummary[]>([]);
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    document.title = 'Super Admin Console · Piclaya';
  }, []);

  useEffect(() => {
    if (authReady && !currentUser) {
      navigate('/login?next=%2Fsuper-admin', { replace: true });
    }
  }, [authReady, currentUser, navigate]);

  const loadAll = useCallback(async () => {
    if (!currentUser || !isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const [ovRes, usrRes, plRes, setRes] = await Promise.all([
        fetch('/api/super-admin/overview', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/users', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/plans', { headers, cache: 'no-store' }),
        fetch('/api/super-admin/settings', { headers, cache: 'no-store' }),
      ]);

      if (!ovRes.ok || !usrRes.ok || !plRes.ok || !setRes.ok) {
        throw new Error('Unable to load Super Admin console data.');
      }

      const [ovData, usrData, plData, setData] = await Promise.all([
        ovRes.json(),
        usrRes.json(),
        plRes.json(),
        setRes.json(),
      ]);

      setOverview(ovData.overview || null);
      setDriveStatus(ovData.driveStatus || null);
      setPersistence(ovData.persistence || null);
      setUsers(usrData.users || []);
      setPlans(plData.plans || []);
      setPlatformSettings(setData.settings || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform data.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, isSuperAdmin, getAuthHeaders]);

  useEffect(() => {
    if (authReady && currentUser && isSuperAdmin) {
      void loadAll();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, currentUser, isSuperAdmin, loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.profile.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.profile.email.toLowerCase().includes(q) ||
        u.profile.fullName.toLowerCase().includes(q) ||
        u.profile.planId.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, statusFilter]);

  const planBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of users) {
      counts.set(u.profile.planId, (counts.get(u.profile.planId) || 0) + 1);
    }
    return plans.map((pl) => ({
      planId: pl.id,
      planName: pl.name,
      userCount: counts.get(pl.id) || 0,
    }));
  }, [users, plans]);

  const handleUpdateUser = async (
    uid: string,
    patch: { status?: 'active' | 'suspended'; planId?: string },
  ) => {
    setBusyUserId(uid);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/super-admin/users/${encodeURIComponent(uid)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Unable to update account.', 'error');
        return;
      }
      pushToast('User account updated.', 'success');
      await loadAll();
    } catch {
      pushToast('Network error updating account.', 'error');
    } finally {
      setBusyUserId(null);
    }
  };

  const handlePlanChange = (
    planId: string,
    updater: (plan: PlanDefinition) => PlanDefinition,
  ) => {
    setPlans((prev) => prev.map((p) => (p.id === planId ? updater(p) : p)));
  };

  const handleSavePlan = async (plan: PlanDefinition) => {
    setSavingPlanId(plan.id);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/super-admin/plans/${encodeURIComponent(plan.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(plan),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Failed to save plan definition.', 'error');
        return;
      }
      pushToast(`Saved "${plan.name}" plan configuration.`, 'success');
      await loadAll();
    } catch {
      pushToast('Network error saving plan.', 'error');
    } finally {
      setSavingPlanId(null);
    }
  };

  const handleSavePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!platformSettings) return;
    setSavingSettings(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/super-admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(platformSettings),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Failed to save platform settings.', 'error');
        return;
      }
      setPlatformSettings(data.settings);
      pushToast('Platform settings saved.', 'success');
    } catch {
      pushToast('Network error saving platform settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady || (currentUser && !userProfile)) {
    return <BrandLoadingIndicator label="Loading Super Admin console…" tone="light" fullScreen />;
  }

  if (!currentUser) {
    return null;
  }

  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex items-center justify-center px-6">
        <div className="max-w-md w-full bg-white border border-[#E4E0DA] p-8 text-center space-y-4">
          <ShieldAlert className="w-7 h-7 text-[#7A3E48] mx-auto" />
          <h1 className="font-editorial text-3xl">Super Administrator Access Only</h1>
          <p className="text-sm text-[#6A625A] leading-relaxed">
            This platform management console is restricted to the platform Super Administrator.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Your Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#171717] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#E4E0DA]">
        <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs text-[#6A625A] hover:text-[#171717] whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> My Workspace
            </Link>
            <span className="h-4 w-[1px] bg-[#E4E0DA]" aria-hidden="true" />
            <div className="flex items-center gap-2.5 min-w-0">
              <PiclayaLogo variant="full" tone="light" size="sm" />
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7020F8] bg-[#F4EFFF] px-2 py-0.5 rounded-md whitespace-nowrap">
                Super Admin
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#E4E0DA] bg-white hover:border-[#171717] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Section Tabs */}
        <nav
          aria-label="Super Admin sections"
          className="flex flex-wrap items-center gap-2 border-b border-[#E4E0DA] pb-4"
        >
          {(
            [
              { id: 'overview', label: 'Platform Overview', icon: Activity },
              { id: 'users', label: `Users (${users.length})`, icon: Users },
              { id: 'plans', label: `Plans (${plans.length})`, icon: Layers },
              { id: 'settings', label: 'Platform Settings', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-[4px] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171717] text-[#F7F6F2] border-[#171717]'
                    : 'bg-white text-[#4E4842] border-[#E4E0DA] hover:border-[#171717]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {error && (
          <div
            role="alert"
            className="p-4 border border-[#C68A96] bg-[#F5EAEF] text-[#6B2D3A] text-xs"
          >
            {error}
          </div>
        )}

        {loading && !overview ? (
          <div className="py-24 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#6A625A]" />
          </div>
        ) : (
          <>
            {/* SECTION 1: PLATFORM OVERVIEW */}
            {section === 'overview' && overview && (
              <div className="space-y-8">
                <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'Total Users',
                      value: overview.totalUsers,
                      sub: `${overview.activeUsers} active · ${overview.suspendedUsers} suspended`,
                    },
                    {
                      label: 'Total Galleries',
                      value: overview.totalGalleries,
                      sub: `${overview.publishedGalleries} published · ${overview.draftGalleries} draft`,
                    },
                    {
                      label: 'Total Photographs',
                      value: overview.totalPhotos,
                      sub: `${overview.verifiedDriveFolders} verified Drive folders`,
                    },
                    {
                      label: 'Platform Visits',
                      value: overview.totalVisits,
                      sub: `${overview.totalDownloads} downloads · ${overview.totalFavorites} favorites`,
                    },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white border border-[#E4E0DA] p-5 space-y-2">
                      <p className="text-[11px] uppercase tracking-[0.18em] text-[#6A625A]">
                        {kpi.label}
                      </p>
                      <p className="font-editorial text-4xl tabular-nums">
                        {kpi.value.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#6A625A]">{kpi.sub}</p>
                    </div>
                  ))}
                </section>

                <div className="grid lg:grid-cols-12 gap-6">
                  {/* Infrastructure Status */}
                  <div className="lg:col-span-6 bg-white border border-[#E4E0DA] p-6 space-y-4">
                    <h2 className="font-editorial text-2xl">Infrastructure &amp; Access Status</h2>
                    <dl className="space-y-3 text-xs">
                      <div className="flex items-center justify-between py-2 border-b border-[#E4E0DA]">
                        <dt className="inline-flex items-center gap-2 text-[#6A625A]">
                          <HardDrive className="w-3.5 h-3.5 text-[#7A3E48]" /> Google Drive API
                        </dt>
                        <dd className="font-medium">
                          {driveStatus?.configured ? 'Connected' : 'Setup required'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-[#E4E0DA]">
                        <dt className="inline-flex items-center gap-2 text-[#6A625A]">
                          <Database className="w-3.5 h-3.5 text-[#7A3E48]" /> Persistence Mode
                        </dt>
                        <dd className="font-mono">{persistence?.mode || 'local_file'}</dd>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-[#E4E0DA]">
                        <dt className="text-[#6A625A]">Durable Storage</dt>
                        <dd className="font-medium">
                          {persistence?.persistent ? 'Persistent' : 'Local / Ephemeral'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-[#E4E0DA]">
                        <dt className="text-[#6A625A]">Self-Service Registration</dt>
                        <dd className="font-medium">
                          {overview.registrationOpen ? 'Open' : 'Paused'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#6A625A]">Early Access Mode</dt>
                        <dd className="font-medium">
                          {overview.earlyAccessEnabled ? 'Active (Free)' : 'Standard'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Plan Breakdown */}
                  <div className="lg:col-span-6 bg-white border border-[#E4E0DA] p-6 space-y-4">
                    <h2 className="font-editorial text-2xl">Users by Plan</h2>
                    <div className="space-y-2.5 text-xs">
                      {planBreakdown.map((row) => (
                        <div
                          key={row.planId}
                          className="flex items-center justify-between py-2.5 border-b border-[#E4E0DA] last:border-b-0"
                        >
                          <div>
                            <p className="font-medium text-[#171717]">{row.planName}</p>
                            <p className="text-[11px] font-mono text-[#6A625A]">{row.planId}</p>
                          </div>
                          <span className="tabular-nums text-[#4E4842] font-medium">
                            {row.userCount} {row.userCount === 1 ? 'account' : 'accounts'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: USER MANAGEMENT */}
            {section === 'users' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-[#6A625A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search users by email, name, or plan…"
                      aria-label="Search platform users"
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E4E0DA] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div className="inline-flex border border-[#E4E0DA] bg-white p-0.5">
                    {(['all', 'active', 'suspended'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 text-xs capitalize cursor-pointer ${
                          statusFilter === st
                            ? 'bg-[#171717] text-[#F7F6F2]'
                            : 'text-[#6A625A] hover:text-[#171717]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-[#E4E0DA] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E4E0DA] text-[11px] uppercase tracking-[0.14em] text-[#6A625A]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Account</th>
                        <th className="py-3 px-4 font-medium">Role</th>
                        <th className="py-3 px-4 font-medium">Plan</th>
                        <th className="py-3 px-4 font-medium">Usage</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E0DA]">
                      {filteredUsers.map((u) => {
                        const p = u.profile;
                        const isSelf = p.uid === currentUser.uid;
                        const busy = busyUserId === p.uid;
                        return (
                          <tr key={p.uid}>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-[#171717]">
                                {p.fullName || 'Unnamed User'}
                              </p>
                              <p className="text-[11px] text-[#6A625A]">{p.email}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] border ${
                                  p.role === 'super_admin'
                                    ? 'border-[#7A3E48] text-[#7A3E48]'
                                    : 'border-[#E4E0DA] text-[#6A625A]'
                                }`}
                              >
                                {p.role === 'super_admin' ? 'Super Admin' : 'User'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                value={p.planId}
                                disabled={busy}
                                aria-label={`Plan for ${p.email}`}
                                onChange={(e) =>
                                  void handleUpdateUser(p.uid, {
                                    planId: e.target.value,
                                  })
                                }
                                className="px-2.5 py-1.5 text-xs bg-[#F7F6F2] border border-[#E4E0DA]"
                              >
                                {plans.map((pl) => (
                                  <option key={pl.id} value={pl.id}>
                                    {pl.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums text-[#4E4842]">
                              {u.galleryCount} galleries · {u.photoCount} photos · {u.totalVisits}{' '}
                              visits
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] ${
                                  p.status === 'active' ? 'text-[#2F5D46]' : 'text-[#7A3E48]'
                                }`}
                              >
                                {p.status === 'active' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Ban className="w-3.5 h-3.5" />
                                )}
                                <span className="capitalize">{p.status}</span>
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {isSelf ? (
                                <span className="text-[11px] text-[#6A625A]">Current session</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleUpdateUser(p.uid, {
                                      status: p.status === 'active' ? 'suspended' : 'active',
                                    })
                                  }
                                  className={`px-3 py-1.5 text-[11px] font-medium border cursor-pointer disabled:opacity-50 ${
                                    p.status === 'active'
                                      ? 'border-[#C68A96] text-[#7A3E48] hover:bg-[#F5EAEF]'
                                      : 'border-[#171717] text-[#171717] hover:bg-[#171717] hover:text-white'
                                  }`}
                                >
                                  {p.status === 'active' ? 'Suspend' : 'Reactivate'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[#6A625A]">
                            No accounts match your search criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SECTION 3: PLANS & ENTITLEMENTS */}
            {section === 'plans' && (
              <div className="space-y-5">
                <p className="text-xs text-[#6A625A] max-w-2xl leading-relaxed">
                  Configure subscription-ready plan entitlements. During Early Access, all new users
                  are assigned the free <strong>Early Access</strong> plan with full capabilities
                  and no payment restrictions.
                </p>

                <div className="grid md:grid-cols-2 gap-6">
                  {plans.map((pl) => (
                    <div
                      key={pl.id}
                      className="bg-white border border-[#E4E0DA] p-6 space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.2em] text-[#6A625A]">
                              Plan ID: {pl.id}
                            </p>
                            <input
                              type="text"
                              value={pl.name}
                              onChange={(e) =>
                                handlePlanChange(pl.id, (cur) => ({ ...cur, name: e.target.value }))
                              }
                              aria-label={`${pl.id} plan name`}
                              className="mt-1 font-editorial text-2xl bg-transparent border-b border-transparent focus:border-[#171717] focus:outline-none w-full"
                            />
                          </div>
                          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={pl.active}
                              onChange={(e) =>
                                handlePlanChange(pl.id, (cur) => ({
                                  ...cur,
                                  active: e.target.checked,
                                }))
                              }
                              className="accent-[#171717]"
                            />
                            Active
                          </label>
                        </div>

                        <textarea
                          rows={2}
                          value={pl.description}
                          onChange={(e) =>
                            handlePlanChange(pl.id, (cur) => ({
                              ...cur,
                              description: e.target.value,
                            }))
                          }
                          aria-label={`${pl.id} description`}
                          className="w-full px-3 py-2 text-xs bg-[#F7F6F2]/60 border border-[#E4E0DA]"
                        />

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <label className="space-y-1">
                            <span className="text-[#6A625A]">Max galleries (blank = unlimited)</span>
                            <input
                              type="number"
                              min={1}
                              value={pl.entitlements.maxGalleries ?? ''}
                              onChange={(e) =>
                                handlePlanChange(pl.id, (cur) => ({
                                  ...cur,
                                  entitlements: {
                                    ...cur.entitlements,
                                    maxGalleries: e.target.value ? Number(e.target.value) : null,
                                  },
                                }))
                              }
                              placeholder="Unlimited"
                              className="w-full px-3 py-2 bg-white border border-[#E4E0DA] tabular-nums"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[#6A625A]">Max photos/gallery</span>
                            <input
                              type="number"
                              min={1}
                              value={pl.entitlements.maxPhotosPerGallery ?? ''}
                              onChange={(e) =>
                                handlePlanChange(pl.id, (cur) => ({
                                  ...cur,
                                  entitlements: {
                                    ...cur.entitlements,
                                    maxPhotosPerGallery: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  },
                                }))
                              }
                              placeholder="Unlimited"
                              className="w-full px-3 py-2 bg-white border border-[#E4E0DA] tabular-nums"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                          {(
                            [
                              ['customBranding', 'Custom branding'],
                              ['removePlatformAttribution', 'Remove platform footer'],
                              ['advancedAnalytics', 'Advanced analytics'],
                              ['bulkDownloads', 'Bulk ZIP downloads'],
                              ['galleryExpirationControl', 'Expiration control'],
                              ['customDomain', 'Custom domain'],
                              ['videoSupport', 'Video support'],
                            ] as const
                          ).map(([key, label]) => (
                            <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={pl.entitlements[key]}
                                onChange={(e) =>
                                  handlePlanChange(pl.id, (cur) => ({
                                    ...cur,
                                    entitlements: {
                                      ...cur.entitlements,
                                      [key]: e.target.checked,
                                    },
                                  }))
                                }
                                className="accent-[#171717]"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#E4E0DA] flex justify-end">
                        <button
                          type="button"
                          disabled={savingPlanId === pl.id}
                          onClick={() => void handleSavePlan(pl)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#171717] text-[#F7F6F2] disabled:opacity-50 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingPlanId === pl.id ? 'Saving…' : 'Save Plan'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 4: PLATFORM SETTINGS */}
            {section === 'settings' && platformSettings && (
              <form
                onSubmit={handleSavePlatformSettings}
                className="bg-white border border-[#E4E0DA] p-6 sm:p-8 space-y-6 max-w-3xl"
              >
                <div>
                  <h2 className="font-editorial text-2xl">Platform Settings</h2>
                  <p className="text-xs text-[#6A625A] mt-1">
                    Global controls governing registration, early access messaging, and default plan
                    assignment for new users.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <span className="font-medium text-[#6A625A]">Application name</span>
                    <input
                      type="text"
                      value={platformSettings.appName}
                      onChange={(e) =>
                        setPlatformSettings({ ...platformSettings, appName: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-[#E4E0DA]"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="font-medium text-[#6A625A]">Support email</span>
                    <input
                      type="email"
                      value={platformSettings.supportEmail}
                      onChange={(e) =>
                        setPlatformSettings({ ...platformSettings, supportEmail: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-[#E4E0DA]"
                    />
                  </label>

                  <label className="sm:col-span-2 space-y-1.5">
                    <span className="font-medium text-[#6A625A]">Homepage tagline</span>
                    <input
                      type="text"
                      value={platformSettings.brandingTagline}
                      onChange={(e) =>
                        setPlatformSettings({
                          ...platformSettings,
                          brandingTagline: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-[#E4E0DA]"
                    />
                  </label>

                  <label className="sm:col-span-2 space-y-1.5">
                    <span className="font-medium text-[#6A625A]">Early Access banner text</span>
                    <input
                      type="text"
                      value={platformSettings.earlyAccessBannerText}
                      onChange={(e) =>
                        setPlatformSettings({
                          ...platformSettings,
                          earlyAccessBannerText: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-[#E4E0DA]"
                    />
                  </label>

                  <label className="sm:col-span-2 space-y-1.5">
                    <span className="font-medium text-[#6A625A]">Public base URL</span>
                    <input
                      type="url"
                      value={platformSettings.publicBaseUrl}
                      onChange={(e) =>
                        setPlatformSettings({
                          ...platformSettings,
                          publicBaseUrl: e.target.value,
                        })
                      }
                      placeholder="https://paper-gallery-drive.vercel.app"
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#E4E0DA]"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="font-medium text-[#6A625A]">Default expiration (days)</span>
                    <input
                      type="number"
                      min={7}
                      max={3650}
                      value={platformSettings.defaultExpirationDays}
                      onChange={(e) =>
                        setPlatformSettings({
                          ...platformSettings,
                          defaultExpirationDays: Number(e.target.value) || 90,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm tabular-nums border border-[#E4E0DA]"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="font-medium text-[#6A625A]">ZIP limit (files / MB)</span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={5}
                        max={500}
                        aria-label="Maximum ZIP files"
                        value={platformSettings.maxZipFiles}
                        onChange={(e) =>
                          setPlatformSettings({
                            ...platformSettings,
                            maxZipFiles: Number(e.target.value) || 50,
                          })
                        }
                        className="w-full px-3 py-2.5 text-sm tabular-nums border border-[#E4E0DA]"
                      />
                      <input
                        type="number"
                        min={20}
                        max={2000}
                        aria-label="Maximum ZIP megabytes"
                        value={platformSettings.maxZipMb}
                        onChange={(e) =>
                          setPlatformSettings({
                            ...platformSettings,
                            maxZipMb: Number(e.target.value) || 250,
                          })
                        }
                        className="w-full px-3 py-2.5 text-sm tabular-nums border border-[#E4E0DA]"
                      />
                    </div>
                  </label>
                </div>

                <div className="space-y-3 pt-2 text-xs">
                  {(
                    [
                      ['registrationOpen', 'Allow public self-service user registration'],
                      ['earlyAccessEnabled', 'Enable Early Access program mode (free full access)'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={platformSettings[key]}
                        onChange={(e) =>
                          setPlatformSettings({
                            ...platformSettings,
                            [key]: e.target.checked,
                          })
                        }
                        className="accent-[#171717]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-4 border-t border-[#E4E0DA] flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-medium bg-[#171717] text-[#F7F6F2] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingSettings ? 'Saving…' : 'Save Platform Settings'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
