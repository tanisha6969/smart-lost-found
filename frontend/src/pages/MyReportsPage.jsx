import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, PackageCheck, Trash2, Edit3, Sparkles, AlertCircle } from 'lucide-react';
import api, { extractErrorMessage, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function MyReportsPage() {
  const [tab, setTab] = useState('lost');
  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const [lostRes, foundRes] = await Promise.all([
        api.get('/items/lost?mine=true'),
        api.get('/items/found?mine=true'),
      ]);
      setLostItems(lostRes.data?.data?.items || []);
      setFoundItems(foundRes.data?.data?.items || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleDelete = async (type, id) => {
    if (!window.confirm('Delete this report permanently?')) return;
    try {
      await api.delete(`/items/${type}/${id}`);
      if (type === 'lost') {
        setLostItems((prev) => prev.filter((item) => item._id !== id));
      } else {
        setFoundItems((prev) => prev.filter((item) => item._id !== id));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete report.'));
    }
  };

  const activeItems = tab === 'lost' ? lostItems : foundItems;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">My Reports</h2>
          <p className="text-sm text-slate-500">Manage your submitted lost and found item reports.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/report-lost" className="btn-primary">
            <FilePlus2 className="h-4 w-4" />
            New Lost Report
          </Link>
          <Link to="/report-found" className="btn-secondary">
            <PackageCheck className="h-4 w-4" />
            New Found Report
          </Link>
        </div>
      </div>

      <div className="inline-flex rounded-xl border border-blue-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('lost')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'lost' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-blue-700'
          }`}
        >
          Lost Reports ({lostItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('found')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'found' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-blue-700'
          }`}
        >
          Found Reports ({foundItems.length})
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading your reports..." />
      ) : activeItems.length === 0 ? (
        <EmptyState
          title={`No ${tab} reports submitted yet`}
          description={`Create your first ${tab} item report to get started with AI matching.`}
          action={
            <Link to={tab === 'lost' ? '/report-lost' : '/report-found'} className="btn-primary">
              Report {tab === 'lost' ? 'Lost' : 'Found'} Item
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {activeItems.map((item) => (
            <div
              key={item._id}
              className="card-surface flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4">
                <img
                  src={getImageUrl(item.imageUrl)}
                  alt={item.itemName}
                  className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/items/${tab}/${item._id}`}
                      className="text-base font-bold text-slate-900 hover:text-blue-600"
                    >
                      {item.itemName}
                    </Link>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.category} • {tab === 'lost' ? item.lostLocation : item.foundLocation} •{' '}
                    {new Date(tab === 'lost' ? item.lostDate : item.foundDate).toLocaleDateString()}
                  </p>
                  <p className="mt-1 line-clamp-1 text-xs text-slate-600">{item.description}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/matches?itemId=${item._id}&itemType=${tab}`}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Matches
                </Link>
                <Link
                  to={tab === 'lost' ? `/report-lost/${item._id}` : `/report-found/${item._id}`}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(tab, item._id)}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
