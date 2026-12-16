import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, MessageSquare, Mail, MapPin, Clock, ArrowUpRight } from 'lucide-react';
import { businessConfig } from '../config/business.config';

export const Footer = () => {
  return (
    <footer className="footer-wrapper">
      <div className="container">
        <div className="footer-top-grid">
          {/* Column 1: Brand Logo & Direct Contact Information */}
          <div className="footer-brand-col">
            <Link to="/" className="footer-brand" aria-label="AJ Travels Home">
              <img
                src="/assets/aj-travels-logo.webp"
                alt="AJ Travels - Pune's Trusted Vehicle Rental Agency"
                className="footer-brand-logo-img"
                loading="lazy"
                width="160"
                height="34"
              />
            </Link>

            <div className="footer-contact-info">
              <p>
                <Phone size={14} color="#38BDF8" />
                <span>
                  Phone: <a href={`tel:${businessConfig.phone}`}>{businessConfig.phoneDisplay}</a>
                </span>
              </p>
              <p>
                <MessageSquare size={14} color="#25D366" />
                <span>
                  WhatsApp:{' '}
                  <a
                    href={`https://wa.me/${businessConfig.whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    24/7 Operations Desk
                  </a>
                </span>
              </p>
              <p>
                <Mail size={14} color="#38BDF8" />
                <span>
                  Email: <a href={`mailto:${businessConfig.email}`}>{businessConfig.email}</a>
                </span>
              </p>
              <p>
                <MapPin size={14} color="#38BDF8" />
                <span>Hub: {businessConfig.address}</span>
              </p>
              <div className="footer-hours-pill">
                <Clock size={13} color="#10B981" />
                <span>24 Hours / 7 Days a Week (Always Open)</span>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links (Always visible clean list) */}
          <div className="footer-links-col">
            <h4 className="footer-col-title">Quick Links</h4>
            <ul className="footer-links-list">
              <li><Link to="/">Home</Link></li>
              <li><Link to="/services">Our Services</Link></li>
              <li><Link to="/packages">Tour Packages</Link></li>
              <li><Link to="/vehicles">Fleet & Vehicles</Link></li>
              <li><Link to="/fare">Fare Calculator & Tolls</Link></li>
              <li><Link to="/booking">Book Cab Online</Link></li>
              <li><Link to="/blog">Blog & Travel Guides</Link></li>
              <li><Link to="/about">About Us</Link></li>
              <li><Link to="/contact">Contact Support</Link></li>
              <li><Link to="/sitemap">Sitemap</Link></li>
            </ul>
          </div>

          {/* Column 3: Verified Travel Corridors (Always visible clean list) */}
          <div className="footer-links-col">
            <h4 className="footer-col-title">Our Corridors</h4>
            <ul className="footer-links-list">
              <li><Link to="/pune-to-mumbai-taxi/">Pune to Mumbai Taxi</Link></li>
              <li><Link to="/mumbai-to-pune-taxi/">Mumbai to Pune Taxi</Link></li>
              <li><Link to="/services/airport-transfers">Airport Transfers (BOM / PNQ)</Link></li>
              <li><Link to="/services/outstation-cabs">Outstation Travel</Link></li>
              <li><Link to="/services/corporate-car-rental">Corporate Car Rental</Link></li>
              <li><Link to="/vehicles/tempo-traveller">Group Tempo Travellers</Link></li>
            </ul>
          </div>
        </div>

        {/* Footer Bottom Bar: Clean, simple legal & copyright */}
        <div className="footer-bottom">
          <div className="legal-links">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <span className="dot-sep">•</span>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <span className="dot-sep">•</span>
            <Link to="/sitemap">Sitemap</Link>
          </div>

          <p className="copyright-text">
            © {new Date().getFullYear()} AJ Travels. All rights reserved.
          </p>

          <p className="developer-credit-text">
            Designed &amp; developed by :{' '}
            <a
              href="https://nirosha.org"
              target="_blank"
              rel="noopener noreferrer"
              className="developer-credit-link"
            >
              <span className="developer-credit-name">Team Nirosha</span>
              <ArrowUpRight size={13} className="developer-credit-arrow" />
            </a>
          </p>
        </div>
      </div>

      <style>{`
        .footer-wrapper {
          position: relative;
          background: linear-gradient(180deg, rgba(8, 14, 28, 0.92) 0%, rgba(11, 22, 45, 0.90) 50%, rgba(6, 10, 20, 0.96) 100%),
                      url('/assets/hero-luxury-cars.jpg') center/cover no-repeat;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
          padding-top: 4.5rem;
          padding-bottom: 5.5rem; /* Clearance for floating WhatsApp & Concierge triggers */
          color: #E2E8F0;
          overflow: hidden;
        }

        .footer-wrapper::before {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse at top center, rgba(56, 189, 248, 0.08), transparent 70%);
          pointer-events: none;
        }

        .footer-top-grid {
          display: grid;
          grid-template-columns: 1.5fr 1fr 1fr;
          gap: 3.5rem;
          margin-bottom: 3rem;
          position: relative;
          z-index: 2;
        }

        .footer-brand {
          display: inline-block;
          margin-bottom: 1.25rem;
          text-decoration: none;
        }

        .footer-brand-logo-img {
          height: 48px;
          width: auto;
          max-width: 220px;
          object-fit: contain;
          display: block;
          filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.5));
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .footer-brand:hover .footer-brand-logo-img {
          transform: scale(1.03);
        }

        .footer-col-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
          text-align: left;
        }

        .footer-col-title {
          font-family: var(--font-heading, 'Outfit', sans-serif);
          font-size: 1.05rem;
          font-weight: 700;
          color: #FFFFFF;
          text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
          margin-bottom: 1.25rem;
          letter-spacing: 0.01em;
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .footer-accordion-icon {
          display: none;
          color: #38BDF8;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .footer-accordion-icon.open {
          transform: rotate(180deg);
        }

        .footer-links-list {
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          padding: 0;
          margin: 0;
        }

        .footer-links-list a {
          font-size: 0.88rem;
          color: #E2E8F0;
          text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
          font-weight: 500;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          display: inline-block;
          text-decoration: none;
        }

        .footer-links-list a:hover {
          color: #38BDF8;
          text-shadow: 0 2px 8px rgba(56, 189, 248, 0.6);
          transform: translateX(4px);
        }

        .footer-contact-info p {
          font-size: 0.88rem;
          display: flex;
          align-items: flex-start;
          gap: 0.6rem;
          margin-bottom: 0.85rem;
          color: #F8FAFC;
          text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
          line-height: 1.5;
        }

        .footer-contact-info svg {
          flex-shrink: 0;
          margin-top: 0.22rem;
        }

        .footer-contact-info a {
          color: #FFFFFF;
          text-decoration: none;
          transition: color 0.2s ease;
          font-weight: 600;
        }

        .footer-contact-info a:hover {
          color: #38BDF8;
        }

        .footer-hours-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          margin-top: 0.5rem;
          padding: 0.35rem 0.75rem;
          background: rgba(16, 185, 129, 0.12);
          border: 1px solid rgba(16, 185, 129, 0.25);
          border-radius: 9999px;
          font-size: 0.75rem;
          color: #6EE7B7;
          font-weight: 600;
        }

        /* ── Footer Bottom Bar: Clean structured legal & copyright ── */
        .footer-bottom {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding-top: 1.75rem;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          font-size: 0.8rem;
          color: #94A3B8;
          position: relative;
          z-index: 2;
          gap: 0.65rem;
          width: 100%;
        }

        .copyright-text {
          font-size: 0.78rem;
          font-weight: 500;
          color: #94A3B8;
          margin: 0;
          line-height: 1.4;
        }

        .developer-credit-text {
          font-size: 0.78rem;
          font-weight: 500;
          color: #94A3B8;
          margin: 0;
          line-height: 1.4;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.3rem;
          flex-wrap: wrap;
        }

        .developer-credit-link {
          color: #F59E0B;
          text-decoration: none;
          font-weight: 600;
          transition: all 0.2s ease;
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
        }

        .developer-credit-name {
          text-decoration: underline;
          text-underline-offset: 3px;
          text-decoration-thickness: 1.5px;
        }

        .developer-credit-link:hover {
          color: #FBBF24;
        }

        .developer-credit-arrow {
          display: inline-block;
          stroke-width: 2.4px;
          transition: transform 0.2s ease;
        }

        .developer-credit-link:hover .developer-credit-arrow {
          transform: translate(1px, -1px);
        }

        .legal-links {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          flex-wrap: nowrap;
          width: 100%;
        }

        .legal-links a {
          color: #CBD5E1;
          transition: color 0.2s ease;
          text-decoration: none;
          font-weight: 500;
          font-size: 0.8rem;
          white-space: nowrap;
        }

        .legal-links a:hover {
          color: #38BDF8;
        }

        .dot-sep {
          color: rgba(255, 255, 255, 0.25);
          font-size: 0.7rem;
        }

        @media (max-width: 992px) {
          .footer-top-grid {
            grid-template-columns: 1fr 1fr;
            gap: 2.25rem;
          }
          .footer-brand-col {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 768px) {
          .footer-wrapper {
            background-image: none !important;
            background: linear-gradient(180deg, #080E1C 0%, #0B162D 50%, #060A14 100%) !important;
            padding-top: 2.25rem;
            padding-bottom: 6.25rem; /* Full clearance for mobile sticky bottom bar */
          }
          .footer-top-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1.5rem 1.25rem;
            margin-bottom: 1.75rem;
          }
          .footer-brand-col {
            grid-column: 1 / -1;
            margin-bottom: 0.5rem;
          }
          .footer-brand {
            margin-bottom: 0.85rem;
          }
          .footer-brand-logo-img {
            height: 38px;
            max-width: 180px;
          }
          
          /* Clean Side-by-Side Always Visible Links (No Dropdown) */
          .footer-links-col {
            border: none;
            background: transparent;
            overflow: visible;
            padding: 0;
          }
          .footer-col-title {
            font-size: 0.95rem;
            font-weight: 700;
            margin-bottom: 0.75rem !important;
            color: #FFFFFF;
          }
          .footer-links-list {
            display: flex !important;
            flex-direction: column;
            gap: 0.55rem;
            list-style: none;
            padding: 0;
            margin: 0;
            border: none;
          }
          .footer-links-list a {
            font-size: 0.84rem;
            color: #CBD5E1;
            padding: 0.15rem 0;
            text-decoration: none;
            transition: color 0.2s ease;
          }
          .footer-links-list a:hover {
            color: #38BDF8;
          }
          .footer-contact-info p {
            font-size: 0.82rem;
            margin-bottom: 0.55rem;
          }
          .footer-hours-pill {
            font-size: 0.72rem;
            padding: 0.3rem 0.65rem;
            margin-top: 0.4rem;
          }
          .footer-bottom {
            padding-top: 1.25rem;
            gap: 0.5rem;
          }
          .copyright-text {
            font-size: 0.72rem;
            color: #94A3B8;
            line-height: 1.4;
          }
          .developer-credit-text {
            font-size: 0.72rem;
            color: #94A3B8;
            line-height: 1.4;
          }
          .legal-links {
            justify-content: center;
            gap: 0.65rem;
            font-size: 0.74rem;
            flex-wrap: nowrap;
          }
          .legal-links a {
            font-size: 0.74rem;
          }
        }
      `}</style>
    </footer>
  );
};
