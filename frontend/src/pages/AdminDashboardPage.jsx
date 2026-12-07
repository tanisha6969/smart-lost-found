import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FilePlus2,
  PackageCheck,
  ClipboardList,
  CheckCircle2,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/admin/dashboard')
      .then((res) => {
        if (active) setStats(res.data?.data || null);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load admin statistics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading admin dashboard..." />;

  const totals = stats?.totals || {};
  const categoryBreakdown = stats?.categoryBreakdown || [];
  const maxCategoryCount = Math.max(1, ...categoryBreakdown.map((c) => c.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Admin Overview</h2>
          <p className="text-sm text-slate-500">
            Monitor users, lost &amp; found reports, AI match results, and pending claim approvals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/claims" className="btn-primary">
            Review Pending Claims ({totals.pendingClaims ?? 0})
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Total Users" value={totals.users ?? 0} icon={Users} accent="blue" />
        <StatCard title="Lost Items" value={totals.lostItems ?? 0} icon={FilePlus2} accent="rose" />
        <StatCard
          title="Found Items"
          value={totals.foundItems ?? 0}
          icon={PackageCheck}
          accent="indigo"
        />
        <StatCard
          title="Pending Claims"
          value={totals.pendingClaims ?? 0}
          icon={ClipboardList}
          accent="amber"
        />
        <StatCard
          title="Returned Items"
          value={totals.returnedItems ?? 0}
          icon={CheckCircle2}
          accent="emerald"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category Bar Chart */}
        <div className="card-surface p-6">
          <h3 className="text-base font-bold text-slate-900">Reports by Category</h3>
          <p className="text-xs text-slate-500">Combined lost and found item distribution</p>

          {categoryBreakdown.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No item data available yet.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {categoryBreakdown.map((cat) => (
                <div key={cat.category}>
                  <div className="mb-1 flex justify-between text-xs font-medium text-slate-700">
                    <span>{cat.category}</span>
                    <span>{cat.count}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${Math.round((cat.count / maxCategoryCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI & Claim Monitoring */}
        <div className="card-surface flex flex-col justify-between p-6">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">AI Matching &amp; Operations</h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Real-time summary of CLIP match records and moderation queues
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                <p className="text-xs font-medium text-indigo-700">Recorded AI Matches</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {totals.aiMatches ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4">
                <p className="text-xs font-medium text-amber-700">Flagged Reports</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {totals.flaggedItems ?? 0}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2.5 border-t border-slate-100 pt-4 text-center text-xs font-semibold">
            <Link
              to="/admin/users"
              className="rounded-xl border border-slate-200 py-2.5 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              Manage Users
            </Link>
            <Link
              to="/admin/items"
              className="rounded-xl border border-slate-200 py-2.5 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              Manage Items
            </Link>
            <Link
              to="/admin/claims"
              className="rounded-xl border border-slate-200 py-2.5 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              Manage Claims
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
