import { useCallback, useEffect, useState } from 'react';
import { Search, Filter, RotateCcw, AlertCircle } from 'lucide-react';
import api, { ITEM_CATEGORIES, extractErrorMessage } from '../services/api';
import ItemCard from '../components/ItemCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function BrowseItemsPage() {
  const [activeType, setActiveType] = useState('found');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (location.trim()) params.location = location.trim();
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      if (status) params.status = status;

      const endpoint = activeType === 'lost' ? '/items/lost' : '/items/found';
      const { data } = await api.get(endpoint, { params });
      setItems(data?.data?.items || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch items.'));
    } finally {
      setLoading(false);
    }
  }, [activeType, search, category, location, dateFrom, dateTo, status]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setLocation('');
    setDateFrom('');
    setDateTo('');
    setStatus('');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-0 lg:py-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Browse &amp; Search Items</h2>
          <p className="text-sm text-slate-500">
            Search reported lost and found items by name, category, location, or date.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-blue-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveType('found')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeType === 'found' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-blue-700'
            }`}
          >
            Found Items
          </button>
          <button
            type="button"
            onClick={() => setActiveType('lost')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeType === 'lost' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-blue-700'
            }`}
          >
            Lost Items
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Filter className="h-4 w-4 text-blue-600" />
            Search &amp; Filters
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by item name or description..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field"
          >
            <option value="">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Filter by location..."
            className="input-field"
          />

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field"
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="matched">Matched</option>
            <option value="claimed">Claimed</option>
            <option value="returned">Returned</option>
          </select>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:w-1/2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="input-field"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label={`Loading ${activeType} items...`} />
      ) : items.length === 0 ? (
        <EmptyState
          title={`No ${activeType} items match your criteria`}
          description="Try clearing some filters or check the opposite tab."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item._id} item={item} type={activeType} />
          ))}
        </div>
      )}
    </div>
  );
}
