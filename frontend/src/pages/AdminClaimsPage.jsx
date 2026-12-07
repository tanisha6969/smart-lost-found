import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, XCircle, PackageCheck } from 'lucide-react';
import api, { extractErrorMessage, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function AdminClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [remarksById, setRemarksById] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchClaims = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/claims');
      setClaims(data?.data?.claims || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load claims.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClaims();
  }, []);

  const updateClaimStatus = async (claimId, status) => {
    setError('');
    try {
      const adminRemarks = remarksById[claimId] || '';
      const { data } = await api.put(`/claims/${claimId}/status`, {
        status,
        adminRemarks,
      });
      const updated = data?.data?.claim;
      if (updated) {
        setClaims((prev) => prev.map((c) => (c._id === claimId ? updated : c)));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update claim status.'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading claims queue..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Admin Claim Management</h2>
        <p className="text-sm text-slate-500">
          Review ownership proof, approve or reject claims, and mark items as returned.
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
          title="No claims in queue"
          description="Submitted ownership claims will appear here for review."
        />
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => {
            const targetItem = claim.item || claim.foundItem || claim.lostItem;
            return (
              <div key={claim._id} className="card-surface p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex items-start gap-4">
                    {targetItem?.imageUrl && (
                      <img
                        src={getImageUrl(targetItem.imageUrl)}
                        alt={targetItem.itemName}
                        className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {targetItem?.itemName || 'Item'}
                        </h3>
                        <StatusBadge status={claim.itemType} />
                        <StatusBadge status={claim.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Claimant: <strong className="text-slate-700">{claim.claimant?.fullName}</strong> (
                        {claim.claimant?.email}) • {new Date(claim.createdAt).toLocaleString()}
                      </p>
                      <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                        <span className="font-semibold">Proof of Ownership:</span>{' '}
                        {claim.proofOfOwnership}
                      </p>
                      {claim.contactInfo && (
                        <p className="mt-1 text-xs text-slate-500">Contact: {claim.contactInfo}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex w-full flex-col gap-2.5 lg:w-80">
                    <input
                      type="text"
                      value={remarksById[claim._id] ?? claim.adminRemarks ?? ''}
                      onChange={(e) =>
                        setRemarksById((prev) => ({ ...prev, [claim._id]: e.target.value }))
                      }
                      placeholder="Add admin remarks (optional)..."
                      className="input-field text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      {claim.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateClaimStatus(claim._id, 'approved')}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => updateClaimStatus(claim._id, 'rejected')}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                      {claim.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => updateClaimStatus(claim._id, 'returned')}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Mark Item as Returned
                        </button>
                      )}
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
