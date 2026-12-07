import { useEffect, useState } from 'react';
import { Bell, CheckCheck, AlertCircle } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function NotificationsPage() {
  const { refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data?.data?.notifications || []);
      await refreshUnreadCount();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      await refreshUnreadCount();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update notification.'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Notifications</h2>
        <p className="text-sm text-slate-500">Updates on your reports, AI matches, and claims.</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Notifications will appear here when claims or matches are updated."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => (
            <div
              key={notif._id}
              className={`card-surface flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                notif.isRead ? 'opacity-80' : 'border-blue-300 bg-blue-50/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!notif.isRead && <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />}
                  <h3 className="text-sm font-bold text-slate-900">{notif.title}</h3>
                </div>
                <p className="mt-1 text-sm text-slate-600">{notif.message}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(notif.createdAt).toLocaleString()}
                </p>
              </div>

              {!notif.isRead && (
                <button
                  type="button"
                  onClick={() => markAsRead(notif._id)}
                  className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark as Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
