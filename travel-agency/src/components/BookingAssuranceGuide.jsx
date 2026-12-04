import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, Luggage, Clock } from 'lucide-react';

const VARIANT_CONFIG = {
  fare: {
    heading: 'Transparent Fare, Toll & Highway Policy Guide',
    intro: 'Understand what every AJ Travels intercity and local cab quote covers before you confirm your trip.',
    cards: [
      {
        icon: 'file',
        title: 'All-Inclusive Expressway Tolls',
        text: 'One-way Pune–Mumbai corridor fares include standard Mumbai–Pune Expressway toll plaza charges and driver batta upfront with zero hidden add-ons.',
      },
      {
        icon: 'clock',
        title: 'Outstation Billing & Driver Allowance',
        text: 'Multi-day outstation trips follow clear 300 km/day minimum running norms plus fixed daily driver allowance. Night driving charges (if any) are shown before dispatch.',
      },
      {
        icon: 'luggage',
        title: 'Vehicle Luggage & Seating Guide',
        text: 'Sedans fit 4 passengers + 2 medium bags. Ertiga/Carens SUVs fit 6 passengers (2–3 bags with rear seat folded). Innova Crysta handles 4–5 check-in suitcases comfortably.',
      },
      {
        icon: 'shield',
        title: 'Zero-Advance Cancellation Policy',
        text: 'Reserve instantly without upfront advance payment. Reschedule or cancel free up to 4 hours prior to scheduled pickup via phone (+91 7447443536) or WhatsApp.',
      },
    ],
    faqs: [
      {
        q: 'Are airport entry/parking fees included in Pune or Mumbai airport quotes?',
        a: 'Airport departure drop-offs have zero parking fee. For Mumbai Terminal 1/2 arrival pickups where the vehicle uses paid arrival parking, actual airport parking receipts apply.',
      },
      {
        q: 'Can I book a same-day round trip from Pune to Mumbai or Lonavala?',
        a: 'Yes. Select Round Trip in the calculator above to view all-inclusive day return estimates with waiting hours clearly specified.',
      },
    ],
  },
  booking: {
    heading: 'Chauffeur Verification, OTP Confirmation & Trip Terms',
    intro: 'Every AJ Travels booking is confirmed with transparent fare lock, WhatsApp OTP verification, and dedicated highway driver dispatch.',
    cards: [
      {
        icon: 'shield',
        title: 'OTP-Verified Instant Dispatch',
        text: 'Phone verification protects every customer booking from spam cancellations and ensures driver contact and vehicle plate details arrive straight to your WhatsApp.',
      },
      {
        icon: 'file',
        title: 'Pay Directly After Safe Arrival',
        text: 'Zero advance deposit on standard city and intercity trips. Settle the confirmed fare directly with your chauffeur via UPI or cash upon trip completion.',
      },
      {
        icon: 'clock',
        title: '24/7 Kasarwadi Operations Desk',
        text: 'Early morning 3:00 AM Mumbai Airport departures and late-night arrivals are monitored live by our Kasarwadi, Pimpri-Chinchwad highway operations desk.',
      },
      {
        icon: 'luggage',
        title: 'Sanitized Commercial-Permit Fleet',
        text: 'All Sedans, SUVs, Innova Crysta, and Force Tempo Travellers carry valid tourist permits, commercial insurance, AC blowers, and inspected brake/tyre safety.',
      },
    ],
    faqs: [
      {
        q: 'When will I receive my driver and cab registration details?',
        a: 'For immediate departures, details are sent within 15–20 minutes. For scheduled advance bookings, chauffeur name, phone number, and vehicle number are shared 2–3 hours ahead.',
      },
      {
        q: 'Do you provide GST invoices for corporate cab bookings?',
        a: 'Yes. Mention your company GSTIN in special instructions or notify our dispatch desk at +91 7447443536 for a digital GST invoice after trip completion.',
      },
    ],
  },
  vehicle: {
    heading: 'Chauffeured Fleet Standards & Outstation Terms',
    intro: 'Compare highway comfort, luggage flexibility, toll inclusions, and driver verification across every AJ Travels vehicle category.',
    cards: [
      {
        icon: 'luggage',
        title: 'Matched Luggage & Passenger Comfort',
        text: 'Select sedans for compact 1–4 guest transfers, 6-seater Ertiga SUVs for mixed family luggage, or Innova Crysta / Tempo Travellers for relaxed highway legroom.',
      },
      {
        icon: 'shield',
        title: 'Ghat & Expressway Vetted Drivers',
        text: 'Every chauffeur is trained for Mumbai–Pune Expressway speed discipline and monsoon Western Ghats routes across Lonavala, Mahabaleshwar, and Konkan.',
      },
      {
        icon: 'file',
        title: 'Transparent Commercial Pricing',
        text: 'Flat expressway drops include tolls, while multi-day outstation tours list exact per-km tariff, minimum daily km, and driver allowance cleanly upfront.',
      },
      {
        icon: 'clock',
        title: 'Flexible Stops & Flight Tracking',
        text: 'Enjoy complimentary refreshment pauses at Khalapur or Urse food plazas on expressway runs plus live arrival tracking on Mumbai BOM & Pune PNQ pickups.',
      },
    ],
    faqs: [
      {
        q: 'Are AC and music systems operational throughout ghat climbs?',
        a: 'Yes. Our commercial vehicles receive preventive mechanical servicing so cabin cooling remains steady even on heavy summer or steep Mahabaleshwar ghat climbs.',
      },
      {
        q: 'Can I upgrade or switch vehicle class before departure?',
        a: 'Yes, contact our 24/7 dispatch desk at +91 7447443536 ahead of your pickup window and we will adjust your vehicle allocation subject to fleet availability.',
      },
    ],
  },
};

function renderIcon(name) {
  const props = { size: 18, color: '#2563EB' };
  if (name === 'file') return <FileText {...props} />;
  if (name === 'clock') return <Clock {...props} />;
  if (name === 'luggage') return <Luggage {...props} />;
  return <ShieldCheck {...props} />;
}

export function BookingAssuranceGuide({ variant = 'fare' }) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.fare;

  return (
    <section
      aria-label={cfg.heading}
      style={{
        background: '#F8FAFC',
        borderTop: '1px solid #E2E8F0',
        padding: '3rem 0',
      }}
    >
      <div style={{ maxWidth: '1160px', margin: '0 auto', padding: '0 1.25rem' }}>
        <div style={{ maxWidth: '720px', marginBottom: '1.75rem' }}>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0F172A', margin: '0 0 0.5rem' }}>
            {cfg.heading}
          </h2>
          <p style={{ fontSize: '0.95rem', color: '#475569', lineHeight: 1.6, margin: 0 }}>
            {cfg.intro}
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '1rem',
            marginBottom: '1.75rem',
          }}
        >
          {cfg.cards.map((card, i) => (
            <div
              key={i}
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '1.15rem 1.25rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.45rem' }}>
                {renderIcon(card.icon)}
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                  {card.title}
                </h3>
              </div>
              <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.55, margin: 0 }}>
                {card.text}
              </p>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {cfg.faqs.map((faq, idx) => (
            <details
              key={idx}
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                padding: '0.85rem 1.1rem',
              }}
            >
              <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.92rem', color: '#0F172A' }}>
                {faq.q}
              </summary>
              <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.55, margin: '0.5rem 0 0' }}>
                {faq.a}
              </p>
            </details>
          ))}
        </div>

        <p style={{ margin: '1.25rem 0 0', fontSize: '0.86rem', color: '#64748B' }}>
          Need a custom itinerary?{' '}
          <Link to="/pune-to-mumbai-taxi/" style={{ color: '#2563EB', fontWeight: 600 }}>Pune to Mumbai Taxi</Link>
          {' • '}
          <Link to="/mumbai-to-pune-taxi/" style={{ color: '#2563EB', fontWeight: 600 }}>Mumbai to Pune Taxi</Link>
          {' • '}
          <Link to="/terms/" style={{ color: '#2563EB', fontWeight: 600 }}>Terms &amp; Conditions</Link>
        </p>
      </div>
    </section>
  );
}
