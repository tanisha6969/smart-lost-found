import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  PackageCheck,
  Sparkles,
  ClipboardCheck,
  AlertCircle,
  ArrowRight,
  Clock,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const [lostRes, foundRes, claimsRes, matchesRes, notifRes] = await Promise.all([
          api.get('/items/lost?mine=true'),
          api.get('/items/found?mine=true'),
          api.get('/claims/my'),
          api.get('/matches'),
          api.get('/notifications'),
        ]);

        if (!active) return;
        const myLost = lostRes.data?.data?.items || [];
        const myFound = foundRes.data?.data?.items || [];
        const myClaims = claimsRes.data?.data?.claims || [];
        const matches = matchesRes.data?.data?.matches || [];
        const notifications = notifRes.data?.data?.notifications || [];

        const recentActivity = [
          ...myLost.map((i) => ({
            id: `lost-${i._id}`,
            label: `Lost report: ${i.itemName}`,
            status: i.status,
            date: i.createdAt,
            link: `/items/lost/${i._id}`,
          })),
          ...myFound.map((i) => ({
            id: `found-${i._id}`,
            label: `Found report: ${i.itemName}`,
            status: i.status,
            date: i.createdAt,
            link: `/items/found/${i._id}`,
          })),
          ...myClaims.map((c) => ({
            id: `claim-${c._id}`,
            label: `Claim submitted`,
            status: c.status,
            date: c.createdAt,
            link: '/my-claims',
          })),
        ]
          .sort((a, b) => new Date(b.date) - new Date(a.date))
          .slice(0, 6);

        setSummary({
          lostCount: myLost.length,
          foundCount: myFound.length,
          matchCount: matches.length,
          pendingClaimsCount: myClaims.filter((c) => c.status === 'pending').length,
          unreadNotifications: notifications.filter((n) => !n.isRead).length,
          recentActivity,
        });
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard data.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading your dashboard..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Welcome, {user?.fullName}</h2>
          <p className="text-sm text-slate-500">
            Track your lost and found reports, AI match suggestions, and claim updates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/report-lost" className="btn-primary">
            <FilePlus2 className="h-4 w-4" />
            Report Lost Item
          </Link>
          <Link to="/report-found" className="btn-secondary">
            <PackageCheck className="h-4 w-4" />
            Report Found Item
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="My Lost Reports"
          value={summary?.lostCount ?? 0}
          subtitle="Items you reported lost"
          icon={FilePlus2}
          accent="rose"
        />
        <StatCard
          title="My Found Reports"
          value={summary?.foundCount ?? 0}
          subtitle="Items you reported found"
          icon={PackageCheck}
          accent="blue"
        />
        <StatCard
          title="Potential AI Matches"
          value={summary?.matchCount ?? 0}
          subtitle="Verified CLIP similarity pairs"
          icon={Sparkles}
          accent="indigo"
        />
        <StatCard
          title="Pending Claims"
          value={summary?.pendingClaimsCount ?? 0}
          subtitle="Awaiting admin review"
          icon={ClipboardCheck}
          accent="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card-surface p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Recent Activity</h3>
            <Link to="/my-reports" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              View All Reports
            </Link>
          </div>

          {summary?.recentActivity?.length ? (
            <div className="divide-y divide-slate-100">
              {summary.recentActivity.map((act) => (
                <Link
                  key={act.id}
                  to={act.link}
                  className="flex items-center justify-between gap-3 py-3 transition hover:bg-blue-50/40 rounded-lg px-2"
                >
                  <div className="flex items-center gap-3">
                    <Clock className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-sm font-medium text-slate-800">{act.label}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(act.date).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={act.status} />
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">
              No recent activity yet. Start by reporting a lost or found item.
            </p>
          )}
        </div>

        <div className="card-surface flex flex-col justify-between p-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">Quick Actions</h3>
            <p className="mt-1 text-xs text-slate-500">Jump directly to common tasks</p>
            <div className="mt-4 space-y-2.5">
              <Link
                to="/matches"
                className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100/70"
              >
                <span>Run AI Image Match</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/browse"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>Browse Found Items</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/my-claims"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>Track My Claims</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <p className="mt-6 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            Unread Notifications: <span className="font-bold text-slate-700">{summary?.unreadNotifications ?? 0}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
