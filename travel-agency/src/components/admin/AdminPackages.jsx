import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Loader2,
  MapPin,
  Clock,
  Car,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { packageApi } from '../../services/api';
import { resolveMediaUrl } from '../../utils/mediaUtils';
const AdminPackageForm = React.lazy(() => import('./AdminPackageForm').then(m => ({ default: m.AdminPackageForm })));
import './admin.css';

export const AdminPackages = () => {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadPackages = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await packageApi.adminGetAll();
      setPackages(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load packages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPackages();
  }, []);

  const handleTogglePublish = async (pkg) => {
    setBusyId(pkg.id);
    try {
      const response = await packageApi.adminUpdate(pkg.id, { isPublished: !pkg.isPublished });
      showToast(`"${pkg.name}" ${!pkg.isPublished ? 'published' : 'unpublished'}.`);
      setPackages(items => items.map(item => item.id === pkg.id ? response.data.data : item));
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (pkg) => {
    if (!window.confirm(`Delete package "${pkg.name}"? This cannot be undone.`)) return;
    setBusyId(pkg.id);
    try {
      await packageApi.adminDelete(pkg.id);
      showToast(`"${pkg.name}" deleted.`);
      setPackages(items => items.filter(item => item.id !== pkg.id));
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete package.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header Bar */}
      <div className="mobile-package-tools"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0F172A' }}>
            Packages
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#64748B' }}>
            Add, edit, publish or unpublish tour packages shown on your website.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={loadPackages}
            className="admin-btn-secondary"
            style={{ minHeight: '40px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingPackage(null);
              setIsFormOpen(true);
            }}
            className="admin-btn-primary"
            style={{ minHeight: '40px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Plus size={16} />
            <span>Add Package</span>
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            fontSize: '0.88rem',
            fontWeight: 600,
            backgroundColor: toast.type === 'error' ? '#FEF2F2' : '#F0FDF4',
            border: `1px solid ${toast.type === 'error' ? '#FECACA' : '#BBF7D0'}`,
            color: toast.type === 'error' ? '#B91C1C' : '#15803D',
          }}
        >
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '0.85rem 1rem',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: '10px',
            color: '#B91C1C',
            fontSize: '0.88rem',
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748B' }}>
          <Loader2 size={26} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
          <div>Loading packages...</div>
        </div>
      ) : packages.length === 0 ? (
        <div
          style={{
            padding: '2.5rem 1rem',
            textAlign: 'center',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '12px',
            color: '#64748B',
          }}
        >
          No packages yet. Click <strong>Add Package</strong> to create your first package.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '1rem',
          }}
        >
          {packages.map((pkg) => (
            <div
              className="package-record"
              key={pkg.id}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ position: 'relative', height: '150px', backgroundColor: '#F1F5F9' }}>
                <img loading="lazy" decoding="async"
                  src={resolveMediaUrl(pkg.image)}
                  alt={pkg.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: '0.65rem',
                    right: '0.65rem',
                    padding: '0.25rem 0.6rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    backgroundColor: pkg.isPublished ? '#DCFCE7' : '#F1F5F9',
                    color: pkg.isPublished ? '#15803D' : '#475569',
                    border: `1px solid ${pkg.isPublished ? '#86EFAC' : '#CBD5E1'}`,
                  }}
                >
                  {pkg.isPublished ? 'Published' : 'Unpublished'}
                </span>
              </div>

              <div className="package-record-body" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: '#0F172A' }}>
                  {pkg.name}
                </h3>

                <div style={{ fontSize: '0.83rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <MapPin size={14} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>{pkg.pickupLocation} → {pkg.destination}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Clock size={14} color="#0284C7" style={{ flexShrink: 0 }} />
                    <span>{pkg.duration}</span>
                  </div>
                  {((Array.isArray(pkg.availableVehicles) && pkg.availableVehicles.length > 0) || (typeof pkg.availableVehicles === 'string' && pkg.availableVehicles)) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Car size={14} color="#0284C7" style={{ flexShrink: 0 }} />
                      <span>{Array.isArray(pkg.availableVehicles) ? pkg.availableVehicles.join(', ') : pkg.availableVehicles}</span>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '0.2rem', fontSize: '0.95rem', fontWeight: 700, color: '#0369A1' }}>
                  {pkg.priceOnRequest
                    ? 'Price on Request'
                    : `${pkg.distanceFare ? 'Estimated ' : pkg.pricingType === 'STARTING_FROM' ? 'Starting from ' : ''}₹${Number(pkg.packagePrice || 0).toLocaleString('en-IN')}`}
                </div>

                {pkg.description && (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B', lineHeight: 1.45 }}>
                    {pkg.description}
                  </p>
                )}

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid #F1F5F9',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.5rem',
                  }}
                >
                  <button
                    type="button"
                    disabled={busyId === pkg.id}
                    onClick={() => {
                      setEditingPackage(pkg);
                      setIsFormOpen(true);
                    }}
                    style={{
                      minHeight: '38px',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '8px',
                      border: '1px solid #BAE6FD',
                      backgroundColor: '#F0F9FF',
                      color: '#0369A1',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <Edit2 size={14} />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === pkg.id}
                    onClick={() => handleDelete(pkg)}
                    style={{
                      minHeight: '38px',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '8px',
                      border: '1px solid #FECACA',
                      backgroundColor: '#FEF2F2',
                      color: '#B91C1C',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {isFormOpen && (
        <React.Suspense fallback={<div className="admin-modal-backdrop" role="status"><div className="admin-card">Loading editor…</div></div>}>
          <AdminPackageForm
            isOpen={isFormOpen}
            onClose={() => {
              setIsFormOpen(false);
              setEditingPackage(null);
            }}
            onSaved={saved => {
              showToast(editingPackage ? 'Package updated.' : 'Package added.');
              setPackages(items => editingPackage
                ? items.map(item => item.id === saved.id ? saved : item)
                : [saved, ...items]);
            }}
            editingPackage={editingPackage}
          />
        </React.Suspense>
      )}
    </div>
  );
};
