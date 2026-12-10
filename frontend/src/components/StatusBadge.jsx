const STATUS_STYLES = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  matched: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'match found': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  claimed: 'bg-amber-50 text-amber-700 border-amber-200',
  returned: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
  flagged: 'bg-rose-50 text-rose-700 border-rose-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  lost: 'bg-rose-50 text-rose-700 border-rose-200',
  found: 'bg-teal-50 text-teal-700 border-teal-200',
};

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || 'open').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${style} ${className}`}
    >
      {status}
    </span>
  );
}
