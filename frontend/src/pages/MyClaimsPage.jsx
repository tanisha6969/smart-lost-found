import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, AlertCircle } from 'lucide-react';
import api, { extractErrorMessage, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function MyClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/claims/my')
      .then((res) => {
        if (active) setClaims(res.data?.data?.claims || []);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load claims.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading your claims..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Claims</h2>
        <p className="text-sm text-slate-500">
          Track the status and admin review decisions of your ownership claim requests.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {claims.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No claim requests submitted yet"
          description="Browse found items or run AI matching to find your belongings and submit a claim."
          action={
            <Link to="/browse" className="btn-primary">
              Browse Items
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => {
            const targetItem = claim.item || claim.foundItem || claim.lostItem;
            return (
              <div key={claim._id} className="card-surface p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-4">
                    {targetItem?.imageUrl && (
                      <img
                        src={getImageUrl(targetItem.imageUrl)}
                        alt={targetItem.itemName}
                        className="h-20 w-20 rounded-xl border border-slate-200 object-cover"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {targetItem?.itemName || 'Claimed Item'}
                        </h3>
                        <StatusBadge status={claim.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Submitted on {new Date(claim.createdAt).toLocaleString()}
                      </p>
                      <p className="mt-2 text-sm text-slate-700">
                        <span className="font-semibold">Proof provided:</span>{' '}
                        {claim.proofOfOwnership}
                      </p>
                      {claim.adminRemarks && (
                        <p className="mt-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                          <span className="font-semibold">Admin Remarks:</span> {claim.adminRemarks}
                        </p>
                      )}
                    </div>
                  </div>

                  {targetItem?._id && (
                    <Link
                      to={`/items/${claim.itemType || 'found'}/${targetItem._id}`}
                      className="btn-secondary shrink-0 text-xs"
                    >
                      View Item
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
