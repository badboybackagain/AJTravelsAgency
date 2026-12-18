import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { PackageCard } from '../components/PackageCard';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { EnquiryModal } from '../components/EnquiryModal';
import { MobileStickyBar } from '../components/MobileStickyBar';
import { usePageSeo } from '../hooks/usePageSeo';
import { packageApi } from '../services/api';

export function PackagesPage() {
  usePageSeo(
    'packages',
    'Tour & Travel Packages from Pune | AJ Travels',
    'Explore curated pilgrimage, hill station, and weekend tour packages from Pune with vehicle options, pricing and trip details.',
    'https://www.ajtravelspune.com/packages/'
  );

  const [packages, setPackages] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);

  useEffect(() => {
    let mounted = true;
    let loading = false;
    const load = async (background = false) => {
      if (loading) return;
      loading = true;
      try {
        const { data } = await packageApi.getPublic();
        if (!mounted) return;
        if (!data?.success || !Array.isArray(data.data)) throw new Error('Invalid package response');
        setPackages(data.data);
        setStatus('ready');
      } catch {
        // Keep the last successful list during a temporary refresh failure.
        if (mounted && !background) setStatus('error');
      } finally {
        loading = false;
      }
    };
    const refresh = () => load(true);
    load();
    window.addEventListener('focus', refresh);
    return () => {
      mounted = false;
      window.removeEventListener('focus', refresh);
    };
  }, [attempt]);

  const openEnquiry = (pkg = null) => {
    setSelectedPackage(pkg);
    setIsEnquiryOpen(true);
  };

  return (
    <div className="packages-page-wrapper">
      <Header onOpenEnquiry={() => openEnquiry()} isDark={false} />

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
              Private chauffeur-driven tour packages from Pune with clean vehicles, experienced drivers, and transparent custom quotes.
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
              {packages.map(pkg => (
                <PackageCard key={pkg.id} pkg={pkg} onEnquire={openEnquiry} />
              ))}
              <p className="pkg-fare-note">Prices are per vehicle. Final fare depends on vehicle selection, travel dates and package inclusions.</p>
            </div>
          )}
        </div>
      </section>

      <Footer />
      <MobileStickyBar onOpenEnquiry={() => openEnquiry()} />
      {isEnquiryOpen && (
        <EnquiryModal
          isOpen
          onClose={() => setIsEnquiryOpen(false)}
          selectedPackage={selectedPackage}
        />
      )}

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
          padding: 2rem 0 4rem;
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
          column-gap: 1.25rem;
        }

        .pkg-fare-note { grid-column: 1 / -1; margin: 0; font-size: .84rem; color: #475569; }

        .pkg-card {
          overflow-wrap: anywhere;
          min-width: 0;
          margin-bottom: 1.25rem;
          --card-pad: 1rem;
          color: #475569;
          font-size: .875rem;
          line-height: 1.45;
          background-color: #FFFFFF;
          border-radius: 18px;
          border: 1px solid #E2E8F0;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          box-shadow: 0 6px 22px rgba(15, 23, 42, 0.05);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }

        /* Share the content, fare details and action tracks across each row. */
        @supports (grid-template-rows: subgrid) {
          .pkg-card {
            display: grid;
            grid-row: span 3;
            grid-template-rows: subgrid;
            grid-template-columns: minmax(0, 1fr);
          }
        }

        .pkg-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.1);
          border-color: #BAE6FD;
        }

        .pkg-card-media {
          position: relative;
          height: 180px;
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
          max-width: calc(100% - 1.8rem);
          left: 0.9rem;
          padding: 0.25rem 0.6rem;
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

        .pkg-card-body, .pkg-card-details {
          display: grid;
          align-content: start;
          gap: .4rem;
          padding: var(--card-pad);
        }
        .pkg-card-details {
          margin: 0 var(--card-pad);
          padding: .6rem 0;
          border-top: 1px solid #E2E8F0;
        }
        .pkg-card-details:empty { border: 0; padding: 0; }
        .pkg-card p { margin: 0; font: inherit; white-space: pre-line; }
        .pkg-card .pkg-conditions { font-size: .82rem; }
        .pkg-card-title {
          margin: 0;
          font-size: 1.1rem;
          font-weight: 800;
          color: #0F172A;
          line-height: 1.3;
        }

        .pkg-meta-item {
          display: flex;
          align-items: flex-start;
          gap: .4rem;
          color: #334155;
          font-weight: 500;
        }
        .pkg-meta-item svg { flex: none; margin-top: .15rem; color: #0284C7; }
        .pkg-card-footer {
          display: grid;
          gap: .35rem;
          margin: auto var(--card-pad) 0;
          padding: .6rem 0 var(--card-pad);
          border-top: 1px solid #E2E8F0;
        }
        .pkg-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: .25rem .6rem;
          flex-wrap: wrap;
          color: #334155;
          font-variant-numeric: tabular-nums;
        }
        .pkg-row > span { flex: 1 1 8rem; }
        .pkg-total { font-weight: 700; color: #0F172A; }
        .pkg-price-value { font-size: 1.15rem; font-weight: 800; color: #0369A1; }
        .pkg-card-footer .pkg-enquire-btn { margin-top: .3rem; }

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

        @media (min-width: 1500px) {
          .packages-main-section > .container { max-width: 1520px; }
          .packages-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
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
            grid-template-columns: minmax(0, 1fr);
          }
          .pkg-card-media {
            height: 165px;
          }
          .pkg-card {
            --card-pad: .875rem;
          }
        }
      `}</style>
    </div>
  );
}
