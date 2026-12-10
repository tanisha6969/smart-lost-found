import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Sparkles, AlertTriangle, AlertCircle, Loader2, ArrowRight, Info } from 'lucide-react';
import api, { extractErrorMessage, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function AIMatchingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('itemId') || '';
  const initialType = searchParams.get('itemType') || 'lost';

  const [itemType, setItemType] = useState(initialType);
  const [selectedItemId, setSelectedItemId] = useState(initialId);
  const [threshold, setThreshold] = useState(0.4);

  const [availableItems, setAvailableItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [sourceItem, setSourceItem] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);

  const [loadingList, setLoadingList] = useState(true);
  const [runningMatch, setRunningMatch] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadReportsAndRecentMatches() {
      setLoadingList(true);
      setError('');
      try {
        const currentUrlId = searchParams.get('itemId') || '';
        const currentUrlType = searchParams.get('itemType') || '';
        const shouldLoadItemMatches = currentUrlId && currentUrlType === itemType;

        const [itemsRes, matchesRes] = await Promise.all([
          api.get(`/items/${itemType}`),
          shouldLoadItemMatches
            ? api.get(`/matches/${currentUrlId}?itemType=${itemType}`)
            : api.get('/matches'),
        ]);
        if (!active) return;
        const list = itemsRes.data?.data?.items || [];
        setAvailableItems(list);
        if (shouldLoadItemMatches) {
          setSelectedItemId(currentUrlId);
        } else if (list.length > 0) {
          setSelectedItemId(list[0]._id);
        } else {
          setSelectedItemId('');
        }
        setMatches(matchesRes.data?.data?.matches || []);
        setSourceItem(shouldLoadItemMatches ? matchesRes.data?.data?.sourceItem || null : null);
        setAiStatus(matchesRes.data?.data?.aiService || null);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load AI matching data.'));
      } finally {
        if (active) setLoadingList(false);
      }
    }
    loadReportsAndRecentMatches();
    return () => {
      active = false;
    };
  }, [itemType]);

  const handleRunComparison = async () => {
    if (!selectedItemId) {
      setError('Please select a reported item first.');
      return;
    }
    setError('');
    setRunningMatch(true);
    try {
      setSearchParams({ itemId: selectedItemId, itemType });
      const { data } = await api.post('/matches/compare', {
        itemId: selectedItemId,
        itemType,
        threshold: Number(threshold),
      });
      setMatches(data?.data?.matches || []);
      setSourceItem(data?.data?.sourceItem || null);
      setAiStatus(data?.data?.aiService || null);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'AI matching service is currently unavailable. Please verify the Python FastAPI service is running.'
        )
      );
    } finally {
      setRunningMatch(false);
    }
  };

  if (loadingList) return <LoadingSpinner label="Loading AI matching workspace..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Smart Item Matching Results</h2>
          <p className="mt-1 text-sm text-slate-500">
            Compares item name, category, description keywords, and location proximity to identify potential lost-and-found matches.
          </p>
        </div>
      </div>

      {/* Important Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 text-sm text-blue-900">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
        <div>
          <p className="font-semibold">Match Suggestion Notice</p>
          <p className="mt-0.5 text-xs text-blue-800">
            Match percentages are calculated from item name, category, description, and location similarity. A &quot;Match Found&quot; result suggests a potential match and does not prove ownership — all claims require proof and admin review.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="card-surface p-5">
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
              Source Report Type
            </label>
            <select
              value={itemType}
              onChange={(e) => {
                const nextType = e.target.value;
                setSearchParams({});
                setSourceItem(null);
                setError('');
                setItemType(nextType);
                setSelectedItemId('');
              }}
              className="input-field"
            >
              <option value="lost">Lost Item (Find matching Found items)</option>
              <option value="found">Found Item (Find matching Lost items)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
              Select Item to Compare
            </label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="input-field"
            >
              <option value="">-- Select a {itemType} report --</option>
              {availableItems.map((it) => (
                <option key={it._id} value={it._id}>
                  {it.itemName} ({it.category}) — {it.lostLocation || it.foundLocation}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
              Min Score Threshold ({Math.round(threshold * 100)}%)
            </label>
            <input
              type="range"
              min="0.2"
              max="0.95"
              step="0.05"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="text-xs text-slate-500">
            {aiStatus?.model && (
              <span>
                Engine: <strong className="text-slate-700">{aiStatus.model}</strong> | Factors:{' '}
                <strong className="text-slate-700">Name, Category, Description &amp; Location</strong>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleRunComparison}
            disabled={runningMatch || !selectedItemId}
            className="btn-primary"
          >
            {runningMatch ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Run Smart Match Comparison
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">AI Matching Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {sourceItem && (
        <div className="card-surface flex flex-wrap items-center gap-4 p-4">
          <img
            src={getImageUrl(sourceItem.imageUrl)}
            alt={sourceItem.itemName}
            className="h-20 w-20 rounded-xl border border-slate-200 object-cover"
          />
          <div>
            <span className="text-xs font-semibold uppercase text-blue-600">
              Comparing Source {sourceItem.itemType || itemType} Item
            </span>
            <h3 className="text-lg font-bold text-slate-900">{sourceItem.itemName}</h3>
            <p className="text-xs text-slate-500">
              {sourceItem.category} • {sourceItem.lostLocation || sourceItem.foundLocation}
            </p>
          </div>
        </div>
      )}

      {matches.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No matches found above the current threshold"
          description="Select an item and click 'Run Smart Match Comparison' or lower the similarity threshold to inspect candidate matches."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {matches.map((match, idx) => {
            const candidate = match.matchedItem || match.foundItem || match.lostItem;
            const candidateType = match.matchedItemType || (itemType === 'lost' ? 'found' : 'lost');
            if (!candidate) return null;

            const combinedPct = Math.round((match.combinedScore ?? match.similarityScore ?? 0) * 100);
            const visualPct = Math.round((match.imageSimilarity ?? 0) * 100);
            const metaPct = Math.round((match.metadataScore ?? 0) * 100);

            return (
              <div key={`${candidate._id}-${idx}`} className="card-surface overflow-hidden p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <img
                    src={getImageUrl(candidate.imageUrl)}
                    alt={candidate.itemName}
                    className="h-36 w-full shrink-0 rounded-xl border border-slate-200 object-cover sm:w-36"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={match.matchStatus || 'Match Found'} />
                          <StatusBadge status={candidateType} />
                        </div>
                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                          {combinedPct}% Match
                        </span>
                      </div>

                      <h4 className="mt-2 text-base font-bold text-slate-900">{candidate.itemName}</h4>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {candidate.description}
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                        <div>
                          <span className="text-slate-500">Name &amp; Category:</span>{' '}
                          <strong className="text-slate-900">{visualPct}%</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Desc &amp; Location:</span>{' '}
                          <strong className="text-slate-900">{metaPct}%</strong>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-xs text-slate-500">
                        {candidate.foundLocation || candidate.lostLocation}
                      </span>
                      <Link
                        to={`/items/${candidateType}/${candidate._id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        View Details &amp; Claim
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
