import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { extractErrorMessage } from '../services/api';
import ItemForm from '../components/ItemForm';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ReportLostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [initialValues, setInitialValues] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    api
      .get(`/items/lost/${id}`)
      .then((res) => {
        if (active) setInitialValues(res.data?.data?.item || null);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Could not load lost item report.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleSubmit = async (formData) => {
    setError('');
    setSubmitting(true);
    try {
      const response = isEdit
        ? await api.put(`/items/lost/${id}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          })
        : await api.post('/items/lost', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
      const item = response.data?.data?.item;
      navigate(item?._id ? `/items/lost/${item._id}` : '/my-reports');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit lost item report.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading lost item..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {isEdit ? 'Edit Lost Item Report' : 'Report a Lost Item'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Provide accurate details and an image so our matching engine can compare against found items.
        </p>
      </div>

      <ItemForm
        type="lost"
        initialValues={initialValues}
        onSubmit={handleSubmit}
        submitting={submitting}
        error={error}
      />
    </div>
  );
}
