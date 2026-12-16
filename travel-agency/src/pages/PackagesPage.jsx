import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  MapPin,
  Car,
  Send,
  Loader2,
  Sparkles,
  ArrowRight,
  Utensils,
  Hotel,
  Camera,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Navigation,
} from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { EnquiryModal } from '../components/EnquiryModal';
import { MobileStickyBar } from '../components/MobileStickyBar';
import { usePageSeo } from '../hooks/usePageSeo';
import { packageApi } from '../services/api';
import { resolveMediaUrl } from '../utils/mediaUtils';

const FACILITY_LABELS = {
  food: 'Food / Meals',
  hotelStay: 'Hotel Stay',
  sightseeing: 'Sightseeing',
  fuel: 'Fuel',
  toll: 'Toll Charges',
  parking: 'Parking Charges',
  driverFood: 'Driver Food',
};

function buildPackageEnquiryPayload(pkg) {
  const includedList = [];
  const extraList = [];
  const facs = pkg.facilities || {};

  Object.entries(FACILITY_LABELS).forEach(([key, label]) => {
    const f = facs[key];
    if (!f || f.status === 'NOT_APPLICABLE') return;
    const detail = f.details ? ` (${f.details})` : '';
    const amt = f.amount ? ` - ${f.amount}` : '';
    if (f.status === 'INCLUDED') includedList.push(`${label}${detail}`);
    if (f.status === 'EXTRA') extraList.push(`${label}${detail}${amt}`);
  });

  (pkg.customFacilities || []).forEach((cf) => {
    if (!cf?.name) return;
    const detail = cf.details ? ` (${cf.details})` : '';
    if (cf.status === 'EXTRA') extraList.push(`${cf.name}${detail}`);
    else includedList.push(`${cf.name}${detail}`);
  });

  const priceText = pkg.priceOnRequest
    ? 'Price on Request'
    : `${pkg.pricingType === 'STARTING_FROM' ? 'Starting from ' : ''}₹${Number(pkg.packagePrice || 0).toLocaleString('en-IN')}`;

  const lines = [
    `Package Enquiry: ${pkg.name} (${pkg.duration})`,
    `Pricing: ${priceText}`,
    pkg.kmCovered ? `KM Covered: ${pkg.kmCovered}${pkg.extraKmCharge ? ` | Extra KM: ${pkg.extraKmCharge}` : ''}` : '',
    includedList.length > 0 ? `Included: ${includedList.join(', ')}` : '',
    extraList.length > 0 ? `Extra: ${extraList.join(', ')}` : '',
    pkg.additionalConditions ? `Conditions: ${pkg.additionalConditions}` : '',
  ].filter(Boolean);

  const vehicles = Array.isArray(pkg.availableVehicles) ? pkg.availableVehicles : [];
  return {
    pickup: pkg.pickupLocation || 'Pune',
    destination: pkg.destination ? `${pkg.name} (${pkg.destination})` : pkg.name,
    vehicle: vehicles[0] || 'Executive Sedan',
    message: lines.join(' | '),
  };
}

export function PackagesPage() {
  usePageSeo(
    'packages',
    'Tour & Travel Packages from Pune | AJ Travels',
    'Explore curated pilgrimage, hill station, and weekend tour packages from Pune including Ashtavinayak Darshan, Shirdi & Shani Shingnapur, and Mahabaleshwar.',
    'https://www.ajtravelspune.com/packages/'
  );

  const [packages, setPackages] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [expandedMap, setExpandedMap] = useState({});
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);
  const [enquiryInitialData, setEnquiryInitialData] = useState(null);

  useEffect(() => {
    let mounted = true;
    packageApi
      .getPublic()
      .then((res) => {
        if (!mounted) return;
        if (res.data?.success !== true || !Array.isArray(res.data.data)) {
          setStatus('error');
          return;
        }
        setPackages(res.data.data);
        setStatus('ready');
      })
      .catch(() => {
        if (mounted) setStatus('error');
      });
    return () => {
      mounted = false;
    };
  }, [attempt]);

  const toggleExpand = (id) => {
    setExpandedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleEnquirePackage = (pkg) => {
    setEnquiryInitialData(buildPackageEnquiryPayload(pkg));
    setIsEnquiryOpen(true);
  };

  return (
    <div className="packages-page-wrapper">
      <Header
        onOpenEnquiry={() => {
          setEnquiryInitialData(null);
          setIsEnquiryOpen(true);
        }}
        isDark={false}
      />

      {/* Hero Section */}
      <section className="internal-hero-section">
        <div className="container">
          <div className="breadcrumbs-nav">
            <Link to="/">Home</Link>
            <span className="bc-sep">/</span>
            <span className="bc-current">Packages</span>
          </div>

          <div className="internal-hero-content">
            <div className="hero-badge-pill">
              <Sparkles size={14} />
              <span>CURATED TOUR PACKAGES</span>
            </div>
            <h1 className="internal-hero-title">
              Pilgrimage &amp; Outstation <span className="text-gradient">Tour Packages</span>
            </h1>
            <p className="internal-hero-subtitle">
              Private chauffeur-driven tour packages from Pune with clean AC vehicles, experienced drivers, and transparent custom quotes.
            </p>
          </div>
        </div>
      </section>

      {/* Packages Catalogue */}
      <section className="packages-main-section">
        <div className="container">
          {status === 'loading' ? (
            <div className="packages-empty-state" role="status">
              <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 0.65rem', color: '#0284C7' }} />
              <div>Loading packages...</div>
            </div>
          ) : status === 'error' ? (
            <div className="packages-empty-state" role="alert">
              <p>We couldn't load the packages. Please try again.</p>
              <button
                type="button"
                className="pkg-enquire-btn"
                style={{ width: 'auto', marginTop: '1rem' }}
                onClick={() => {
                  setStatus('loading');
                  setAttempt(n => n + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : packages.length === 0 ? (
            <div className="packages-empty-state">
              <p style={{ margin: 0 }}>
                No packages available right now. Please contact our 24/7 travel desk for custom packages.
              </p>
            </div>
          ) : (
            <div className="packages-grid">
              {packages.map((pkg) => {
                const facs = pkg.facilities || {};
                const includedItems = [];
                const extraItems = [];

                Object.entries(FACILITY_LABELS).forEach(([key, label]) => {
                  const f = facs[key];
                  if (!f || f.status === 'NOT_APPLICABLE') return;
                  const text = f.details ? `${label} (${f.details})` : label;
                  if (f.status === 'INCLUDED') includedItems.push(text);
                  if (f.status === 'EXTRA') extraItems.push(f.amount ? `${text}: ${f.amount}` : text);
                });

                (pkg.customFacilities || []).forEach((cf) => {
                  if (!cf?.name) return;
                  const text = cf.details ? `${cf.name} (${cf.details})` : cf.name;
                  if (cf.status === 'EXTRA') extraItems.push(text);
                  else includedItems.push(text);
                });

                const vehiclesText = Array.isArray(pkg.availableVehicles)
                  ? pkg.availableVehicles.join(', ')
                  : pkg.availableVehicles || '';

                const hasExpandableDetails =
                  (Array.isArray(pkg.itinerary) && pkg.itinerary.length > 0) ||
                  Boolean(pkg.additionalConditions);
                const isExpanded = Boolean(expandedMap[pkg.id]);

                const highlightChips = [
                  { icon: Car, label: 'Private AC Cab', show: true },
                  { icon: Utensils, label: facs.food?.status === 'INCLUDED' ? 'Meals Included' : 'Meals Available', show: facs.food?.status && facs.food.status !== 'NOT_APPLICABLE' },
                  { icon: Hotel, label: facs.hotelStay?.status === 'INCLUDED' ? 'Stay Included' : 'Stay Available', show: facs.hotelStay?.status && facs.hotelStay.status !== 'NOT_APPLICABLE' },
                  { icon: Camera, label: 'Sightseeing', show: facs.sightseeing?.status && facs.sightseeing.status !== 'NOT_APPLICABLE' },
                ].filter((h) => h.show);

                return (
                  <article key={pkg.id} className="pkg-card">
                    <div className="pkg-card-media">
                      <img
                        src={resolveMediaUrl(pkg.image || '/assets/pkg-mahabaleshwar.jpg')}
                        alt={pkg.name}
                        loading="lazy"
                        className="pkg-card-img"
                      />
                      <div className="pkg-card-media-overlay" />
                      <span className="pkg-duration-badge">
                        <Clock size={13} />
                        <span>{pkg.duration}</span>
                      </span>
                    </div>

                    <div className="pkg-card-body">
                      <h2 className="pkg-card-title">{pkg.name}</h2>

                      <div className="pkg-meta-list">
                        <div className="pkg-meta-item">
                          <MapPin size={15} className="pkg-meta-icon" />
                          <span>From {pkg.pickupLocation} → {pkg.destination}</span>
                        </div>
                        {vehiclesText && (
                          <div className="pkg-meta-item">
                            <Car size={15} className="pkg-meta-icon" />
                            <span>{vehiclesText}</span>
                          </div>
                        )}
                      </div>

                      {/* Facility Highlight Pills */}
                      <div className="pkg-card-highlights">
                        {highlightChips.map((chip, idx) => {
                          const Icon = chip.icon;
                          return (
                            <span key={idx} className="pkg-card-hl-pill">
                              <Icon size={12} />
                              <span>{chip.label}</span>
                            </span>
                          );
                        })}
                      </div>

                      {pkg.description && (
                        <p className="pkg-card-desc">{pkg.description}</p>
                      )}

                      {/* Places Covered */}
                      {Array.isArray(pkg.placesCovered) && pkg.placesCovered.length > 0 && (
                        <div className="pkg-places-section">
                          <div className="pkg-mini-heading">
                            <Navigation size={13} color="#0284C7" />
                            <span>Places Covered</span>
                          </div>
                          <div className="pkg-places-chips">
                            {pkg.placesCovered.map((place, i) => (
                              <span key={i} className="pkg-place-chip">{place}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Included & Extra Summary (only when configured) */}
                      {(includedItems.length > 0 || extraItems.length > 0 || pkg.kmCovered) && (
                        <div className="pkg-details-box">
                          {pkg.kmCovered && (
                            <div className="pkg-detail-line">
                              <strong>KM Covered:</strong> {pkg.kmCovered}
                              {pkg.extraKmCharge ? ` (Extra: ${pkg.extraKmCharge})` : ''}
                            </div>
                          )}
                          {includedItems.length > 0 && (
                            <div className="pkg-detail-line pkg-inc-line">
                              <CheckCircle2 size={14} color="#16A34A" style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Included:</strong> {includedItems.join(', ')}</span>
                            </div>
                          )}
                          {extraItems.length > 0 && (
                            <div className="pkg-detail-line pkg-exc-line">
                              <AlertCircle size={14} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Extra:</strong> {extraItems.join(', ')}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Expandable Itinerary & Additional Conditions */}
                      {hasExpandableDetails && (
                        <div>
                          <button
                            type="button"
                            onClick={() => toggleExpand(pkg.id)}
                            className="pkg-more-toggle"
                          >
                            <span>{isExpanded ? 'Hide Details' : 'More Details (Itinerary & Terms)'}</span>
                            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </button>

                          {isExpanded && (
                            <div className="pkg-expanded-box">
                              {Array.isArray(pkg.itinerary) && pkg.itinerary.length > 0 && (
                                <div className="pkg-itinerary-list">
                                  {pkg.itinerary.map((dayItem, idx) => (
                                    <div key={idx} className="pkg-itinerary-row">
                                      <span className="pkg-day-tag">Day {dayItem.day || idx + 1}</span>
                                      <div>
                                        {dayItem.title && <div className="pkg-day-title">{dayItem.title}</div>}
                                        {dayItem.description && <div className="pkg-day-desc">{dayItem.description}</div>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {pkg.additionalConditions && (
                                <div className="pkg-conditions-note">
                                  <strong>Conditions:</strong> {pkg.additionalConditions}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Card Footer: Price + Single Enquire Now CTA */}
                      <div className="pkg-card-footer">
                        <div className="pkg-price-block">
                          <div>
                            <span className="pkg-price-label">
                              {pkg.priceOnRequest
                                ? 'Package Fare'
                                : pkg.pricingType === 'STARTING_FROM'
                                  ? 'Starting From'
                                  : 'Fixed Package Price'}
                            </span>
                            {!pkg.priceOnRequest && (
                              <span className="pkg-per-vehicle-tag">Per Vehicle</span>
                            )}
                          </div>
                          {pkg.priceOnRequest ? (
                            <span className="pkg-price-badge-request">Price on Request</span>
                          ) : (
                            <span className="pkg-price-value">
                              ₹{Number(pkg.packagePrice || 0).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                        <p className="pkg-price-disclaimer">
                          Final fare depends on vehicle selection, travel dates and package inclusions.
                        </p>

                        <button
                          type="button"
                          onClick={() => handleEnquirePackage(pkg)}
                          className="pkg-enquire-btn"
                        >
                          <Send size={15} />
                          <span>Enquire Now</span>
                          <ArrowRight size={14} className="pkg-btn-arrow" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Footer />
      <MobileStickyBar onOpenEnquiry={() => setIsEnquiryOpen(true)} />
      <EnquiryModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
        initialData={enquiryInitialData}
      />

      <style>{`
        .packages-page-wrapper {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background-color: #F8FAFC;
        }

        .packages-page-wrapper .internal-hero-section {
          background: linear-gradient(135deg, #0F172A 0%, #1E293B 60%, #0C4A6E 100%);
          color: #FFFFFF;
          padding: 6.5rem 0 3.25rem;
          position: relative;
          overflow: hidden;
        }

        .packages-page-wrapper .breadcrumbs-nav {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.82rem;
          color: #94A3B8;
          margin-bottom: 1rem;
        }

        .packages-page-wrapper .breadcrumbs-nav a {
          color: #CBD5E1;
          text-decoration: none;
        }

        .packages-page-wrapper .bc-current {
          color: #38BDF8;
          font-weight: 600;
        }

        .packages-page-wrapper .internal-hero-content {
          max-width: 720px;
        }

        .packages-page-wrapper .hero-badge-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.38rem 0.85rem;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #38BDF8;
          font-size: 0.74rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          margin-bottom: 0.9rem;
        }

        .packages-page-wrapper .internal-hero-title {
          margin: 0 0 0.75rem;
          font-size: clamp(1.75rem, 4vw, 2.65rem);
          font-weight: 800;
          line-height: 1.18;
          color: #FFFFFF;
        }

        .packages-page-wrapper .text-gradient {
          background: linear-gradient(90deg, #38BDF8 0%, #60A5FA 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .packages-page-wrapper .internal-hero-subtitle {
          margin: 0;
          font-size: clamp(0.95rem, 2vw, 1.08rem);
          color: #CBD5E1;
          line-height: 1.6;
        }

        .packages-main-section {
          padding: 3rem 0 5.5rem;
          flex: 1;
        }

        .packages-empty-state {
          text-align: center;
          padding: 3.25rem 1.5rem;
          background-color: #FFFFFF;
          border-radius: 16px;
          border: 1px solid #E2E8F0;
          color: #475569;
          font-size: 0.95rem;
        }

        .packages-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.75rem;
          align-items: stretch;
        }

        .pkg-card {
          background-color: #FFFFFF;
          border-radius: 18px;
          border: 1px solid #E2E8F0;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          box-shadow: 0 6px 22px rgba(15, 23, 42, 0.05);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }

        .pkg-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.1);
          border-color: #BAE6FD;
        }

        .pkg-card-media {
          position: relative;
          height: 220px;
          background-color: #E2E8F0;
          overflow: hidden;
        }

        .pkg-card-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.45s ease;
        }

        .pkg-card:hover .pkg-card-img {
          transform: scale(1.04);
        }

        .pkg-card-media-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(15, 23, 42, 0) 45%, rgba(15, 23, 42, 0.55) 100%);
          pointer-events: none;
        }

        .pkg-duration-badge {
          position: absolute;
          bottom: 0.85rem;
          left: 0.9rem;
          padding: 0.35rem 0.78rem;
          border-radius: 999px;
          font-size: 0.78rem;
          font-weight: 700;
          background-color: rgba(15, 23, 42, 0.88);
          color: #FFFFFF;
          display: inline-flex;
          align-items: center;
          gap: 0.38rem;
          border: 1px solid rgba(255, 255, 255, 0.16);
        }

        .pkg-card-body {
          padding: 1.3rem 1.35rem 1.35rem;
          display: flex;
          flex-direction: column;
          gap: 0.7rem;
          flex: 1;
        }

        .pkg-card-title {
          margin: 0;
          font-size: 1.22rem;
          font-weight: 800;
          color: #0F172A;
          line-height: 1.3;
        }

        .pkg-meta-list {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }

        .pkg-meta-item {
          display: flex;
          align-items: flex-start;
          gap: 0.45rem;
          font-size: 0.86rem;
          color: #334155;
          line-height: 1.4;
          font-weight: 500;
        }

        .pkg-meta-icon {
          color: #0284C7;
          flex-shrink: 0;
          margin-top: 2px;
        }

        .pkg-card-highlights {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
        }

        .pkg-card-hl-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.24rem 0.55rem;
          border-radius: 6px;
          background-color: #F0F9FF;
          border: 1px solid #BAE6FD;
          color: #0369A1;
          font-size: 0.74rem;
          font-weight: 700;
        }

        .pkg-card-desc {
          margin: 0;
          font-size: 0.89rem;
          color: #475569;
          line-height: 1.55;
        }

        .pkg-places-section {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }

        .pkg-mini-heading {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.76rem;
          font-weight: 700;
          color: #0F172A;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .pkg-places-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
        }

        .pkg-place-chip {
          padding: 0.2rem 0.55rem;
          border-radius: 999px;
          background-color: #F8FAFC;
          border: 1px solid #E2E8F0;
          color: #334155;
          font-size: 0.75rem;
          font-weight: 600;
        }

        .pkg-details-box {
          background-color: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 10px;
          padding: 0.65rem 0.75rem;
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          font-size: 0.8rem;
          color: #475569;
          line-height: 1.45;
        }

        .pkg-detail-line {
          display: flex;
          align-items: flex-start;
          gap: 0.35rem;
        }

        .pkg-more-toggle {
          width: 100%;
          padding: 0.45rem 0.7rem;
          border-radius: 8px;
          border: 1px solid #E2E8F0;
          background-color: #F8FAFC;
          color: #0369A1;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .pkg-expanded-box {
          margin-top: 0.5rem;
          padding: 0.7rem;
          background-color: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
        }

        .pkg-itinerary-list {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .pkg-itinerary-row {
          display: flex;
          gap: 0.55rem;
          align-items: flex-start;
          font-size: 0.8rem;
        }

        .pkg-day-tag {
          flex-shrink: 0;
          padding: 0.18rem 0.48rem;
          border-radius: 6px;
          background-color: #E0F2FE;
          color: #0369A1;
          font-weight: 800;
          font-size: 0.72rem;
        }

        .pkg-day-title {
          font-weight: 700;
          color: #0F172A;
        }

        .pkg-day-desc {
          color: #475569;
          line-height: 1.45;
        }

        .pkg-conditions-note {
          font-size: 0.78rem;
          color: #475569;
          border-top: 1px solid #E2E8F0;
          padding-top: 0.45rem;
        }

        .pkg-card-footer {
          margin-top: auto;
          padding-top: 0.95rem;
          border-top: 1px solid #F1F5F9;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .pkg-price-block {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .pkg-price-label {
          font-size: 0.72rem;
          font-weight: 700;
          color: #64748B;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          display: block;
        }

        .pkg-per-vehicle-tag {
          font-size: 0.72rem;
          font-weight: 600;
          color: #0369A1;
          display: block;
        }

        .pkg-price-disclaimer {
          margin: 0;
          font-size: 0.74rem;
          color: #64748B;
          line-height: 1.4;
        }

        .pkg-price-badge-request {
          display: inline-block;
          padding: 0.25rem 0.65rem;
          border-radius: 6px;
          background-color: #E0F2FE;
          color: #0369A1;
          font-size: 0.84rem;
          font-weight: 700;
          border: 1px solid #BAE6FD;
          white-space: nowrap;
        }

        .pkg-price-value {
          font-size: 1.18rem;
          font-weight: 800;
          color: #0369A1;
        }

        .pkg-enquire-btn {
          width: 100%;
          min-height: 44px;
          padding: 0.65rem 1.2rem;
          border-radius: 10px;
          border: none;
          background: linear-gradient(135deg, #0099FF 0%, #0284C7 100%);
          color: #FFFFFF;
          box-shadow: 0 4px 12px rgba(2, 132, 199, 0.28);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          font-size: 0.92rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .pkg-enquire-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 16px rgba(2, 132, 199, 0.36);
        }

        .pkg-btn-arrow {
          transition: transform 0.2s ease;
        }

        .pkg-enquire-btn:hover .pkg-btn-arrow {
          transform: translateX(3px);
        }

        @media (max-width: 1024px) {
          .packages-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 640px) {
          .packages-main-section {
            padding: 2rem 0 6.5rem;
          }
          .packages-grid {
            grid-template-columns: 1fr;
            gap: 1.25rem;
          }
          .pkg-card-media {
            height: 200px;
          }
          .pkg-card-body {
            padding: 1.15rem;
          }
        }
      `}</style>
    </div>
  );
}
