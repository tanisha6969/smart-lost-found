import { useEffect, useState } from 'react';
import { UploadCloud, Image as ImageIcon, AlertCircle, Loader2, X } from 'lucide-react';
import { ITEM_CATEGORIES, getImageUrl } from '../services/api';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ItemForm({
  type = 'lost',
  initialValues = null,
  onSubmit,
  submitting = false,
  error = '',
  submitLabel,
}) {
  const isLost = type === 'lost';
  const isEdit = Boolean(initialValues?._id);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState(ITEM_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [locationValue, setLocationValue] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (initialValues) {
      setItemName(initialValues.itemName || '');
      setCategory(initialValues.category || ITEM_CATEGORIES[0]);
      setDescription(initialValues.description || '');
      const rawDate = isLost ? initialValues.lostDate : initialValues.foundDate;
      setDateValue(rawDate ? new Date(rawDate).toISOString().split('T')[0] : '');
      setLocationValue((isLost ? initialValues.lostLocation : initialValues.foundLocation) || '');
      setPreviewUrl(initialValues.imageUrl ? getImageUrl(initialValues.imageUrl) : '');
    }
  }, [initialValues, isLost]);

  const handleFileChange = (e) => {
    setLocalError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setLocalError('Invalid image format. Please upload a JPG, PNG, or WEBP image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setLocalError('Image file size must be 5 MB or less.');
      e.target.value = '';
      return;
    }

    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearSelectedImage = () => {
    setImageFile(null);
    setPreviewUrl(initialValues?.imageUrl ? getImageUrl(initialValues.imageUrl) : '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (!itemName.trim() || !category || !description.trim() || !dateValue || !locationValue.trim()) {
      setLocalError('Please fill in all required fields.');
      return;
    }
    if (!isEdit && !imageFile) {
      setLocalError('Please upload a clear photo of the item for AI image matching.');
      return;
    }

    const formData = new FormData();
    formData.append('itemName', itemName.trim());
    formData.append('category', category);
    formData.append('description', description.trim());
    formData.append(isLost ? 'lostDate' : 'foundDate', dateValue);
    formData.append(isLost ? 'lostLocation' : 'foundLocation', locationValue.trim());
    if (imageFile) {
      formData.append('image', imageFile);
    }

    await onSubmit(formData);
  };

  const activeError = localError || error;

  return (
    <form onSubmit={handleSubmit} className="card-surface space-y-6 p-6 md:p-8">
      {activeError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{activeError}</span>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Item Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder={isLost ? 'e.g., College Student ID Card' : 'e.g., Black Leather Wallet'}
            className="input-field"
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Category <span className="text-rose-500">*</span>
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field"
            required
          >
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            {isLost ? 'Date Lost' : 'Date Found'} <span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            value={dateValue}
            max={new Date().toISOString().split('T')[0]}
            onChange={(e) => setDateValue(e.target.value)}
            className="input-field"
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            {isLost ? 'Last Seen Location' : 'Found Location'} <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={locationValue}
            onChange={(e) => setLocationValue(e.target.value)}
            placeholder="e.g., Central Library 2nd Floor"
            className="input-field"
            required
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Detailed Description <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe color, brand, unique marks, stickers, or accessories (avoid posting sensitive ID numbers publicly)."
          className="input-field"
          required
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Item Image {!isEdit && <span className="text-rose-500">*</span>}
        </label>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 px-4 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50">
            <UploadCloud className="mb-2 h-8 w-8 text-blue-600" />
            <span className="text-sm font-semibold text-slate-700">
              {imageFile ? imageFile.name : 'Click to upload image'}
            </span>
            <span className="mt-1 text-xs text-slate-500">JPG, PNG, or WEBP up to 5 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div className="relative flex min-h-[160px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            {previewUrl ? (
              <>
                <img src={previewUrl} alt="Item preview" className="h-44 w-full object-contain p-2" />
                {imageFile && (
                  <button
                    type="button"
                    onClick={clearSelectedImage}
                    className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-slate-600 shadow hover:text-rose-600"
                    title="Clear selected image"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-slate-400">
                <ImageIcon className="h-8 w-8" />
                <span className="text-xs">Image preview will appear here</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
        <button type="submit" disabled={submitting} className="btn-primary min-w-[180px]">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabel || (isEdit ? 'Save Changes' : `Submit ${isLost ? 'Lost' : 'Found'} Report`)}
        </button>
      </div>
    </form>
  );
}
