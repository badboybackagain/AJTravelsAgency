import React from 'react';
import { Star, ShieldCheck, MapPin, ExternalLink, CheckCircle2 } from 'lucide-react';
import { googleRatingSummary, verifiedCustomerReviews } from '../data/reviewsData';

export function CustomerReviewsSection({ compact = false, routeLabel = 'Pune & Mumbai Routes' }) {
  return (
    <section
      id="customer-reviews"
      aria-label="Verified Google Rating & Customer Trust"
      className={`aj-reviews-section ${compact ? 'aj-reviews-compact' : ''}`}
    >
      <div className="container">
        <div className="aj-reviews-card">
          <div className="aj-reviews-top">
            <div className="aj-reviews-summary">
              <div className="aj-reviews-badge">
                <ShieldCheck size={14} />
                <span>VERIFIED GOOGLE BUSINESS PROFILE</span>
              </div>
              <h2 className="aj-reviews-heading">
                Trusted by Travellers Across <span className="text-gradient">{routeLabel}</span>
              </h2>
              <p className="aj-reviews-subtext">
                Rated <strong>{googleRatingSummary.rating}★ on Google</strong> across{' '}
                <strong>{googleRatingSummary.reviewCount} verified customer reviews</strong> for punctual airport drops, clean AC cabs, and transparent highway fares.
              </p>
            </div>

            <div className="aj-reviews-score-box">
              <div className="aj-score-row">
                <span className="aj-score-number">{googleRatingSummary.rating}</span>
                <div>
                  <div className="aj-stars-row" role="img" aria-label="4.9 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star key={idx} size={17} fill="#F59E0B" color="#F59E0B" aria-hidden="true" />
                    ))}
                  </div>
                  <span className="aj-review-count-label">
                    Based on {googleRatingSummary.reviewCount} Google Reviews
                  </span>
                </div>
              </div>

              <div className="aj-score-actions">
                <a
                  href={googleRatingSummary.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aj-btn-google-reviews"
                >
                  <span>Read Reviews on Google Maps</span>
                  <ExternalLink size={15} />
                </a>
                <a
                  href={googleRatingSummary.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aj-hub-location-link"
                >
                  <MapPin size={14} />
                  <span>Kasarwadi, PCMC Dispatch Hub</span>
                </a>
              </div>
            </div>
          </div>

          {verifiedCustomerReviews.length > 0 ? (
            <div className="aj-reviews-grid">
              {verifiedCustomerReviews.slice(0, 6).map((rev) => (
                <article key={rev.id} className="aj-review-item">
                  <div className="aj-review-item-head">
                    <div className="aj-stars-row" role="img" aria-label={`${rev.rating || 5} out of 5 stars`}>
                      {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                        <Star key={i} size={14} fill="#F59E0B" color="#F59E0B" aria-hidden="true" />
                      ))}
                    </div>
                    <span className="aj-review-date">{rev.date}</span>
                  </div>
                  <p className="aj-review-quote">“{rev.text}”</p>
                  <div className="aj-review-author">
                    <strong>{rev.reviewerName}</strong>
                    {rev.route && <span>{rev.route}</span>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="aj-reviews-pillars">
              {googleRatingSummary.highlights.map((item, idx) => (
                <div key={idx} className="aj-pillar-box">
                  <div className="aj-pillar-head">
                    <CheckCircle2 size={17} color="#10B981" />
                    <h3>{item.title}</h3>
                  </div>
                  <p>{item.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style>{`
        .aj-reviews-section {
          padding: 3.5rem 0;
          background: #F8FAFC;
        }
        .aj-reviews-compact {
          padding: 2.5rem 0;
          background: #FFFFFF;
        }
        .aj-reviews-card {
          background: #FFFFFF;
          border: 1.5px solid #DCE3EB;
          border-radius: 24px;
          padding: 2.5rem;
          box-shadow: 0 12px 32px rgba(15, 23, 42, 0.05);
        }
        .aj-reviews-top {
          display: grid;
          grid-template-columns: 1.3fr 0.9fr;
          gap: 2rem;
          align-items: center;
          padding-bottom: 2rem;
          border-bottom: 1px solid #E2E8F0;
        }
        .aj-reviews-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #EFF6FF;
          color: #1D4ED8;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 0.35rem 0.85rem;
          border-radius: 999px;
          margin-bottom: 0.75rem;
        }
        .aj-reviews-heading {
          font-size: 1.85rem;
          line-height: 1.25;
          font-weight: 800;
          color: #0F172A;
          margin: 0 0 0.65rem;
        }
        .aj-reviews-subtext {
          color: #475569;
          font-size: 0.96rem;
          line-height: 1.6;
          margin: 0;
        }
        .aj-reviews-score-box {
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 18px;
          padding: 1.35rem 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .aj-score-row {
          display: flex;
          align-items: center;
          gap: 0.95rem;
        }
        .aj-score-number {
          font-size: 2.5rem;
          font-weight: 800;
          line-height: 1;
          color: #0F172A;
        }
        .aj-stars-row {
          display: flex;
          align-items: center;
          gap: 0.2rem;
          margin-bottom: 0.25rem;
        }
        .aj-review-count-label {
          font-size: 0.86rem;
          font-weight: 600;
          color: #475569;
        }
        .aj-score-actions {
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
        }
        .aj-btn-google-reviews {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          padding: 0.72rem 1rem;
          background: #2563EB;
          color: #FFFFFF;
          font-weight: 700;
          font-size: 0.9rem;
          border-radius: 12px;
          text-decoration: none;
          transition: background 0.2s ease;
        }
        .aj-btn-google-reviews:hover {
          background: #1D4ED8;
        }
        .aj-hub-location-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          color: #334155;
          font-size: 0.84rem;
          font-weight: 600;
          text-decoration: none;
        }
        .aj-hub-location-link:hover {
          color: #2563EB;
        }
        .aj-reviews-pillars,
        .aj-reviews-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 1rem;
          margin-top: 1.75rem;
        }
        .aj-pillar-box,
        .aj-review-item {
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 14px;
          padding: 1.15rem;
        }
        .aj-pillar-head {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          margin-bottom: 0.4rem;
        }
        .aj-pillar-head h3 {
          font-size: 0.96rem;
          font-weight: 700;
          color: #0F172A;
          margin: 0;
        }
        .aj-pillar-box p {
          font-size: 0.86rem;
          color: #475569;
          line-height: 1.5;
          margin: 0;
        }
        .aj-review-item-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.55rem;
        }
        .aj-review-date {
          font-size: 0.78rem;
          color: #64748B;
        }
        .aj-review-quote {
          font-size: 0.88rem;
          color: #334155;
          line-height: 1.55;
          margin: 0 0 0.75rem;
        }
        .aj-review-author {
          display: flex;
          flex-direction: column;
          font-size: 0.82rem;
          color: #0F172A;
        }
        .aj-review-author span {
          color: #64748B;
          font-weight: 500;
        }
        @media (max-width: 860px) {
          .aj-reviews-top {
            grid-template-columns: 1fr;
            gap: 1.25rem;
          }
          .aj-reviews-card {
            padding: 1.5rem 1.25rem;
          }
          .aj-reviews-heading {
            font-size: 1.45rem;
          }
        }
      `}</style>
    </section>
  );
}
