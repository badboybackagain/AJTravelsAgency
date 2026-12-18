import { useAdminPage } from './useAdminPage';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  User,
  Phone,
  MapPin,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Search,
  Loader2,
  FileText,
  MessageSquare,
  Eye,
  X,
  Car,
  Check,
  Download,
  Sparkles,
  PhoneCall,
  Plus,
  XCircle
} from 'lucide-react';
import { enquiryApi, quoteApi } from '../../services/api';
import { formatWaPhoneNumber, getCustomerQuoteWhatsAppUrl } from '../../utils/whatsapp';
import './admin.css';

const VEHICLE_OPTIONS = [
  'Hatchback',
  'Sedan',
  'SUV',
  'Ertiga',
  'Innova',
  'Innova Crysta',
  'Tempo Traveller 13 Seater',
  'Tempo Traveller 17 Seater',
  'Force Urbania',
  'Other',
];

const TRIP_TYPE_OPTIONS = [
  { value: 'ONE_WAY', label: 'One Way' },
  { value: 'ROUND_TRIP', label: 'Round Trip' },
  { value: 'LOCAL', label: 'Local Rental' },
  { value: 'AIRPORT_TRANSFER', label: 'Airport Transfer' },
  { value: 'OUTSTATION_RENTAL', label: 'Outstation Rental' },
];

const RENTAL_TYPE_OPTIONS = [
  { value: 'WITH_DRIVER', label: 'Vehicle with Driver' },
  { value: 'SELF_DRIVE', label: 'Vehicle Only (Self-drive)' },
];

const shouldDefaultMidnightReturn = (pricingType, tripType) =>
  pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripType);

const CHARGE_STATUS_OPTIONS = [
  { value: 'INCLUDED', label: 'Included' },
  { value: 'EXTRA_AS_ACTUALS', label: 'Excluded' },
  { value: 'FIXED', label: 'Fixed' },
];

function formatPhoneInput(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function parseToIsoDateInput(rawDateStr) {
  if (!rawDateStr) return '';
  const str = String(rawDateStr).trim();
  const isoMatch = str.match(/(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  if (/flexible/i.test(str)) return '';
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

function detectVehicleOption(vehicleStr) {
  const pref = (vehicleStr || '').toLowerCase();
  if (!pref) return { vehicleType: 'Sedan', customVehicleName: '' };
  if (pref.includes('crysta')) return { vehicleType: 'Innova Crysta', customVehicleName: '' };
  if (pref.includes('innova')) return { vehicleType: 'Innova', customVehicleName: '' };
  if (pref.includes('ertiga')) return { vehicleType: 'Ertiga', customVehicleName: '' };
  if (pref.includes('urbania')) return { vehicleType: 'Force Urbania', customVehicleName: '' };
  if (pref.includes('17') && (pref.includes('tempo') || pref.includes('traveller') || pref.includes('seater'))) {
    return { vehicleType: 'Tempo Traveller 17 Seater', customVehicleName: '' };
  }
  if (pref.includes('tempo') || pref.includes('traveller') || pref.includes('13') || pref.includes('bus')) {
    return { vehicleType: 'Tempo Traveller 13 Seater', customVehicleName: '' };
  }
  if (pref.includes('hatchback') || pref.includes('swift') || pref.includes('wagon')) {
    return { vehicleType: 'Hatchback', customVehicleName: '' };
  }
  if (pref.includes('suv') || pref.includes('carens') || pref.includes('xl6')) {
    return { vehicleType: 'SUV', customVehicleName: '' };
  }
  if (pref.includes('sedan') || pref.includes('dzire') || pref.includes('etios')) {
    return { vehicleType: 'Sedan', customVehicleName: '' };
  }
  return { vehicleType: 'Sedan', customVehicleName: '' };
}

function calculateCalendarDaysClient(pickupStr, returnStr) {
  if (!pickupStr || !returnStr) return 0;
  const pMatch = String(pickupStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const rMatch = String(returnStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!pMatch || !rMatch) return 0;
  const utcStart = Date.UTC(parseInt(pMatch[1], 10), parseInt(pMatch[2], 10) - 1, parseInt(pMatch[3], 10));
  const utcEnd = Date.UTC(parseInt(rMatch[1], 10), parseInt(rMatch[2], 10) - 1, parseInt(rMatch[3], 10));
  return Math.floor((utcEnd - utcStart) / 86400000) + 1;
}

const STATUS_CONFIG = {
  NEW: {
    label: 'New Request',
    badgeClass: 'limited',
    bg: '#FEF3C7',
    border: '#FDE68A',
    color: '#B45309',
    description: 'Awaiting initial contact / quotation'
  },
  CONTACTED: {
    label: 'Contacted',
    badgeClass: 'info',
    bg: '#E0F2FE',
    border: '#BAE6FD',
    color: '#0369A1',
    description: 'Customer contacted via Phone / WhatsApp'
  },
  RESOLVED: {
    label: 'Resolved',
    badgeClass: 'available',
    bg: '#DCFCE7',
    border: '#BBF7D0',
    color: '#15803D',
    description: 'Quote provided, booked or closed'
  }
};

export const AdminEnquiries = () => {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'NEW' | 'CONTACTED' | 'RESOLVED'
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  // Step 3 Quotation Workflow State
  const [selectedEnquiryQuotes, setSelectedEnquiryQuotes] = useState([]);
  const [historyError, setHistoryError] = useState(false);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [isQuickQuoteMode, setIsQuickQuoteMode] = useState(false);
  const saving = React.useRef(false);
  const quoteRequest = React.useRef(0);
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [whatsappRetry, setWhatsappRetry] = useState(null);
  const [updatingQuoteId, setUpdatingQuoteId] = useState(null);
  const [convertingBookingId, setConvertingBookingId] = useState(null);
  const [viewingQuote, setViewingQuote] = useState(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState(null);

  // Manual Phone-Call Enquiry Modal State
  const [isNewEnquiryOpen, setIsNewEnquiryOpen] = useState(false);
  const [creatingEnquiry, setCreatingEnquiry] = useState(false);
  const [newEnquiryForm, setNewEnquiryForm] = useState({
    name: '',
    phone: '',
    pickup: '',
    destination: '',
    travelDate: '',
    vehicle: 'Sedan',
    message: '',
  });

  // Simple, professional, stable Enquiry ID formatter (e.g. ENQ-1005, ENQ-1004...)
  const fallbackIds = React.useMemo(() => {
    if (enquiries.every(item => item.enquiryNumber)) return new Map();
    const ordered = [...enquiries].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    return new Map(ordered.map((item, i) => [item.id, 'ENQ-' + (1001 + i)]));
  }, [enquiries]);
  const getEnquiryDisplayId = useCallback((enq) => {
    if (!enq) return 'N/A';
    if (enq.enquiryNumber) return enq.enquiryNumber;
    if (enq.reference) return enq.reference;

    // Stable deterministic fallback based on chronological order in enquiries list
    if (fallbackIds.has(enq.id)) return fallbackIds.get(enq.id);
    return `ENQ-${enq.id ? enq.id.slice(-4).toUpperCase() : '1001'}`;
  }, [fallbackIds]);
  const [quoteError, setQuoteError] = useState('');
  const [midnightPolicyManual, setMidnightPolicyManual] = useState(false);

  const createEmptyQuoteForm = () => ({
    customerName: '',
    customerPhone: '',
    pickupLocation: '',
    destination: '',
    pickupDate: '',
    returnDate: '',
    vehicleType: 'Sedan',
    customVehicleName: '',
    tripType: 'ONE_WAY',
    rentalType: 'WITH_DRIVER',
    pricingType: 'FIXED',
    rateAmount: '',
    kmCovered: '',
    kmAllowanceType: 'TOTAL_TRIP',
    extraKmCharge: '',
    additionalInfo: '',
    includeMidnightReturnPolicy: false,
    charges: {
      toll: { status: 'INCLUDED', amount: '' },
      parking: { status: 'EXTRA_AS_ACTUALS', amount: '' },
      driverFood: { status: 'INCLUDED', amount: '' },
      fuel: { status: 'INCLUDED', amount: '' },
    },
  });

  const [quoteForm, setQuoteForm] = useState(createEmptyQuoteForm);

  const loadQuotesForEnquiry = async (enquiryId, { silent = false } = {}) => {
    const request = ++quoteRequest.current;
    setHistoryError(false);
    setLoadingQuotes(!silent);
    try {
      const res = await quoteApi.adminGetQuotes(enquiryId);
      if (request !== quoteRequest.current) return;
      const loaded = res.data?.data || [];
      setSelectedEnquiryQuotes(loaded);
      const activeQuote = loaded.find((q) => q.status !== 'SUPERSEDED') || loaded[0] || null;
      setEnquiries((prev) =>
        prev.map((item) =>
          item.id === enquiryId ? { ...item, quotes: loaded, latestQuote: activeQuote } : item
        )
      );
    } catch (err) {
      console.warn('Could not load quotes:', err.response?.data?.message || err.message);
      if (request === quoteRequest.current) {
        setSelectedEnquiryQuotes([]);
        setHistoryError(true);
      }
    } finally {
      if (request === quoteRequest.current) setLoadingQuotes(false);
    }
  };

  useEffect(() => {
    if (selectedEnquiry?.id) {
      setSelectedEnquiryQuotes([]);
      loadQuotesForEnquiry(selectedEnquiry.id);
    } else {
      setSelectedEnquiryQuotes([]);
      setViewingQuote(null);
    }
    return () => { quoteRequest.current++; };
  }, [selectedEnquiry?.id]);

  const handleOpenQuoteModal = (enq) => {
    const detectedVeh = detectVehicleOption(enq.vehicle);
    const parsedPickupDate = parseToIsoDateInput(enq.travelDate);
    let parsedReturnDate = parsedPickupDate;
    if (enq.travelDate && String(enq.travelDate).includes(' to ')) {
      const parts = String(enq.travelDate).split(' to ');
      const endIso = parseToIsoDateInput(parts[1]);
      if (endIso) parsedReturnDate = endIso;
    }

    const msgStr = String(enq.message || '');
    const pkg = enq.packageDetails;
    const isPkgEnquiry = Boolean(pkg) || msgStr.includes('Package Enquiry:');
    let pkgRate = pkg?.pricingType === 'FIXED' ? String(pkg.packagePrice) : '';
    let pkgInfo = pkg?.info || '';
    if (!pkg && isPkgEnquiry) {
      // Legacy package messages may list a starting price, never a confirmed rate.
      const priceMatch = msgStr.match(/Pricing:\s*₹([\d,]+)/i);
      if (priceMatch) {
        pkgRate = priceMatch[1].replace(/,/g, '');
      }
      const infoParts = msgStr
        .split(' | ')
        .filter((part) => /^(Included:|Extra:|Conditions:|KM Covered:)/i.test(part.trim()));
      pkgInfo = infoParts.join('\n');
    }

    const detailed = pkg?.pricingType === 'DISTANCE';
    const defaultTripType = detailed ? (pkg.tripType === 'Round Trip' ? 'ROUND_TRIP' : 'ONE_WAY') : isPkgEnquiry ? 'OUTSTATION_RENTAL' : 'ONE_WAY';

    setIsQuickQuoteMode(false);
    setQuoteForm({
      customerName: enq.name || '',
      customerPhone: formatPhoneInput(enq.phone || ''),
      pickupLocation: enq.pickup || '',
      destination: enq.destination || '',
      pickupDate: parsedPickupDate,
      returnDate: parsedReturnDate,
      vehicleType: detailed ? 'Other' : detectedVeh.vehicleType,
      customVehicleName: detailed ? pkg.vehicle : detectedVeh.customVehicleName,
      tripType: defaultTripType,
      rentalType: 'WITH_DRIVER',
      pricingType: 'FIXED',
      rateAmount: pkgRate,
      kmCovered: '',
      kmAllowanceType: 'TOTAL_TRIP',
      extraKmCharge: '',
      additionalInfo: detailed ? '' : pkgInfo,
      includeMidnightReturnPolicy: !detailed && shouldDefaultMidnightReturn('FIXED', defaultTripType),
      charges: detailed ? {
        toll: { status: 'NOT_APPLICABLE', amount: '' },
        parking: { status: 'NOT_APPLICABLE', amount: '' },
        driverFood: { status: pkg.driverFood === 'EXTRA' ? 'EXTRA_AS_ACTUALS' : pkg.driverFood, amount: '' },
        fuel: { status: 'NOT_APPLICABLE', amount: '' },
      } : {
        toll: { status: 'INCLUDED', amount: '' },
        parking: { status: 'EXTRA_AS_ACTUALS', amount: '' },
        driverFood: { status: 'INCLUDED', amount: '' },
        fuel: { status: 'INCLUDED', amount: '' },
      },
    });
    setMidnightPolicyManual(false);
    setQuoteError('');
    setIsQuoteModalOpen(true);
  };

  const showReturnAndDuration =
    quoteForm.pricingType === 'PER_DAY' ||
    ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(quoteForm.tripType);

  const effectiveReturnDate = quoteForm.returnDate || quoteForm.pickupDate;
  const computedRentalDays = showReturnAndDuration
    ? calculateCalendarDaysClient(quoteForm.pickupDate, effectiveReturnDate)
    : 1;

  const isDateRangeInvalid =
    showReturnAndDuration &&
    Boolean(quoteForm.pickupDate) &&
    Boolean(effectiveReturnDate) &&
    computedRentalDays < 1;

  const computedTotalKm = (() => {
    const kmVal = parseFloat(quoteForm.kmCovered);
    if (!Number.isFinite(kmVal) || kmVal <= 0) return 0;
    if (quoteForm.kmAllowanceType === 'PER_DAY') {
      const days = computedRentalDays >= 1 ? computedRentalDays : 1;
      return parseFloat((kmVal * days).toFixed(2));
    }
    return parseFloat(kmVal.toFixed(2));
  })();

  const computedTotalVehicleRent = (() => {
    const rate = parseFloat(quoteForm.rateAmount);
    if (!Number.isFinite(rate) || rate <= 0) return 0;
    if (quoteForm.pricingType === 'PER_DAY') {
      const days = computedRentalDays >= 1 ? computedRentalDays : 1;
      return parseFloat((rate * days).toFixed(2));
    }
    return parseFloat(rate.toFixed(2));
  })();

  const computedFixedChargesTotal = (() => {
    const isSelfDrive = quoteForm.rentalType === 'SELF_DRIVE';
    const keys = isSelfDrive ? ['toll', 'parking', 'fuel'] : ['toll', 'parking', 'driverFood', 'fuel'];
    return keys.reduce((sum, key) => {
      const ch = quoteForm.charges[key];
      if (ch && ch.status === 'FIXED') {
        const amt = parseFloat(ch.amount);
        if (Number.isFinite(amt) && amt > 0) {
          return sum + amt;
        }
      }
      return sum;
    }, 0);
  })();

  const calculatePreviewTotal = () => {
    return parseFloat((computedTotalVehicleRent + computedFixedChargesTotal).toFixed(2));
  };

  const handleQuoteChargeChange = (key, field, value) => {
    setQuoteError('');
    setQuoteForm((prev) => ({
      ...prev,
      charges: {
        ...prev.charges,
        [key]: {
          ...prev.charges[key],
          [field]: value,
          ...(field === 'status' && value !== 'FIXED' ? { amount: '' } : {}),
        },
      },
    }));
  };

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    if (saving.current) return;
    const sendOnWhatsApp = e.nativeEvent?.submitter?.dataset?.sendWhatsapp === 'true';
    if (!isQuickQuoteMode && !selectedEnquiry) return;
    setQuoteError('');

    const resolvedCustomerName = quoteForm.customerName.trim() || 'Customer';
    const cleanPhoneDigits = (quoteForm.customerPhone || '').replace(/\D/g, '');
    if (cleanPhoneDigits.length < 10 || cleanPhoneDigits.length > 15) {
      setQuoteError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (!quoteForm.pickupLocation.trim() || !quoteForm.destination.trim()) {
      setQuoteError('Pickup location and destination are required.');
      return;
    }
    if (!quoteForm.pickupDate) {
      setQuoteError('Please select a valid pickup date.');
      return;
    }
    if (showReturnAndDuration) {
      if (!effectiveReturnDate) {
        setQuoteError('Please select a return date.');
        return;
      }
      if (computedRentalDays < 1) {
        setQuoteError('Return date cannot be earlier than pickup date.');
        return;
      }
    }
    if (quoteForm.vehicleType === 'Other' && !quoteForm.customVehicleName.trim()) {
      setQuoteError('Please enter the custom vehicle name.');
      return;
    }

    const rate = parseFloat(quoteForm.rateAmount);
    if (!Number.isFinite(rate) || rate <= 0) {
      setQuoteError(
        quoteForm.pricingType === 'PER_DAY'
          ? 'Rent per day must be greater than zero.'
          : 'Fixed trip fare must be greater than zero.'
      );
      return;
    }

    if (quoteForm.kmCovered !== '' && (isNaN(parseFloat(quoteForm.kmCovered)) || parseFloat(quoteForm.kmCovered) < 0)) {
      setQuoteError('KM covered cannot be negative.');
      return;
    }
    if (quoteForm.extraKmCharge !== '' && (isNaN(parseFloat(quoteForm.extraKmCharge)) || parseFloat(quoteForm.extraKmCharge) < 0)) {
      setQuoteError('Extra KM charge cannot be negative.');
      return;
    }

    const isSelfDrive = quoteForm.rentalType === 'SELF_DRIVE';
    const chargeKeys = isSelfDrive ? ['toll', 'parking', 'fuel'] : ['toll', 'parking', 'driverFood', 'fuel'];
    for (const k of chargeKeys) {
      const ch = quoteForm.charges[k];
      if (ch.status === 'FIXED') {
        const amt = parseFloat(ch.amount);
        if (!Number.isFinite(amt) || amt < 0) {
          setQuoteError(`Please enter a valid fixed amount (0 or greater) for ${k} charges.`);
          return;
        }
      }
    }

    const whatsappTab = sendOnWhatsApp ? window.open('about:blank', '_blank') : null;
    if (whatsappTab) {
      try { whatsappTab.opener = null; } catch (_) {}
    }
    setWhatsappRetry(null);
    saving.current = true;
    setSubmittingQuote(true);
    try {
      const payload = {
        customerName: resolvedCustomerName,
        customerPhone: quoteForm.customerPhone.trim(),
        pickupLocation: quoteForm.pickupLocation.trim(),
        destination: quoteForm.destination.trim(),
        pickupDate: quoteForm.pickupDate,
        ...(showReturnAndDuration ? { returnDate: effectiveReturnDate } : {}),
        vehicleType: quoteForm.vehicleType,
        customVehicleName: quoteForm.vehicleType === 'Other' ? quoteForm.customVehicleName.trim() : '',
        tripType: quoteForm.tripType,
        rentalType: quoteForm.rentalType,
        pricingType: quoteForm.pricingType,
        rateAmount: rate,
        kmCovered: quoteForm.kmCovered !== '' ? parseFloat(quoteForm.kmCovered) : 0,
        kmAllowanceType: quoteForm.kmAllowanceType,
        extraKmCharge: quoteForm.extraKmCharge !== '' ? parseFloat(quoteForm.extraKmCharge) : 0,
        additionalInfo: quoteForm.additionalInfo.trim(),
        appliesReturnPolicy: Boolean(quoteForm.includeMidnightReturnPolicy),
        charges: {
          toll: {
            status: quoteForm.charges.toll.status,
            amount: quoteForm.charges.toll.status === 'FIXED' ? parseFloat(quoteForm.charges.toll.amount) || 0 : 0,
          },
          parking: {
            status: quoteForm.charges.parking.status,
            amount: quoteForm.charges.parking.status === 'FIXED' ? parseFloat(quoteForm.charges.parking.amount) || 0 : 0,
          },
          driverFood: isSelfDrive
            ? { status: 'NOT_APPLICABLE', amount: 0 }
            : {
                status: quoteForm.charges.driverFood.status,
                amount: quoteForm.charges.driverFood.status === 'FIXED' ? parseFloat(quoteForm.charges.driverFood.amount) || 0 : 0,
              },
          fuel: {
            status: quoteForm.charges.fuel.status,
            amount: quoteForm.charges.fuel.status === 'FIXED' ? parseFloat(quoteForm.charges.fuel.amount) || 0 : 0,
          },
        },
      };

      const res = isQuickQuoteMode
        ? await quoteApi.adminQuickQuote(payload)
        : await quoteApi.adminPrepareQuote(selectedEnquiry.id, payload);
      const savedQuote = res.data?.data;

      const openSavedQuoteOnWhatsApp = (enquiry, quote, enquiryDisplayId) => {
        if (!sendOnWhatsApp || !quote) {
          whatsappTab?.close();
          return;
        }
        const waUrl = getCustomerQuoteWhatsAppUrl({ enquiry, quote, enquiryDisplayId });
        if (whatsappTab && !whatsappTab.closed) whatsappTab.location.href = waUrl;
        else setWhatsappRetry({ url: waUrl });
      };

      if (isQuickQuoteMode) {
        openSavedQuoteOnWhatsApp({
          name: resolvedCustomerName,
          phone: formatWaPhoneNumber(payload.customerPhone),
          pickup: payload.pickupLocation,
          destination: payload.destination,
        }, savedQuote);
        setIsQuoteModalOpen(false);
        setIsQuickQuoteMode(false);
        setFeedbackMsg({ type: 'success', text: 'Quick quotation saved.' });
        setTimeout(() => setFeedbackMsg(null), 5000);
        fetchEnquiries();
        return;
      }

      const updatedEnqFields = {
        name: payload.customerName,
        phone: formatWaPhoneNumber(payload.customerPhone),
        pickup: payload.pickupLocation,
        destination: payload.destination,
        travelDate: showReturnAndDuration && effectiveReturnDate !== payload.pickupDate
          ? `${payload.pickupDate} to ${effectiveReturnDate}`
          : payload.pickupDate,
        vehicle: payload.vehicleType === 'Other' ? payload.customVehicleName : payload.vehicleType,
        status: 'CONTACTED',
        updatedAt: new Date().toISOString(),
      };

      const nextQuotesList = savedQuote
        ? [
            savedQuote,
            ...selectedEnquiryQuotes.map((item) =>
              item.status === 'QUOTED' ? { ...item, status: 'SUPERSEDED' } : item
            ),
          ]
        : selectedEnquiryQuotes;

      setSelectedEnquiryQuotes(nextQuotesList);
      setEnquiries((prev) =>
        prev.map((item) =>
          item.id === selectedEnquiry.id
            ? { ...item, ...updatedEnqFields, quotes: nextQuotesList, latestQuote: savedQuote || item.latestQuote }
            : item
        )
      );
      setSelectedEnquiry((prev) =>
        prev ? { ...prev, ...updatedEnqFields, quotes: nextQuotesList, latestQuote: savedQuote || prev.latestQuote } : prev
      );

      setIsQuoteModalOpen(false);

      if (savedQuote) {
        openSavedQuoteOnWhatsApp(
          { ...selectedEnquiry, ...updatedEnqFields }, savedQuote, getEnquiryDisplayId(selectedEnquiry)
        );
      } else whatsappTab?.close();
      loadQuotesForEnquiry(selectedEnquiry.id, { silent: true });

      setFeedbackMsg({
        type: 'success',
        text: `Quotation saved for ₹${calculatePreviewTotal().toLocaleString('en-IN')} and added to history.`,
      });
      setTimeout(() => setFeedbackMsg(null), 6000);
    } catch (err) {
      whatsappTab?.close();
      console.error('Failed to create quote:', err);
      setQuoteError(err.response?.data?.message || 'Failed to save quotation. Please check inputs and try again.');
    } finally {
      saving.current = false;
      setSubmittingQuote(false);
    }
  };

  const handleSendExistingQuoteWhatsApp = (quote) => {
    if (!selectedEnquiry || !quote) return;
    const waUrl = getCustomerQuoteWhatsAppUrl({
      enquiry: selectedEnquiry,
      quote,
      enquiryDisplayId: getEnquiryDisplayId(selectedEnquiry),
    });
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadQuotePdf = async (enquiryId, quote) => {
    if (!enquiryId || !quote?.id || downloadingPdfId) return;
    setDownloadingPdfId(quote.id);
    try {
      const res = await quoteApi.adminDownloadPdf(enquiryId, quote.id);
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `AJ-Travels-Quotation-Q-${quote.id.slice(-6).toUpperCase()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('Failed to download quotation PDF:', err);
      setFeedbackMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to generate quotation PDF. Please try again.',
      });
      setTimeout(() => setFeedbackMsg(null), 5000);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleQuoteStatusUpdate = async (enquiryId, quoteId, newStatus) => {
    const label = newStatus === 'ACCEPTED' ? 'ACCEPTED' : 'DECLINED';
    if (!window.confirm(`Mark quotation #Q-${quoteId.slice(-6).toUpperCase()} as ${label}?`)) {
      return;
    }

    setUpdatingQuoteId(quoteId);
    try {
      await quoteApi.adminUpdateStatus(enquiryId, quoteId, { status: newStatus });
      await loadQuotesForEnquiry(enquiryId);
      setFeedbackMsg({
        type: 'success',
        text: `Quotation #Q-${quoteId.slice(-6).toUpperCase()} marked as ${label}.`,
      });
      setTimeout(() => setFeedbackMsg(null), 5000);
    } catch (err) {
      console.error('Failed to update quote status:', err);
      setFeedbackMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update quotation status.',
      });
      setTimeout(() => setFeedbackMsg(null), 5000);
    } finally {
      setUpdatingQuoteId(null);
    }
  };

  const handleCreateManualEnquiry = async (e) => {
    e.preventDefault();
    if (creatingEnquiry) return;

    const cleanDigits = (newEnquiryForm.phone || '').replace(/\D/g, '');
    if (cleanDigits.length < 10) {
      setFeedbackMsg({ type: 'error', text: 'Please enter a valid 10-digit customer mobile number.' });
      setTimeout(() => setFeedbackMsg(null), 4000);
      return;
    }

    setCreatingEnquiry(true);
    try {
      const res = await enquiryApi.adminCreate({
        name: newEnquiryForm.name.trim(),
        phone: newEnquiryForm.phone.trim(),
        pickup: newEnquiryForm.pickup.trim(),
        destination: newEnquiryForm.destination.trim(),
        travelDate: newEnquiryForm.travelDate.trim() || undefined,
        vehicle: newEnquiryForm.vehicle.trim() || undefined,
        message: newEnquiryForm.message.trim() || undefined,
      });

      const createdEnquiry = res.data?.data;
      if (createdEnquiry) {
        setEnquiries((prev) => [createdEnquiry, ...prev]);
        setSelectedEnquiry(createdEnquiry);
        setIsNewEnquiryOpen(false);
        setNewEnquiryForm({
          name: '',
          phone: '',
          pickup: '',
          destination: '',
          travelDate: '',
          vehicle: 'Sedan',
          message: '',
        });
        handleOpenQuoteModal(createdEnquiry);
        setFeedbackMsg({
          type: 'success',
          text: `Phone enquiry ${createdEnquiry.enquiryNumber || ''} saved. Prepare the fare quotation below.`,
        });
        setTimeout(() => setFeedbackMsg(null), 4500);
      }
    } catch (err) {
      console.error('Failed to create manual enquiry:', err);
      setFeedbackMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create enquiry.',
      });
      setTimeout(() => setFeedbackMsg(null), 5000);
    } finally {
      setCreatingEnquiry(false);
    }
  };

  const handleConvertToBooking = async (enquiryId, quoteId) => {
    if (!window.confirm('Convert this ACCEPTED quotation into a confirmed booking? The payment status will be set to PAY TO DRIVER.')) {
      return;
    }

    setConvertingBookingId(quoteId);
    try {
      const res = await quoteApi.adminConvertToBooking(enquiryId, quoteId);
      const bookingData = res.data?.data;

      setFeedbackMsg({
        type: 'success',
        text: `Success! Booking #${bookingData?.id?.slice(-6).toUpperCase()} confirmed from accepted quote. Status: Pay to Driver on Arrival.`,
      });
      setTimeout(() => setFeedbackMsg(null), 6000);

      // Refresh quotes and status
      await loadQuotesForEnquiry(enquiryId);
      setEnquiries((prev) =>
        prev.map((item) =>
          item.id === enquiryId ? { ...item, status: 'RESOLVED', updatedAt: new Date().toISOString() } : item
        )
      );
      if (selectedEnquiry && selectedEnquiry.id === enquiryId) {
        setSelectedEnquiry((prev) => ({ ...prev, status: 'RESOLVED' }));
      }
    } catch (err) {
      console.error('Conversion failed:', err);
      setFeedbackMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to convert quote to booking.',
      });
      setTimeout(() => setFeedbackMsg(null), 6000);
    } finally {
      setConvertingBookingId(null);
    }
  };

  const fetchEnquiries = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await enquiryApi.adminGetAll({ summary: 1 });
      setEnquiries(res.data?.data || []);
    } catch (err) {
      console.error('Failed to load enquiries:', err);
      setError(err.response?.data?.message || err.message || 'Failed to load enquiries from database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, []);

  const handleStatusChange = async (enquiryId, newStatus) => {
    if (!['NEW', 'CONTACTED', 'RESOLVED'].includes(newStatus)) return;
    setUpdatingId(enquiryId);
    try {
      await enquiryApi.adminUpdateStatus(enquiryId, newStatus);
      // Update local state
      setEnquiries((prev) =>
        prev.map((item) =>
          item.id === enquiryId ? { ...item, status: newStatus, updatedAt: new Date().toISOString() } : item
        )
      );
      if (selectedEnquiry && selectedEnquiry.id === enquiryId) {
        setSelectedEnquiry((prev) => ({ ...prev, status: newStatus, updatedAt: new Date().toISOString() }));
      }
      setFeedbackMsg({
        type: 'success',
        text: `Enquiry ${getEnquiryDisplayId(selectedEnquiry || { id: enquiryId })} marked as ${STATUS_CONFIG[newStatus]?.label || newStatus}.`
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err) {
      console.error('Error updating status:', err);
      setFeedbackMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update enquiry status. Please try again.'
      });
      setTimeout(() => setFeedbackMsg(null), 5000);
    } finally {
      setUpdatingId(null);
    }
  };

  // Client-side filtering and search
  const filteredEnquiries = enquiries.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const displayId = getEnquiryDisplayId(item).toLowerCase();
    return (
      displayId.includes(q) ||
      displayId.replace('enq-', '').includes(q) ||
      item.name?.toLowerCase().includes(q) ||
      item.phone?.toLowerCase().includes(q) ||
      item.pickup?.toLowerCase().includes(q) ||
      item.destination?.toLowerCase().includes(q) ||
      item.vehicle?.toLowerCase().includes(q) ||
      item.id?.toLowerCase().includes(q) ||
      item.message?.toLowerCase().includes(q)
    );
  });

  const { rows, pagination } = useAdminPage(filteredEnquiries, statusFilter + ':' + searchQuery);

  const countNew = enquiries.filter((e) => e.status === 'NEW').length;
  const countContacted = enquiries.filter((e) => e.status === 'CONTACTED').length;
  const countResolved = enquiries.filter((e) => e.status === 'RESOLVED').length;

  return (
    <div>
      {/* Responsive Modal & Single-Screen Table Helper CSS */}
      <style>{`
        .aj-admin-2col {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.75rem;
        }
        .aj-enq-table-wrap {
          width: 100%;
          overflow-x: hidden;
        }
        .aj-enq-table {
          width: 100%;
          table-layout: fixed;
          border-collapse: collapse;
        }
        .aj-enq-table th,
        .aj-enq-table td {
          padding: 0.6rem 0.35rem;
          word-break: break-word;
          overflow-wrap: anywhere;
        }
        .aj-enq-table th {
          font-size: 0.66rem;
        }
        @media (max-width: 1150px) {
          .aj-enq-table-wrap {
            background: transparent;
          }
          .aj-enq-table colgroup,
          .aj-enq-table thead {
            display: none;
          }
          .aj-enq-table,
          .aj-enq-table tbody {
            display: block;
            width: 100%;
          }
          .aj-enq-table tr {
            display: block;
            width: 100%;
            background: #FFFFFF;
            border: 1px solid #E2E8F0;
            border-radius: 14px;
            padding: 0.85rem;
            margin-bottom: 0.75rem;
            box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
          }
          .aj-enq-table tr:last-child {
            margin-bottom: 0;
          }
          .aj-enq-table td {
            display: block;
            width: 100%;
            padding: 0.25rem 0;
            border-bottom: none;
            text-align: left !important;
          }
          .aj-enq-table td:last-child {
            padding-top: 0.55rem;
            margin-top: 0.3rem;
            border-top: 1px solid #F1F5F9;
          }
          .aj-enq-action-icon {
            width: 38px !important;
            height: 38px !important;
          }
        }
        .aj-quote-sticky-bar {
          position: sticky;
          bottom: -1.25rem;
          background-color: #FFFFFF;
          padding-top: 0.65rem;
          padding-bottom: 0.35rem;
          border-top: 1px solid #E2E8F0;
          z-index: 5;
        }
        @media (max-width: 640px) {
          .aj-admin-2col {
            grid-template-columns: 1fr;
          }
          .aj-enq-modal-dialog {
            padding: 1rem !important;
            border-radius: 14px !important;
            max-height: 94vh !important;
          }
          .aj-enq-modal-dialog input:not([type="checkbox"]),
          .aj-enq-modal-dialog select {
            min-height: 42px;
            font-size: 16px !important;
          }
          .aj-enq-modal-dialog textarea {
            font-size: 16px !important;
          }
          .aj-quote-sticky-bar {
            bottom: -1rem;
          }
          .aj-quote-action-row {
            flex-direction: column-reverse;
          }
          .aj-quote-action-row > button {
            width: 100%;
            min-height: 44px;
            justify-content: center;
          }
        }
      `}</style>

      {/* Top Banner */}
      <div className="admin-card mobile-tools" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
              Enquiries &amp; Quotations
            </h1>
            <span style={{
              padding: '0.2rem 0.65rem',
              borderRadius: '9999px',
              backgroundColor: '#E0F2FE',
              color: '#0369A1',
              fontSize: '0.75rem',
              fontWeight: 800
            }}>
              {enquiries.length} Total
            </span>
            {countNew > 0 && (
              <span style={{
                padding: '0.2rem 0.65rem',
                borderRadius: '9999px',
                backgroundColor: '#FEF3C7',
                color: '#B45309',
                fontSize: '0.75rem',
                fontWeight: 800
              }}>
                {countNew} Pending
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.35rem 0 0 0' }}>
            View website &amp; phone trip enquiries, prepare quotes, send on WhatsApp, and confirm bookings.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              setIsQuickQuoteMode(true);
              setSelectedEnquiry(null);
              setQuoteError('');
              setMidnightPolicyManual(false);
              setQuoteForm({
                ...createEmptyQuoteForm(),
                pickupLocation: 'Pune',
                pickupDate: new Date().toISOString().split('T')[0],
              });
              setIsQuoteModalOpen(true);
            }}
            className="admin-btn-primary"
            style={{ height: '42px', padding: '0 1rem' }}
          >
            <Plus size={15} />
            <span>Quick Quotation</span>
          </button>

          <button
            onClick={fetchEnquiries}
            disabled={loading}
            className="admin-btn-secondary"
            style={{ height: '42px', padding: '0 1rem' }}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Floating Feedback Alert */}
      {feedbackMsg && !whatsappRetry && (
        <div role="status" className="admin-enquiry-notice" style={{
          padding: '0.75rem 1rem',
          borderRadius: '10px',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: feedbackMsg.type === 'success' ? '#DCFCE7' : '#FEE2E2',
          border: `1px solid ${feedbackMsg.type === 'success' ? '#86EFAC' : '#FCA5A5'}`,
          color: feedbackMsg.type === 'success' ? '#15803D' : '#991B1B',
          fontSize: '0.82rem',
          fontWeight: 600,
          boxShadow: '0 2px 6px rgba(0,0,0,0.05)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {feedbackMsg.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
            <span>{feedbackMsg.text}</span>
          </div>
          <button
            aria-label="Dismiss notification"
            onClick={() => setFeedbackMsg(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {whatsappRetry && (
        <div role="status" className="admin-enquiry-notice" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', marginBottom: '1rem', padding: '.75rem 1rem', borderRadius: 10, background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1E40AF', fontSize: '.84rem' }}>
          <span>Quotation saved. Open WhatsApp to send it to the customer.</span>
          <a href={whatsappRetry.url} target="_blank" rel="noopener noreferrer" onClick={() => setWhatsappRetry(null)} style={{ color: '#1D4ED8', fontWeight: 700, whiteSpace: 'nowrap' }}>Open WhatsApp</a>
          <button type="button" aria-label="Dismiss WhatsApp notice" onClick={() => setWhatsappRetry(null)} style={{ marginLeft: 'auto', background: 'none', border: 0, cursor: 'pointer', color: 'inherit' }}><X size={15} /></button>
        </div>
      )}

      {/* Toolbar: Search & Status Filters */}
      <div className="admin-toolbar">
        <div className="admin-search-wrapper">
          <Search size={16} className="admin-search-icon" />
          <input
            type="text"
            placeholder="Search customer or route"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-search-input"
          />
        </div>

        <div className="admin-filter-pills">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`admin-filter-btn ${statusFilter === 'ALL' ? 'active' : ''}`}
          >
            All <span>({enquiries.length})</span>
          </button>
          <button
            onClick={() => setStatusFilter('NEW')}
            className={`admin-filter-btn ${statusFilter === 'NEW' ? 'active' : ''}`}
            style={{ color: statusFilter === 'NEW' ? '#B45309' : undefined }}
          >
            New <span>({countNew})</span>
          </button>
          <button
            onClick={() => setStatusFilter('CONTACTED')}
            className={`admin-filter-btn ${statusFilter === 'CONTACTED' ? 'active' : ''}`}
            style={{ color: statusFilter === 'CONTACTED' ? '#0369A1' : undefined }}
          >
            Contacted <span>({countContacted})</span>
          </button>
          <button
            onClick={() => setStatusFilter('RESOLVED')}
            className={`admin-filter-btn ${statusFilter === 'RESOLVED' ? 'active' : ''}`}
            style={{ color: statusFilter === 'RESOLVED' ? '#15803D' : undefined }}
          >
            Resolved <span>({countResolved})</span>
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="admin-table-container">
        {loading ? (
          <div style={{ padding: '4rem', textAlign: 'center', color: '#94A3B8' }}>
            <Loader2 size={30} className="animate-spin text-sky-500" style={{ margin: '0 auto 0.75rem auto' }} />
            <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Loading enquiries from database...</div>
          </div>
        ) : error ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#E11D48' }}>
            <AlertCircle size={28} style={{ margin: '0 auto 0.5rem auto' }} />
            <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>{error}</div>
            <button
              onClick={fetchEnquiries}
              className="admin-btn-secondary"
              style={{ marginTop: '0.5rem', display: 'inline-flex' }}
            >
              Retry
            </button>
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div style={{ padding: '4rem 2rem', textAlign: 'center', color: '#64748B' }}>
            <FileText size={36} color="#CBD5E1" style={{ margin: '0 auto 0.75rem auto' }} />
            <div style={{ fontWeight: 800, fontSize: '1rem', color: '#0F172A', marginBottom: '0.35rem' }}>
              No Enquiries Found
            </div>
            <p style={{ fontSize: '0.8rem', color: '#94A3B8', maxWidth: '380px', margin: '0 auto' }}>
              {searchQuery || statusFilter !== 'ALL'
                ? 'No enquiries match your current search query or status filter.'
                : 'Customer enquiries submitted via the website quote modal or contact form will appear here.'}
            </p>
          </div>
        ) : (
          <div className="aj-enq-table-wrap">
            <table className="admin-table aj-enq-table mobile-list lead-list">
              <colgroup>
                <col style={{ width: '9.5%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '11.5%' }} />
                <col style={{ width: '11%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Enquiry ID</th>
                  <th>Customer</th>
                  <th>Route</th>
                  <th>Travel Date</th>
                  <th>Vehicle</th>
                  <th>Quotation</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((enq) => {
                  const createdDate = new Date(enq.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  });

                  const cleanPhone = formatWaPhoneNumber(enq.phone);
                  const displayId = getEnquiryDisplayId(enq);
                  const isUpdatingThis = updatingId === enq.id;
                  const cfg = STATUS_CONFIG[enq.status] || STATUS_CONFIG.NEW;

                  const waText = encodeURIComponent(
                    `Hello ${enq.name || 'Sir/Madam'}, thank you for contacting AJ Travels Pune regarding your travel enquiry ${displayId} from ${enq.pickup || 'Pune'} to ${enq.destination || 'Mumbai'}. We are pleased to provide you with the best available fare quote.`
                  );

                  return (
                    <tr key={enq.id}>
                      {/* Enquiry ID & Received Timestamp */}
                      <td className="lead-reference">
                        <div style={{ display: 'inline-flex', alignItems: 'center', maxWidth: '100%' }}>
                          <span style={{
                            fontWeight: 800,
                            color: '#0284C7',
                            fontSize: '0.73rem',
                            backgroundColor: '#EFF6FF',
                            border: '1px solid #BFDBFE',
                            padding: '0.16rem 0.4rem',
                            borderRadius: '6px',
                            letterSpacing: '0.02em',
                            fontFamily: "'Inter', sans-serif",
                            whiteSpace: 'nowrap'
                          }}>
                            {displayId}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.67rem', color: '#94A3B8', marginTop: '0.2rem' }}>
                          {createdDate}
                        </div>
                      </td>

                      {/* Customer Details */}
                      <td className="lead-customer">
                        <div style={{ fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <User size={13} color="#0284C7" />
                          <span>{enq.name || 'Guest User'}</span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.15rem' }}>
                          <Phone size={13} color="#16A34A" />
                          <span>{enq.phone || 'N/A'}</span>
                        </div>
                        {enq.message && enq.message.includes('[WEB DIRECT REQUEST — UNVERIFIED PHONE]') && (
                          <div style={{ marginTop: '0.3rem' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              backgroundColor: '#FEF3C7',
                              color: '#B45309',
                              border: '1px solid #F59E0B',
                              borderRadius: '4px',
                              padding: '0.12rem 0.45rem',
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              letterSpacing: '0.01em',
                              whiteSpace: 'normal',
                              lineHeight: 1.25
                            }}>
                              <PhoneCall size={10} style={{ flexShrink: 0 }} />
                              <span>Unverified Phone</span>
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Route */}
                      <td className="lead-route">
                        <div style={{ fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'flex-start', gap: '0.3rem', fontSize: '0.78rem', lineHeight: 1.35 }}>
                          <MapPin size={12} color="#0284C7" style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{enq.pickup} <span style={{ color: '#94A3B8' }}>➔</span> {enq.destination}</span>
                        </div>
                      </td>

                      {/* Travel Date */}
                      <td className="lead-date">
                        <div style={{ fontSize: '0.75rem', color: '#334155', fontWeight: 600, display: 'flex', alignItems: 'flex-start', gap: '0.3rem' }}>
                          <Calendar size={12} color="#94A3B8" style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{enq.travelDate || 'Flexible'}</span>
                        </div>
                      </td>

                      {/* Preferred Vehicle */}
                      <td className="lead-vehicle">
                        <div style={{ fontSize: '0.75rem', color: '#0F172A', fontWeight: 600, display: 'flex', alignItems: 'flex-start', gap: '0.3rem' }}>
                          <Car size={12} color="#64748B" style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{enq.vehicle || 'Any Cab'}</span>
                        </div>
                      </td>

                      {/* Latest Saved Quotation Summary */}
                      <td className="lead-amount">
                        {(() => {
                          const lq = enq.latestQuote || (Array.isArray(enq.quotes) ? enq.quotes.find((q) => q.status !== 'SUPERSEDED') || enq.quotes[0] : null);
                          if (!lq) {
                            return (
                              <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: 600 }}>
                                Not Quoted
                              </span>
                            );
                          }
                          const isBooked = Boolean(lq.bookingId);
                          const st = isBooked ? 'BOOKED' : lq.status;
                          const pillStyle =
                            st === 'ACCEPTED' || st === 'BOOKED'
                              ? { bg: '#DCFCE7', color: '#15803D', border: '#BBF7D0', label: st === 'BOOKED' ? 'Booked' : 'Accepted' }
                              : st === 'DECLINED'
                              ? { bg: '#FEE2E2', color: '#991B1B', border: '#FECACA', label: 'Declined' }
                              : { bg: '#E0F2FE', color: '#0369A1', border: '#BAE6FD', label: 'Quoted' };
                          return (
                            <button
                              type="button"
                              onClick={() => setSelectedEnquiry(enq)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '0.25rem',
                                padding: '0.22rem 0.45rem',
                                borderRadius: '6px',
                                backgroundColor: pillStyle.bg,
                                color: pillStyle.color,
                                border: `1px solid ${pillStyle.border}`,
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                maxWidth: '100%',
                              }}
                              title="Open enquiry quotation history"
                            >
                              <span>₹{Number(lq.totalFare || 0).toLocaleString('en-IN')}</span>
                              <span>•</span>
                              <span>{pillStyle.label}</span>
                            </button>
                          );
                        })()}
                      </td>

                      {/* Interactive Status Selector */}
                      <td className="lead-status">
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', maxWidth: '100%' }}>
                          <select
                            aria-label={`Status for ${displayId}`}
                            value={enq.status}
                            disabled={isUpdatingThis}
                            onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                            style={{
                              padding: '0.22rem 0.25rem',
                              borderRadius: '7px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              border: `1.5px solid ${cfg.border}`,
                              backgroundColor: cfg.bg,
                              color: cfg.color,
                              cursor: isUpdatingThis ? 'wait' : 'pointer',
                              outline: 'none',
                              transition: 'all 0.2s',
                              width: '100%',
                              maxWidth: '100%'
                            }}
                          >
                            <option value="NEW">New</option>
                            <option value="CONTACTED">Contacted</option>
                            <option value="RESOLVED">Resolved</option>
                          </select>
                          {isUpdatingThis && <Loader2 size={12} className="animate-spin text-sky-500" />}
                        </div>
                      </td>

                      {/* Quick Contact & Details Actions */}
                      <td className="lead-actions" style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', flexWrap: 'nowrap' }}>
                          {cleanPhone && (
                            <>
                              <a
                                href={`https://wa.me/${cleanPhone}?text=${waText}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Reply via WhatsApp"
                                className="aj-enq-action-icon"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: '26px',
                                  height: '26px',
                                  borderRadius: '6px',
                                  backgroundColor: '#DCFCE7',
                                  color: '#15803D',
                                  textDecoration: 'none'
                                }}
                              >
                                <MessageSquare size={12} /><span className="mobile-caption">WhatsApp</span>
                              </a>

                              <a
                                href={`tel:${cleanPhone}`}
                                title="Call Customer"
                                className="aj-enq-action-icon"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: '26px',
                                  height: '26px',
                                  borderRadius: '6px',
                                  backgroundColor: '#E0F2FE',
                                  color: '#0369A1',
                                  textDecoration: 'none'
                                }}
                              >
                                <Phone size={12} /><span className="mobile-caption">Call</span>
                              </a>
                            </>
                          )}

                          <button
                            onClick={() => setSelectedEnquiry(enq)}
                            title="View Full Details"
                            className="aj-enq-action-icon"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '26px',
                              height: '26px',
                              borderRadius: '6px',
                              backgroundColor: '#F1F5F9',
                              border: '1px solid #E2E8F0',
                              color: '#334155',
                              cursor: 'pointer'
                            }}
                          >
                            <Eye size={12} /><span className="mobile-caption">View</span>
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>
            {pagination}
          </div>
        )}
      </div>

      {/* Enquiry Detail Modal (Simplified Compact Layout) */}
      {selectedEnquiry && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem'
          }}
          onClick={() => setSelectedEnquiry(null)}
        >
          <div
            className="aj-enq-modal-dialog"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              maxWidth: '580px',
              width: '100%',
              padding: '1.25rem 1.35rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
              position: 'relative',
              maxHeight: '92vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid #E2E8F0', marginBottom: '0.85rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 800, color: '#0284C7', fontSize: '0.78rem', backgroundColor: '#EFF6FF', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                    {getEnquiryDisplayId(selectedEnquiry)}
                  </span>
                  {selectedEnquiry.createdAt && (
                    <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                      {new Date(selectedEnquiry.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A', margin: '0.25rem 0 0 0' }}>
                  {selectedEnquiry.name || 'Trip Enquiry'}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEnquiry(null)}
                style={{ width: '30px', height: '30px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B', flexShrink: 0 }}
              >
                <X size={15} />
              </button>
            </div>

            {selectedEnquiry.message && selectedEnquiry.message.includes('[WEB DIRECT REQUEST — UNVERIFIED PHONE]') && (
              <div style={{ fontSize: '0.74rem', color: '#92400E', background: '#FEF3C7', padding: '0.45rem 0.7rem', borderRadius: '8px', marginBottom: '0.85rem', fontWeight: 600 }}>
                Web direct callback request (unverified phone). Call to confirm details.
              </div>
            )}

            {/* Compact Enquiry Details Grid */}
            <div className="aj-admin-2col" style={{ fontSize: '0.82rem', marginBottom: '0.85rem', gap: '0.55rem 1rem' }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Customer</span>
                <strong style={{ color: '#0F172A' }}>{selectedEnquiry.name || 'Guest'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Contact Number</span>
                <strong style={{ color: '#0F172A' }}>{selectedEnquiry.phone || 'N/A'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Pickup</span>
                <strong style={{ color: '#0F172A' }}>{selectedEnquiry.pickup}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Destination</span>
                <strong style={{ color: '#0F172A' }}>{selectedEnquiry.destination}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Travel Date</span>
                <strong style={{ color: '#0F172A' }}>{selectedEnquiry.travelDate || 'Flexible'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Vehicle Preference</span>
                <strong style={{ color: '#0F172A' }}>{selectedEnquiry.vehicle || 'Any Available'}</strong>
              </div>
            </div>

            {selectedEnquiry.packageDetails && (
              <section aria-label="Selected package" style={{ background: '#F0F9FF', padding: '0.75rem', borderRadius: 10, marginBottom: '0.85rem', fontSize: '0.8rem', overflowWrap: 'anywhere' }}>
                <strong>{selectedEnquiry.packageDetails.name} · {selectedEnquiry.packageDetails.duration}</strong>
                <div style={{ color: '#0369A1', fontWeight: 600 }}>{selectedEnquiry.packageDetails.price} · Not a confirmed quote</div>
                <div style={{ whiteSpace: 'pre-line' }}>{selectedEnquiry.packageDetails.info}</div>
                <small>Package ID: {selectedEnquiry.packageDetails.id}</small>
              </section>
            )}
            {selectedEnquiry.message && (
              <div style={{ fontSize: '0.78rem', color: '#334155', paddingBottom: '0.75rem', borderBottom: '1px solid #F1F5F9', marginBottom: '0.85rem' }}>
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '0.15rem' }}>{selectedEnquiry.packageDetails ? 'Customer notes' : 'Special Requirements'}</span>
                <span style={{ whiteSpace: 'pre-line' }}>{selectedEnquiry.message}</span>
              </div>
            )}

            {/* Status Management */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', paddingBottom: '0.85rem', borderBottom: '1px solid #E2E8F0', marginBottom: '0.9rem' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>Status</span>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {['NEW', 'CONTACTED', 'RESOLVED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={updatingId === selectedEnquiry.id}
                    onClick={() => handleStatusChange(selectedEnquiry.id, st)}
                    style={{
                      padding: '0.32rem 0.65rem',
                      borderRadius: '7px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: selectedEnquiry.status === st ? '1.5px solid #0284C7' : '1px solid #CBD5E1',
                      background: selectedEnquiry.status === st ? '#E0F2FE' : '#FFFFFF',
                      color: selectedEnquiry.status === st ? '#0369A1' : '#475569',
                    }}
                  >
                    {st === 'NEW' ? 'New' : st === 'CONTACTED' ? 'Contacted' : 'Resolved'}
                  </button>
                ))}
              </div>
            </div>

            {/* Quotations & Booking Conversion */}
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0F172A' }}>
                  Quotations
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenQuoteModal(selectedEnquiry)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.38rem 0.8rem',
                    borderRadius: '8px',
                    backgroundColor: '#0284C7',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Sparkles size={13} />
                  <span>Prepare Quotation</span>
                </button>
              </div>

              {loadingQuotes ? (
                <div style={{ textAlign: 'center', padding: '0.85rem', color: '#94A3B8', fontSize: '0.76rem' }}>
                  Loading quotations...
                </div>
              ) : historyError ? (
                <div role="alert" className="admin-quote-error">
                  Could not load quotations.{' '}
                  <button className="admin-btn-secondary" onClick={() => loadQuotesForEnquiry(selectedEnquiry.id)}>Retry</button>
                </div>
              ) : selectedEnquiryQuotes.length === 0 ? (
                <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: '#F8FAFC', textAlign: 'center', fontSize: '0.78rem', color: '#64748B' }}>
                  No quotation issued yet. Click <strong>Prepare Quotation</strong> above to create and send one.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {selectedEnquiryQuotes.map((q) => {
                    const isAccepted = q.status === 'ACCEPTED';
                    const isBooked = Boolean(q.bookingId);
                    const isExpired = new Date() > new Date(q.validUntil) || q.status === 'EXPIRED';
                    const qd = q.quoteDetails;
                    const tripLabelMap = {
                      ONE_WAY: 'One Way',
                      ROUND_TRIP: 'Round Trip',
                      LOCAL: 'Local Rental',
                      AIRPORT_TRANSFER: 'Airport Transfer',
                      OUTSTATION_RENTAL: 'Outstation Rental',
                    };

                    return (
                      <div
                        key={q.id}
                        className="quote-history-item"
                        style={{
                          borderRadius: '10px',
                          border: isAccepted ? '1.5px solid #86EFAC' : '1px solid #E2E8F0',
                          backgroundColor: isAccepted ? '#F0FDF4' : '#F8FAFC',
                          padding: '0.7rem 0.85rem'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.35rem' }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F172A' }}>
                            <span>#Q-{q.id.slice(-6).toUpperCase()}</span>
                            <span style={{ color: '#64748B', fontWeight: 600, marginLeft: '0.45rem' }}>
                              {qd?.vehicleDisplay || q.vehicleName || q.vehicleCategory} • {tripLabelMap[qd?.tripType || q.tripType] || q.tripType}
                            </span>
                          </div>

                          <div>
                            {isBooked ? (
                              <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '0.7rem', fontWeight: 800 }}>
                                Booking #{q.bookingId.slice(-6).toUpperCase()}
                              </span>
                            ) : isAccepted ? (
                              <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '0.7rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Check size={11} /> Accepted
                              </span>
                            ) : q.status === 'DECLINED' ? (
                              <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: '#F1F5F9', color: '#64748B', fontSize: '0.7rem', fontWeight: 800 }}>
                                Declined
                              </span>
                            ) : q.status === 'SUPERSEDED' ? (
                              <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: '#F1F5F9', color: '#64748B', fontSize: '0.7rem', fontWeight: 800 }}>
                                Superseded
                              </span>
                            ) : isExpired ? (
                              <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: '#FEE2E2', color: '#991B1B', fontSize: '0.7rem', fontWeight: 800 }}>
                                Expired
                              </span>
                            ) : (
                              <span style={{ padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: '#FEF3C7', color: '#B45309', fontSize: '0.7rem', fontWeight: 800 }}>
                                Quoted
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.76rem', color: '#475569', marginBottom: '0.5rem' }}>
                          {qd ? (
                            <span>
                              {qd.pricingType === 'PER_DAY'
                                ? `₹${Number(qd.rateAmount).toLocaleString('en-IN')}/day × ${qd.totalRentalDays} day${qd.totalRentalDays > 1 ? 's' : ''}`
                                : `Fixed ₹${Number(qd.rateAmount ?? q.baseFare).toLocaleString('en-IN')}`}
                              {qd.totalKmCovered > 0 ? ` • ${qd.totalKmCovered} km` : ''}
                              {qd.extraKmCharge > 0 ? ` • ₹${qd.extraKmCharge}/km extra` : ''}
                            </span>
                          ) : (
                            <span>
                              Base: ₹{q.baseFare}
                              {q.tollCharges > 0 ? ` + Tolls: ₹${q.tollCharges}` : ''}
                              {q.parkingCharges > 0 ? ` + Parking: ₹${q.parkingCharges}` : ''}
                              {q.driverAllowance > 0 ? ` + Driver: ₹${q.driverAllowance}` : ''}
                            </span>
                          )}
                          <strong style={{ fontSize: '0.9rem', color: '#0F172A' }}>
                            Total: ₹{Number(q.totalFare || 0).toLocaleString('en-IN')}
                          </strong>
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', paddingTop: '0.45rem', borderTop: '1px solid #E2E8F0' }}>
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => setViewingQuote(q)}
                              style={{
                                padding: '0.28rem 0.6rem',
                                borderRadius: '6px',
                                backgroundColor: '#FFFFFF',
                                color: '#0F172A',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}
                            >
                              <Eye size={12} />
                              <span>View Quotation</span>
                            </button>

                            <button
                              type="button"
                              disabled={Boolean(downloadingPdfId)}
                              onClick={() => handleDownloadQuotePdf(selectedEnquiry.id, q)}
                              style={{
                                padding: '0.28rem 0.6rem',
                                borderRadius: '6px',
                                backgroundColor: '#F8FAFC',
                                color: '#334155',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: downloadingPdfId === q.id ? 'wait' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}
                            >
                              {downloadingPdfId === q.id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                              <span>{downloadingPdfId ? 'Preparing PDF…' : 'Download PDF'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSendExistingQuoteWhatsApp(q)}
                              style={{
                                padding: '0.28rem 0.6rem',
                                borderRadius: '6px',
                                backgroundColor: '#DCFCE7',
                                color: '#15803D',
                                border: '1px solid #BBF7D0',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}
                            >
                              <MessageSquare size={12} />
                              <span>Send on WhatsApp</span>
                            </button>

                            {q.status !== 'SUPERSEDED' && !isBooked && !isAccepted && (
                              <button
                                type="button"
                                disabled={updatingQuoteId === q.id}
                                onClick={() => handleQuoteStatusUpdate(selectedEnquiry.id, q.id, 'ACCEPTED')}
                                style={{
                                  padding: '0.28rem 0.6rem',
                                  borderRadius: '6px',
                                  backgroundColor: '#EFF6FF',
                                  color: '#1D4ED8',
                                  border: '1px solid #BFDBFE',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: updatingQuoteId === q.id ? 'wait' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}
                              >
                                <Check size={12} />
                                <span>Mark Accepted</span>
                              </button>
                            )}

                            {q.status !== 'SUPERSEDED' && !isBooked && q.status !== 'DECLINED' && !isAccepted && (
                              <button
                                type="button"
                                disabled={updatingQuoteId === q.id}
                                onClick={() => handleQuoteStatusUpdate(selectedEnquiry.id, q.id, 'DECLINED')}
                                style={{
                                  padding: '0.28rem 0.6rem',
                                  borderRadius: '6px',
                                  backgroundColor: '#FEF2F2',
                                  color: '#B91C1C',
                                  border: '1px solid #FECACA',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: updatingQuoteId === q.id ? 'wait' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}
                              >
                                <XCircle size={12} />
                                <span>Mark Declined</span>
                              </button>
                            )}
                          </div>

                          {isAccepted && !isBooked && (
                            <button
                              type="button"
                              disabled={convertingBookingId === q.id}
                              onClick={() => handleConvertToBooking(selectedEnquiry.id, q.id)}
                              style={{
                                padding: '0.3rem 0.65rem',
                                borderRadius: '6px',
                                backgroundColor: '#16A34A',
                                color: '#FFFFFF',
                                border: 'none',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                            >
                              {convertingBookingId === q.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />}
                              <span>Convert to Confirmed Booking</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Contact Row */}
            <div className="history-contact" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <a
                href={`https://wa.me/${formatWaPhoneNumber(selectedEnquiry.phone)}?text=${encodeURIComponent(
                  `Hello ${selectedEnquiry.name || 'Customer'}, thank you for contacting AJ Travels Pune regarding your trip from ${selectedEnquiry.pickup} to ${selectedEnquiry.destination}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: 1,
                  minWidth: '140px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: '#16A34A',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  textDecoration: 'none'
                }}
              >
                <MessageSquare size={15} />
                <span>WhatsApp</span>
              </a>

              <a
                href={`tel:${selectedEnquiry.phone}`}
                style={{
                  flex: 1,
                  minWidth: '140px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: '#0284C7',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  textDecoration: 'none'
                }}
              >
                <Phone size={15} />
                <span>Call</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Simplified Quotation Builder Modal */}
      {isQuoteModalOpen && (selectedEnquiry || isQuickQuoteMode) && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem',
            zIndex: 10000,
          }}
          onClick={() => !submittingQuote && setIsQuoteModalOpen(false)}
        >
          <div
            className="aj-enq-modal-dialog"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              maxWidth: '620px',
              width: '100%',
              padding: '1.25rem 1.35rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
              position: 'relative',
              maxHeight: '92vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid #E2E8F0', marginBottom: '0.9rem' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                {isQuickQuoteMode ? 'Quick Quotation' : 'Prepare Quotation'}
              </h2>
              <button
                type="button"
                aria-label="Close quotation"
                onClick={() => !submittingQuote && setIsQuoteModalOpen(false)}
                style={{ width: '30px', height: '30px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={15} />
              </button>
            </div>

            <form className="admin-quote-form" onSubmit={handleSubmitQuote} aria-busy={submittingQuote}>
              <div className="admin-quote-fields">
              {/* Customer & Trip Details */}
              <div className="aj-admin-2col" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Mobile / WhatsApp Number *
                  </label>
                  <input
                    type="tel" inputMode="tel"
                    required
                    placeholder="10-digit mobile number"
                    value={quoteForm.customerPhone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuoteError('');
                      const digits = val.replace(/\D/g, '').slice(-10);
                      let suggestedName = '';
                      if (digits.length === 10) {
                        const match = enquiries.find(
                          (enq) => (enq.phone || '').replace(/\D/g, '').slice(-10) === digits && enq.name && enq.name !== 'Customer'
                        );
                        if (match) suggestedName = match.name;
                      }
                      setQuoteForm((p) => ({
                        ...p,
                        customerPhone: val,
                        customerName: !p.customerName.trim() && suggestedName ? suggestedName : p.customerName,
                      }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Customer Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Optional (defaults to Customer)"
                    value={quoteForm.customerName}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, customerName: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Pickup Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={quoteForm.pickupLocation}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, pickupLocation: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Destination *
                  </label>
                  <input
                    type="text"
                    required
                    value={quoteForm.destination}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, destination: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Vehicle Type *
                  </label>
                  <select
                    value={quoteForm.vehicleType}
                    onChange={(e) => {
                      setQuoteError('');
                      const v = e.target.value;
                      setQuoteForm((p) => ({
                        ...p,
                        vehicleType: v,
                        customVehicleName: v === 'Other' ? p.customVehicleName : '',
                      }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {VEHICLE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                {quoteForm.vehicleType === 'Other' && (
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                      Custom Vehicle Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Toyota Fortuner"
                      value={quoteForm.customVehicleName}
                      onChange={(e) => {
                        setQuoteError('');
                        setQuoteForm((p) => ({ ...p, customVehicleName: e.target.value }));
                      }}
                      style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                    />
                  </div>
                )}

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Trip Type *
                  </label>
                  <select
                    value={quoteForm.tripType}
                    onChange={(e) => {
                      setQuoteError('');
                      const nextTrip = e.target.value;
                      setQuoteForm((p) => ({
                        ...p,
                        tripType: nextTrip,
                        kmAllowanceType:
                          nextTrip === 'ONE_WAY' || nextTrip === 'AIRPORT_TRANSFER'
                            ? 'TOTAL_TRIP'
                            : p.kmAllowanceType,
                        includeMidnightReturnPolicy: midnightPolicyManual
                          ? p.includeMidnightReturnPolicy
                          : shouldDefaultMidnightReturn(p.pricingType, nextTrip),
                      }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {TRIP_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Rental Type *
                  </label>
                  <select
                    value={quoteForm.rentalType}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, rentalType: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {RENTAL_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Pricing Type *
                  </label>
                  <select
                    value={quoteForm.pricingType}
                    onChange={(e) => {
                      setQuoteError('');
                      const nextPricing = e.target.value;
                      setQuoteForm((p) => ({
                        ...p,
                        pricingType: nextPricing,
                        returnDate: p.returnDate || p.pickupDate,
                        kmAllowanceType: nextPricing === 'PER_DAY' ? 'PER_DAY' : p.kmAllowanceType,
                        includeMidnightReturnPolicy: midnightPolicyManual
                          ? p.includeMidnightReturnPolicy
                          : shouldDefaultMidnightReturn(nextPricing, p.tripType),
                      }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    <option value="FIXED">Fixed Trip Fare</option>
                    <option value="PER_DAY">Per Day Rent</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Pickup Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={quoteForm.pickupDate}
                    onChange={(e) => {
                      setQuoteError('');
                      const nextPickup = e.target.value;
                      setQuoteForm((p) => ({
                        ...p,
                        pickupDate: nextPickup,
                        returnDate: !p.returnDate || (nextPickup && p.returnDate < nextPickup) ? nextPickup : p.returnDate,
                      }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                {showReturnAndDuration && (
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                      Return Date *{' '}
                      {computedRentalDays >= 1 && (
                        <span style={{ color: '#0284C7', fontWeight: 800 }}>
                          ({computedRentalDays} {computedRentalDays === 1 ? 'Day' : 'Days'})
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      required
                      min={quoteForm.pickupDate || undefined}
                      value={effectiveReturnDate}
                      onChange={(e) => {
                        setQuoteError('');
                        setQuoteForm((p) => ({ ...p, returnDate: e.target.value }));
                      }}
                      style={{
                        width: '100%',
                        padding: '0.48rem 0.55rem',
                        borderRadius: '8px',
                        border: isDateRangeInvalid ? '1.5px solid #EF4444' : '1px solid #CBD5E1',
                        fontSize: '0.82rem',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                )}
              </div>

              <h3 className="mobile-caption quote-group-title">Pricing &amp; kilometres</h3>
              <div className="aj-admin-2col" style={{ paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0', marginBottom: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    {quoteForm.pricingType === 'PER_DAY' ? 'Rent Per Day (₹) *' : 'Fixed Trip Fare (₹) *'}
                    {quoteForm.pricingType === 'PER_DAY' && computedTotalVehicleRent > 0 && (
                      <span style={{ color: '#15803D', marginLeft: '0.35rem' }}>
                        (= ₹{computedTotalVehicleRent.toLocaleString('en-IN')})
                      </span>
                    )}
                  </label>
                  <input
                    type="number" inputMode="decimal"
                    required
                    min="1"
                    step="any"
                    placeholder={quoteForm.pricingType === 'PER_DAY' ? 'e.g. 2500' : 'e.g. 3200'}
                    value={quoteForm.rateAmount}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, rateAmount: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    <span className="wide-caption">Extra KM Charge (₹/km)</span><span className="mobile-caption">Extra ₹/km</span>
                  </label>
                  <input
                    type="number" inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="e.g. 15"
                    value={quoteForm.extraKmCharge}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, extraKmCharge: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    KM Covered
                    {computedTotalKm > 0 && (
                      <span style={{ color: '#0284C7', marginLeft: '0.35rem' }}>
                        (Total: {computedTotalKm} km)
                      </span>
                    )}
                  </label>
                  <input
                    type="number" inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="e.g. 250"
                    value={quoteForm.kmCovered}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, kmCovered: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    <span className="wide-caption">KM Allowance Type</span><span className="mobile-caption">KM allowance</span>
                  </label>
                  <select
                    value={quoteForm.kmAllowanceType}
                    onChange={(e) => {
                      setQuoteError('');
                      setQuoteForm((p) => ({ ...p, kmAllowanceType: e.target.value }));
                    }}
                    style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    <option value="TOTAL_TRIP">Total Trip</option>
                    <option value="PER_DAY">Per Day</option>
                  </select>
                </div>
              </div>

              {/* Additional Charges */}
              <h3 className="mobile-caption quote-group-title">Additional charges</h3>
              <div className="aj-admin-2col" style={{ paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0', marginBottom: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Toll Charges
                  </label>
                  <select
                    value={quoteForm.charges.toll.status}
                    onChange={(e) => handleQuoteChargeChange('toll', 'status', e.target.value)}
                    style={{ width: '100%', padding: '0.45rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {!isQuickQuoteMode && selectedEnquiry?.packageDetails?.pricingType === 'DISTANCE' && (
                      <option value="NOT_APPLICABLE">Unspecified</option>
                    )}
                    {CHARGE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  {quoteForm.charges.toll.status === 'FIXED' && (
                    <input
                      type="number" inputMode="decimal"
                      min="0"
                      step="any"
                      required
                      placeholder="Toll amount (₹)"
                      value={quoteForm.charges.toll.amount}
                      onChange={(e) => handleQuoteChargeChange('toll', 'amount', e.target.value)}
                      style={{ width: '100%', marginTop: '0.35rem', padding: '0.42rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', boxSizing: 'border-box' }}
                    />
                  )}
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Parking Charges
                  </label>
                  <select
                    value={quoteForm.charges.parking.status}
                    onChange={(e) => handleQuoteChargeChange('parking', 'status', e.target.value)}
                    style={{ width: '100%', padding: '0.45rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {!isQuickQuoteMode && selectedEnquiry?.packageDetails?.pricingType === 'DISTANCE' && (
                      <option value="NOT_APPLICABLE">Unspecified</option>
                    )}
                    {CHARGE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  {quoteForm.charges.parking.status === 'FIXED' && (
                    <input
                      type="number" inputMode="decimal"
                      min="0"
                      step="any"
                      required
                      placeholder="Parking amount (₹)"
                      value={quoteForm.charges.parking.amount}
                      onChange={(e) => handleQuoteChargeChange('parking', 'amount', e.target.value)}
                      style={{ width: '100%', marginTop: '0.35rem', padding: '0.42rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', boxSizing: 'border-box' }}
                    />
                  )}
                </div>

                {quoteForm.rentalType !== 'SELF_DRIVE' && (
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                      Driver Food Charges
                    </label>
                    <select
                      value={quoteForm.charges.driverFood.status}
                      onChange={(e) => handleQuoteChargeChange('driverFood', 'status', e.target.value)}
                      style={{ width: '100%', padding: '0.45rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                    >
                      {!isQuickQuoteMode && selectedEnquiry?.packageDetails?.pricingType === 'DISTANCE' && (
                      <option value="NOT_APPLICABLE">Unspecified</option>
                    )}
                    {CHARGE_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    {quoteForm.charges.driverFood.status === 'FIXED' && (
                      <input
                        type="number" inputMode="decimal"
                        min="0"
                        step="any"
                        required
                        placeholder="Driver food amount (₹)"
                        value={quoteForm.charges.driverFood.amount}
                        onChange={(e) => handleQuoteChargeChange('driverFood', 'amount', e.target.value)}
                        style={{ width: '100%', marginTop: '0.35rem', padding: '0.42rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', boxSizing: 'border-box' }}
                      />
                    )}
                  </div>
                )}

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                    Fuel Charges
                  </label>
                  <select
                    value={quoteForm.charges.fuel.status}
                    onChange={(e) => handleQuoteChargeChange('fuel', 'status', e.target.value)}
                    style={{ width: '100%', padding: '0.45rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
                  >
                    {!isQuickQuoteMode && selectedEnquiry?.packageDetails?.pricingType === 'DISTANCE' && (
                      <option value="NOT_APPLICABLE">Unspecified</option>
                    )}
                    {CHARGE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  {quoteForm.charges.fuel.status === 'FIXED' && (
                    <input
                      type="number" inputMode="decimal"
                      min="0"
                      step="any"
                      required
                      placeholder="Fuel amount (₹)"
                      value={quoteForm.charges.fuel.amount}
                      onChange={(e) => handleQuoteChargeChange('fuel', 'amount', e.target.value)}
                      style={{ width: '100%', marginTop: '0.35rem', padding: '0.42rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', boxSizing: 'border-box' }}
                    />
                  )}
                </div>
              </div>

              {/* Optional Additional Information */}
              <div style={{ marginBottom: '0.85rem' }}>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                  Additional Information (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Customer notes"
                  value={quoteForm.additionalInfo}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, additionalInfo: e.target.value }))}
                  style={{ width: '100%', padding: '0.48rem 0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                />
              </div>

              {/* Midnight Return Policy Checkbox */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  marginBottom: '0.9rem',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  color: '#334155',
                  lineHeight: 1.4,
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(quoteForm.includeMidnightReturnPolicy)}
                  onChange={(e) => {
                    setMidnightPolicyManual(true);
                    setQuoteForm((p) => ({ ...p, includeMidnightReturnPolicy: e.target.checked }));
                  }}
                  style={{
                    marginTop: '0.15rem',
                    accentColor: '#0284C7',
                    width: '15px',
                    height: '15px',
                    flexShrink: 0,
                    cursor: 'pointer',
                  }}
                />
                <span>
                  <strong style={{ color: '#0F172A' }}>Include Midnight Return Policy</strong>
                  <span style={{ display: 'block', fontSize: '0.71rem', color: '#64748B' }}>
                    The vehicle must be returned by midnight (12:00 AM) at the end of the final rental day. If the rental extends beyond midnight, an additional day&apos;s rental charges will apply.
                  </span>
                </span>
              </label>

              </div>
              {/* Sticky Live Total & Action Bar */}
              <div className="aj-quote-sticky-bar">
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '10px',
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  marginBottom: '0.75rem'
                }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#15803D' }}>
                    Total Quoted Amount
                  </span>
                  <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#15803D' }}>
                    ₹{calculatePreviewTotal().toLocaleString('en-IN')}
                  </span>
                </div>

                {quoteError && <div className="admin-quote-error" role="alert">{quoteError}</div>}
                <div className="aj-quote-action-row" style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setIsQuoteModalOpen(false)}
                    disabled={submittingQuote}
                    style={{
                      padding: '0.58rem 1.1rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      background: '#FFFFFF',
                      color: '#475569',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>

                  <button type="submit" className="admin-btn-primary" disabled={submittingQuote}>
                    {submittingQuote ? 'Saving…' : 'Save Only'}
                  </button>
                  <button
                    type="submit"
                    data-send-whatsapp="true"
                    disabled={submittingQuote}
                    style={{
                      padding: '0.58rem 1.3rem',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#16A34A',
                      color: '#FFFFFF',
                      fontSize: '0.85rem',
                      fontWeight: 800,
                      cursor: submittingQuote ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    {submittingQuote ? <Loader2 size={15} className="animate-spin" /> : <MessageSquare size={15} />}
                    <span>{submittingQuote ? 'Saving…' : 'Save & Send on WhatsApp'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Saved Quotation Modal */}
      {viewingQuote && selectedEnquiry && (() => {
        const qd = viewingQuote.quoteDetails;
        const tripMap = {
          ONE_WAY: 'One Way',
          ROUND_TRIP: 'Round Trip',
          LOCAL: 'Local Rental',
          AIRPORT_TRANSFER: 'Airport Transfer',
          OUTSTATION_RENTAL: 'Outstation Rental',
        };
        const tripCode = qd?.tripType || viewingQuote.tripType || 'ONE_WAY';
        const tripLabel = tripMap[tripCode] || tripCode;
        const isSelfDrive = qd?.rentalType === 'SELF_DRIVE';
        const showReturn = Boolean(
          qd?.returnDate &&
          (qd?.pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripCode))
        );
        const days = qd?.totalRentalDays || 1;
        const formatReadable = (dStr) => {
          if (!dStr) return 'To be confirmed';
          const m = String(dStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (m) {
            return new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10))).toLocaleDateString('en-IN', {
              timeZone: 'UTC',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
          }
          return String(dStr);
        };
        const chargeRows = qd
          ? [
              { label: 'Toll Charges', item: qd.charges?.toll },
              { label: 'Parking Charges', item: qd.charges?.parking },
              ...(!isSelfDrive ? [{ label: 'Driver Food Charges', item: qd.charges?.driverFood }] : []),
              { label: 'Fuel Charges', item: qd.charges?.fuel },
            ].filter((r) => r.item && r.item.status !== 'NOT_APPLICABLE')
          : [];
        const hasExtraActuals = chargeRows.some((r) => r.item.status === 'EXTRA_AS_ACTUALS');
        const showReturnPolicy = qd
          ? (qd.appliesReturnPolicy !== undefined
              ? qd.appliesReturnPolicy
              : qd.pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripCode))
          : false;

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(3px)',
              zIndex: 10001,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.75rem',
            }}
            onClick={() => setViewingQuote(null)}
          >
            <div
              className="aj-enq-modal-dialog"
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '14px',
                maxWidth: '560px',
                width: '100%',
                padding: '1.25rem 1.35rem',
                boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
                maxHeight: '92vh',
                overflowY: 'auto',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: '0.75rem', borderBottom: '1px solid #E2E8F0', marginBottom: '0.9rem' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0284C7', textTransform: 'uppercase' }}>
                    AJ Travels Pune • Quotation #Q-{viewingQuote.id.slice(-6).toUpperCase()}
                  </div>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0F172A', margin: '0.2rem 0 0 0' }}>
                    {qd?.customerName || selectedEnquiry.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingQuote(null)}
                  style={{ width: '30px', height: '30px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B' }}
                >
                  <X size={15} />
                </button>
              </div>

              {/* Trip Details */}
              <div className="aj-admin-2col" style={{ fontSize: '0.82rem', marginBottom: '0.9rem', gap: '0.55rem 1rem', paddingBottom: '0.85rem', borderBottom: '1px solid #F1F5F9' }}>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>WhatsApp Number</span>
                  <strong style={{ color: '#0F172A' }}>{qd?.customerPhone || selectedEnquiry.phone || 'N/A'}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Status</span>
                  <strong style={{ color: '#0F172A' }}>{viewingQuote.bookingId ? 'BOOKED' : viewingQuote.status}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Pickup Location</span>
                  <strong style={{ color: '#0F172A' }}>{qd?.pickupLocation || selectedEnquiry.pickup}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Destination</span>
                  <strong style={{ color: '#0F172A' }}>{qd?.destination || selectedEnquiry.destination}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Vehicle</span>
                  <strong style={{ color: '#0F172A' }}>{qd?.vehicleDisplay || viewingQuote.vehicleName || viewingQuote.vehicleCategory}</strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Trip &amp; Rental Type</span>
                  <strong style={{ color: '#0F172A' }}>
                    {tripLabel} ({isSelfDrive ? 'Vehicle Only (Self-drive)' : 'With Driver'})
                  </strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Pickup Date</span>
                  <strong style={{ color: '#0F172A' }}>{formatReadable(qd?.pickupDate || selectedEnquiry.travelDate)}</strong>
                </div>
                {showReturn && (
                  <div>
                    <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Return Date &amp; Duration</span>
                    <strong style={{ color: '#0F172A' }}>
                      {formatReadable(qd.returnDate)} ({days} {days === 1 ? 'Day' : 'Days'})
                    </strong>
                  </div>
                )}
              </div>

              {/* Fare Breakdown (Additive Charges Only) */}
              <div style={{ fontSize: '0.82rem', marginBottom: '0.9rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0284C7', marginBottom: '0.45rem' }}>
                  FARE BREAKDOWN (INCLUDED IN TOTAL)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', color: '#334155' }}>
                  {qd ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>
                          {qd.pricingType === 'PER_DAY'
                            ? `Vehicle Rent (${days} ${days === 1 ? 'Day' : 'Days'} × ₹${Number(qd.rateAmount).toLocaleString('en-IN')}/day)`
                            : 'Fixed Trip Fare'}
                        </span>
                        <strong>
                          {qd.pricingType === 'PER_DAY'
                            ? `₹${Number(qd.totalVehicleRent ?? (Number(qd.rateAmount) || 0) * days).toLocaleString('en-IN')}`
                            : `₹${Number(qd.rateAmount ?? viewingQuote.baseFare).toLocaleString('en-IN')}`}
                        </strong>
                      </div>
                      {chargeRows
                        .filter((r) => r.item.status === 'FIXED')
                        .map(({ label, item }) => (
                          <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{label}</span>
                            <strong>₹{Number(item.amount || 0).toLocaleString('en-IN')}</strong>
                          </div>
                        ))}
                    </>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Base Fare</span>
                        <strong>₹{Number(viewingQuote.baseFare || 0).toLocaleString('en-IN')}</strong>
                      </div>
                      {viewingQuote.tollCharges > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Toll Charges</span>
                          <strong>₹{Number(viewingQuote.tollCharges).toLocaleString('en-IN')}</strong>
                        </div>
                      )}
                      {viewingQuote.parkingCharges > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Parking Charges</span>
                          <strong>₹{Number(viewingQuote.parkingCharges).toLocaleString('en-IN')}</strong>
                        </div>
                      )}
                      {viewingQuote.driverAllowance > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Driver Allowance</span>
                          <strong>₹{Number(viewingQuote.driverAllowance).toLocaleString('en-IN')}</strong>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div style={{
                  marginTop: '0.65rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                  <div>
                    <span style={{ fontWeight: 800, color: '#15803D', display: 'block' }}>Total Quoted Amount</span>
                    {hasExtraActuals && (
                      <span style={{ fontSize: '0.7rem', color: '#166534' }}>
                        Charges marked as excluded are payable separately.
                      </span>
                    )}
                  </div>
                  <strong style={{ fontSize: '1.15rem', color: '#0F172A' }}>
                    ₹{Number(qd?.totalQuotedAmount ?? viewingQuote.totalFare ?? 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              {/* KM Allowance & Applicable Terms (Non-Additive Items) */}
              {qd && (qd.totalKmCovered > 0 || qd.extraKmCharge > 0 || chargeRows.some((r) => r.item.status !== 'FIXED')) && (
                <div style={{ fontSize: '0.8rem', marginBottom: '0.9rem', padding: '0.65rem 0.8rem', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0284C7', marginBottom: '0.4rem' }}>
                    KM ALLOWANCE &amp; CHARGE TERMS
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', color: '#334155' }}>
                    {qd.totalKmCovered > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Total KM Covered</span>
                        <strong>{qd.totalKmCovered} km</strong>
                      </div>
                    )}
                    {qd.extraKmCharge > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Extra KM Charge (beyond limit)</span>
                        <strong>₹{Number(qd.extraKmCharge).toLocaleString('en-IN')}/km</strong>
                      </div>
                    )}
                    {chargeRows
                      .filter((r) => r.item.status !== 'FIXED')
                      .map(({ label, item }) => (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>{label}</span>
                          <strong>{item.status === 'INCLUDED' ? 'Included in Fare' : 'Excluded (Payable Separately)'}</strong>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {qd?.additionalInfo && (
                <div style={{ fontSize: '0.78rem', color: '#334155', marginBottom: '0.75rem' }}>
                  <strong style={{ display: 'block', fontSize: '0.72rem', color: '#0284C7', marginBottom: '0.15rem' }}>
                    ADDITIONAL INFORMATION
                  </strong>
                  <span>{qd.additionalInfo}</span>
                </div>
              )}

              {showReturnPolicy && (
                <div style={{ fontSize: '0.76rem', color: '#475569', backgroundColor: '#F8FAFC', padding: '0.6rem 0.75rem', borderRadius: '8px', marginBottom: '0.9rem' }}>
                  <strong style={{ display: 'block', fontSize: '0.7rem', color: '#0F172A', marginBottom: '0.15rem' }}>
                    RENTAL CONDITIONS
                  </strong>
                  <span>
                    The vehicle must be returned by midnight (12:00 AM) at the end of the final rental day. If the rental extends beyond midnight, an additional day&apos;s rental charges will apply.
                  </span>
                </div>
              )}

              {/* Modal Footer Actions */}
              <div className="quote-preview-actions" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap', paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0' }}>
                <button
                  type="button"
                  disabled={Boolean(downloadingPdfId)}
                  onClick={() => handleDownloadQuotePdf(selectedEnquiry.id, viewingQuote)}
                  style={{
                    padding: '0.5rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#F8FAFC',
                    color: '#0F172A',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: downloadingPdfId === viewingQuote.id ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  {downloadingPdfId === viewingQuote.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  <span>{downloadingPdfId ? 'Preparing PDF…' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSendExistingQuoteWhatsApp(viewingQuote)}
                  style={{
                    padding: '0.5rem 0.95rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#16A34A',
                    color: '#FFFFFF',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <MessageSquare size={14} />
                  <span>Send on WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewingQuote(null)}
                  style={{
                    padding: '0.5rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Manual Phone-Call Enquiry Modal */}
      {isNewEnquiryOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 10000,
          }}
          onClick={() => !creatingEnquiry && setIsNewEnquiryOpen(false)}
        >
          <div
            className="aj-enq-modal-dialog"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              padding: '1.5rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
              position: 'relative',
              maxHeight: '92vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => !creatingEnquiry && setIsNewEnquiryOpen(false)}
              style={{
                position: 'absolute',
                top: '1.25rem',
                right: '1.25rem',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#64748B'
              }}
            >
              <X size={16} />
            </button>

            <div style={{ marginBottom: '1.15rem', paddingRight: '2rem' }}>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                color: '#0284C7',
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}>
                Direct Phone / WhatsApp Enquiry
              </span>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', margin: '0.2rem 0 0 0' }}>
                New Phone Enquiry
              </h2>
              <p style={{ fontSize: '0.76rem', color: '#64748B', margin: '0.25rem 0 0 0' }}>
                Enter customer &amp; trip details to save the enquiry and immediately open the quotation builder.
              </p>
            </div>

            <form onSubmit={handleCreateManualEnquiry}>
              <div className="aj-admin-2col" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={newEnquiryForm.name}
                    onChange={(e) => setNewEnquiryForm((p) => ({ ...p, name: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                    WhatsApp / Mobile Number *
                  </label>
                  <input
                    type="tel" inputMode="tel"
                    required
                    placeholder="e.g. 9876543210"
                    value={newEnquiryForm.phone}
                    onChange={(e) => setNewEnquiryForm((p) => ({ ...p, phone: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div className="aj-admin-2col" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                    Pickup Location *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Wakad, Pune"
                    value={newEnquiryForm.pickup}
                    onChange={(e) => setNewEnquiryForm((p) => ({ ...p, pickup: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                    Drop Destination *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mumbai Airport T2"
                    value={newEnquiryForm.destination}
                    onChange={(e) => setNewEnquiryForm((p) => ({ ...p, destination: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div className="aj-admin-2col" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                    Travel Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={newEnquiryForm.travelDate}
                    onChange={(e) => setNewEnquiryForm((p) => ({ ...p, travelDate: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                    Preferred Vehicle
                  </label>
                  <select
                    value={newEnquiryForm.vehicle}
                    onChange={(e) => setNewEnquiryForm((p) => ({ ...p, vehicle: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.82rem',
                      backgroundColor: '#FFFFFF',
                      boxSizing: 'border-box'
                    }}
                  >
                    {VEHICLE_OPTIONS.filter((v) => v !== 'Other').map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: '1.15rem' }}>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>
                  Trip Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Flight details, pickup landmark, luggage notes..."
                  value={newEnquiryForm.message}
                  onChange={(e) => setNewEnquiryForm((p) => ({ ...p, message: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div className="aj-quote-action-row" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setIsNewEnquiryOpen(false)}
                  disabled={creatingEnquiry}
                  style={{
                    padding: '0.6rem 1.2rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    background: '#FFFFFF',
                    color: '#475569',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingEnquiry}
                  style={{
                    padding: '0.6rem 1.4rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#0284C7',
                    color: '#FFFFFF',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: creatingEnquiry ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  {creatingEnquiry ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  <span>Save &amp; Prepare Quotation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
