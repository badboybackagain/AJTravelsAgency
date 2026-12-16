import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Clock,
  MapPin,
  Car,
  Send,
  Loader2,
  Phone,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Utensils,
  Hotel,
  Camera,
  Fuel,
  ArrowLeft,
  Navigation,
  Sparkles,
} from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { EnquiryModal } from '../components/EnquiryModal';
import { MobileStickyBar } from '../components/MobileStickyBar';
import { usePageSeo } from '../hooks/usePageSeo';
import { packageApi } from '../services/api';
import { resolveMediaUrl } from '../utils/mediaUtils';
import { businessConfig } from '../config/business.config';
import { getWhatsAppLink } from '../utils/whatsapp';

function getPackageImage(pkg) {
  return resolveMediaUrl(pkg?.image || '/assets/pkg-mahabaleshwar.jpg');
}

const FACILITY_LABELS = {
  food: 'Food / Meals',
  hotelStay: 'Hotel Stay',
  sightseeing: 'Sightseeing',
  fuel: 'Fuel',
  toll: 'Toll Charges',
  parking: 'Parking Charges',
  driverFood: 'Driver Food',
};

export function buildPackageEnquiryPayload(pkg) {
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

export function PackageDetailPage() {
  const { slug } = useParams();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setNotFound(false);
    packageApi
      .getBySlug(slug)
      .then((res) => {
        if (mounted) {
          if (res.data?.data) setPkg(res.data.data);
          else setNotFound(true);
        }
      })
      .catch(() => {
        if (mounted) setNotFound(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [slug]);

  usePageSeo(
    pkg ? `package_${pkg.slug}` : 'package_not_found',
    pkg ? `${pkg.name} Package | AJ Travels Pune` : 'Package Not Found | AJ Travels',
    pkg ? (pkg.description || `${pkg.name} tour package from ${pkg.pickupLocation}.`) : 'Tour packages from AJ Travels Pune.',
    pkg ? `https://www.ajtravelspune.com/packages/${pkg.slug}/` : undefined
  );

  // Structured data (TouristTrip + BreadcrumbList)
  useEffect(() => {
    if (!pkg) return;
    const schemaId = 'package-detail-schema';
    let script = document.getElementById(schemaId);
    if (!script) {
      script = document.createElement('script');
      script.id = schemaId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TouristTrip',
          name: pkg.name,
          description: pkg.description || `${pkg.name} tour package from ${pkg.pickupLocation}`,
          image: getPackageImage(pkg),
          provider: {
            '@type': 'TravelAgency',
            name: 'AJ Travels Pune',
            url: 'https://www.ajtravelspune.com/',
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.ajtravelspune.com/' },
            { '@type': 'ListItem', position: 2, name: 'Packages', item: 'https://www.ajtravelspune.com/packages/' },
            { '@type': 'ListItem', position: 3, name: pkg.name, item: `https://www.ajtravelspune.com/packages/${pkg.slug}/` },
          ],
        },
      ],
    });
    return () => {
      const el = document.getElementById(schemaId);
      if (el) el.remove();
    };
  }, [pkg]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F8FAFC' }}>
        <Header isDark={false} />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4rem 1rem', color: '#64748B' }}>
          <Loader2 size={28} className="animate-spin" style={{ marginRight: '0.6rem', color: '#0284C7' }} />
          <span>Loading package details...</span>
        </div>
        <Footer />
      </div>
    );
  }

  if (notFound || !pkg) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F8FAFC' }}>
        <Header isDark={false} />
        <div className="container" style={{ flex: 1, padding: '7rem 1rem 4rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0F172A', marginBottom: '0.6rem' }}>
            Package Not Found
          </h1>
          <p style={{ color: '#64748B', marginBottom: '1.5rem' }}>
            The requested package is unavailable or has been unpublished.
          </p>
          <Link
            to="/packages"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.7rem 1.25rem',
              borderRadius: '10px',
              backgroundColor: '#0284C7',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontWeight: 700,
            }}
          >
            <ArrowLeft size={16} />
            <span>View All Packages</span>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const facs = pkg.facilities || {};
  const includedItems = [];
  const extraItems = [];

  Object.entries(FACILITY_LABELS).forEach(([key, label]) => {
    const f = facs[key];
    if (!f || f.status === 'NOT_APPLICABLE') return;
    const text = f.details ? `${label} — ${f.details}` : label;
    if (f.status === 'INCLUDED') includedItems.push(text);
    if (f.status === 'EXTRA') extraItems.push(f.amount ? `${text} (${f.amount})` : text);
  });

  (pkg.customFacilities || []).forEach((cf) => {
    if (!cf?.name) return;
    const text = cf.details ? `${cf.name} — ${cf.details}` : cf.name;
    if (cf.status === 'EXTRA') extraItems.push(text);
    else includedItems.push(text);
  });

  const highlights = [
    { icon: Car, label: 'Private AC Cab', show: true },
    { icon: Utensils, label: facs.food?.status === 'INCLUDED' ? 'Meals Included' : 'Meals Available', show: facs.food?.status && facs.food.status !== 'NOT_APPLICABLE' },
    { icon: Hotel, label: facs.hotelStay?.status === 'INCLUDED' ? 'Hotel Stay Included' : 'Hotel Stay Available', show: facs.hotelStay?.status && facs.hotelStay.status !== 'NOT_APPLICABLE' },
    { icon: Camera, label: facs.sightseeing?.status === 'INCLUDED' ? 'Sightseeing Included' : 'Sightseeing', show: facs.sightseeing?.status && facs.sightseeing.status !== 'NOT_APPLICABLE' },
    { icon: Fuel, label: 'Fuel Included', show: facs.fuel?.status === 'INCLUDED' },
  ].filter((h) => h.show);

  const waLink = getWhatsAppLink({
    from: pkg.pickupLocation || 'Pune',
    to: pkg.destination || pkg.name,
    tripType: `Tour Package: ${pkg.name} (${pkg.duration})`,
  });

  return (
    <div className="pkg-detail-wrapper">
      <Header onOpenEnquiry={() => setIsEnquiryOpen(true)} isDark={false} />

      {/* Hero Section */}
      <section className="pkg-detail-hero">
        <div className="container">
          <div className="pkg-breadcrumbs">
            <Link to="/">Home</Link>
            <span>/</span>
            <Link to="/packages">Packages</Link>
            <span>/</span>
            <span className="active">{pkg.name}</span>
          </div>

          <div className="pkg-hero-grid">
            <div className="pkg-hero-info">
              <div className="pkg-hero-pill">
                <Sparkles size={14} />
                <span>{pkg.duration}</span>
              </div>
              <h1 className="pkg-hero-title">{pkg.name}</h1>
              <div className="pkg-hero-route">
                <MapPin size={17} color="#38BDF8" />
                <span>{pkg.pickupLocation} → {pkg.destination}</span>
              </div>
              {pkg.description && <p className="pkg-hero-desc">{pkg.description}</p>}

              <div className="pkg-hero-cta-row">
                <button type="button" onClick={() => setIsEnquiryOpen(true)} className="pkg-btn-primary">
                  <Send size={16} />
                  <span>Enquire Now</span>
                </button>
                <a href={`tel:${businessConfig.phone}`} className="pkg-btn-outline">
                  <Phone size={16} />
                  <span>Call Now</span>
                </a>
                <a href={waLink} target="_blank" rel="noopener noreferrer" className="pkg-btn-whatsapp">
                  <MessageSquare size={16} />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="pkg-hero-image-box">
              <img src={getPackageImage(pkg)} alt={pkg.name} />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="pkg-detail-body">
        <div className="container pkg-detail-layout">
          <div className="pkg-main-col">
            {/* Package Overview */}
            {pkg.description && (
              <div className="pkg-section-card">
                <h2>Package Overview</h2>
                <p style={{ margin: 0, color: '#475569', lineHeight: 1.65, fontSize: '0.95rem' }}>
                  {pkg.description}
                </p>
              </div>
            )}

            {/* Highlights */}
            {highlights.length > 0 && (
              <div className="pkg-section-card">
                <h2>Package Highlights</h2>
                <div className="pkg-highlights-grid">
                  {highlights.map((h, i) => {
                    const Icon = h.icon;
                    return (
                      <div key={i} className="pkg-highlight-chip">
                        <Icon size={17} color="#0284C7" />
                        <span>{h.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Places Covered */}
            {pkg.placesCovered && pkg.placesCovered.length > 0 && (
              <div className="pkg-section-card">
                <h2>Places Covered</h2>
                <div className="pkg-places-wrap">
                  {pkg.placesCovered.map((place, i) => (
                    <span key={i} className="pkg-place-tag">
                      <Navigation size={13} />
                      <span>{place}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Available Vehicles */}
            {Array.isArray(pkg.availableVehicles) && pkg.availableVehicles.length > 0 && (
              <div className="pkg-section-card">
                <h2>Available Vehicles</h2>
                <div className="pkg-places-wrap">
                  {pkg.availableVehicles.map((veh, i) => (
                    <span key={i} className="pkg-place-tag">
                      <Car size={14} color="#0284C7" />
                      <span>{veh}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Day-wise Itinerary */}
            {pkg.itinerary && pkg.itinerary.length > 0 && (
              <div className="pkg-section-card">
                <h2>Day-Wise Itinerary</h2>
                <div className="pkg-itinerary-list">
                  {pkg.itinerary.map((item, i) => (
                    <div key={i} className="pkg-itinerary-item">
                      <div className="pkg-day-badge">Day {item.day || i + 1}</div>
                      <div>
                        {item.title && <h3>{item.title}</h3>}
                        {item.description && <p>{item.description}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Food & Hotel Details */}
            {(facs.food?.details || facs.hotelStay?.details) && (
              <div className="pkg-section-card">
                <h2>Food &amp; Accommodation Details</h2>
                <div className="pkg-details-stack">
                  {facs.food?.status !== 'NOT_APPLICABLE' && facs.food?.details && (
                    <div className="pkg-detail-row">
                      <Utensils size={17} color="#0284C7" />
                      <div>
                        <strong>Food / Meals ({facs.food.status === 'INCLUDED' ? 'Included' : 'Extra Charges'}):</strong>{' '}
                        {facs.food.details}
                      </div>
                    </div>
                  )}
                  {facs.hotelStay?.status !== 'NOT_APPLICABLE' && facs.hotelStay?.details && (
                    <div className="pkg-detail-row">
                      <Hotel size={17} color="#0284C7" />
                      <div>
                        <strong>Hotel Stay ({facs.hotelStay.status === 'INCLUDED' ? 'Included' : 'Extra Charges'}):</strong>{' '}
                        {facs.hotelStay.details}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* What's Included & What's Extra */}
            {(includedItems.length > 0 || extraItems.length > 0) && (
              <div className="pkg-inc-exc-grid">
                {includedItems.length > 0 && (
                  <div className="pkg-section-card">
                    <h2 style={{ color: '#15803D' }}>What&apos;s Included</h2>
                    <ul className="pkg-check-list">
                      {includedItems.map((item, i) => (
                        <li key={i}>
                          <CheckCircle2 size={16} color="#16A34A" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {extraItems.length > 0 && (
                  <div className="pkg-section-card">
                    <h2 style={{ color: '#B45309' }}>What&apos;s Extra</h2>
                    <ul className="pkg-check-list">
                      {extraItems.map((item, i) => (
                        <li key={i}>
                          <AlertCircle size={16} color="#D97706" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Additional Conditions */}
            {pkg.additionalConditions && (
              <div className="pkg-section-card">
                <h2>Additional Conditions</h2>
                <p style={{ margin: 0, color: '#475569', lineHeight: 1.6, fontSize: '0.92rem' }}>
                  {pkg.additionalConditions}
                </p>
              </div>
            )}
          </div>

          {/* Right Summary Sidebar */}
          <aside className="pkg-sidebar-col">
            <div className="pkg-summary-card">
              <div className="pkg-summary-price-label">Package Pricing</div>
              <div className="pkg-summary-price">
                {pkg.priceOnRequest
                  ? 'Price on Request'
                  : `${pkg.pricingType === 'STARTING_FROM' ? 'Starting from ' : ''}₹${Number(pkg.packagePrice || 0).toLocaleString('en-IN')}`}
              </div>

              <div className="pkg-summary-rows">
                <div>
                  <span>Duration</span>
                  <strong>{pkg.duration}</strong>
                </div>
                <div>
                  <span>Pickup City</span>
                  <strong>{pkg.pickupLocation}</strong>
                </div>
                {pkg.kmCovered && (
                  <div>
                    <span>KM Covered</span>
                    <strong>{pkg.kmCovered}</strong>
                  </div>
                )}
                {pkg.extraKmCharge && (
                  <div>
                    <span>Extra KM Rate</span>
                    <strong>{pkg.extraKmCharge}</strong>
                  </div>
                )}
                {Array.isArray(pkg.availableVehicles) && pkg.availableVehicles.length > 0 && (
                  <div className="pkg-summary-vehicles">
                    <span>Available Vehicles</span>
                    <strong>{pkg.availableVehicles.join(', ')}</strong>
                  </div>
                )}
              </div>

              <button type="button" onClick={() => setIsEnquiryOpen(true)} className="pkg-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                <Send size={16} />
                <span>Enquire Now</span>
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.6rem' }}>
                <a href={`tel:${businessConfig.phone}`} className="pkg-btn-outline-dark">
                  <Phone size={15} />
                  <span>Call</span>
                </a>
                <a href={waLink} target="_blank" rel="noopener noreferrer" className="pkg-btn-whatsapp" style={{ justifyContent: 'center' }}>
                  <MessageSquare size={15} />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <Footer />
      <MobileStickyBar onOpenEnquiry={() => setIsEnquiryOpen(true)} />
      <EnquiryModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
        initialData={buildPackageEnquiryPayload(pkg)}
      />

      <style>{`
        .pkg-detail-wrapper {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background-color: #F8FAFC;
        }
        .pkg-detail-hero {
          background: linear-gradient(135deg, #0F172A 0%, #1E293B 60%, #0C4A6E 100%);
          color: #FFFFFF;
          padding: 6.25rem 0 3rem;
        }
        .pkg-breadcrumbs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          font-size: 0.82rem;
          color: #94A3B8;
          margin-bottom: 1.25rem;
        }
        .pkg-breadcrumbs a {
          color: #CBD5E1;
          text-decoration: none;
        }
        .pkg-breadcrumbs .active {
          color: #38BDF8;
          font-weight: 600;
        }
        .pkg-hero-grid {
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          gap: 2rem;
          align-items: center;
        }
        .pkg-hero-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.35rem 0.85rem;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.16);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #38BDF8;
          font-size: 0.78rem;
          font-weight: 700;
          margin-bottom: 0.8rem;
        }
        .pkg-hero-title {
          margin: 0 0 0.65rem;
          font-size: clamp(1.75rem, 3.8vw, 2.5rem);
          font-weight: 800;
          color: #FFFFFF;
          line-height: 1.2;
        }
        .pkg-hero-route {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.98rem;
          color: #E2E8F0;
          font-weight: 600;
          margin-bottom: 0.85rem;
        }
        .pkg-hero-desc {
          margin: 0 0 1.4rem;
          color: #CBD5E1;
          line-height: 1.6;
          font-size: 0.98rem;
        }
        .pkg-hero-cta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.65rem;
        }
        .pkg-btn-primary {
          min-height: 44px;
          padding: 0.65rem 1.25rem;
          border-radius: 10px;
          border: none;
          background: linear-gradient(135deg, #0099FF 0%, #0284C7 100%);
          color: #FFFFFF;
          font-weight: 700;
          font-size: 0.92rem;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          cursor: pointer;
        }
        .pkg-btn-outline {
          min-height: 44px;
          padding: 0.65rem 1.15rem;
          border-radius: 10px;
          border: 1px solid rgba(255,255,255,0.3);
          color: #FFFFFF;
          text-decoration: none;
          font-weight: 700;
          font-size: 0.9rem;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
        }
        .pkg-btn-outline-dark {
          min-height: 42px;
          padding: 0.55rem 0.9rem;
          border-radius: 10px;
          border: 1px solid #CBD5E1;
          color: #0F172A;
          text-decoration: none;
          font-weight: 700;
          font-size: 0.88rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
        }
        .pkg-btn-whatsapp {
          min-height: 44px;
          padding: 0.65rem 1.15rem;
          border-radius: 10px;
          background-color: #16A34A;
          color: #FFFFFF;
          text-decoration: none;
          font-weight: 700;
          font-size: 0.9rem;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
        }
        .pkg-hero-image-box {
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid rgba(255,255,255,0.18);
          box-shadow: 0 18px 40px rgba(0,0,0,0.3);
          height: 290px;
        }
        .pkg-hero-image-box img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .pkg-detail-body {
          padding: 2.5rem 0 4rem;
          flex: 1;
        }
        .pkg-detail-layout {
          display: grid;
          grid-template-columns: 1fr 340px;
          gap: 1.75rem;
          align-items: start;
        }
        .pkg-main-col {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .pkg-section-card {
          background-color: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 14px;
          padding: 1.25rem;
        }
        .pkg-section-card h2 {
          margin: 0 0 0.85rem;
          font-size: 1.12rem;
          font-weight: 800;
          color: #0F172A;
        }
        .pkg-highlights-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 0.6rem;
        }
        .pkg-highlight-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.45rem 0.8rem;
          border-radius: 10px;
          background-color: #F0F9FF;
          border: 1px solid #BAE6FD;
          color: #0369A1;
          font-size: 0.85rem;
          font-weight: 600;
        }
        .pkg-places-wrap {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .pkg-place-tag {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.35rem 0.75rem;
          border-radius: 999px;
          background-color: #F8FAFC;
          border: 1px solid #CBD5E1;
          color: #334155;
          font-size: 0.84rem;
          font-weight: 600;
        }
        .pkg-itinerary-list {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .pkg-itinerary-item {
          display: flex;
          gap: 0.85rem;
          align-items: flex-start;
          padding-bottom: 0.85rem;
          border-bottom: 1px solid #F1F5F9;
        }
        .pkg-itinerary-item:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }
        .pkg-day-badge {
          flex-shrink: 0;
          padding: 0.3rem 0.65rem;
          border-radius: 8px;
          background-color: #E0F2FE;
          color: #0369A1;
          font-size: 0.78rem;
          font-weight: 800;
        }
        .pkg-itinerary-item h3 {
          margin: 0 0 0.25rem;
          font-size: 0.96rem;
          font-weight: 700;
          color: #0F172A;
        }
        .pkg-itinerary-item p {
          margin: 0;
          font-size: 0.88rem;
          color: #475569;
          line-height: 1.5;
        }
        .pkg-details-stack {
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
        }
        .pkg-detail-row {
          display: flex;
          align-items: flex-start;
          gap: 0.55rem;
          font-size: 0.9rem;
          color: #334155;
        }
        .pkg-inc-exc-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 1.25rem;
        }
        .pkg-check-list {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
        }
        .pkg-check-list li {
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
          font-size: 0.88rem;
          color: #334155;
          line-height: 1.45;
        }
        .pkg-summary-card {
          background-color: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          padding: 1.35rem;
          position: sticky;
          top: 5.5rem;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
        }
        .pkg-summary-price-label {
          font-size: 0.74rem;
          font-weight: 700;
          color: #64748B;
          text-transform: uppercase;
        }
        .pkg-summary-price {
          font-size: 1.35rem;
          font-weight: 800;
          color: #0369A1;
          margin: 0.25rem 0 1rem;
        }
        .pkg-summary-rows {
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
          margin-bottom: 1.15rem;
          padding-top: 0.85rem;
          border-top: 1px solid #F1F5F9;
          font-size: 0.86rem;
        }
        .pkg-summary-rows > div {
          display: flex;
          justify-content: space-between;
          gap: 0.75rem;
          color: #475569;
        }
        .pkg-summary-rows strong {
          color: #0F172A;
          text-align: right;
        }
        .pkg-summary-vehicles {
          flex-direction: column;
          gap: 0.2rem !important;
        }
        .pkg-summary-vehicles strong {
          text-align: left;
        }
        @media (max-width: 900px) {
          .pkg-hero-grid,
          .pkg-detail-layout {
            grid-template-columns: 1fr;
          }
          .pkg-hero-image-box {
            height: 220px;
          }
          .pkg-summary-card {
            position: static;
          }
        }
      `}</style>
    </div>
  );
}
