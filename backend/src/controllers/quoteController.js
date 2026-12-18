// ============================================================
// Quotation Controller — Lifecycle, Pricing & Booking Conversion
// AJ Travels — Website & Admin Dashboard Quotation Workflow
// (Pure Website & Admin Driven — Zero WhatsApp Involvement)
// ============================================================

const crypto = require('crypto');
const prisma = require('../utils/prisma');
const { AppError } = require('../middleware/errorHandler');
const { generateQuotationPdfBuffer } = require('../services/quotePdfService');

/**
 * Mask phone number for customer privacy on public quote review (e.g. +91 98•••••210)
 */
// Helper: Resolve configured extra distance and extra hour rates from DB
async function resolveAdditionalRates(pickupStr, dropStr, vehicleCategory, tripType, termsStr = null) {
  // Check if explicit rates were embedded in terms
  if (termsStr) {
    const metaMatch = termsStr.match(/<!--EXTRA_CHARGES:(.+?)-->/);
    if (metaMatch) {
      try {
        const parsed = JSON.parse(metaMatch[1]);
        if (parsed && (parsed.extraKmRate || parsed.extraHourRate || parsed.includedKm)) {
          const parsedIncl = parsed.includedKm !== undefined && parsed.includedKm !== null && parsed.includedKm !== '' && Number(parsed.includedKm) > 0
            ? parseFloat(parsed.includedKm)
            : null;
          return {
            isConfigured: true,
            extraKmRate: parsed.extraKmRate ? parseFloat(parsed.extraKmRate) : null,
            extraHourRate: parsed.extraHourRate ? parseFloat(parsed.extraHourRate) : null,
            includedKm: parsedIncl,
            freeWaitingMinutes: parsed.freeWaitingMinutes ? parseInt(parsed.freeWaitingMinutes, 10) : 30,
            notice: parsedIncl
              ? `Conditional charges. Apply only when included distance (${parsedIncl} km) or waiting duration is exceeded.`
              : 'Conditional charges. Apply only when extra detour distance or driver waiting duration is requested.',
          };
        }
      } catch (e) {}
    }
  }

  // Fallback: Dynamically query configured fare from DB
  if (!prisma.fare || typeof prisma.fare.findFirst !== 'function') {
    return {
      isConfigured: false,
      extraKmRate: null,
      extraHourRate: null,
      includedKm: null,
      freeWaitingMinutes: null,
      notice: 'Conditional charges not configured for this corridor.',
    };
  }

  try {
    const pickupLower = (pickupStr || '').toLowerCase();
    const dropLower = (dropStr || '').toLowerCase();

    const isPuneToMumbai = pickupLower.includes('pune') && dropLower.includes('mumbai');
    const isMumbaiToPune = pickupLower.includes('mumbai') && dropLower.includes('pune');

    let routeNamePattern = null;
    if (isPuneToMumbai) routeNamePattern = 'Pune → Mumbai';
    else if (isMumbaiToPune) routeNamePattern = 'Mumbai → Pune';

    const fare = await prisma.fare.findFirst({
      where: {
        isActive: true,
        tripType: tripType || 'ONE_WAY',
        ...(routeNamePattern && {
          route: {
            routeName: { contains: routeNamePattern, mode: 'insensitive' }
          }
        }),
        vehicle: {
          category: { equals: vehicleCategory, mode: 'insensitive' }
        }
      },
      include: {
        fareWaiting: true,
        vehicle: true,
      }
    });

    if (fare) {
      const extraKm = fare.perKmFare > 0 ? fare.perKmFare : null;
      const extraHour = fare.fareWaiting && fare.fareWaiting.enabled && fare.fareWaiting.perHourCharge > 0
        ? fare.fareWaiting.perHourCharge
        : null;
      const fareIncl = fare.includedKm && Number(fare.includedKm) > 0 ? parseFloat(fare.includedKm) : null;

      return {
        isConfigured: Boolean(extraKm || extraHour || fareIncl),
        extraKmRate: extraKm,
        extraHourRate: extraHour,
        includedKm: fareIncl,
        freeWaitingMinutes: fare.fareWaiting?.freeMinutes || 30,
        notice: fareIncl
          ? `Conditional charges. Apply only when included distance (${fareIncl} km) or waiting duration is exceeded.`
          : 'Conditional charges. Apply only when extra detour distance or driver waiting duration is requested.',
      };
    }
  } catch (err) {
    console.warn('[Quote] Error resolving configured additional rates:', err.message);
  }

  return {
    isConfigured: false,
    extraKmRate: null,
    extraHourRate: null,
    includedKm: null,
    freeWaitingMinutes: null,
    notice: 'Conditional charges not configured for this custom corridor. Please contact dispatch for specific limits.',
  };
}

function parseQuoteDetails(termsStr) {
  if (!termsStr || typeof termsStr !== 'string') return null;
  const match = termsStr.match(/<!--QUOTE_DETAILS:([\s\S]+?)-->/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function cleanTermsText(termsStr) {
  if (!termsStr) return 'Driver allowance included. Tolls paid as actuals or included as per quote.';
  return termsStr
    .replace(/<!--QUOTE_DETAILS:[\s\S]+?-->/g, '')
    .replace(/<!--EXTRA_CHARGES:[\s\S]+?-->/g, '')
    .trim();
}

function normalizePhoneDigits(phone) {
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

function calculateCalendarDays(pickupStr, returnStr) {
  if (!pickupStr || !returnStr) return null;
  const pMatch = String(pickupStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  const rMatch = String(returnStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!pMatch || !rMatch) return null;
  const utcStart = Date.UTC(parseInt(pMatch[1], 10), parseInt(pMatch[2], 10) - 1, parseInt(pMatch[3], 10));
  const utcEnd = Date.UTC(parseInt(rMatch[1], 10), parseInt(rMatch[2], 10) - 1, parseInt(rMatch[3], 10));
  if (isNaN(utcStart) || isNaN(utcEnd)) return null;
  return Math.floor((utcEnd - utcStart) / 86400000) + 1;
}

function isValidIsoDateStr(val) {
  if (!val || typeof val !== 'string') return false;
  const m = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

const ALLOWED_SIMPLIFIED_TRIP_TYPES = [
  'ONE_WAY',
  'ROUND_TRIP',
  'LOCAL',
  'AIRPORT_TRANSFER',
  'OUTSTATION_RENTAL',
];
const ALLOWED_RENTAL_TYPES = ['WITH_DRIVER', 'SELF_DRIVE'];
const ALLOWED_PRICING_TYPES = ['FIXED', 'PER_DAY'];
const ALLOWED_CHARGE_STATUSES = ['INCLUDED', 'EXTRA_AS_ACTUALS', 'FIXED', 'NOT_APPLICABLE'];

function maskPhoneForPublic(phone) {
  if (!phone) return '';
  const cleaned = phone.replace(/[^\d]/g, '');
  if (cleaned.length < 10) return phone;
  const last3 = cleaned.slice(-3);
  const first2 = cleaned.length > 10 ? cleaned.slice(0, 4) : cleaned.slice(0, 2);
  return `+${first2}•••••${last3}`;
}

/**
 * Helper to handle Prisma table-not-found errors gracefully
 * when remote database migration is pending approval
 */
function handleMigrationPendingError(err, next) {
  if (
    err.code === 'P2021' ||
    (err.message && (err.message.includes('does not exist') || err.message.includes('relation "quotes"')))
  ) {
    return next(
      new AppError(
        'Database migration pending: The "quotes" table has not yet been applied to the remote database. Please apply the migration script before creating quotations.',
        503
      )
    );
  }
  return next(err);
}

/**
 * POST /api/enquiries/admin/:id/quote — Admin Prepares & Issues Quotation
 * Operates purely within the application without automatic messaging.
 */
const prepareQuote = (req, res, next) => saveQuote(req, res, next);

const saveQuote = async (req, res, next, createdEnquiry) => {
  try {
    const { id: enquiryId } = req.params;
    const {
      vehicleCategory,
      vehicleName,
      tripType = 'ONE_WAY',
      baseFare,
      tollCharges = 0,
      driverAllowance = 0,
      parkingCharges = 0,
      inclusions,
      exclusions,
      terms,
      validHours = 48,
    } = req.body;

    if (!enquiryId) {
      return next(new AppError('Enquiry ID is required.', 400));
    }

    const enquiry = createdEnquiry ?? await prisma.enquiry.findUnique({
      where: { id: enquiryId },
    });

    if (!enquiry) {
      return next(new AppError('Enquiry not found.', 404));
    }

    // Check if simplified quotation builder payload was submitted
    const isSimplifiedFlow = Boolean(
      req.body.pricingType ||
      req.body.rentalType ||
      req.body.charges ||
      req.body.rateAmount !== undefined ||
      req.body.vehicleType
    );

    if (isSimplifiedFlow) {
      const resolvedCustomerName = (req.body.customerName ?? enquiry.name ?? '').trim() || 'Customer';
      const resolvedPhoneRaw = (req.body.customerPhone ?? enquiry.phone ?? '').trim();
      const cleanPhone = normalizePhoneDigits(resolvedPhoneRaw);
      const resolvedPickup = (req.body.pickupLocation ?? enquiry.pickup ?? '').trim();
      const resolvedDestination = (req.body.destination ?? enquiry.destination ?? '').trim();

      if (!resolvedCustomerName) {
        return next(new AppError('Customer name is required.', 400));
      }
      if (!/^\d{10,15}$/.test(cleanPhone)) {
        return next(new AppError('Please enter a valid 10-digit WhatsApp number.', 400));
      }
      if (!resolvedPickup) {
        return next(new AppError('Pickup location is required.', 400));
      }
      if (!resolvedDestination) {
        return next(new AppError('Destination is required.', 400));
      }

      const resolvedTripType = ALLOWED_SIMPLIFIED_TRIP_TYPES.includes(tripType) ? tripType : 'ONE_WAY';
      const resolvedRentalType = ALLOWED_RENTAL_TYPES.includes(req.body.rentalType) ? req.body.rentalType : 'WITH_DRIVER';
      const resolvedPricingType = ALLOWED_PRICING_TYPES.includes(req.body.pricingType) ? req.body.pricingType : 'FIXED';
      const isSelfDrive = resolvedRentalType === 'SELF_DRIVE';

      const vehicleType = (req.body.vehicleType || req.body.vehicleCategory || '').trim();
      if (!vehicleType) {
        return next(new AppError('Vehicle type is required.', 400));
      }
      const customVehicleName = (req.body.customVehicleName || '').trim();
      if (vehicleType === 'Other' && !customVehicleName) {
        return next(new AppError('Please enter the custom vehicle name.', 400));
      }
      const resolvedVehicleDisplay = vehicleType === 'Other' ? customVehicleName : vehicleType;

      const pickupDateStr = (req.body.pickupDate || '').trim();
      if (!isValidIsoDateStr(pickupDateStr)) {
        return next(new AppError('Please select a valid pickup date.', 400));
      }

      const requiresReturnDate =
        resolvedPricingType === 'PER_DAY' ||
        ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(resolvedTripType);

      let returnDateStr = (req.body.returnDate || '').trim();
      if (requiresReturnDate && !returnDateStr) {
        returnDateStr = pickupDateStr;
      }

      let totalRentalDays = 1;
      if (returnDateStr) {
        if (!isValidIsoDateStr(returnDateStr)) {
          return next(new AppError('Please select a valid return date.', 400));
        }
        const computedDays = calculateCalendarDays(pickupDateStr, returnDateStr);
        if (computedDays === null || computedDays < 1) {
          return next(new AppError('Return date cannot be earlier than pickup date.', 400));
        }
        totalRentalDays = computedDays;
      }

      const rateAmount = Number(req.body.rateAmount);
      if (!Number.isFinite(rateAmount) || rateAmount <= 0) {
        return next(
          new AppError(
            resolvedPricingType === 'PER_DAY'
              ? 'Rent per day must be a valid number greater than zero.'
              : 'Fixed trip fare must be a valid number greater than zero.',
            400
          )
        );
      }

      const kmAllowanceType = req.body.kmAllowanceType === 'PER_DAY' ? 'PER_DAY' : 'TOTAL_TRIP';
      let kmCoveredNum = 0;
      if (req.body.kmCovered !== undefined && req.body.kmCovered !== null && req.body.kmCovered !== '') {
        kmCoveredNum = Number(req.body.kmCovered);
        if (!Number.isFinite(kmCoveredNum) || kmCoveredNum < 0) {
          return next(new AppError('KM covered cannot be negative.', 400));
        }
      }
      const totalKmCovered =
        kmCoveredNum > 0
          ? kmAllowanceType === 'PER_DAY'
            ? parseFloat((kmCoveredNum * totalRentalDays).toFixed(2))
            : parseFloat(kmCoveredNum.toFixed(2))
          : 0;

      let extraKmChargeNum = 0;
      if (req.body.extraKmCharge !== undefined && req.body.extraKmCharge !== null && req.body.extraKmCharge !== '') {
        extraKmChargeNum = Number(req.body.extraKmCharge);
        if (!Number.isFinite(extraKmChargeNum) || extraKmChargeNum < 0) {
          return next(new AppError('Extra KM charge cannot be negative.', 400));
        }
      }

      const rawCharges = req.body.charges || {};
      const normalizeCharge = (key, defaultStatus) => {
        if (isSelfDrive && key === 'driverFood') {
          return { status: 'NOT_APPLICABLE', amount: 0 };
        }
        const item = rawCharges[key] || {};
        const st = ALLOWED_CHARGE_STATUSES.includes(item.status) ? item.status : defaultStatus;
        if (st === 'FIXED') {
          const amt = Number(item.amount);
          if (!Number.isFinite(amt) || amt < 0) {
            throw new AppError(`Fixed amount for ${key} charges must be zero or greater.`, 400);
          }
          return { status: st, amount: parseFloat(amt.toFixed(2)) };
        }
        return { status: st, amount: 0 };
      };

      let normalizedCharges;
      try {
        normalizedCharges = {
          toll: normalizeCharge('toll', 'INCLUDED'),
          parking: normalizeCharge('parking', 'EXTRA_AS_ACTUALS'),
          driverFood: normalizeCharge('driverFood', isSelfDrive ? 'NOT_APPLICABLE' : 'INCLUDED'),
          fuel: normalizeCharge('fuel', 'INCLUDED'),
        };
      } catch (chargeErr) {
        return next(chargeErr);
      }

      const totalVehicleRent =
        resolvedPricingType === 'PER_DAY'
          ? parseFloat((rateAmount * totalRentalDays).toFixed(2))
          : parseFloat(rateAmount.toFixed(2));

      const fixedAdditionalTotal =
        normalizedCharges.toll.amount +
        normalizedCharges.parking.amount +
        normalizedCharges.driverFood.amount +
        normalizedCharges.fuel.amount;

      const serverCalculatedTotal = parseFloat((totalVehicleRent + fixedAdditionalTotal).toFixed(2));
      const additionalInfo = typeof req.body.additionalInfo === 'string' ? req.body.additionalInfo.trim().slice(0, 600) : '';

      const includedParts = ['Vehicle rental'];
      const actualParts = [];
      const chargeLabels = {
        toll: 'Toll charges',
        parking: 'Parking charges',
        driverFood: 'Driver food charges',
        fuel: 'Fuel charges',
      };
      for (const [k, label] of Object.entries(chargeLabels)) {
        const ch = normalizedCharges[k];
        if (ch.status === 'INCLUDED' || (ch.status === 'FIXED' && ch.amount > 0)) {
          includedParts.push(label);
        } else if (ch.status === 'EXTRA_AS_ACTUALS') {
          actualParts.push(label);
        }
      }
      if (extraKmChargeNum > 0) {
        actualParts.push(`Extra KM (₹${extraKmChargeNum}/km beyond limit)`);
      }

      const finalInclusions = `${includedParts.join(', ')}.`;
      const finalExclusions = actualParts.length > 0 ? `${actualParts.join(', ')} payable extra.` : 'None.';

      const appliesReturnPolicy =
        typeof req.body.appliesReturnPolicy === 'boolean'
          ? req.body.appliesReturnPolicy
          : resolvedPricingType === 'PER_DAY' ||
            ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(resolvedTripType);

      const readableTerms = appliesReturnPolicy
        ? 'The vehicle must be returned by midnight (12:00 AM) at the end of the final rental day. If the rental extends beyond midnight, an additional day\'s rental charges will apply.'
        : 'Pay directly to chauffeur on trip arrival.';

      const quoteDetails = {
        version: 2,
        customerName: resolvedCustomerName,
        customerPhone: cleanPhone,
        pickupLocation: resolvedPickup,
        destination: resolvedDestination,
        pickupDate: pickupDateStr,
        returnDate: returnDateStr || null,
        totalRentalDays,
        vehicleType,
        customVehicleName: vehicleType === 'Other' ? customVehicleName : '',
        vehicleDisplay: resolvedVehicleDisplay,
        tripType: resolvedTripType,
        rentalType: resolvedRentalType,
        pricingType: resolvedPricingType,
        rateAmount: parseFloat(rateAmount.toFixed(2)),
        totalVehicleRent,
        kmCovered: kmCoveredNum,
        kmAllowanceType,
        totalKmCovered,
        extraKmCharge: parseFloat(extraKmChargeNum.toFixed(2)),
        additionalInfo,
        charges: normalizedCharges,
        appliesReturnPolicy,
        totalQuotedAmount: serverCalculatedTotal,
      };

      const extraChargesMeta = {
        extraKmRate: extraKmChargeNum > 0 ? extraKmChargeNum : null,
        extraHourRate: null,
        includedKm: totalKmCovered > 0 ? totalKmCovered : null,
      };

      const finalTerms = `${readableTerms}\n<!--QUOTE_DETAILS:${JSON.stringify(quoteDetails)}--><!--EXTRA_CHARGES:${JSON.stringify(extraChargesMeta)}-->`;
      const quoteToken = crypto.randomBytes(24).toString('hex');
      const numValidHours = Math.min(168, Math.max(1, parseInt(validHours, 10) || 48));
      const validUntil = new Date(Date.now() + numValidHours * 3600 * 1000);

      const quoteData = {
        enquiryId: enquiry.id,
        vehicleCategory: vehicleType === 'Other' ? 'OTHER' : vehicleType.toUpperCase().replace(/\s+/g, '_'),
        vehicleName: resolvedVehicleDisplay,
        tripType: resolvedTripType,
        baseFare: totalVehicleRent,
        tollCharges: normalizedCharges.toll.amount,
        driverAllowance: normalizedCharges.driverFood.amount,
        parkingCharges: normalizedCharges.parking.amount,
        totalFare: serverCalculatedTotal,
        inclusions: finalInclusions,
        exclusions: finalExclusions,
        terms: finalTerms,
        status: 'QUOTED',
        quoteToken,
        validUntil,
      };

      let quote;
      try {
        const [, newQuote] = await prisma.$transaction([
          prisma.quote.updateMany({
            where: {
              enquiryId: enquiry.id,
              status: 'QUOTED',
            },
            data: {
              status: 'SUPERSEDED',
            },
          }),
          prisma.quote.create({
            data: quoteData,
          }),
          prisma.enquiry.update({
            where: { id: enquiry.id },
            data: {
              name: resolvedCustomerName,
              phone: cleanPhone,
              pickup: resolvedPickup,
              destination: resolvedDestination,
              travelDate: returnDateStr && returnDateStr !== pickupDateStr ? `${pickupDateStr} to ${returnDateStr}` : pickupDateStr,
              vehicle: resolvedVehicleDisplay,
              status: 'CONTACTED',
            },
          }),
        ]);
        quote = newQuote;
      } catch (dbErr) {
        return handleMigrationPendingError(dbErr, next);
      }

      return res.status(201).json({
        success: true,
        message: `Quotation saved successfully for ₹${serverCalculatedTotal}.`,
        data: {
          ...quote,
          terms: readableTerms,
          quoteDetails,
          additionalCharges: {
            isConfigured: Boolean(extraKmChargeNum > 0 || totalKmCovered > 0),
            extraKmRate: extraKmChargeNum > 0 ? extraKmChargeNum : null,
            extraHourRate: null,
            includedKm: totalKmCovered > 0 ? totalKmCovered : null,
          },
        },
      });
    }

    if (!vehicleCategory || !vehicleCategory.trim()) {
      return next(new AppError('Vehicle category is required.', 400));
    }

    const numBase = parseFloat(baseFare);
    if (isNaN(numBase) || numBase <= 0) {
      return next(new AppError('Base fare must be a valid number greater than zero.', 400));
    }

    const numToll = Math.max(0, parseFloat(tollCharges) || 0);
    const numDriver = Math.max(0, parseFloat(driverAllowance) || 0);
    const numParking = Math.max(0, parseFloat(parkingCharges) || 0);

    // Strict server-side total recalculation: frontend cannot dictate total
    const serverCalculatedTotal = parseFloat((numBase + numToll + numDriver + numParking).toFixed(2));

    const numValidHours = Math.min(168, Math.max(1, parseInt(validHours, 10) || 48));
    const validUntil = new Date(Date.now() + numValidHours * 3600 * 1000);

    // Cryptographically secure, unguessable acceptance token
    const quoteToken = crypto.randomBytes(24).toString('hex');

    const resolvedTripType = ['ONE_WAY', 'ROUND_TRIP', 'LOCAL'].includes(tripType) ? tripType : 'ONE_WAY';

    // Auto-harmonize Inclusions and Exclusions with parking charges
    let finalInclusions = inclusions && inclusions.trim() ? inclusions.trim() : 'Vehicle rental, fuel, experienced chauffeur, and highway tolls.';
    let finalExclusions = exclusions && exclusions.trim() ? exclusions.trim() : 'Airport/station parking charges, extra hour/km over limit.';

    if (numParking > 0) {
      // If customer is paying for parking in the quote, remove parking from exclusions
      finalExclusions = finalExclusions
        .replace(/airport\/station\s*parking\s*(charges)?/gi, '')
        .replace(/parking\s*charges/gi, '')
        .replace(/,\s*,/g, ',')
        .replace(/^\s*,\s*|\s*,\s*$/g, '')
        .trim();
      if (!finalExclusions) {
        finalExclusions = 'Extra kilometre/hour charges over package limit, night travel allowance (if applicable).';
      }

      // Ensure inclusions explicitly mentions airport/station parking
      if (!/parking/i.test(finalInclusions)) {
        finalInclusions = finalInclusions.replace(/\.\s*$/, '') + ', and airport/station parking.';
      }
    }

    // Additional Conditional Charges (Extra distance & Extra hour rates)
    let extraKmNum = req.body.extraKmRate !== undefined && req.body.extraKmRate !== null && req.body.extraKmRate !== ''
      ? parseFloat(req.body.extraKmRate)
      : null;
    let extraHourNum = req.body.extraHourRate !== undefined && req.body.extraHourRate !== null && req.body.extraHourRate !== ''
      ? parseFloat(req.body.extraHourRate)
      : null;
    let includedKmNum = req.body.includedKm !== undefined && req.body.includedKm !== null && req.body.includedKm !== '' && Number(req.body.includedKm) > 0
      ? parseFloat(req.body.includedKm)
      : null;

    // If not supplied explicitly, resolve from DB
    if (extraKmNum === null && extraHourNum === null) {
      const autoRates = await resolveAdditionalRates(enquiry.pickup, enquiry.destination, vehicleCategory.trim(), resolvedTripType);
      if (autoRates.isConfigured) {
        extraKmNum = autoRates.extraKmRate;
        extraHourNum = autoRates.extraHourRate;
        includedKmNum = autoRates.includedKm;
      }
    }

    const rawTerms = terms && terms.trim() ? terms.trim() : 'Driver allowance included. Tolls paid as actuals or included as per quote.';
    const extraChargesMeta = {
      extraKmRate: extraKmNum,
      extraHourRate: extraHourNum,
      includedKm: includedKmNum,
    };
    const finalTerms = `${cleanTermsText(rawTerms)}\n<!--EXTRA_CHARGES:${JSON.stringify(extraChargesMeta)}-->`;

    const quoteData = {
      enquiryId: enquiry.id,
      vehicleCategory: vehicleCategory.trim(),
      vehicleName: vehicleName && vehicleName.trim() ? vehicleName.trim() : vehicleCategory.trim(),
      tripType: resolvedTripType,
      baseFare: numBase,
      tollCharges: numToll,
      driverAllowance: numDriver,
      parkingCharges: numParking,
      totalFare: serverCalculatedTotal,
      inclusions: finalInclusions,
      exclusions: finalExclusions,
      terms: finalTerms,
      status: 'QUOTED',
      quoteToken,
      validUntil,
    };

    let quote;
    try {
      // Execute atomically in a single batch roundtrip (prevents interactive transaction timeout over WAN)
      const [, newQuote] = await prisma.$transaction([
        // 1. Mark existing pending quotes for this enquiry as SUPERSEDED
        prisma.quote.updateMany({
          where: {
            enquiryId: enquiry.id,
            status: 'QUOTED',
          },
          data: {
            status: 'SUPERSEDED',
          },
        }),

        // 2. Create the new quote with status QUOTED
        prisma.quote.create({
          data: quoteData,
        }),

        // 3. Update enquiry status to CONTACTED
        prisma.enquiry.update({
          where: { id: enquiry.id },
          data: { status: 'CONTACTED' },
        }),
      ]);
      quote = newQuote;
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    return res.status(201).json({
      success: true,
      message: `Quotation #${quote.id.slice(-6).toUpperCase()} created successfully for ₹${serverCalculatedTotal}.`,
      data: {
        ...quote,
        terms: cleanTermsText(quote.terms),
        additionalCharges: {
          isConfigured: Boolean(extraKmNum || extraHourNum || includedKmNum),
          extraKmRate: extraKmNum,
          extraHourRate: extraHourNum,
          includedKm: includedKmNum,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/enquiries/admin/:id/quotes — Admin View Quotes for an Enquiry
 */
const getEnquiryQuotes = async (req, res, next) => {
  try {
    const { id: enquiryId } = req.params;

    try {
      const quotes = await prisma.quote.findMany({
        where: { enquiryId },
        orderBy: { createdAt: 'desc' },
        include: {
          booking: {
            select: {
              id: true,
              status: true,
              fareTotal: true,
              createdAt: true,
            },
          },
        },
      });

      const enrichedQuotes = await Promise.all(
        quotes.map(async (q) => {
          const addCharges = await resolveAdditionalRates(null, null, q.vehicleCategory, q.tripType, q.terms);
          return {
            ...q,
            terms: cleanTermsText(q.terms),
            quoteDetails: parseQuoteDetails(q.terms),
            additionalCharges: addCharges,
          };
        })
      );

      return res.json({
        success: true,
        count: enrichedQuotes.length,
        data: enrichedQuotes,
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/quotes/:token — Public Customer Quote View (Safe Sanitized Payload)
 */
const getPublicQuoteByToken = async (req, res, next) => {
  try {
    const { token } = req.params;

    if (!token || token.length < 20) {
      return next(new AppError('Invalid quotation reference token.', 400));
    }

    let quote;
    try {
      quote = await prisma.quote.findUnique({
        where: { quoteToken: token },
        include: {
          enquiry: {
            select: {
              id: true,
              name: true,
              phone: true,
              pickup: true,
              destination: true,
              travelDate: true,
            },
          },
        },
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    if (!quote) {
      return next(new AppError('Quotation not found or link has expired.', 404));
    }

    // Dynamic Expiry Check
    const now = new Date();
    const isExpired = now > quote.validUntil;
    let resolvedStatus = quote.status;

    if (isExpired && quote.status === 'QUOTED') {
      resolvedStatus = 'EXPIRED';
      // Asynchronously update persisted state
      prisma.quote.update({
        where: { id: quote.id },
        data: { status: 'EXPIRED' },
      }).catch(() => {});
    }

    // Harmonize inclusions/exclusions dynamically for customer view
    let displayInclusions = quote.inclusions || 'Vehicle rental, fuel, experienced chauffeur, and highway tolls.';
    let displayExclusions = quote.exclusions;

    if (quote.parkingCharges > 0) {
      if (!/parking/i.test(displayInclusions)) {
        displayInclusions = displayInclusions.replace(/\.\s*$/, '') + ', and airport/station parking.';
      }
      if (displayExclusions) {
        displayExclusions = displayExclusions
          .replace(/airport\/station\s*parking\s*(charges)?/gi, '')
          .replace(/parking\s*charges/gi, '')
          .replace(/,\s*,/g, ',')
          .replace(/^\s*,\s*|\s*,\s*$/g, '')
          .trim();
        if (!displayExclusions) {
          displayExclusions = 'Extra kilometre/hour charges over package limit, night travel allowance (if applicable).';
        }
      }
    }

    // Public sanitized representation (Never expose internal IDs, passwords, or administrative notes)
    const sanitizedPayload = {
      quoteRef: quote.id.slice(-6).toUpperCase(),
      enquiryRef: quote.enquiry.id.slice(-6).toUpperCase(),
      bookingRef: quote.bookingId ? quote.bookingId.slice(-6).toUpperCase() : null,
      customerName: quote.enquiry.name,
      maskedPhone: maskPhoneForPublic(quote.enquiry.phone),
      pickup: quote.enquiry.pickup,
      destination: quote.enquiry.destination,
      travelDate: quote.enquiry.travelDate || 'Flexible / To be confirmed',
      vehicleCategory: quote.vehicleCategory,
      vehicleName: quote.vehicleName,
      tripType: quote.tripType,
      baseFare: quote.baseFare,
      tollCharges: quote.tollCharges,
      driverAllowance: quote.driverAllowance,
      parkingCharges: quote.parkingCharges,
      totalFare: quote.totalFare,
      inclusions: displayInclusions,
      exclusions: displayExclusions,
      terms: cleanTermsText(quote.terms),
      additionalCharges: await resolveAdditionalRates(
        quote.enquiry.pickup,
        quote.enquiry.destination,
        quote.vehicleCategory,
        quote.tripType,
        quote.terms
      ),
      status: resolvedStatus,
      validUntil: quote.validUntil,
      isExpired,
      sentAt: quote.sentAt,
      acceptedAt: quote.acceptedAt,
    };

    return res.json({
      success: true,
      data: sanitizedPayload,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/quotes/:token/accept — Customer Explicitly Accepts Quote
 * Operates purely on the website without sending notifications.
 */
const acceptQuote = async (req, res, next) => {
  try {
    const { token } = req.params;

    let quote;
    try {
      quote = await prisma.quote.findUnique({
        where: { quoteToken: token },
        include: { enquiry: true },
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    if (!quote) {
      return next(new AppError('Quotation not found.', 404));
    }

    if (quote.status === 'ACCEPTED') {
      return res.json({
        success: true,
        message: 'This quotation has already been accepted.',
        data: {
          status: 'ACCEPTED',
          acceptedAt: quote.acceptedAt,
          bookingId: quote.bookingId || null,
          bookingRef: quote.bookingId ? quote.bookingId.slice(-6).toUpperCase() : null,
        },
      });
    }

    if (quote.status === 'SUPERSEDED') {
      return next(
        new AppError(
          'This quotation has been superseded by a more recent quote. Please contact AJ Travels for your latest quotation.',
          400
        )
      );
    }

    if (quote.status === 'DECLINED') {
      return next(new AppError('This quotation was previously declined.', 400));
    }

    if (new Date() > quote.validUntil || quote.status === 'EXPIRED') {
      await prisma.quote.update({
        where: { id: quote.id },
        data: { status: 'EXPIRED' },
      });
      return next(new AppError('This quotation has expired. Please contact AJ Travels for an updated quote.', 400));
    }

    if (quote.status !== 'QUOTED') {
      return next(new AppError(`Quote cannot be accepted in current status: ${quote.status}`, 400));
    }

    const acceptedAt = new Date();
    await prisma.quote.update({
      where: { id: quote.id },
      data: {
        status: 'ACCEPTED',
        acceptedAt,
      },
    });

    return res.json({
      success: true,
      message: 'Thank you! You have accepted the quotation. Our travel desk will review and confirm vehicle allocation.',
      data: {
        status: 'ACCEPTED',
        acceptedAt,
        bookingId: quote.bookingId || null,
        bookingRef: quote.bookingId ? quote.bookingId.slice(-6).toUpperCase() : null,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/quotes/:token/decline — Customer Declines Quote
 * Operates purely on the website without sending notifications.
 */
const declineQuote = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { reason } = req.body;

    let quote;
    try {
      quote = await prisma.quote.findUnique({
        where: { quoteToken: token },
        include: { enquiry: true },
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    if (!quote) {
      return next(new AppError('Quotation not found.', 404));
    }

    if (quote.status === 'ACCEPTED') {
      return next(new AppError('Quotation is already accepted and cannot be declined.', 400));
    }

    if (quote.status === 'SUPERSEDED') {
      return next(
        new AppError(
          'This quotation has been superseded by a more recent quote and cannot be declined.',
          400
        )
      );
    }

    const declinedAt = new Date();
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : null;

    await prisma.quote.update({
      where: { id: quote.id },
      data: {
        status: 'DECLINED',
        declinedAt,
        declinedReason: cleanReason,
      },
    });

    return res.json({
      success: true,
      message: 'Quotation declined. Thank you for your feedback.',
      data: {
        status: 'DECLINED',
        declinedAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/enquiries/admin/:id/quotes/:quoteId/convert-to-booking
 * Converts an ACCEPTED quotation into a confirmed booking.
 * Idempotent, atomic transaction with concurrency safeguards.
 * Does NOT require WhatsApp or third-party gateways.
 */
const convertToBooking = async (req, res, next) => {
  try {
    const { id: enquiryId, quoteId } = req.params;

    let initialQuote;
    try {
      initialQuote = await prisma.quote.findUnique({
        where: { id: quoteId },
        include: { enquiry: true },
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    if (!initialQuote || initialQuote.enquiryId !== enquiryId) {
      return next(new AppError('Quotation not found for this enquiry.', 404));
    }

    // SAFEGUARD 1: Strict Acceptance Gate
    if (initialQuote.status !== 'ACCEPTED') {
      return next(
        new AppError(
          `Cannot convert to booking. Quotation must be explicitly ACCEPTED by the customer first. Current status: ${initialQuote.status}.`,
          400
        )
      );
    }

    // SAFEGUARD 2: Idempotency Protection — already converted
    if (initialQuote.bookingId) {
      return next(
        new AppError(
          `A booking has already been created for this quotation (Booking #${initialQuote.bookingId.slice(-6).toUpperCase()}).`,
          409
        )
      );
    }

    // SAFEGUARD 3: Atomic Transaction with concurrency guard
    let bookingResult;
    try {
      bookingResult = await prisma.$transaction(async (tx) => {
        // Re-read quote inside transaction for locking
        const lockedQuote = await tx.quote.findUnique({
          where: { id: initialQuote.id },
          include: { enquiry: true },
        });

        if (lockedQuote.bookingId) {
          throw new AppError('A booking has already been created for this quotation.', 409);
        }
        if (lockedQuote.status !== 'ACCEPTED') {
          throw new AppError('Quotation is not in ACCEPTED status.', 400);
        }

        const enquiry = lockedQuote.enquiry;
        const lockedQuoteDetails = parseQuoteDetails(lockedQuote.terms);

        // Parse travel date & time safely from quoteDetails, enquiry.travelDate, or current date
        let validPickupDate = new Date();
        let validPickupTime = '08:00 AM';

        const dateSource = lockedQuoteDetails?.pickupDate || enquiry.travelDate;
        if (dateSource) {
          const rawStr = String(dateSource).trim();

          // Check for time pattern e.g. "06:30 AM", "6:30 PM", "18:30", "06:30"
          const timeMatch = rawStr.match(/(\d{1,2}:\d{2}(?:\s*(?:AM|PM|am|pm))?)/);
          if (timeMatch) {
            let t = timeMatch[1].trim();
            if (!/AM|PM/i.test(t)) {
              const [h, m] = t.split(':');
              let hour = parseInt(h, 10);
              const ampm = hour >= 12 ? 'PM' : 'AM';
              hour = hour % 12 || 12;
              t = `${hour.toString().padStart(2, '0')}:${m} ${ampm}`;
            }
            validPickupTime = t.toUpperCase();
          }

          const datePart = rawStr.split(/\s+at\s+|\s+/)[0];
          const parsed = new Date(datePart);
          if (!isNaN(parsed.getTime())) {
            validPickupDate = parsed;
          } else {
            const fullParsed = new Date(rawStr);
            if (!isNaN(fullParsed.getTime())) {
              validPickupDate = fullParsed;
            }
          }
        }

        // Truthful payment display structure: PAY_TO_DRIVER on arrival
        const fareDetails = {
          tripType: lockedQuote.tripType,
          baseFare: lockedQuote.baseFare,
          toll: lockedQuote.tollCharges,
          driverAllowance: lockedQuote.driverAllowance,
          parking: lockedQuote.parkingCharges,
          total: lockedQuote.totalFare,
          quoteId: lockedQuote.id,
          enquiryId: enquiry.id,
          ...(lockedQuoteDetails && { quoteDetails: lockedQuoteDetails }),
          paymentInfo: {
            paymentStatus: 'PAY_TO_DRIVER',
            paymentMethod: 'Pay to Driver (Cash / UPI on Arrival)',
            isPhoneVerified: true,
            isSimulated: false,
            verifiedAt: new Date().toISOString(),
          },
        };

        // 1. Create Booking
        const newBooking = await tx.booking.create({
          data: {
            tripType: lockedQuote.tripType,
            pickupDate: validPickupDate,
            pickupTime: validPickupTime,
            passengers: 1,
            pickupAddress: lockedQuoteDetails?.pickupLocation || enquiry.pickup,
            dropAddress: lockedQuoteDetails?.destination || enquiry.destination,
            fareTotal: lockedQuote.totalFare,
            fareDetails: JSON.stringify(fareDetails),
            status: 'CONFIRMED',
            customerName: lockedQuoteDetails?.customerName || enquiry.name,
            customerPhone: lockedQuoteDetails?.customerPhone || enquiry.phone,
            notes: `Converted from Customer Enquiry #${enquiry.id.slice(-6).toUpperCase()} & Quote #${lockedQuote.id.slice(-6).toUpperCase()}`,
            enquiryId: enquiry.id,
            quoteId: lockedQuote.id,
          },
        });

        // 2. Link Booking to Quote
        await tx.quote.update({
          where: { id: lockedQuote.id },
          data: { bookingId: newBooking.id },
        });

        // 3. Mark Enquiry as RESOLVED
        await tx.enquiry.update({
          where: { id: enquiry.id },
          data: { status: 'RESOLVED' },
        });

        return { booking: newBooking, quote: lockedQuote, enquiry };
      }, {
        maxWait: 15000,
        timeout: 30000,
      });
    } catch (txErr) {
      return handleMigrationPendingError(txErr, next);
    }

    return res.status(201).json({
      success: true,
      message: `Booking #${bookingResult.booking.id.slice(-6).toUpperCase()} confirmed successfully from accepted quotation!`,
      data: bookingResult.booking,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/enquiries/admin/:id/quotes/:quoteId/status
 * Allows admin to manually mark a quotation as ACCEPTED or DECLINED
 * based on customer confirmation via WhatsApp or phone call.
 */
const adminUpdateQuoteStatus = async (req, res, next) => {
  try {
    const { id: enquiryId, quoteId } = req.params;
    const { status, reason } = req.body || {};

    const allowedStatuses = ['ACCEPTED', 'DECLINED'];
    if (!status || !allowedStatuses.includes(status)) {
      return next(new AppError(`Status must be one of: ${allowedStatuses.join(', ')}`, 400));
    }

    let quote;
    try {
      quote = await prisma.quote.findUnique({
        where: { id: quoteId },
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    if (!quote || quote.enquiryId !== enquiryId) {
      return next(new AppError('Quotation not found for this enquiry.', 404));
    }

    if (quote.bookingId) {
      return next(
        new AppError(
          `A booking (#${quote.bookingId.slice(-6).toUpperCase()}) has already been created for this quotation.`,
          409
        )
      );
    }

    if (quote.status === 'SUPERSEDED') {
      return next(new AppError('Superseded quotation status cannot be modified.', 400));
    }

    const now = new Date();
    const cleanReason =
      typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : null;

    const updateData =
      status === 'ACCEPTED'
        ? {
            status: 'ACCEPTED',
            acceptedAt: now,
            declinedAt: null,
            declinedReason: null,
          }
        : {
            status: 'DECLINED',
            declinedAt: now,
            declinedReason: cleanReason || 'Declined by customer via WhatsApp / Phone',
            acceptedAt: null,
          };

    let updated;
    try {
      updated = await prisma.quote.update({
        where: { id: quote.id },
        data: updateData,
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    return res.json({
      success: true,
      message: `Quotation #${updated.id.slice(-6).toUpperCase()} marked as ${status}.`,
      data: {
        ...updated,
        terms: cleanTermsText(updated.terms),
        quoteDetails: parseQuoteDetails(updated.terms),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/enquiries/admin/:id/quotes/:quoteId/pdf
 * Generates and streams an on-demand branded PDF for a saved quotation.
 */
const downloadQuotePdf = async (req, res, next) => {
  try {
    const { id: enquiryId, quoteId } = req.params;

    let quote;
    try {
      quote = await prisma.quote.findUnique({
        where: { id: quoteId },
        include: { enquiry: true },
      });
    } catch (dbErr) {
      return handleMigrationPendingError(dbErr, next);
    }

    if (!quote || quote.enquiryId !== enquiryId) {
      return next(new AppError('Quotation not found for this enquiry.', 404));
    }

    const addCharges = await resolveAdditionalRates(
      quote.enquiry?.pickup,
      quote.enquiry?.destination,
      quote.vehicleCategory,
      quote.tripType,
      quote.terms
    );

    const enrichedQuote = {
      ...quote,
      terms: cleanTermsText(quote.terms),
      quoteDetails: parseQuoteDetails(quote.terms),
      additionalCharges: addCharges,
    };

    const pdfBuffer = await generateQuotationPdfBuffer({
      quote: enrichedQuote,
      enquiry: quote.enquiry,
    });

    const quoteRef = `Q-${quote.id.slice(-6).toUpperCase()}`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="AJ-Travels-Quotation-${quoteRef}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/enquiries/admin/quick-quote — Atomically creates Phone Enquiry + Quotation
 */
const quickCreateQuote = async (req, res, next) => {
  try {
    const resolvedCustomerName = (req.body.customerName || '').trim() || 'Customer';
    const rawPhone = (req.body.customerPhone || '').trim();
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      return next(new AppError('Please enter a valid 10-digit mobile number.', 400));
    }
    const cleanPhone = digits.length === 10 ? `91${digits}` : digits;

    const pickup = (req.body.pickupLocation || '').trim();
    const destination = (req.body.destination || '').trim();
    if (!pickup || !destination) {
      return next(new AppError('Pickup location and destination are required.', 400));
    }

    const vehicleLabel =
      req.body.vehicleType === 'Other'
        ? (req.body.customVehicleName || 'Custom Vehicle').trim()
        : (req.body.vehicleType || 'Sedan').trim();

    const travelDate = req.body.returnDate && req.body.returnDate !== req.body.pickupDate
      ? `${req.body.pickupDate} to ${req.body.returnDate}`
      : (req.body.pickupDate || null);

    const createdEnquiry = await prisma.enquiry.create({
      data: {
        name: resolvedCustomerName,
        phone: cleanPhone,
        pickup,
        destination,
        travelDate,
        vehicle: vehicleLabel,
        message: 'Manual Phone Enquiry (Quick Quotation)',
        status: 'NEW',
      },
    });

    // Reuse the newly created enquiry; rollback enquiry if quote creation fails
    req.params.id = createdEnquiry.id;
    req.body.customerName = resolvedCustomerName;

    const originalNext = next;
    let quoteFailed = false;
    await saveQuote(req, res, async (err) => {
      quoteFailed = true;
      try {
        await prisma.enquiry.delete({ where: { id: createdEnquiry.id } });
      } catch (_) {}
      return originalNext(err);
    }, createdEnquiry);

    if (quoteFailed) return;
  } catch (err) {
    next(err);
  }
};

module.exports = {
  adminUpdateQuoteStatus,
  downloadQuotePdf,
  parseQuoteDetails,
  cleanTermsText,
  prepareQuote,
  quickCreateQuote,
  getEnquiryQuotes,
  getPublicQuoteByToken,
  acceptQuote,
  declineQuote,
  convertToBooking,
};
