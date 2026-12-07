import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Tag,
  User,
  Sparkles,
  Trash2,
  Edit3,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import api, { extractErrorMessage, getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ItemDetailsPage() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [proofDescription, setProofDescription] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState('');
  const [claimError, setClaimError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const itemType = type === 'found' ? 'found' : 'lost';

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get(`/items/${itemType}/${id}`)
      .then((res) => {
        if (active) setItem(res.data?.data?.item || null);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Item not found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [itemType, id]);

  const isOwner =
    user && item?.reportedBy && (item.reportedBy._id === user._id || item.reportedBy === user._id);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this report?')) return;
    setDeleting(true);
    try {
      await api.delete(`/items/${itemType}/${id}`);
      navigate('/my-reports');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete item.'));
      setDeleting(false);
    }
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    setClaimError('');
    setClaimSuccess('');
    if (proofDescription.trim().length < 10) {
      setClaimError('Please provide at least 10 characters describing proof of ownership.');
      return;
    }

    setClaimSubmitting(true);
    try {
      await api.post('/claims', {
        itemId: item._id,
        itemType,
        proofOfOwnership: proofDescription.trim(),
        contactInfo: contactPhone.trim(),
      });
      setClaimSuccess('Claim request submitted! An administrator will review your proof shortly.');
      setProofDescription('');
      setContactPhone('');
    } catch (err) {
      setClaimError(extractErrorMessage(err, 'Failed to submit claim request.'));
    } finally {
      setClaimSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading item details..." />;
  if (error || !item) {
    return (
      <div className="card-surface p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-500" />
        <h2 className="text-lg font-bold text-slate-900">Unable to load item</h2>
        <p className="mt-1 text-sm text-slate-500">{error || 'Item does not exist.'}</p>
        <Link to="/browse" className="btn-secondary mt-4">
          Back to Browse
        </Link>
      </div>
    );
  }

  const rawDate = itemType === 'lost' ? item.lostDate : item.foundDate;
  const locationText = itemType === 'lost' ? item.lostLocation : item.foundLocation;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="card-surface overflow-hidden">
        <div className="grid md:grid-cols-2">
          <div className="flex min-h-[320px] items-center justify-center bg-slate-100 p-4">
            {item.imageUrl ? (
              <img
                src={getImageUrl(item.imageUrl)}
                alt={item.itemName}
                className="max-h-[420px] w-full rounded-xl object-contain"
              />
            ) : (
              <span className="text-sm text-slate-400">No image available</span>
            )}
          </div>

          <div className="flex flex-col justify-between p-6 md:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={itemType} />
                <StatusBadge status={item.status} />
              </div>

              <h1 className="mt-3 text-2xl font-bold text-slate-900">{item.itemName}</h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.description}</p>

              <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700">
                <div className="flex items-center gap-2.5">
                  <Tag className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">Category:</span>
                  <span>{item.category}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">Location:</span>
                  <span>{locationText}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">Date:</span>
                  <span>{rawDate ? new Date(rawDate).toLocaleDateString() : 'N/A'}</span>
                </div>
                {item.reportedBy?.fullName && (
                  <div className="flex items-center gap-2.5">
                    <User className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">Reported By:</span>
                    <span>{item.reportedBy.fullName}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-slate-100 pt-5">
              <Link
                to={`/matches?itemId=${item._id}&itemType=${itemType}`}
                className="btn-primary"
              >
                <Sparkles className="h-4 w-4" />
                Find AI Matches
              </Link>

              {(isOwner || isAdmin) && (
                <>
                  <Link
                    to={itemType === 'lost' ? `/report-lost/${item._id}` : `/report-found/${item._id}`}
                    className="btn-secondary"
                  >
                    <Edit3 className="h-4 w-4" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                    {deleting ? 'Deleting...' : 'Delete'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Claim Section */}
      {isAuthenticated && !isOwner && item.status !== 'returned' && (
        <div className="card-surface p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">Submit Ownership Claim</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Think this item belongs to you (or matches your lost report)? Submit verifiable proof for admin review.
          </p>

          {claimSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{claimSuccess}</span>
            </div>
          )}

          {claimError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{claimError}</span>
            </div>
          )}

          <form onSubmit={handleClaimSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Proof of Ownership <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={proofDescription}
                onChange={(e) => setProofDescription(e.target.value)}
                placeholder="Mention hidden details, serial/roll number, unique scratches, or contents inside..."
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Contact Phone / Campus Room (Optional)
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="e.g., +91-9876543210 or Hostel Block B"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={claimSubmitting} className="btn-primary">
              {claimSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Claim Request
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
