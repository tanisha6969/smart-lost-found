import { Link } from 'react-router-dom';
import { Calendar, MapPin, Sparkles, Tag, ArrowRight } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { getImageUrl } from '../services/api';

export default function ItemCard({ item, type = 'lost' }) {
  const itemDate = type === 'lost' ? item.lostDate : item.foundDate;
  const itemLocation = type === 'lost' ? item.lostLocation : item.foundLocation;
  const formattedDate = itemDate ? new Date(itemDate).toLocaleDateString() : 'N/A';

  return (
    <div className="card-surface group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-48 w-full overflow-hidden bg-slate-100">
        {item.imageUrl ? (
          <img
            src={getImageUrl(item.imageUrl)}
            alt={item.itemName}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            No image uploaded
          </div>
        )}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <StatusBadge status={type} />
          <StatusBadge status={item.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-1 text-base font-semibold text-slate-900">{item.itemName}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.description}</p>

        <div className="mt-4 space-y-1.5 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Tag className="h-3.5 w-3.5 text-blue-500" />
            <span>{item.category}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-blue-500" />
            <span className="line-clamp-1">{itemLocation}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 text-blue-500" />
            <span>{formattedDate}</span>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <Link
            to={`/matches?itemId=${item._id}&itemType=${type}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Matches
          </Link>
          <Link
            to={`/items/${type}/${item._id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
