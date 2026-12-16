import React, { useState, useEffect, useLayoutEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { HeroBooking } from './components/HeroBooking';
import { TrustBar } from './components/TrustBar';
import { NotFoundPage } from './pages/NotFoundPage';
import { usePageSeo } from './hooks/usePageSeo';
import { useScrollReveal } from './hooks/useScrollReveal';
import { homepageContent } from './data/homepageContent';

// Lazy-load below-the-fold homepage sections so Hero & LCP render without JS parse delay
const DestinationSpotlight    = lazy(() => import('./components/DestinationSpotlight').then(m => ({ default: m.DestinationSpotlight })));
const CategoryTransportBlocks = lazy(() => import('./components/CategoryTransportBlocks').then(m => ({ default: m.CategoryTransportBlocks })));
const PuneToMumbaiSection     = lazy(() => import('./components/PuneToMumbaiSection').then(m => ({ default: m.PuneToMumbaiSection })));
const MumbaiToPuneSection     = lazy(() => import('./components/MumbaiToPuneSection').then(m => ({ default: m.MumbaiToPuneSection })));
const OneWayRoundTripSection  = lazy(() => import('./components/OneWayRoundTripSection').then(m => ({ default: m.OneWayRoundTripSection })));
const VehicleDiscovery        = lazy(() => import('./components/VehicleDiscovery').then(m => ({ default: m.VehicleDiscovery })));
const BlogSection             = lazy(() => import('./components/BlogSection').then(m => ({ default: m.BlogSection })));
const CustomerReviewsSection  = lazy(() => import('./components/CustomerReviewsSection').then(m => ({ default: m.CustomerReviewsSection })));
const FAQSection              = lazy(() => import('./components/FAQSection').then(m => ({ default: m.FAQSection })));
const Footer                  = lazy(() => import('./components/Footer').then(m => ({ default: m.Footer })));
const MobileStickyBar         = lazy(() => import('./components/MobileStickyBar').then(m => ({ default: m.MobileStickyBar })));
const EnquiryModal            = lazy(() => import('./components/EnquiryModal').then(m => ({ default: m.EnquiryModal })));
const WhatsAppBubble          = lazy(() => import('./components/WhatsAppBubble').then(m => ({ default: m.WhatsAppBubble })));

// Lazy-load heavy pages — keeps initial JS bundle small
const AdminLogin     = lazy(() => import('./components/admin/AdminLogin').then(m => ({ default: m.AdminLogin })));
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const FarePage       = lazy(() => import('./pages/FarePage').then(m => ({ default: m.FarePage })));
const BookingPage    = lazy(() => import('./pages/BookingPage').then(m => ({ default: m.BookingPage })));
const AboutPage      = lazy(() => import('./pages/AboutPage').then(m => ({ default: m.AboutPage })));
const ContactPage    = lazy(() => import('./pages/ContactPage').then(m => ({ default: m.ContactPage })));
const BlogPage       = lazy(() => import('./pages/BlogPage').then(m => ({ default: m.BlogPage })));
const BlogPostPage   = lazy(() => import('./pages/BlogPostPage').then(m => ({ default: m.BlogPostPage })));
const ServicesPage   = lazy(() => import('./pages/ServicesPage').then(m => ({ default: m.ServicesPage })));
const PackagesPage   = lazy(() => import('./pages/PackagesPage').then(m => ({ default: m.PackagesPage })));
const ServiceDetailPage = lazy(() => import('./pages/ServiceDetailPage').then(m => ({ default: m.ServiceDetailPage })));
const VehiclesPage   = lazy(() => import('./pages/VehiclesPage').then(m => ({ default: m.VehiclesPage })));
const VehicleDetailPage = lazy(() => import('./pages/VehicleDetailPage').then(m => ({ default: m.VehicleDetailPage })));
const LiveMigratedPage = lazy(() => import('./pages/LiveMigratedPage').then(m => ({ default: m.LiveMigratedPage })));
const CustomerQuotePage = lazy(() => import('./pages/CustomerQuotePage').then(m => ({ default: m.CustomerQuotePage })));
const SitemapPage    = lazy(() => import('./pages/SitemapPage').then(m => ({ default: m.SitemapPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsPage      = lazy(() => import('./pages/TermsPage').then(m => ({ default: m.TermsPage })));
const RootSlugResolver = lazy(() => import('./components/RootSlugResolver').then(m => ({ default: m.RootSlugResolver })));

// Minimal loading placeholder — fully transparent to avoid flash
const PageLoader = () => (
  <div style={{
    minHeight: '100vh',
    background: '#F8F7F4',
  }} />
);


function MainWebsite() {
  usePageSeo('home', homepageContent.seo.pageTitle, homepageContent.seo.metaDescription, 'https://www.ajtravelspune.com/');
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);

  useEffect(() => {
    const schemaId = 'home-page-schema';
    const hasPrerenderedFaq = Array.from(
      document.querySelectorAll('script[type="application/ld+json"]')
    ).some((el) => el.id !== schemaId && el.textContent?.includes('"FAQPage"'));

    if (hasPrerenderedFaq) {
      return undefined;
    }

    let scriptTag = document.getElementById(schemaId);
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = schemaId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    const schemaData = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': 'https://www.ajtravelspune.com/#faq',
      'mainEntity': homepageContent.faqs.map(faq => ({
        '@type': 'Question',
        'name': faq.q,
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': faq.a
        }
      }))
    };

    scriptTag.text = JSON.stringify(schemaData);

    return () => {
      const tag = document.getElementById(schemaId);
      if (tag) tag.remove();
    };
  }, []);

  return (
    <div className="app-container page-enter">
      {/* 1. Header (Clean Logo + Action CTAs) */}
      <Header onOpenEnquiry={() => setIsEnquiryOpen(true)} isDark={false} />

      {/* 2. Unified Hero Banner + SEO H1 + Booking Engine Card */}
      <HeroBooking onOpenEnquiry={() => setIsEnquiryOpen(true)} />

      {/* 3. Single-Row Horizontal Scrolling Trust Strip */}
      <div className="reveal">
        <TrustBar />
      </div>

      {/* 4–13. Below-the-fold Homepage Sections */}
      <Suspense fallback={null}>
        <div className="reveal">
          <DestinationSpotlight />
        </div>

        <div className="reveal">
          <CategoryTransportBlocks />
        </div>

        <div className="reveal">
          <PuneToMumbaiSection />
        </div>

        <div className="reveal">
          <MumbaiToPuneSection />
        </div>

        <div className="reveal">
          <OneWayRoundTripSection />
        </div>

        <div className="reveal">
          <VehicleDiscovery />
        </div>

        <div className="reveal">
          <BlogSection />
        </div>

        <div className="reveal">
          <CustomerReviewsSection />
        </div>

        <div className="reveal">
          <FAQSection />
        </div>

        <Footer />

        <EnquiryModal isOpen={isEnquiryOpen} onClose={() => setIsEnquiryOpen(false)} />

        <MobileStickyBar onOpenEnquiry={() => setIsEnquiryOpen(true)} />
      </Suspense>
    </div>
  );
}

function AdminRouteWrapper() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!localStorage.getItem('adminToken');
  });

  if (!isAuthenticated) {
    return <AdminLogin onLoginSuccess={() => setIsAuthenticated(true)} />;
  }

  return <AdminDashboard onLogout={() => setIsAuthenticated(false)} />;
}

function BookRedirect() {
  const location = useLocation();
  return (
    <Navigate
      to={{ pathname: '/booking', search: location.search }}
      state={location.state}
      replace
    />
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  // Enforce manual scroll restoration so the browser does not carry over old scroll offsets
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Pre-paint scroll reset for route changes, with anchor support
  useLayoutEffect(() => {
    if (hash) {
      const targetId = hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      // Retry in case target element is rendered inside a lazy-loaded component
      const timer = setTimeout(() => {
        const lateEl = document.getElementById(targetId);
        if (lateEl) {
          lateEl.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }

    // Reset scroll cleanly in next animation frame only if actually scrolled (avoids forced reflow on initial load)
    const rAF = requestAnimationFrame(() => {
      if (window.scrollY > 0 || document.documentElement?.scrollTop > 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    });
    return () => cancelAnimationFrame(rAF);
  }, [pathname, hash]);

  return null;
}



function GlobalAnimationObserver() {
  const { pathname } = useLocation();
  useScrollReveal([pathname]);
  return null;
}

// Automatically track SPA route changes in Google Analytics 4
function AnalyticsTracker() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (typeof window.gtag === 'function') {
      window.gtag('config', 'G-8NMEZNKH7V', {
        page_path: pathname + search,
        page_location: window.location.href,
        page_title: document.title,
      });
    }
  }, [pathname, search]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AnalyticsTracker />
      <GlobalAnimationObserver />
      {/* Floating WhatsApp bubble — shown on all public pages, hidden on /admin/* */}
      <Suspense fallback={null}>
        <WhatsAppBubble />
      </Suspense>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Core Booking & Calculator SPA routes */}
          <Route path="/" element={<MainWebsite />} />
          <Route path="/fare" element={<FarePage />} />
          <Route path="/booking" element={<BookingPage />} />

          {/* Customer-Friendly HTML Sitemap */}
          <Route path="/sitemap" element={<SitemapPage />} />
          <Route path="/sitemap/" element={<SitemapPage />} />

          {/* /book → /booking canonical redirect preserving query string and state */}
          <Route path="/book" element={<BookRedirect />} />

          {/* Customer Quotation Review & Acceptance */}
          <Route path="/quote/:token" element={<CustomerQuotePage />} />

          {/* About Us & Contact Pages with Live Sitemap Aliases */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/about-us" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/contact-us" element={<ContactPage />} />

          {/* Blog & Travel Guides Architecture */}
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />

          {/* Legal Compliance & Passenger Policy Pages */}
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/terms-and-conditions" element={<TermsPage />} />

          {/* High-Intent Pune <-> Mumbai Taxi Landing Pages */}
          <Route path="/pune-to-mumbai-taxi" element={<ServiceDetailPage />} />
          <Route path="/mumbai-to-pune-taxi" element={<ServiceDetailPage />} />

          {/* Step 6 Canonical Consolidation Redirects (Issue 3.1) */}
          <Route path="/services/pune-to-mumbai-cab" element={<Navigate to="/pune-to-mumbai-taxi/" replace />} />
          <Route path="/services/pune-to-mumbai-taxi" element={<Navigate to="/pune-to-mumbai-taxi/" replace />} />
          <Route path="/pune-to-mumbai-one-way-cab" element={<Navigate to="/pune-to-mumbai-taxi/" replace />} />
          <Route path="/blog/pune-to-mumbai-one-way-cab" element={<Navigate to="/pune-to-mumbai-taxi/" replace />} />
          <Route path="/pune-to-mumbai-pickup-and-drop-cab-service" element={<Navigate to="/pune-to-mumbai-taxi/" replace />} />
          <Route path="/pune-to-mumbai-the-best-cab-service-for-your-journey" element={<Navigate to="/pune-to-mumbai-taxi/" replace />} />
          <Route path="/services/mumbai-to-pune-cab" element={<Navigate to="/mumbai-to-pune-taxi/" replace />} />
          <Route path="/services/mumbai-to-pune-taxi" element={<Navigate to="/mumbai-to-pune-taxi/" replace />} />

          {/* Specialized Services & Corridors Architecture */}
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/packages" element={<PackagesPage />} />
          <Route path="/packages/:slug" element={<Navigate to="/packages" replace />} />
          <Route path="/services/:slug" element={<ServiceDetailPage />} />

          {/* Fleet & Vehicles Architecture */}
          <Route path="/fleet" element={<Navigate to="/vehicles" replace />} />
          <Route path="/vehicles" element={<VehiclesPage />} />
          <Route path="/vehicles/:slug" element={<VehicleDetailPage />} />

          {/* Admin routes — unified under /admin */}
          <Route path="/admin" element={<AdminRouteWrapper />} />
          <Route path="/admin/login" element={<Navigate to="/admin" replace />} />
          <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
          <Route path="/admin/fares"    element={<Navigate to="/admin?tab=fares" replace />} />
          <Route path="/admin/bookings" element={<Navigate to="/admin?tab=bookings" replace />} />

          {/*
            Live WordPress Root Slug Fallback (e.g. /pune-to-mumbai-one-way-cab)
            Resolves existing live articles, corridors, and vehicles directly.
          */}
          <Route path="/:slug" element={<RootSlugResolver />} />

          {/*
            Unknown routes → NotFoundPage (NOT a homepage redirect).
            The backend already returns HTTP 404 for unrecognised paths;
            this component handles the user-facing 404 rendering client-side.
          */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;

