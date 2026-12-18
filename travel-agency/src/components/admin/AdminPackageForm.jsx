import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Loader2, AlertCircle, Upload, Image as ImageIcon, Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import { packageApi, mediaApi } from '../../services/api';
import { resolveMediaUrl } from '../../utils/mediaUtils';
import './admin.css';

const DESTINATION_PRESETS = [
  { label: 'Konkan coast', url: '/assets/pkg-konkan.png' },
  { label: 'Ashtavinayak', url: '/assets/pkg-ashtavinayak.jpg' },
  { label: 'Shirdi', url: '/assets/pkg-shirdi.jpg' },
  { label: 'Mahabaleshwar', url: '/assets/pkg-mahabaleshwar.jpg' },
];

const VEHICLE_CHOICES = [
  'Hatchback',
  'Sedan',
  'SUV',
  'Ertiga',
  'Innova',
  'Innova Crysta',
  'Tempo Traveller 13 Seater',
  'Tempo Traveller 17 Seater',
  '17 Seater Non-AC',
  'Force Urbania',
];

const FACILITY_ITEMS = [
  { key: 'food', label: 'Food / Meals', detailsPlaceholder: 'e.g. Breakfast & Dinner included' },
  { key: 'hotelStay', label: 'Hotel Stay', detailsPlaceholder: 'e.g. 3-Star AC Room for 1 Night' },
  { key: 'sightseeing', label: 'Sightseeing' },
  { key: 'fuel', label: 'Fuel' },
  { key: 'toll', label: 'Toll Charges' },
  { key: 'parking', label: 'Parking Charges' },
  { key: 'driverFood', label: 'Driver Food' },
];

const DEFAULT_FACILITIES = {
  food: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  hotelStay: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  sightseeing: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  fuel: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  toll: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  parking: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  driverFood: { status: 'NOT_APPLICABLE', details: '', amount: '' },
};

const emptyDistanceFare = () => ({ tripType: 'Round Trip', km: '', rate: '', permit: '', charges: [] });

function DistanceFields({ fare, change }) {
  const { km, rate, permit, charges } = fare;
  const base = Math.round(Math.round(km * 100) * Math.round(rate * 100) / 100);
  const total = charges.reduce((sum, item) => sum + Math.round(item.amount * 100),
    base + Math.round(permit * 100));
  const grid = { display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 165px),1fr))' };
  const updateCharge = (i, patch) => change({ charges: charges.map((c, j) => i === j ? { ...c, ...patch } : c) });
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={grid}>
        <label className="admin-label">Trip type
          <select className="admin-input" value={fare.tripType} onChange={e => change({ tripType: e.target.value })}>
            <option>Round Trip</option><option>One Way</option>
          </select>
        </label>
        {Object.entries({ km: 'Estimated total km', rate: 'Full trip rate (₹/km)', permit: 'RTO permit for trip (₹)' }).map(([key, label]) => (
          <label key={key} className="admin-label">{label}
            <input type="number" className="admin-input" name={key} min={key === 'permit' ? 0 : 0.01}
              step="0.01" required={key !== 'permit'} value={fare[key] ?? ''}
              onChange={e => change({ [key]: e.target.value })} />
          </label>
        ))}
      </div>
      {charges.map((c, i) => (
        <div key={i} style={grid}>
          <input className="admin-input" aria-label="Charge name" placeholder="Charge name" required maxLength={100}
            value={c.name} onChange={e => updateCharge(i, { name: e.target.value })} />
          <input className="admin-input" aria-label="Charge amount" placeholder="Amount (₹)" type="number" required min="0" step="0.01"
            value={c.amount} onChange={e => updateCharge(i, { amount: e.target.value })} />
          <button type="button" className="admin-btn" onClick={() => change({ charges: charges.filter((_, j) => i !== j) })}>Remove charge</button>
        </div>
      ))}
      <button type="button" className="admin-btn" disabled={charges.length >= 30}
        onClick={() => change({ charges: [...charges, { name: '', amount: '' }] })}>+ Add charge to estimate</button>
      <output style={{ color: '#075985', background: '#f0f9ff', padding: 12, borderRadius: 10 }}>
        Vehicle fare ₹{(base / 100).toLocaleString('en-IN')} · <strong>Estimated total ₹{(total / 100).toLocaleString('en-IN')}</strong>
        <br />Select one vehicle above. Extra facilities are payable separately.
      </output>
    </div>
  );
}

const emptyFormState = () => ({
  name: '',
  image: '',
  pickupLocation: 'Pune',
  destination: '',
  durationDays: 1,
  durationNights: 0,
  availableVehicles: ['Sedan', 'Ertiga', 'Innova Crysta'],
  distanceFare: emptyDistanceFare(),
  pricingType: 'ON_REQUEST',
  packagePrice: '',
  kmCovered: '',
  extraKmCharge: '',
  facilities: JSON.parse(JSON.stringify(DEFAULT_FACILITIES)),
  customFacilities: [],
  placesCovered: [],
  itinerary: [],
  description: '',
  additionalConditions: '',
  isPublished: true,
});

export const AdminPackageForm = ({ isOpen, onClose, onSaved, editingPackage = null }) => {
  const [formData, setFormData] = useState(emptyFormState);
  const [placeInput, setPlaceInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaItems, setMediaItems] = useState([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingPackage) {
      setFormData({
        name: editingPackage.name || '',
        image: editingPackage.image || '',
        pickupLocation: editingPackage.pickupLocation || '',
        destination: editingPackage.destination || '',
        durationDays: editingPackage.durationDays ?? '',
        durationNights: editingPackage.durationNights ?? 0,
        availableVehicles: Array.isArray(editingPackage.availableVehicles)
          ? editingPackage.availableVehicles
          : [],
        distanceFare: editingPackage.distanceFare || emptyDistanceFare(),
        pricingType: editingPackage.pricingType || (editingPackage.priceOnRequest ? 'ON_REQUEST' : 'FIXED'),
        packagePrice: editingPackage.pricingType === 'ON_REQUEST' || editingPackage.priceOnRequest
          ? ''
          : (editingPackage.packagePrice ?? ''),
        kmCovered: editingPackage.kmCovered ?? '',
        extraKmCharge: editingPackage.extraKmCharge ?? '',
        facilities: {
          ...JSON.parse(JSON.stringify(DEFAULT_FACILITIES)),
          ...(editingPackage.facilities || {}),
        },
        customFacilities: Array.isArray(editingPackage.customFacilities) ? editingPackage.customFacilities : [],
        placesCovered: Array.isArray(editingPackage.placesCovered) ? editingPackage.placesCovered : [],
        itinerary: Array.isArray(editingPackage.itinerary) ? editingPackage.itinerary : [],
        description: editingPackage.description || '',
        additionalConditions: editingPackage.additionalConditions || '',
        isPublished: editingPackage.isPublished !== undefined ? Boolean(editingPackage.isPublished) : true,
      });
    } else {
      setFormData(emptyFormState());
    }
    setPlaceInput('');
    setShowMediaPicker(false);
    setError('');
  }, [isOpen, editingPackage]);

  if (!isOpen) return null;

  const distance = formData.pricingType === 'DISTANCE';
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      ...(name === 'pricingType' && value === 'DISTANCE' && prev.availableVehicles.length !== 1 && { availableVehicles: [] }),
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (error) setError('');
  };

  const handleVehicleToggle = (vehicleName) => {
    setFormData((prev) => {
      const exists = prev.availableVehicles.includes(vehicleName);
      return {
        ...prev,
        availableVehicles: distance ? [vehicleName] : exists
          ? prev.availableVehicles.filter((v) => v !== vehicleName)
          : [...prev.availableVehicles, vehicleName],
      };
    });
  };

  const handleFacilityChange = (key, field, value) => {
    setFormData((prev) => ({
      ...prev,
      facilities: {
        ...prev.facilities,
        [key]: {
          ...prev.facilities[key],
          [field]: value,
          ...(field === 'status' && value === 'NOT_APPLICABLE' ? { details: '', amount: '' } : {}),
          ...(field === 'status' && value !== 'EXTRA' ? { amount: '' } : {}),
        },
      },
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError('');
    try {
      const fd = new FormData();
      if (import.meta.env.DEV && import.meta.env.VITE_LOCAL_PACKAGE_PREVIEW === 'true') {
        throw new Error('Use an image preset or the media library in local preview.');
      }
      fd.append('image', file);
      const res = await mediaApi.upload(fd);
      const uploadedUrl = res.data?.data?.url || res.data?.url;
      if (uploadedUrl) {
        setFormData((prev) => ({ ...prev, image: uploadedUrl }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Image upload failed. Please try again.');
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const openMediaLibrary = async () => {
    setShowMediaPicker((prev) => !prev);
    if (mediaItems.length === 0) {
      setLoadingMedia(true);
      try {
        const res = await mediaApi.getAll();
        setMediaItems(res.data?.data || []);
      } catch (_) {
        setMediaItems([]);
      } finally {
        setLoadingMedia(false);
      }
    }
  };

  const handleAddPlace = () => {
    const trimmed = placeInput.trim();
    if (!trimmed) return;
    if (!formData.placesCovered.includes(trimmed)) {
      setFormData((prev) => ({ ...prev, placesCovered: [...prev.placesCovered, trimmed] }));
    }
    setPlaceInput('');
  };

  const handleAddCustomFacility = () => {
    setFormData((prev) => ({
      ...prev,
      customFacilities: [...prev.customFacilities, { name: '', status: 'INCLUDED', details: '' }],
    }));
  };

  const handleAddItineraryDay = () => {
    setFormData((prev) => ({
      ...prev,
      itinerary: [
        ...prev.itinerary,
        { day: prev.itinerary.length + 1, title: '', description: '' },
      ],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!formData.name.trim()) {
      setError('Package Name is required.');
      return;
    }
    if (!formData.destination.trim()) {
      setError('Destination is required.');
      return;
    }
    if (distance && formData.availableVehicles.length !== 1) {
      setError('Select one vehicle for distance pricing.');
      return;
    }
    if (!distance && formData.pricingType !== 'ON_REQUEST') {
      const p = parseFloat(formData.packagePrice);
      if (!Number.isFinite(p) || p <= 0) {
        setError('Please enter a valid Package Amount or select "Price on Request".');
        return;
      }
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        ...formData,
        priceOnRequest: formData.pricingType === 'ON_REQUEST',
        distanceFare: distance ? formData.distanceFare : undefined,
        packagePrice: distance || formData.pricingType === 'ON_REQUEST' ? 0 : parseFloat(formData.packagePrice),
      };
      const response = editingPackage
        ? await packageApi.adminUpdate(editingPackage.id, payload)
        : await packageApi.adminCreate(payload);
      onSaved?.(response.data.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save package. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.75rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '720px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.22)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1rem 1.25rem',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: '#0F172A' }}>
            {editingPackage ? 'Edit Package' : 'Add New Package'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: '#F1F5F9',
              border: 'none',
              borderRadius: '8px',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#475569',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <form className="package-editor" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '1.15rem 1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {error && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.7rem 0.85rem',
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FECACA',
                  borderRadius: '8px',
                  color: '#B91C1C',
                  fontSize: '0.85rem',
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {/* Basic Info */}
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Package Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Mahabaleshwar & Panchgani"
                className="admin-input"
                required
              />
            </div>

            {/* Destination Image Upload / Media Library */}
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Package Image</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.45rem' }}>
                {DESTINATION_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, image: preset.url }))}
                    style={{
                      padding: '0.3rem 0.65rem',
                      fontSize: '0.78rem',
                      borderRadius: '999px',
                      border: formData.image === preset.url ? '1.5px solid #0284C7' : '1px solid #CBD5E1',
                      backgroundColor: formData.image === preset.url ? '#E0F2FE' : '#F8FAFC',
                      color: formData.image === preset.url ? '#0369A1' : '#334155',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="package-photo-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImg}
                  className="admin-btn-secondary"
                  style={{ minHeight: '38px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  {uploadingImg ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span className="wide-caption">{uploadingImg ? 'Uploading...' : formData.image ? 'Replace Image' : 'Upload Image'}</span>
                  <span className="mobile-caption">{uploadingImg ? 'Uploading…' : formData.image ? 'Replace' : 'Upload'}</span>
                </button>
                <button
                  type="button"
                  onClick={openMediaLibrary}
                  className="admin-btn-secondary"
                  style={{ minHeight: '38px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <ImageIcon size={14} />
                  <span className="wide-caption">Media Library</span><span className="mobile-caption">Library</span>
                </button>
                {formData.image && (
                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, image: '' }))}
                    style={{
                      minHeight: '38px',
                      padding: '0 0.65rem',
                      borderRadius: '8px',
                      border: '1px solid #FECACA',
                      backgroundColor: '#FEF2F2',
                      color: '#B91C1C',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>

              {formData.image && (
                <div style={{ marginTop: '0.55rem' }}>
                  <img
                    src={resolveMediaUrl(formData.image)}
                    alt="Package preview"
                    style={{ width: '100%', maxHeight: '160px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #E2E8F0' }}
                  />
                </div>
              )}

              {showMediaPicker && (
                <div
                  style={{
                    marginTop: '0.6rem',
                    padding: '0.75rem',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    maxHeight: '180px',
                    overflowY: 'auto',
                  }}
                >
                  {loadingMedia ? (
                    <div style={{ fontSize: '0.82rem', color: '#64748B' }}>Loading media...</div>
                  ) : mediaItems.length === 0 ? (
                    <div style={{ fontSize: '0.82rem', color: '#64748B' }}>No uploaded media found.</div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: '0.5rem' }}>
                      {mediaItems.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setFormData((p) => ({ ...p, image: m.url }));
                            setShowMediaPicker(false);
                          }}
                          style={{
                            padding: 0,
                            border: formData.image === m.url ? '2px solid #0284C7' : '1px solid #CBD5E1',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            height: '58px',
                            cursor: 'pointer',
                          }}
                        >
                          <img src={resolveMediaUrl(m.url)} alt={m.altText || 'Media'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pickup & Destination */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '0.8rem' }}>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">Pickup Location *</label>
                <input
                  type="text"
                  name="pickupLocation"
                  value={formData.pickupLocation}
                  onChange={handleChange}
                  placeholder="e.g. Pune"
                  className="admin-input"
                  required
                />
              </div>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">Destination *</label>
                <input
                  type="text"
                  name="destination"
                  value={formData.destination}
                  onChange={handleChange}
                  placeholder="e.g. Mahabaleshwar & Panchgani"
                  className="admin-input"
                  required
                />
              </div>
            </div>

            {/* Duration Days & Nights */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.8rem' }}>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">Duration (Days) *</label>
                <input
                  type="number"
                  name="durationDays"
                  min="1"
                  value={formData.durationDays}
                  onChange={handleChange}
                  className="admin-input"
                  required
                />
              </div>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">Duration (Nights)</label>
                <input
                  type="number"
                  name="durationNights"
                  min="0"
                  value={formData.durationNights}
                  onChange={handleChange}
                  className="admin-input"
                />
              </div>
            </div>

            {/* Available Vehicles Multi-Select */}
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Available Vehicles</label>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.45rem',
                  padding: '0.65rem',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                }}
              >
                {[...new Set([...VEHICLE_CHOICES, ...(editingPackage?.availableVehicles || [])])].map((veh) => {
                  const selected = formData.availableVehicles.includes(veh);
                  return (
                    <button
                      key={veh}
                      type="button"
                      onClick={() => handleVehicleToggle(veh)}
                      style={{
                        padding: '0.35rem 0.7rem',
                        borderRadius: '999px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: selected ? '1px solid #0284C7' : '1px solid #CBD5E1',
                        backgroundColor: selected ? '#E0F2FE' : '#FFFFFF',
                        color: selected ? '#0369A1' : '#475569',
                      }}
                    >
                      {selected ? '✓ ' : ''}{veh}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pricing Type & Amount */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '0.8rem' }}>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">Pricing Type</label>
                <select
                  name="pricingType"
                  value={formData.pricingType}
                  onChange={handleChange}
                  className="admin-input"
                >
                  <option value="DISTANCE">Distance-based estimate</option>
                  <option value="STARTING_FROM">Starting From</option>
                  <option value="FIXED">Fixed Package Price</option>
                  <option value="ON_REQUEST">Price on Request</option>
                </select>
              </div>
              {!distance && formData.pricingType !== 'ON_REQUEST' && (
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label">Package Amount (₹) *</label>
                  <input
                    type="number"
                    name="packagePrice"
                    min="1"
                    value={formData.packagePrice}
                    onChange={handleChange}
                    placeholder="e.g. 6500"
                    className="admin-input"
                  />
                </div>
              )}
            </div>

            {distance ? (
              <DistanceFields fare={formData.distanceFare}
                change={patch => setFormData(prev => ({ ...prev, distanceFare: { ...prev.distanceFare, ...patch } }))} />
            ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '0.8rem' }}>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">KM Covered</label>
                <input
                  type="text"
                  name="kmCovered"
                  value={formData.kmCovered}
                  onChange={handleChange}
                  placeholder="e.g. 500 km (optional)"
                  className="admin-input"
                />
              </div>
              <div className="admin-form-group" style={{ marginBottom: 0 }}>
                <label className="admin-label">Extra KM Charges</label>
                <input
                  type="text"
                  name="extraKmCharge"
                  value={formData.extraKmCharge}
                  onChange={handleChange}
                  placeholder="e.g. ₹14/km (optional)"
                  className="admin-input"
                />
              </div>
            </div>

            )}
            {/* Package Facilities */}
            <div
              style={{
                padding: '0.9rem',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0F172A' }}>
                Package Facilities
              </div>
              {FACILITY_ITEMS.map(({ key, label, detailsPlaceholder }) => {
                const fac = formData.facilities[key] || { status: 'NOT_APPLICABLE', details: '', amount: '' };
                const showDetails = fac.status !== 'NOT_APPLICABLE' && (key === 'food' || key === 'hotelStay');
                const showExtraAmount = fac.status === 'EXTRA';
                return (
                  <div
                    key={key}
                    style={{
                      padding: '0.65rem',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#1E293B' }}>{label}</span>
                      <select
                        value={fac.status}
                        onChange={(e) => handleFacilityChange(key, 'status', e.target.value)}
                        className="admin-input"
                        style={{ padding: '0.45rem 0.65rem' }}
                      >
                        <option value="NOT_APPLICABLE">Not Provided / Not Applicable</option>
                        <option value="INCLUDED">Included in Package</option>
                        <option value="EXTRA">Extra Charges</option>
                      </select>
                    </div>
                    {showDetails && (
                      <input
                        type="text"
                        value={fac.details}
                        onChange={(e) => handleFacilityChange(key, 'details', e.target.value)}
                        placeholder={detailsPlaceholder}
                        className="admin-input"
                        style={{ fontSize: '0.84rem' }}
                      />
                    )}
                    {showExtraAmount && (
                      <input
                        type="text"
                        value={fac.amount}
                        onChange={(e) => handleFacilityChange(key, 'amount', e.target.value)}
                        placeholder="Optional extra amount or note (e.g. ₹500 or As actuals)"
                        className="admin-input"
                        style={{ fontSize: '0.84rem' }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Custom Additional Facilities */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <label className="admin-label" style={{ margin: 0 }}>Additional Facilities</label>
                <button
                  type="button"
                  onClick={handleAddCustomFacility}
                  className="admin-btn-secondary"
                  style={{ minHeight: '34px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={14} />
                  <span>Add Facility</span>
                </button>
              </div>
              {formData.customFacilities.map((cf, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '0.65rem',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={cf.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((p) => ({
                          ...p,
                          customFacilities: p.customFacilities.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                        }));
                      }}
                      placeholder="Facility name (e.g. Water Bottles, Tour Guide)"
                      className="admin-input"
                      style={{ flex: '1 1 180px' }}
                    />
                    <select
                      value={cf.status}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((p) => ({
                          ...p,
                          customFacilities: p.customFacilities.map((item, i) => (i === idx ? { ...item, status: val } : item)),
                        }));
                      }}
                      className="admin-input"
                      style={{ flex: '0 1 150px' }}
                    >
                      <option value="INCLUDED">Included</option>
                      <option value="EXTRA">Extra Charges</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((p) => ({
                          ...p,
                          customFacilities: p.customFacilities.filter((_, i) => i !== idx),
                        }))
                      }
                      style={{
                        padding: '0 0.65rem',
                        borderRadius: '8px',
                        border: '1px solid #FECACA',
                        backgroundColor: '#FEF2F2',
                        color: '#B91C1C',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={cf.details}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((p) => ({
                        ...p,
                        customFacilities: p.customFacilities.map((item, i) => (i === idx ? { ...item, details: val } : item)),
                      }));
                    }}
                    placeholder="Optional details"
                    className="admin-input"
                    style={{ fontSize: '0.84rem' }}
                  />
                </div>
              ))}
            </div>

            {/* Places Covered */}
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Places Covered</label>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <input
                  type="text"
                  value={placeInput}
                  onChange={(e) => setPlaceInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPlace();
                    }
                  }}
                  placeholder="Enter place name & click Add"
                  className="admin-input"
                />
                <button type="button" onClick={handleAddPlace} className="admin-btn-secondary" style={{ minHeight: '40px' }}>
                  Add
                </button>
              </div>
              {formData.placesCovered.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.5rem' }}>
                  {formData.placesCovered.map((place, idx) => (
                    <span
                      key={idx}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.28rem 0.6rem',
                        borderRadius: '999px',
                        backgroundColor: '#E0F2FE',
                        color: '#0369A1',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      <span>{place}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((p) => ({
                            ...p,
                            placesCovered: p.placesCovered.filter((_, i) => i !== idx),
                          }))
                        }
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#0369A1', padding: 0, lineHeight: 1 }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Optional Day-wise Itinerary */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <label className="admin-label" style={{ margin: 0 }}>Day-wise Itinerary (Optional)</label>
                <button
                  type="button"
                  onClick={handleAddItineraryDay}
                  className="admin-btn-secondary"
                  style={{ minHeight: '34px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={14} />
                  <span>Add Day</span>
                </button>
              </div>
              {formData.itinerary.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '0.65rem',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0369A1', minWidth: '52px' }}>
                      Day {item.day || idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((p) => ({
                          ...p,
                          itinerary: p.itinerary.map((d, i) => (i === idx ? { ...d, title: val } : d)),
                        }));
                      }}
                      placeholder="Optional day title (e.g. Pickup & Local Sightseeing)"
                      className="admin-input"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((p) => ({
                          ...p,
                          itinerary: p.itinerary.filter((_, i) => i !== idx).map((d, i) => ({ ...d, day: i + 1 })),
                        }))
                      }
                      style={{
                        padding: '0.45rem 0.65rem',
                        borderRadius: '8px',
                        border: '1px solid #FECACA',
                        backgroundColor: '#FEF2F2',
                        color: '#B91C1C',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={item.description}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((p) => ({
                        ...p,
                        itinerary: p.itinerary.map((d, i) => (i === idx ? { ...d, description: val } : d)),
                      }));
                    }}
                    placeholder="Day plan description..."
                    className="admin-input"
                    style={{ resize: 'vertical', fontSize: '0.84rem' }}
                  />
                </div>
              ))}
            </div>

            {/* Description & Additional Conditions */}
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Package Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
                placeholder="Overview of the tour package..."
                className="admin-input"
                style={{ resize: 'vertical' }}
              />
            </div>

            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label">Additional Conditions (Optional)</label>
              <textarea
                name="additionalConditions"
                value={formData.additionalConditions}
                onChange={handleChange}
                rows={2}
                placeholder="Optional terms or notes..."
                className="admin-input"
                style={{ resize: 'vertical' }}
              />
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '0.85rem 1.25rem',
              borderTop: '1px solid #E2E8F0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.65rem',
              backgroundColor: '#F8FAFC',
            }}
          >
            <button
              type="button"
              onClick={() => setFormData((p) => ({ ...p, isPublished: !p.isPublished }))}
              style={{
                minHeight: '42px',
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                border: formData.isPublished ? '1px solid #CBD5E1' : '1px solid #86EFAC',
                backgroundColor: formData.isPublished ? '#FFFFFF' : '#F0FDF4',
                color: formData.isPublished ? '#475569' : '#15803D',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              {formData.isPublished ? <EyeOff size={15} /> : <Eye size={15} />}
              <span>{formData.isPublished ? 'Unpublish' : 'Publish'}</span>
            </button>

            <div style={{ display: 'flex', gap: '0.65rem', marginLeft: 'auto' }}>
              <button
                type="button"
                onClick={onClose}
                className="admin-btn-secondary"
                style={{ minHeight: '42px', padding: '0.5rem 1rem' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="admin-btn-primary"
                style={{ minHeight: '42px', padding: '0.5rem 1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                <span className="wide-caption">{saving ? 'Saving...' : editingPackage ? 'Update Package' : 'Save Package'}</span>
                <span className="mobile-caption">{saving ? 'Saving…' : 'Save'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
