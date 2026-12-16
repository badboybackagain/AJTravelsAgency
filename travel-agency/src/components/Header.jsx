import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Phone, CalendarCheck } from 'lucide-react';
import { businessConfig } from '../config/business.config';

export const Header = ({ isDark = false, onOpenEnquiry }) => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Dynamic scroll elevation listener
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    if (path === '/about') return location.pathname === '/about' || location.pathname === '/about-us';
    if (path === '/booking') return location.pathname === '/booking' || location.pathname === '/book';
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <header className={`header ${isScrolled ? 'scrolled' : ''}`}>
      {/* Single Cohesive, Horizontally Aligned Navbar Capsule */}
      <div className="header-capsule">
        {/* Section 1: Logo & Brand */}
        <Link
          to="/"
          className="header-brand"
          aria-label="AJ Travels Home"
          onClick={(e) => {
            if (location.pathname === '/') {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        >
          <img
            src="/assets/aj-travels-logo.webp"
            alt="AJ Travels - Pune's Trusted Vehicle Rental Agency"
            className="brand-logo-img"
            width="150"
            height="32"
          />
        </Link>

        {/* Section 2: Desktop Navigation Links */}
        <nav className="header-nav" aria-label="Main Navigation">
          <Link
            to="/"
            className={`header-nav-link ${isActive('/') ? 'active' : ''}`}
            onClick={(e) => {
              if (location.pathname === '/') {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          >
            Home
          </Link>
          <Link
            to="/about"
            className={`header-nav-link ${isActive('/about') ? 'active' : ''}`}
          >
            About Us
          </Link>
          <Link
            to="/services"
            className={`header-nav-link ${isActive('/services') ? 'active' : ''}`}
          >
            Services
          </Link>
          <Link
            to="/packages"
            className={`header-nav-link ${isActive('/packages') ? 'active' : ''}`}
          >
            Packages
          </Link>
          <Link
            to="/vehicles"
            className={`header-nav-link ${isActive('/vehicles') ? 'active' : ''}`}
          >
            Fleet
          </Link>
          <Link
            to="/fare"
            className={`header-nav-link ${isActive('/fare') ? 'active' : ''}`}
          >
            Fares
          </Link>
          <Link
            to="/blog"
            className={`header-nav-link ${isActive('/blog') ? 'active' : ''}`}
          >
            Blog
          </Link>
          <Link
            to="/contact"
            className={`header-nav-link ${isActive('/contact') ? 'active' : ''}`}
          >
            Contact
          </Link>
        </nav>

        {/* Section 3: Action Controls (Direct Call & Trip Enquiry) */}
        <div className="header-actions">
          <a
            href={`tel:${businessConfig.phone}`}
            className="header-phone-chip"
            title="Call AJ Travels 24/7 Support Desk"
          >
            <Phone size={13} className="phone-icon" />
            <span className="phone-text">{businessConfig.phoneDisplay}</span>
          </a>

          {onOpenEnquiry ? (
            <button
              onClick={onOpenEnquiry}
              className="btn-action btn-enquiry-header"
              aria-label="Enquire Now - Request Trip Quotation"
            >
              <span>Enquire Now</span>
            </button>
          ) : (
            <Link
              to="/booking"
              className="btn-action btn-enquiry-header"
              aria-label="Enquire Now - Request Trip Quotation"
            >
              <span>Enquire Now</span>
            </Link>
          )}

          {/* Mobile Menu Hamburger Toggle */}
          <button
            className="mobile-menu-toggle"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? "Close Navigation Menu" : "Open Navigation Menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {isMobileMenuOpen && (
        <div className="mobile-nav-drawer" role="navigation" aria-label="Mobile Navigation">
          <div className="mobile-nav-links">
            <Link
              to="/"
              className={`mobile-nav-link ${isActive('/') ? 'active' : ''}`}
              onClick={(e) => {
                setIsMobileMenuOpen(false);
                if (location.pathname === '/') {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              Home
            </Link>
            <Link
              to="/about"
              className={`mobile-nav-link ${isActive('/about') ? 'active' : ''}`}
            >
              About Us
            </Link>
            <Link
              to="/services"
              className={`mobile-nav-link ${isActive('/services') ? 'active' : ''}`}
            >
              Our Services
            </Link>
            <Link
              to="/packages"
              className={`mobile-nav-link ${isActive('/packages') ? 'active' : ''}`}
            >
              Packages
            </Link>
            <Link
              to="/vehicles"
              className={`mobile-nav-link ${isActive('/vehicles') ? 'active' : ''}`}
            >
              Fleet & Vehicles
            </Link>
            <Link
              to="/fare"
              className={`mobile-nav-link ${isActive('/fare') ? 'active' : ''}`}
            >
              Fare Calculator
            </Link>
            <Link
              to="/blog"
              className={`mobile-nav-link ${isActive('/blog') ? 'active' : ''}`}
            >
              Blog & Travel Guides
            </Link>
            <Link
              to="/booking"
              className={`mobile-nav-link ${isActive('/booking') ? 'active' : ''}`}
            >
              Book Cab Online
            </Link>
            <Link
              to="/contact"
              className={`mobile-nav-link ${isActive('/contact') ? 'active' : ''}`}
            >
              Contact Support
            </Link>
            <a
              href={`tel:${businessConfig.phone}`}
              className="mobile-nav-link phone-link"
            >
              <Phone size={15} />
              <span>Call: {businessConfig.phoneDisplay}</span>
            </a>
          </div>
        </div>
      )}

      <style>{`
        /* ==========================================================================
           TRANSPARENT FLOATING GLASS CAPSULE NAVBAR (CakeStory Style Reference)
           Translucent Dark Glassmorphic Pill Floating Over Scenic Background
           ========================================================================== */

        @keyframes navSlideDown {
          0% {
            opacity: 0;
            transform: translateY(-12px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .header {
          position: sticky;
          top: 0;
          left: 0;
          right: 0;
          z-index: 1000;
          padding: calc(env(safe-area-inset-top, 0px) + 0.85rem) 1.25rem 0.5rem;
          background: transparent;
          border: none;
          box-shadow: none;
          margin-bottom: -82px;
          pointer-events: none;
          animation: navSlideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transition: padding 0.25s ease, margin 0.25s ease, background 0.25s ease;
        }

        .header.scrolled {
          padding: calc(env(safe-area-inset-top, 0px) + 0.55rem) 1.25rem 0.5rem;
          background: linear-gradient(180deg, #0F172A 0%, #0F172A 70%, rgba(15, 23, 42, 0.85) 85%, transparent 100%);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }

        /* ── Floating Translucent Dark Glass Capsule (CakeStory Style) ── */
        .header-capsule {
          pointer-events: auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          max-width: 1280px;
          margin: 0 auto;
          background: rgba(15, 23, 42, 0.92);
          backdrop-filter: blur(20px) saturate(180%);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 9999px;
          padding: 0.35rem 0.65rem 0.35rem 0.85rem;
          height: 60px;
          gap: 0.5rem;
          box-shadow: 0 16px 36px -4px rgba(0, 0, 0, 0.45), 0 4px 12px rgba(0, 0, 0, 0.25);
          transition: all 0.25s ease;
        }

        .header-capsule:hover {
          border-color: rgba(255, 255, 255, 0.25);
          box-shadow: 0 20px 42px -4px rgba(0, 0, 0, 0.55), 0 6px 16px rgba(0, 0, 0, 0.3);
        }

        .header.scrolled .header-capsule {
          background: #0F172A;
          border-color: rgba(255, 255, 255, 0.22);
          box-shadow: 0 20px 40px -4px rgba(0, 0, 0, 0.5), 0 6px 16px rgba(0, 0, 0, 0.25);
        }

        /* ── Section 1: Logo & Brand Badge ── */
        .header-brand {
          display: flex;
          align-items: center;
          text-decoration: none;
          flex-shrink: 0;
        }

        .brand-logo-badge {
          background: #FFFFFF;
          padding: 0.32rem 0.85rem;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
          height: 40px;
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease;
        }

        .brand-logo-badge:hover {
          transform: scale(1.02);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
        }

        .brand-logo-img {
          height: 26px;
          width: auto;
          max-width: 160px;
          object-fit: contain;
          display: block;
        }

        /* ── Section 2: Desktop Navigation Links ── */
        .header-nav {
          display: flex;
          align-items: center;
          gap: 0.15rem;
          background: transparent;
          padding: 0;
          border: none;
          box-shadow: none;
        }

        .header-nav-link {
          font-family: var(--font-body, 'Inter', sans-serif);
          font-weight: 500;
          font-size: 0.82rem;
          text-decoration: none;
          color: rgba(255, 255, 255, 0.85);
          padding: 0.42rem 0.75rem;
          border-radius: 9999px;
          white-space: nowrap;
          border: 1px solid transparent;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .header-nav-link:hover {
          color: #FFFFFF;
          background: rgba(255, 255, 255, 0.10);
          transform: translateY(-1px);
        }

        .header-nav-link.active {
          color: #FFFFFF;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.25);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
          font-weight: 600;
          transform: translateY(-1px);
        }

        /* ── Section 3: Action Controls (Phone & Login) ── */
        .header-actions {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          flex-shrink: 0;
        }

        .header-phone-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          font-family: var(--font-body, 'Inter', sans-serif);
          font-size: 0.78rem;
          font-weight: 600;
          color: #FFFFFF;
          text-decoration: none;
          padding: 0 0.95rem;
          height: 38px;
          background: rgba(255, 255, 255, 0.08);
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          white-space: nowrap;
          transition: all 0.2s ease;
        }

        .header-phone-chip:hover {
          background: rgba(255, 255, 255, 0.16);
          border-color: rgba(255, 255, 255, 0.35);
          color: #FFFFFF;
          transform: translateY(-1px);
        }

        .phone-icon {
          color: #38BDF8;
        }

        .btn-action {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-family: var(--font-heading, 'Outfit', sans-serif);
          font-weight: 600;
          font-size: 0.82rem;
          padding: 0 1.25rem;
          height: 38px;
          border-radius: 9999px;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          cursor: pointer;
          text-decoration: none;
          border: none;
          white-space: nowrap;
        }

        .btn-enquiry-header {
          background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%);
          color: #FFFFFF !important;
          box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4);
        }

        .btn-enquiry-header:hover {
          background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(37, 99, 235, 0.55);
        }

        /* ── Mobile Hamburger Toggle ── */
        .mobile-menu-toggle {
          display: none;
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.2);
          color: #FFFFFF;
          cursor: pointer;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        }

        .mobile-menu-toggle:hover {
          background: rgba(255, 255, 255, 0.18);
          border-color: rgba(255, 255, 255, 0.35);
        }

        /* ── Mobile Drawer ── */
        .mobile-nav-drawer {
          pointer-events: auto;
          display: none;
          background: rgba(15, 23, 42, 0.95);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 20px;
          padding: 0.85rem;
          margin-top: 0.5rem;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
          animation: dropdownFade 0.2s ease-out;
          max-width: 1280px;
          margin-left: auto;
          margin-right: auto;
        }

        .mobile-nav-links {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }

        .mobile-nav-link {
          font-family: var(--font-body, 'Inter', sans-serif);
          font-size: 0.9rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.85);
          text-decoration: none;
          padding: 0.65rem 0.85rem;
          border-radius: 10px;
          transition: all 0.18s ease;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .mobile-nav-link:hover {
          color: #FFFFFF;
          background: rgba(255, 255, 255, 0.10);
        }

        .mobile-nav-link.active {
          color: #FFFFFF;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.22);
          font-weight: 700;
        }

        .mobile-nav-link.phone-link {
          color: #38BDF8;
          background: rgba(255, 255, 255, 0.05);
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          margin-top: 0.25rem;
          padding-top: 0.75rem;
          font-weight: 700;
        }

        /* ── Responsive Adaptations ── */
        @media (max-width: 1320px) {
          .header-nav-link {
            padding: 0.4rem 0.55rem;
            font-size: 0.80rem;
          }
        }

        @media (max-width: 1180px) {
          .header-nav-link {
            padding: 0.38rem 0.44rem;
            font-size: 0.77rem;
          }
          .phone-text {
            font-size: 0.75rem;
          }
        }

        @media (max-width: 1040px) {
          .header-nav {
            display: none;
          }
          .header-phone-chip .phone-text {
            display: none;
          }
          .header-phone-chip {
            padding: 0;
            width: 38px;
            height: 38px;
            justify-content: center;
          }
          .mobile-menu-toggle {
            display: flex;
          }
          .mobile-nav-drawer {
            display: block;
          }
        }

        @media (max-width: 768px) {
          .header {
            padding: calc(env(safe-area-inset-top, 0px) + 0.85rem) 0.75rem 0.35rem;
            margin-bottom: -68px;
          }
          .header.scrolled {
            padding: calc(env(safe-area-inset-top, 0px) + 0.55rem) 0.75rem 0.35rem;
          }
          .header-capsule {
            height: 50px;
            padding: 0.25rem 0.5rem 0.25rem 0.75rem;
            gap: 0.5rem;
          }
          .brand-logo-img {
            height: 22px;
            max-width: 125px;
          }
          .header-phone-chip {
            display: none !important;
          }
          .btn-enquiry-header {
            display: inline-flex !important;
            height: 33px !important;
            padding: 0 0.8rem !important;
            font-size: 0.74rem !important;
            font-weight: 600 !important;
            border-radius: 9999px !important;
            white-space: nowrap !important;
          }
          .mobile-menu-toggle {
            width: 34px;
            height: 34px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
          }
        }

        @media (max-width: 360px) {
          .header {
            padding-left: 0.45rem;
            padding-right: 0.45rem;
          }
          .header-capsule {
            padding: 0.25rem 0.4rem 0.25rem 0.55rem;
            gap: 0.35rem;
          }
          .brand-logo-img {
            height: 20px;
            max-width: 108px;
          }
          .btn-enquiry-header {
            padding: 0 0.65rem !important;
            font-size: 0.70rem !important;
          }
        }
      `}</style>
    </header>
  );
};
