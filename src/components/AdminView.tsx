import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { ADMIN_EMAIL, SCHOOL_NAME, getRoleLabel } from '../lib/constants';
import {
  adminUpdateUserRole,
  fetchAllUsersForAdmin,
  publishDefaultCounselorRoster,
} from '../services/firestoreService';
import type { CounselingSession, UserProfile, UserRole } from '../types';
import { Avatar } from './Avatar';

interface AdminViewProps {
  currentUser: UserProfile;
  sessions: CounselingSession[];
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
  onRosterSynced: () => void;
}

export function AdminView({
  currentUser,
  sessions,
  onToast,
  onRosterSynced,
}: AdminViewProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [syncingRoster, setSyncingRoster] = useState(false);

  async function loadUsers() {
    setLoading(true);
    try {
      const list = await fetchAllUsersForAdmin();
      setUsers(list);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to load user directory.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => (roleFilter === 'all' ? true : u.role === roleFilter))
      .filter((u) => {
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.gradeOrTitle || '').toLowerCase().includes(q)
        );
      });
  }, [users, search, roleFilter]);

  const studentCount = users.filter((u) => u.role === 'student').length;
  const counselorCount = users.filter((u) => u.role === 'counselor').length;
  const adminCount = users.filter((u) => u.role === 'admin').length;
  const urgentSessions = sessions.filter(
    (s) => s.isUrgent && s.status !== 'cancelled' && s.status !== 'completed',
  ).length;

  async function handleChangeRole(target: UserProfile, nextRole: UserRole) {
    if (target.email.toLowerCase() === ADMIN_EMAIL && nextRole !== 'admin') {
      onToast('info', 'The primary admin account cannot be removed from admin access.');
      return;
    }
    setBusyUid(target.uid);
    try {
      await adminUpdateUserRole({
        targetUid: target.uid,
        role: nextRole,
        gradeOrTitle: target.gradeOrTitle || '',
        specialty: target.specialty || '',
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u)),
      );
      onRosterSynced();
      onToast('success', `${target.displayName} is now ${getRoleLabel(nextRole)}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setBusyUid(null);
    }
  }

  async function handleSyncRoster() {
    setSyncingRoster(true);
    try {
      await publishDefaultCounselorRoster();
      onRosterSynced();
      onToast('success', 'Global Mandiri Jakarta counselor roster synced.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not sync roster.');
    } finally {
      setSyncingRoster(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-sanctuary)] mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Administrator · {currentUser.email}
          </p>
          <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
            Admin console
          </h2>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Manage {SCHOOL_NAME} user roles, counselors/teachers, and portal records.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSyncRoster}
            disabled={syncingRoster}
            className="px-3.5 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {syncingRoster ? 'Syncing...' : 'Sync Jakarta counselors'}
          </button>
        </div>
      </div>

      {/* Overview Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-1.5">Students</p>
          <p className="font-mono text-2xl font-medium text-[var(--color-ink)] tabular-nums">
            {studentCount}
          </p>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-1.5">Counselors / Teachers</p>
          <p className="font-mono text-2xl font-medium text-[var(--color-ink)] tabular-nums">
            {counselorCount}
          </p>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-1.5">Admins</p>
          <p className="font-mono text-2xl font-medium text-[var(--color-ink)] tabular-nums">
            {adminCount}
          </p>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-1.5">Active urgent requests</p>
          <p
            className={`font-mono text-2xl font-medium tabular-nums ${
              urgentSessions > 0 ? 'text-[var(--color-urgent)]' : 'text-[var(--color-ink)]'
            }`}
          >
            {urgentSessions}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[var(--color-surface-warm)] rounded-lg self-start">
          {(
            [
              { id: 'all', label: `All (${users.length})` },
              { id: 'student', label: 'Students' },
              { id: 'counselor', label: 'Counselors / Teachers' },
              { id: 'admin', label: 'Admins' },
            ] as { id: 'all' | UserRole; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRoleFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === t.id
                  ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-xs'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or grade..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-[var(--color-ink-muted)]">
            Loading registered users...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="w-6 h-6 text-[var(--color-ink-muted)] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[var(--color-ink)]">No users match your filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border-stone)] bg-[var(--color-canvas)]/60 text-xs font-medium text-[var(--color-ink-muted)]">
                  <th className="py-3 px-5">User</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Grade / Title</th>
                  <th className="py-3 px-5 text-right">Assigned role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-stone)] text-sm">
                {filteredUsers.map((u) => {
                  const isPrimaryAdmin = u.email.toLowerCase() === ADMIN_EMAIL;
                  return (
                    <tr key={u.uid} className="hover:bg-[var(--color-canvas)]/60">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.displayName} src={u.photoURL} size="sm" />
                          <span className="font-medium text-[var(--color-ink)] whitespace-nowrap">
                            {u.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[var(--color-ink-secondary)] whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[var(--color-ink-muted)] whitespace-nowrap">
                        {u.gradeOrTitle || '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <select
                          aria-label={`Role for ${u.displayName}`}
                          value={u.role}
                          disabled={busyUid === u.uid || isPrimaryAdmin}
                          onChange={(e) => handleChangeRole(u, e.target.value as UserRole)}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-xs font-medium text-[var(--color-ink)] disabled:opacity-60 cursor-pointer"
                        >
                          <option value="student">Student</option>
                          <option value="counselor">Counselor / Teacher</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
