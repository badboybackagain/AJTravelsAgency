// ============================================================
// Packages Controller — Unified Tour & Travel Packages
// Reuses `local_vehicles` table (category = 'PACKAGE') with zero DB migration.
// ============================================================

const prisma = require('../utils/prisma');
const { AppError } = require('../middleware/errorHandler');

const DEFAULT_FACILITIES = {
  food: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  hotelStay: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  sightseeing: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  fuel: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  toll: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  parking: { status: 'NOT_APPLICABLE', details: '', amount: '' },
  driverFood: { status: 'NOT_APPLICABLE', details: '', amount: '' },
};

function slugifyPackageName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatDurationLabel(days, nights, fallbackDuration = '') {
  const d = parseInt(days, 10);
  const n = parseInt(nights, 10);
  if (Number.isFinite(d) && d > 0) {
    const dayStr = `${d} ${d === 1 ? 'Day' : 'Days'}`;
    if (Number.isFinite(n) && n > 0) {
      const nightStr = `${n} ${n === 1 ? 'Night' : 'Nights'}`;
      return `${dayStr} / ${nightStr}`;
    }
    return dayStr;
  }
  return fallbackDuration || '1 Day';
}

function normalizeFacilities(raw) {
  const result = {};
  for (const key of Object.keys(DEFAULT_FACILITIES)) {
    const item = raw && typeof raw === 'object' ? raw[key] : null;
    const status = ['INCLUDED', 'EXTRA', 'NOT_APPLICABLE'].includes(item?.status)
      ? item.status
      : 'NOT_APPLICABLE';
    result[key] = {
      status,
      details: status === 'NOT_APPLICABLE' ? '' : String(item?.details || '').trim(),
      amount: status === 'EXTRA' ? String(item?.amount || '').trim() : '',
    };
  }
  return result;
}

function normalizeVehiclesArray(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof val === 'string' && val.trim()) {
    return val.split(',').map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

// Full-trip pricing belongs only to this package, independent of route excess-km rates.
function calculateEstimate(body) {
  if (body.pricingType !== 'DISTANCE') return;
  const fare = body.distanceFare || {};
  const vehicles = normalizeVehiclesArray(body.availableVehicles);
  if (vehicles.length !== 1 || !['Round Trip', 'One Way'].includes(fare.tripType)) {
    throw new AppError('Select one vehicle and a trip type for distance pricing.', 400);
  }
  function number(value, minimum) {
    const n = Number(value);
    if (!['string', 'number'].includes(typeof value) || !/^\d+(\.\d{1,2})?$/.test(String(value)) ||
        n < minimum || n > 10000000) throw new AppError('Invalid distance or charge amount.', 400);
    return n;
  }
  const km = number(fare.km, 0.01);
  const rate = number(fare.rate, 0.01);
  const permit = fare.permit == null || fare.permit === '' ? null : number(fare.permit, 0);
  const charges = fare.charges ?? [];
  if (!Array.isArray(charges) || charges.length > 30) throw new AppError('Invalid custom charges.', 400);
  const extras = charges.map(item => {
    if (typeof item?.name !== 'string' || !item.name.trim() || item.name.length > 100)
      throw new AppError('Enter a custom charge name.', 400);
    return { name: item.name.trim(), amount: number(item.amount, 0) };
  });
  const base = Math.round(Math.round(km * 100) * Math.round(rate * 100) / 100);
  const total = extras.reduce((sum, item) => sum + Math.round(item.amount * 100),
    base + Math.round(permit * 100));
  if (!Number.isSafeInteger(total) || !base) throw new AppError('Invalid fare total.', 400);
  body.distanceFare = { tripType: fare.tripType, km, rate, permit, charges: extras, base: base / 100 };
  body.packagePrice = total / 100;
  body.kmCovered = '';
  body.extraKmCharge = '';
}

function serializePackageMeta(body) {
  const pricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST', 'DISTANCE'].includes(body.pricingType)
    ? body.pricingType
    : body.priceOnRequest
      ? 'ON_REQUEST'
      : 'FIXED';
  const priceOnRequest = pricingType === 'ON_REQUEST';
  const durationDays = body.durationDays ? Math.max(1, parseInt(body.durationDays, 10) || 1) : null;
  const durationNights = body.durationNights !== undefined && body.durationNights !== ''
    ? Math.max(0, parseInt(body.durationNights, 10) || 0)
    : null;
  const duration = formatDurationLabel(durationDays, durationNights, (body.duration || '').trim());

  const customFacilities = Array.isArray(body.customFacilities)
    ? body.customFacilities
        .filter((f) => f && String(f.name || '').trim())
        .map((f) => ({
          name: String(f.name).trim(),
          status: f.status === 'EXTRA' ? 'EXTRA' : 'INCLUDED',
          details: String(f.details || '').trim(),
        }))
    : [];

  const placesCovered = Array.isArray(body.placesCovered)
    ? body.placesCovered.map((p) => String(p).trim()).filter(Boolean)
    : [];

  const itinerary = Array.isArray(body.itinerary)
    ? body.itinerary
        .filter((item) => item && (String(item.title || '').trim() || String(item.description || '').trim()))
        .map((item, idx) => ({
          day: parseInt(item.day, 10) || idx + 1,
          title: String(item.title || '').trim(),
          description: String(item.description || '').trim(),
        }))
    : [];

  return JSON.stringify({
    slug: (body.slug || slugifyPackageName(body.name)).trim(),
    pickupLocation: (body.pickupLocation || 'Pune').trim(),
    destination: (body.destination || '').trim(),
    durationDays,
    durationNights,
    duration,
    availableVehicles: normalizeVehiclesArray(body.availableVehicles),
    pricingType,
    priceOnRequest,
    packagePrice: priceOnRequest ? 0 : Math.max(0, parseFloat(body.packagePrice) || 0),
    priceConfirmedByOwner: pricingType !== 'DISTANCE',
    ...(pricingType === 'DISTANCE' && { distanceFare: body.distanceFare }),
    kmCovered: (body.kmCovered ?? '').toString().trim(),
    extraKmCharge: (body.extraKmCharge ?? '').toString().trim(),
    facilities: normalizeFacilities(body.facilities),
    customFacilities,
    placesCovered,
    itinerary,
    description: (body.description || '').trim(),
    additionalConditions: (body.additionalConditions || '').trim(),
  });
}

function formatPackageRow(row) {
  let meta = {};
  if (row.description) {
    try {
      meta = JSON.parse(row.description);
    } catch (_) {
      meta = { description: row.description };
    }
  }

  const pricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST', 'DISTANCE'].includes(meta.pricingType)
    ? meta.pricingType
    : meta.priceOnRequest === false && row.baseFare > 0
      ? 'FIXED'
      : 'ON_REQUEST';
  const priceOnRequest = pricingType === 'ON_REQUEST';
  const packagePrice = priceOnRequest ? 0 : parseFloat(meta.packagePrice ?? row.baseFare ?? 0);

  const vehiclesArr = normalizeVehiclesArray(meta.availableVehicles);

  return {
    id: row.id,
    slug: meta.slug || slugifyPackageName(row.name),
    name: row.name,
    image: row.image || '/assets/pkg-mahabaleshwar.jpg',
    pickupLocation: meta.pickupLocation || row.city || 'Pune',
    destination: meta.destination || '',
    durationDays: meta.durationDays ?? null,
    durationNights: meta.durationNights ?? null,
    duration: formatDurationLabel(meta.durationDays, meta.durationNights, meta.duration || ''),
    availableVehicles: vehiclesArr,
    pricingType,
    priceOnRequest,
    packagePrice,
    ...(pricingType === 'DISTANCE' && { distanceFare: meta.distanceFare }),
    kmCovered: meta.kmCovered ?? '',
    extraKmCharge: meta.extraKmCharge ?? '',
    facilities: normalizeFacilities(meta.facilities),
    customFacilities: Array.isArray(meta.customFacilities) ? meta.customFacilities : [],
    placesCovered: Array.isArray(meta.placesCovered) ? meta.placesCovered : [],
    itinerary: Array.isArray(meta.itinerary) ? meta.itinerary : [],
    description: meta.description || '',
    additionalConditions: meta.additionalConditions || '',
    isPublished: Boolean(row.isActive),
    displayOrder: row.displayOrder || 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Allow the local preview server to supply its own storage without replacing Prisma globally.
const packageTable = req => req.app?.locals?.packageTable ?? prisma.localVehicle;

const listPublicPackages = async (req, res, next) => {
  try {
    const rows = await packageTable(req).findMany({
      where: { category: 'PACKAGE', isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const packages = rows.map(formatPackageRow);
    res.json({ success: true, data: packages, count: packages.length });
  } catch (err) {
    next(err);
  }
};

const getPublicPackageBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    if (!slug) {
      return next(new AppError('Package slug is required.', 400));
    }

    const rows = await packageTable(req).findMany({
      where: { category: 'PACKAGE', isActive: true },
    });

    const formatted = rows.map(formatPackageRow);
    const match = formatted.find((p) => p.slug === slug || p.id === slug);

    if (!match) {
      return next(new AppError('Package not found.', 404));
    }

    res.json({ success: true, data: match });
  } catch (err) {
    next(err);
  }
};

const listAdminPackages = async (req, res, next) => {
  try {
    const rows = await packageTable(req).findMany({
      where: { category: 'PACKAGE' },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const packages = rows.map(formatPackageRow);
    res.json({ success: true, data: packages, count: packages.length });
  } catch (err) {
    next(err);
  }
};

const createPackage = async (req, res, next) => {
  try {
    calculateEstimate(req.body);
    const { name, image, pickupLocation, destination, pricingType, priceOnRequest, packagePrice, isPublished } = req.body;
    if (!name || !name.trim()) {
      return next(new AppError('Package name is required.', 400));
    }
    if (!destination || !destination.trim()) {
      return next(new AppError('Destination is required.', 400));
    }

    const resolvedPricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST', 'DISTANCE'].includes(pricingType)
      ? pricingType
      : priceOnRequest
        ? 'ON_REQUEST'
        : 'FIXED';
    const isOnRequest = resolvedPricingType === 'ON_REQUEST';
    const numericPrice = isOnRequest ? 0 : Math.max(0, parseFloat(packagePrice) || 0);
    if (!isOnRequest && numericPrice <= 0) {
      return next(new AppError('Please enter a valid package amount or select Price on Request.', 400));
    }

    const created = await packageTable(req).create({
      data: {
        name: name.trim(),
        city: (pickupLocation || 'Pune').trim(),
        category: 'PACKAGE',
        image: (image || '/assets/pkg-mahabaleshwar.jpg').trim(),
        description: serializePackageMeta({ ...req.body, pricingType: resolvedPricingType }),
        seatingCapacity: 4,
        durationHours: 24,
        baseFare: numericPrice,
        extraHourCharge: 0,
        parkingEnabled: false,
        parkingAmount: 0,
        status: 'AVAILABLE',
        isActive: isPublished !== undefined ? Boolean(isPublished) : true,
      },
    });

    res.status(201).json({
      success: true,
      message: `Package "${created.name}" created successfully.`,
      data: formatPackageRow(created),
    });
  } catch (err) {
    next(err);
  }
};

const updatePackage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await packageTable(req).findUnique({ where: { id } });
    if (!existing || existing.category !== 'PACKAGE') {
      return next(new AppError('Package not found.', 404));
    }

    // Support quick publish/unpublish toggle
    if (
      Object.keys(req.body).length === 1 &&
      req.body.isPublished !== undefined
    ) {
      const updatedToggle = await packageTable(req).update({
        where: { id },
        data: { isActive: Boolean(req.body.isPublished) },
      });
      return res.json({
        success: true,
        message: `Package "${updatedToggle.name}" ${updatedToggle.isActive ? 'published' : 'unpublished'}.`,
        data: formatPackageRow(updatedToggle),
      });
    }

    const current = formatPackageRow(existing);
    const merged = { ...current, ...req.body };
    calculateEstimate(merged);

    if (!merged.name || !merged.name.trim()) {
      return next(new AppError('Package name is required.', 400));
    }
    if (!merged.destination || !merged.destination.trim()) {
      return next(new AppError('Destination is required.', 400));
    }

    const resolvedPricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST', 'DISTANCE'].includes(merged.pricingType)
      ? merged.pricingType
      : merged.priceOnRequest
        ? 'ON_REQUEST'
        : 'FIXED';
    const isOnRequest = resolvedPricingType === 'ON_REQUEST';
    const numericPrice = isOnRequest ? 0 : Math.max(0, parseFloat(merged.packagePrice) || 0);
    if (!isOnRequest && numericPrice <= 0) {
      return next(new AppError('Please enter a valid package amount or select Price on Request.', 400));
    }

    const updated = await packageTable(req).update({
      where: { id },
      data: {
        name: merged.name.trim(),
        city: (merged.pickupLocation || 'Pune').trim(),
        image: (merged.image || '/assets/pkg-mahabaleshwar.jpg').trim(),
        description: serializePackageMeta({ ...merged, pricingType: resolvedPricingType }),
        baseFare: numericPrice,
        isActive: merged.isPublished !== undefined ? Boolean(merged.isPublished) : existing.isActive,
      },
    });

    res.json({
      success: true,
      message: `Package "${updated.name}" updated successfully.`,
      data: formatPackageRow(updated),
    });
  } catch (err) {
    next(err);
  }
};

const deletePackage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await packageTable(req).findUnique({ where: { id } });
    if (!existing || existing.category !== 'PACKAGE') {
      return next(new AppError('Package not found.', 404));
    }

    await packageTable(req).delete({ where: { id } });
    res.json({
      success: true,
      message: `Package "${existing.name}" deleted successfully.`,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  formatPackageRow,
  listPublicPackages,
  getPublicPackageBySlug,
  listAdminPackages,
  createPackage,
  updatePackage,
  deletePackage,
};
