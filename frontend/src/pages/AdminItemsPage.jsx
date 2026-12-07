import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Trash2, ExternalLink } from 'lucide-react';
import api, { extractErrorMessage, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AdminItemsPage() {
  const [items, setItems] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchItems = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/items');
      setItems(data?.data?.items || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load items.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleStatusChange = async (item, newStatus) => {
    try {
      await api.put(`/items/${item.itemType}/${item._id}`, { status: newStatus });
      setItems((prev) =>
        prev.map((it) =>
          it._id === item._id && it.itemType === item.itemType ? { ...it, status: newStatus } : it
        )
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update item status.'));
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Remove "${item.itemName}" permanently?`)) return;
    try {
      await api.delete(`/items/${item.itemType}/${item._id}`);
      setItems((prev) =>
        prev.filter((it) => !(it._id === item._id && it.itemType === item.itemType))
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete item.'));
    }
  };

  const visible =
    filterType === 'all' ? items : items.filter((it) => it.itemType === filterType);

  if (loading) return <LoadingSpinner label="Loading all reported items..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Admin Item Management</h2>
          <p className="text-sm text-slate-500">
            Moderate reports, update item statuses, or remove inappropriate submissions.
          </p>
        </div>

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="input-field w-48"
        >
          <option value="all">All Reports ({items.length})</option>
          <option value="lost">Lost Reports</option>
          <option value="found">Found Reports</option>
        </select>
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
              <th className="px-5 py-3.5">Item</th>
              <th className="px-5 py-3.5">Type</th>
              <th className="px-5 py-3.5">Category</th>
              <th className="px-5 py-3.5">Reporter</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Moderation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((item) => (
              <tr key={`${item.itemType}-${item._id}`} className="hover:bg-blue-50/30">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    {item.imageUrl && (
                      <img
                        src={getImageUrl(item.imageUrl)}
                        alt={item.itemName}
                        className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                      />
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">{item.itemName}</p>
                      <p className="text-xs text-slate-500">
                        {item.lostLocation || item.foundLocation}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={item.itemType} />
                </td>
                <td className="px-5 py-3.5 text-slate-600">{item.category}</td>
                <td className="px-5 py-3.5 text-xs text-slate-600">
                  {item.reportedBy?.fullName || 'Unknown'}
                </td>
                <td className="px-5 py-3.5">
                  <select
                    value={item.status}
                    onChange={(e) => handleStatusChange(item, e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    <option value="open">Open</option>
                    <option value="matched">Matched</option>
                    <option value="claimed">Claimed</option>
                    <option value="returned">Returned</option>
                    <option value="flagged">Flagged</option>
                    <option value="closed">Closed</option>
                  </select>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <div className="inline-flex items-center gap-2">
                    <Link
                      to={`/items/${item.itemType}/${item._id}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      title="View Item"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      title="Delete Item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
