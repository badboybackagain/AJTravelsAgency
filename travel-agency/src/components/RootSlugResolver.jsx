import React, { lazy } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { getPostBySlug } from '../data/blogData';
import { getServiceBySlug } from '../data/servicesData';
import { getVehicleBySlug } from '../data/vehiclesData';
import { getLivePage } from '../data/livePagesContent';
import { NotFoundPage } from '../pages/NotFoundPage';

// Lazy-load child resolution targets
const SitemapPage = lazy(() => import('../pages/SitemapPage').then(m => ({ default: m.SitemapPage })));
const ServiceDetailPage = lazy(() => import('../pages/ServiceDetailPage').then(m => ({ default: m.ServiceDetailPage })));
const VehicleDetailPage = lazy(() => import('../pages/VehicleDetailPage').then(m => ({ default: m.VehicleDetailPage })));
const LiveMigratedPage = lazy(() => import('../pages/LiveMigratedPage').then(m => ({ default: m.LiveMigratedPage })));
const BlogPostPage = lazy(() => import('../pages/BlogPostPage').then(m => ({ default: m.BlogPostPage })));

const LOCALITY_REDIRECT_TARGETS = {
  'car-on-rent-in-pune': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-aundh': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-baner': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-bavdhan': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-bhosari': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-kothrud': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-moshi': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-nigdi': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-pimple-saudagar': '/car-rental-in-pune-with-driver/',
  'car-on-rent-in-wagholi': '/car-rental-in-pune-with-driver/',
  'tempo-traveller-on-rent-in-aundh': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-baner': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-bavdhan': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-bhosari': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-kothrud': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-moshi': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-nigdi': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-pimple-saudagar': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-wagholi': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-wakad': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-on-rent-in-kasarwadi': '/tempo-traveller-on-rent-in-pimpri-chinchwad/',
  'bus-on-rent-in-aundh': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-baner': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-bavdhan': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-bhosari': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-hinjawadi': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-kasarwadi': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-kothrud': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-moshi': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-nigdi': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-pimple-saudagar': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-pimpri-chinchwad': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-wagholi': '/bus-on-rent-in-pune/',
  'bus-on-rent-in-wakad': '/bus-on-rent-in-pune/',
  'corporate-car-leasing-agency-in-pcmc': '/corporate-car-leasing-company-in-pcmc/',
  'corporate-car-rental-services-in-pune': '/services/corporate-car-rental/',
  'why-a-tempo-traveller-on-rent-in-pune-is-a-smart-choice-for-group-family-travel': '/tempo-traveller-on-rent-in-pune/',
  'tempo-traveller-for-a-family-trip-outside-pune': '/tempo-traveller-on-rent-in-pune/',
  'reasons-to-book-a-tempo-traveller-on-rent-for-your-outstation-trips': '/tempo-traveller-on-rent-in-pune/',
  'top-5-places-to-visit-in-summer-in-maharashtra': '/summer-holiday-destinations-near-pune/',
  'places-to-visit-in-summer-in-maharashtra': '/summer-holiday-destinations-near-pune/',
  'one-day-picnic-spots-in-summer-near-pune': '/summer-holiday-destinations-near-pune/',
  'best-waterfalls-to-visit-near-pune-this-summer': '/summer-holiday-destinations-near-pune/',
  'top-one-day-picnic-spots-in-monsoon-near-pune': '/places-to-visit-near-pune-in-monsoon/',
  'must-seen-weekend-getaways-from-pune': '/best-weekend-getaways-from-pune/',
  'road-trips-from-pune-for-a-weekend-getaways': '/best-weekend-getaways-from-pune/',
  'peaceful-weekend-getaways-near-pune': '/best-weekend-getaways-from-pune/',
  'picnic-spots-near-pune-for-a-one-day-trip': '/places-to-visit-for-a-one-day-trip-from-pune/',
  'places-to-visit-from-pune-for-a-one-day-outing': '/places-to-visit-for-a-one-day-trip-from-pune/',
  'how-to-choose-the-best-car-rental-agency-in-pune': '/how-to-choose-the-best-outstation-cab-service-in-pune/',
};

export function RootSlugResolver() {
  const { slug } = useParams();
  const cleanSlug = slug ? slug.replace(/^\/|\/$/g, '') : '';

  if (cleanSlug === 'sitemap') return <SitemapPage />;
  if (LOCALITY_REDIRECT_TARGETS[cleanSlug]) {
    return <Navigate to={LOCALITY_REDIRECT_TARGETS[cleanSlug]} replace />;
  }

  // 1. Explicit Commercial Service Landing Pages
  const service = getServiceBySlug(cleanSlug);
  if (service) return <ServiceDetailPage />;

  // 2. Explicit Vehicle Fleet Landing Pages
  const vehicle = getVehicleBySlug(cleanSlug);
  if (vehicle) return <VehicleDetailPage />;

  // 3. Commercial Migrated Locality Rentals, Fleet & Corridors (prevents blog post shadowing)
  const livePage = getLivePage(cleanSlug);
  if (livePage && livePage.category !== 'Travel Guide') {
    return <LiveMigratedPage />;
  }

  // 4. Curated Blog Articles & Travel Guides
  const post = getPostBySlug(cleanSlug);
  if (post) return <BlogPostPage isRootFallback={true} />;

  // 5. Migrated Travel Guides & Blog Articles
  if (livePage) return <LiveMigratedPage />;

  return <NotFoundPage />;
}

export default RootSlugResolver;

