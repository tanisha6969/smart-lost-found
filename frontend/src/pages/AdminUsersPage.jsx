import { useEffect, useState } from 'react';
import { AlertCircle, Shield, UserCheck, UserX } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/users');
      setUsers(data?.data?.users || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load registered users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const toggleUserStatus = async (targetUser) => {
    const nextActive = !targetUser.isActive;
    try {
      const { data } = await api.put(`/admin/users/${targetUser._id}`, {
        isActive: nextActive,
      });
      const updated = data?.data?.user;
      if (updated) {
        setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user status.'));
    }
  };

  const toggleUserRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      const { data } = await api.put(`/admin/users/${targetUser._id}`, {
        role: nextRole,
      });
      const updated = data?.data?.user;
      if (updated) {
        setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const filtered = users.filter(
    (u) =>
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <LoadingSpinner label="Loading users..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Admin User Management</h2>
          <p className="text-sm text-slate-500">
            View registered accounts, manage roles, and activate or suspend access.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name or email..."
          className="input-field max-w-xs"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3.5">Name</th>
              <th className="px-5 py-3.5">Email</th>
              <th className="px-5 py-3.5">Role</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5">Joined</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => {
              const isSelf = currentUser?._id === u._id;
              return (
                <tr key={u._id} className="hover:bg-blue-50/30">
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{u.fullName}</td>
                  <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold uppercase text-blue-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={u.isActive ? 'active' : 'suspended'} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => toggleUserRole(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                      </button>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => toggleUserStatus(u)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 ${
                          u.isActive
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
