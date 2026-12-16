import { businessConfig } from '../config/business.config';

export interface BookingDetails {
  from: string;
  to: string;
  pickup: string;
  destination: string;
  date: string;
  time: string;
  passengers: string;
  tripType: string;
  vehicle: string;
}

export function generateWhatsAppMessage(details: Partial<BookingDetails>): string {
  const pickupVal = details.pickup?.trim() || details.from || 'Not specified';
  const destVal = details.destination?.trim() || details.to || 'Not specified';

  const isMumbaiToPune = pickupVal.toLowerCase().includes('mumbai') && destVal.toLowerCase().includes('pune');
  const isPuneToMumbai = pickupVal.toLowerCase().includes('pune') && destVal.toLowerCase().includes('mumbai');

  let header = 'Hello, I would like to enquire about booking a cab trip.';
  if (isMumbaiToPune) {
    header = 'Hello, I would like to book a Mumbai to Pune trip.';
  } else if (isPuneToMumbai) {
    header = 'Hello, I would like to book a Pune to Mumbai trip.';
  } else if (pickupVal !== 'Not specified' && destVal !== 'Not specified') {
    header = `Hello, I would like to enquire about a ${pickupVal} to ${destVal} trip.`;
  }

  const dateVal = details.date || 'As soon as possible';
  const timeVal = details.time || 'Flexible';
  const passVal = details.passengers || '1-4';
  const tripVal = details.tripType || 'One Way';
  const vehicleVal = details.vehicle || 'Any Available';

  const message = `${header}

Pickup: ${pickupVal}
Destination: ${destVal}
Date: ${dateVal}
Time: ${timeVal}
Passengers: ${passVal}
Trip Type: ${tripVal}
Vehicle: ${vehicleVal}

Please share current vehicle availability and fare.`;

  return message;
}

export function getWhatsAppLink(details: Partial<BookingDetails>): string {
  const message = generateWhatsAppMessage(details);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${businessConfig.whatsapp}?text=${encoded}`;
}

export function getPhoneCallLink(): string {
  return businessConfig.phone ? `tel:${businessConfig.phone}` : '#';
}

/**
 * Normalizes a customer phone number to digits with country code (defaulting 10-digit numbers to 91).
 */
export function formatWaPhoneNumber(phone?: string | null): string {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return digits;
}

export interface ChargeItem {
  status: 'INCLUDED' | 'EXTRA_AS_ACTUALS' | 'FIXED' | 'NOT_APPLICABLE';
  amount?: number;
}

export interface QuoteDetailsSnapshot {
  version?: number;
  customerName?: string;
  customerPhone?: string;
  pickupLocation?: string;
  destination?: string;
  pickupDate?: string;
  returnDate?: string | null;
  totalRentalDays?: number;
  vehicleType?: string;
  customVehicleName?: string;
  vehicleDisplay?: string;
  tripType?: string;
  rentalType?: 'WITH_DRIVER' | 'SELF_DRIVE';
  pricingType?: 'FIXED' | 'PER_DAY';
  rateAmount?: number;
  totalVehicleRent?: number;
  kmCovered?: number;
  kmAllowanceType?: 'PER_DAY' | 'TOTAL_TRIP';
  totalKmCovered?: number;
  extraKmCharge?: number;
  additionalInfo?: string;
  charges?: {
    toll?: ChargeItem;
    parking?: ChargeItem;
    driverFood?: ChargeItem;
    fuel?: ChargeItem;
  };
  appliesReturnPolicy?: boolean;
  totalQuotedAmount?: number;
}

export interface QuotationWhatsAppInput {
  enquiry: {
    id?: string;
    name?: string;
    phone?: string;
    pickup?: string;
    destination?: string;
    travelDate?: string | null;
  };
  quote: {
    id?: string;
    vehicleCategory?: string;
    vehicleName?: string;
    tripType?: string;
    baseFare?: number | string;
    tollCharges?: number | string;
    driverAllowance?: number | string;
    parkingCharges?: number | string;
    totalFare?: number | string;
    inclusions?: string;
    exclusions?: string;
    terms?: string;
    validUntil?: string | Date;
    quoteDetails?: QuoteDetailsSnapshot | null;
    additionalCharges?: {
      isConfigured?: boolean;
      extraKmRate?: number | null;
      extraHourRate?: number | null;
      includedKm?: number | null;
    };
  };
  enquiryDisplayId?: string;
}

function formatCurrency(val: number | string | undefined): string {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

function formatReadableDate(dateStr?: string | null): string {
  if (!dateStr) return 'To be confirmed';
  const isoMatch = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const dt = new Date(Date.UTC(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, parseInt(isoMatch[3], 10)));
    return dt.toLocaleDateString('en-IN', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return String(dateStr).trim();
}

function extractQuoteDetailsFromTerms(terms?: string): QuoteDetailsSnapshot | null {
  if (!terms) return null;
  const m = terms.match(/<!--QUOTE_DETAILS:([\s\S]+?)-->/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]) as QuoteDetailsSnapshot;
  } catch {
    return null;
  }
}

export function generateQuotationWhatsAppMessage({ enquiry, quote }: QuotationWhatsAppInput): string {
  const details = quote?.quoteDetails || extractQuoteDetailsFromTerms(quote?.terms);

  const tripTypeMap: Record<string, string> = {
    ONE_WAY: 'One Way',
    ROUND_TRIP: 'Round Trip',
    LOCAL: 'Local Rental',
    AIRPORT_TRANSFER: 'Airport Transfer',
    OUTSTATION_RENTAL: 'Outstation Rental',
  };

  const customerName = details?.customerName || enquiry?.name || 'Customer';
  const pickup = details?.pickupLocation || enquiry?.pickup || 'As discussed';
  const destination = details?.destination || enquiry?.destination || 'As discussed';
  const tripCode = details?.tripType || quote?.tripType || 'ONE_WAY';
  const tripLabel = tripTypeMap[tripCode] || tripCode;
  const vehicle = details?.vehicleDisplay || quote?.vehicleName || quote?.vehicleCategory || 'Cab';

  if (details) {
    const isSelfDrive = details.rentalType === 'SELF_DRIVE';
    const rentalLabel = isSelfDrive ? 'Self-drive' : 'With Driver';
    const showReturn = Boolean(
      details.returnDate &&
      (details.pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripCode))
    );
    const days = details.totalRentalDays || 1;

    const lines: string[] = [
      `*AJ TRAVELS PUNE — Vehicle Rental Quotation*`,
      ``,
      `Dear ${customerName}, please find your trip quotation below.`,
      ``,
      `*TRIP DETAILS*`,
      `• *Route:* ${pickup} ➔ ${destination}`,
      `• *Vehicle:* ${vehicle} | *Trip:* ${tripLabel} (${rentalLabel})`,
      showReturn
        ? `• *Dates:* ${formatReadableDate(details.pickupDate)} to ${formatReadableDate(details.returnDate)} (${days} ${days === 1 ? 'Day' : 'Days'})`
        : `• *Pickup Date:* ${formatReadableDate(details.pickupDate)}`,
      ``,
      `*PRICING DETAILS*`,
    ];

    const rateLabel = details.pricingType === 'PER_DAY'
      ? `*Rent Per Day:* ${formatCurrency(details.rateAmount)}`
      : `*Fixed Trip Fare:* ${formatCurrency(details.rateAmount ?? details.totalVehicleRent)}`;

    const kmParts: string[] = [];
    if (details.totalKmCovered && Number(details.totalKmCovered) > 0) {
      kmParts.push(`${details.totalKmCovered} km included`);
    }
    if (details.extraKmCharge && Number(details.extraKmCharge) > 0) {
      kmParts.push(`Extra: ${formatCurrency(details.extraKmCharge)}/km`);
    }
    lines.push(kmParts.length > 0 ? `• ${rateLabel} (${kmParts.join(' • ')})` : `• ${rateLabel}`);

    const chargeEntries: Array<{ key: keyof NonNullable<QuoteDetailsSnapshot['charges']>; label: string }> = [
      { key: 'toll', label: 'Toll' },
      { key: 'parking', label: 'Parking' },
      ...(!isSelfDrive ? [{ key: 'driverFood' as const, label: 'Driver Food' }] : []),
      { key: 'fuel', label: 'Fuel' },
    ];

    let hasExtraAsActuals = false;
    const formattedCharges: string[] = [];
    for (const entry of chargeEntries) {
      const ch = details.charges?.[entry.key];
      if (!ch || ch.status === 'NOT_APPLICABLE') continue;
      if (ch.status === 'INCLUDED') {
        formattedCharges.push(`*${entry.label}:* Included`);
      } else if (ch.status === 'EXTRA_AS_ACTUALS') {
        formattedCharges.push(`*${entry.label}:* Excluded`);
        hasExtraAsActuals = true;
      } else if (ch.status === 'FIXED') {
        formattedCharges.push(`*${entry.label}:* ${formatCurrency(ch.amount || 0)}`);
      }
    }

    for (let i = 0; i < formattedCharges.length; i += 2) {
      const pair = formattedCharges.slice(i, i + 2);
      lines.push(`• ${pair.join(' | ')}`);
    }

    lines.push(``);
    const totalLine = `*Total Quoted Amount: ${formatCurrency(details.totalQuotedAmount ?? quote?.totalFare)}*`;
    lines.push(hasExtraAsActuals ? `${totalLine} _(excluded charges payable separately)_` : totalLine);

    if (details.additionalInfo && details.additionalInfo.trim()) {
      lines.push(``);
      lines.push(`*ADDITIONAL INFORMATION:* ${details.additionalInfo.trim()}`);
    }

    const includeReturnPolicy =
      details.appliesReturnPolicy !== undefined
        ? details.appliesReturnPolicy
        : details.pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripCode);

    if (includeReturnPolicy) {
      lines.push(``);
      lines.push(
        `*RENTAL CONDITIONS:* The vehicle must be returned by midnight (12:00 AM) at the end of the final rental day. If the rental extends beyond midnight, an additional day's rental charges will apply.`
      );
    }

    lines.push(``);
    lines.push(`Please reply to confirm your booking.`);
    lines.push(`Thank you — *AJ Travels Pune* | ${businessConfig.phoneDisplay} | www.ajtravelspune.com`);

    return lines.join('\n');
  }

  // Fallback for legacy quotations created before simplified details snapshot
  const baseFareNum = Number(quote?.baseFare) || 0;
  const tollNum = Number(quote?.tollCharges) || 0;
  const parkingNum = Number(quote?.parkingCharges) || 0;
  const driverNum = Number(quote?.driverAllowance) || 0;
  const totalNum = Number(quote?.totalFare) || (baseFareNum + tollNum + parkingNum + driverNum);

  const legacyLines: string[] = [
    `*AJ TRAVELS PUNE — Vehicle Rental Quotation*`,
    ``,
    `Dear ${customerName}, please find your trip quotation below.`,
    ``,
    `*TRIP DETAILS*`,
    `• *Route:* ${pickup} ➔ ${destination}`,
    `• *Vehicle:* ${vehicle} | *Trip:* ${tripLabel}`,
    `• *Pickup Date:* ${formatReadableDate(enquiry?.travelDate)}`,
    ``,
    `*PRICING DETAILS*`,
    `• *Base Fare:* ${formatCurrency(baseFareNum)}`,
  ];

  const legacyExtras: string[] = [];
  if (tollNum > 0) legacyExtras.push(`*Toll:* ${formatCurrency(tollNum)}`);
  if (parkingNum > 0) legacyExtras.push(`*Parking:* ${formatCurrency(parkingNum)}`);
  if (driverNum > 0) legacyExtras.push(`*Driver:* ${formatCurrency(driverNum)}`);
  if (quote?.additionalCharges?.includedKm) {
    legacyExtras.push(`*Included:* ${quote.additionalCharges.includedKm} km`);
  }
  if (quote?.additionalCharges?.extraKmRate) {
    legacyExtras.push(`*Extra KM:* ${formatCurrency(quote.additionalCharges.extraKmRate)}/km`);
  }
  for (let i = 0; i < legacyExtras.length; i += 2) {
    legacyLines.push(`• ${legacyExtras.slice(i, i + 2).join(' | ')}`);
  }

  legacyLines.push(``);
  legacyLines.push(`*Total Quoted Amount: ${formatCurrency(totalNum)}*`);
  legacyLines.push(``);
  legacyLines.push(`Please reply to confirm your booking.`);
  legacyLines.push(`Thank you — *AJ Travels Pune* | ${businessConfig.phoneDisplay} | www.ajtravelspune.com`);

  return legacyLines.join('\n');
}

export function getCustomerQuoteWhatsAppUrl(input: QuotationWhatsAppInput): string {
  const targetPhone = input.quote?.quoteDetails?.customerPhone || input.enquiry?.phone;
  const cleanPhone = formatWaPhoneNumber(targetPhone);
  const message = generateQuotationWhatsAppMessage(input);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
