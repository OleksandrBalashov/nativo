'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/lib/i18n';
import { AdminTableSkeleton } from '@/components/ui/skeleton';

interface User {
  id: string;
  email: string;
  full_name: string | null;
  city: string | null;
  is_provider: boolean;
  is_admin: boolean;
  created_at: string;
  last_seen: string | null;
}

export default function AdminUsersPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'providers' | 'admins'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<'name' | 'email' | 'city' | 'status' | 'activity' | 'registration'>('registration');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [cleaningOrphans, setCleaningOrphans] = useState(false);

  useEffect(() => {
    checkAdminAndLoad();
  }, []);

  const checkAdminAndLoad = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.push('/login');
      return;
    }

    const { data: userProfile } = await (supabase as any).from('users').select('is_admin').eq('id', user.id).single();
    if (!userProfile?.is_admin) {
      router.push('/');
      return;
    }

    await loadUsers();
    setIsLoading(false);
  };

  const loadUsers = async () => {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, full_name, city, is_provider, is_admin, created_at, last_seen')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading users:', error);
      return;
    }

    setUsers(data || []);
  };

  const toggleAdmin = async (userId: string, currentStatus: boolean) => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, is_admin: !currentStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      console.error('Error updating admin status:', data.error);
      alert(data.error || t('admin.users.errorUpdating'));
    } else {
      await loadUsers();
    }
  };

  const deleteUser = async (userId: string) => {
    setDeletingId(userId);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || t('admin.users.deleteError'));
      } else {
        await loadUsers();
      }
    } catch {
      alert(t('admin.users.deleteError'));
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const cleanupOrphans = async () => {
    if (!confirm(t('admin.users.confirmCleanupOrphans'))) return;
    setCleaningOrphans(true);
    try {
      const res = await fetch('/api/admin/users/cleanup-orphans', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || t('admin.users.deleteError'));
      } else if (data.count === 0) {
        alert(t('admin.users.noOrphansFound'));
      } else {
        alert(t('admin.users.orphansDeleted', { count: data.count }));
        await loadUsers();
      }
    } catch {
      alert(t('admin.users.deleteError'));
    } finally {
      setCleaningOrphans(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const formatLastSeen = (dateStr: string | null) => {
    if (!dateStr) return t('admin.users.never');
    const diff = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 5) return t('admin.users.online');
    if (minutes < 60) return t('admin.users.minutesAgo', { minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t('admin.users.hoursAgo', { hours });
    return formatDate(dateStr);
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.email.toLowerCase().includes(search.toLowerCase()) ||
      (user.full_name?.toLowerCase() || '').includes(search.toLowerCase());

    const matchesFilter =
      filter === 'all' ||
      (filter === 'providers' && user.is_provider) ||
      (filter === 'admins' && user.is_admin);

    return matchesSearch && matchesFilter;
  });

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir(key === 'registration' || key === 'activity' ? 'desc' : 'asc');
    }
  };

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1;
    switch (sortKey) {
      case 'name':
        return dir * (a.full_name || '').localeCompare(b.full_name || '');
      case 'email':
        return dir * a.email.localeCompare(b.email);
      case 'city':
        return dir * (a.city || '').localeCompare(b.city || '');
      case 'status': {
        const score = (u: User) => (u.is_admin ? 2 : u.is_provider ? 1 : 0);
        return dir * (score(a) - score(b));
      }
      case 'activity': {
        const ta = a.last_seen ? new Date(a.last_seen).getTime() : 0;
        const tb = b.last_seen ? new Date(b.last_seen).getTime() : 0;
        return dir * (ta - tb);
      }
      case 'registration':
        return dir * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      default:
        return 0;
    }
  });

  const SortIcon = ({ column }: { column: typeof sortKey }) => (
    <span className="inline-block ml-1 text-[10px] opacity-60">
      {sortKey === column ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
    </span>
  );

  if (isLoading) {
    return <AdminTableSkeleton />;
  }

  return (
    <div className="min-h-screen">
      {/* Hero Header */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.06)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <Link href="/admin" className="text-[#6c8aff] hover:text-[#5b7eff] mb-4 inline-block text-sm">
            &larr; {t('admin.backToPanel')}
          </Link>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-orange-50 text-orange-600 text-sm font-medium mb-4 border border-orange-200 ml-3">
            Admin
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#111827] tracking-tight">{t('admin.users.title')}</h1>
          <p className="text-gray-500 mt-2 text-lg">
            {t('admin.users.totalCount', { count: users.length })}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1">
            <Input
              placeholder={t('admin.users.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 text-sm font-medium rounded-xl border transition-colors ${filter === 'all' ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
            >
              {t('admin.users.all')}
            </button>
            <button
              onClick={() => setFilter('providers')}
              className={`px-4 py-2 text-sm font-medium rounded-xl border transition-colors ${filter === 'providers' ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
            >
              {t('admin.users.providers')}
            </button>
            <button
              onClick={() => setFilter('admins')}
              className={`px-4 py-2 text-sm font-medium rounded-xl border transition-colors ${filter === 'admins' ? 'bg-blue-50 text-[#6c8aff] border-[#6c8aff]/20' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
            >
              {t('admin.users.admins')}
            </button>
            <button
              onClick={cleanupOrphans}
              disabled={cleaningOrphans}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-orange-200 bg-white text-orange-500 hover:bg-orange-50 transition-colors disabled:opacity-50 whitespace-nowrap"
              title={t('admin.users.cleanupOrphansTitle')}
            >
              {cleaningOrphans ? '...' : t('admin.users.cleanupOrphans')}
            </button>
          </div>
        </div>

        {/* Users Table - Desktop */}
        <div className="hidden md:block bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed">
              <colgroup>
                <col className="w-[15%]" />
                <col className="w-[20%]" />
                <col className="w-[10%]" />
                <col className="w-[10%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-[21%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-gray-200">
                  {([['name', t('admin.users.name')], ['email', 'Email'], ['city', t('admin.users.city')], ['status', t('admin.users.status')], ['activity', t('admin.users.activity')], ['registration', t('admin.users.registration')]] as const).map(([key, label]) => (
                    <th
                      key={key}
                      onClick={() => toggleSort(key)}
                      className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider cursor-pointer select-none hover:text-[#111827] transition-colors whitespace-nowrap"
                    >
                      {label}<SortIcon column={key} />
                    </th>
                  ))}
                  <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('admin.users.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {sortedUsers.map((user) => (
                  <tr key={user.id} className="border-b border-gray-100 hover:transition-colors duration-200">
                    <td className="px-3 py-2.5 font-medium text-[#111827] text-sm truncate" title={user.full_name || ''}>
                      {user.full_name || t('admin.users.noName')}
                    </td>
                    <td className="px-3 py-2.5 text-sm text-gray-500 truncate" title={user.email}>
                      {user.email}
                    </td>
                    <td className="px-3 py-2.5 text-sm text-gray-600 truncate">
                      {user.city || '—'}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1 flex-wrap">
                        {user.is_admin && (
                          <Badge variant="info">{t('admin.users.admin')}</Badge>
                        )}
                        {user.is_provider && (
                          <Badge variant="default">{t('admin.users.provider')}</Badge>
                        )}
                        {!user.is_admin && !user.is_provider && (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-sm text-gray-600 whitespace-nowrap">
                      {formatLastSeen(user.last_seen)}
                    </td>
                    <td className="px-3 py-2.5 text-sm text-gray-600 whitespace-nowrap">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1.5 items-center flex-wrap">
                        <button
                          onClick={() => toggleAdmin(user.id, user.is_admin)}
                          className="text-xs font-medium px-2.5 py-1 rounded-lg border border-white/60 bg-white/65 backdrop-blur-md text-gray-600 hover:bg-white/85 hover:border-white/80 transition-all whitespace-nowrap"
                        >
                          {user.is_admin ? t('admin.users.removeAdmin') : t('admin.users.makeAdmin')}
                        </button>
                        {confirmDeleteId === user.id ? (
                          <>
                            <button
                              onClick={() => deleteUser(user.id)}
                              disabled={deletingId === user.id}
                              className="text-xs font-medium px-2.5 py-1 rounded-lg border border-white/60 bg-white/65 backdrop-blur-md text-gray-600 hover:bg-white/85 hover:border-white/80 transition-all disabled:opacity-50 whitespace-nowrap"
                            >
                              {deletingId === user.id ? '...' : t('admin.users.confirmDelete')}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs font-medium px-2.5 py-1 rounded-lg border border-white/60 bg-white/65 backdrop-blur-md text-gray-600 hover:bg-white/85 hover:border-white/80 transition-all whitespace-nowrap"
                            >
                              {t('admin.users.cancel')}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(user.id)}
                            className="text-xs font-medium px-2.5 py-1 rounded-lg border border-white/60 bg-white/65 backdrop-blur-md text-gray-600 hover:bg-white/85 hover:border-white/80 transition-all whitespace-nowrap"
                          >
                            {t('admin.users.delete')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {sortedUsers.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              {t('admin.users.noUsers')}
            </div>
          )}
        </div>

        {/* Users Cards - Mobile */}
        <div className="md:hidden space-y-3">
          {sortedUsers.length === 0 ? (
            <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl py-12 text-center text-gray-500">
              {t('admin.users.noUsers')}
            </div>
          ) : (
            sortedUsers.map((user) => (
              <div key={user.id} className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl p-4">
                <div className="space-y-3">
                  <div>
                    <div className="font-medium text-[#111827]">
                      {user.full_name || t('admin.users.noName')}
                    </div>
                    <div className="text-sm text-gray-500">{user.email}</div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {user.is_admin && (
                      <Badge variant="info">{t('admin.users.admin')}</Badge>
                    )}
                    {user.is_provider && (
                      <Badge variant="default">{t('admin.users.provider')}</Badge>
                    )}
                    {!user.is_admin && !user.is_provider && (
                      <Badge variant="default">{t('admin.users.regularUser')}</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500">{t('admin.users.city')}:</span>
                      <div className="text-gray-600">{user.city || '—'}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">{t('admin.users.activity')}:</span>
                      <div className="text-gray-600">{formatLastSeen(user.last_seen)}</div>
                    </div>
                    <div className="col-span-2">
                      <span className="text-gray-500">{t('admin.users.registration')}:</span>
                      <div className="text-gray-600">{formatDate(user.created_at)}</div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => toggleAdmin(user.id, user.is_admin)}
                      className="flex-1 text-xs font-medium px-3 py-2 rounded-lg border border-white/60 bg-white/65 backdrop-blur-md text-gray-600 hover:bg-white/85 hover:border-white/80 transition-all"
                    >
                      {user.is_admin ? t('admin.users.removeAdmin') : t('admin.users.makeAdmin')}
                    </button>
                    {confirmDeleteId === user.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => deleteUser(user.id)}
                          disabled={deletingId === user.id}
                          className="text-xs font-medium text-white bg-red-500 hover:bg-red-600 px-3 py-2 rounded-lg transition-all disabled:opacity-50"
                        >
                          {deletingId === user.id ? '...' : t('admin.users.confirmDelete')}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs font-medium px-3 py-2 rounded-lg border border-white/60 bg-white/65 backdrop-blur-md text-gray-500 hover:bg-white/85 transition-all"
                        >
                          {t('admin.users.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(user.id)}
                        className="flex-1 text-xs font-medium px-3 py-2 rounded-lg border border-red-200 bg-white text-red-500 hover:bg-red-50 hover:border-red-300 transition-all"
                      >
                        {t('admin.users.delete')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
