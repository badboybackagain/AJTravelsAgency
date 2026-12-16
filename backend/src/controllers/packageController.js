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

const DEFAULT_INITIAL_PACKAGES = [
  {
    name: 'Ashtavinayak Darshan',
    slug: 'ashtavinayak-darshan',
    image: '/assets/pkg-ashtavinayak.jpg',
    pickupLocation: 'Pune',
    destination: 'Ashtavinayak Temples (8 Ganpati)',
    durationDays: 2,
    durationNights: 1,
    duration: '2 Days / 1 Night',
    availableVehicles: ['Sedan', 'Ertiga', 'Innova Crysta', 'Tempo Traveller 13 Seater'],
    pricingType: 'STARTING_FROM',
    priceOnRequest: false,
    packagePrice: 8499,
    kmCovered: '',
    extraKmCharge: '',
    facilities: { ...DEFAULT_FACILITIES },
    customFacilities: [],
    placesCovered: ['Morgaon', 'Siddhatek', 'Pali', 'Mahad', 'Theur', 'Lenyadri', 'Ozar', 'Ranjangaon'],
    itinerary: [],
    description:
      'Complete 2-day sacred Ashtavinayak Darshan yatra covering all eight auspicious Ganpati temples across Maharashtra with comfortable AC vehicles and experienced drivers.',
    additionalConditions: '',
    isPublished: true,
  },
  {
    name: 'Shirdi & Shani Shingnapur',
    slug: 'shirdi-and-shani-shingnapur',
    image: '/assets/pkg-shirdi.jpg',
    pickupLocation: 'Pune',
    destination: 'Shirdi & Shani Shingnapur',
    durationDays: 1,
    durationNights: 0,
    duration: '1 Day',
    availableVehicles: ['Sedan', 'Ertiga', 'Innova Crysta', 'Tempo Traveller 13 Seater'],
    pricingType: 'STARTING_FROM',
    priceOnRequest: false,
    packagePrice: 5999,
    kmCovered: '',
    extraKmCharge: '',
    facilities: { ...DEFAULT_FACILITIES },
    customFacilities: [],
    placesCovered: ['Shirdi Sai Baba Temple', 'Shani Shingnapur Temple'],
    itinerary: [],
    description:
      'Same-day peaceful pilgrimage trip from Pune to Shri Sai Baba Samadhi Mandir in Shirdi and Shani Shingnapur Temple with punctual doorstep pickup and drop.',
    additionalConditions: '',
    isPublished: true,
  },
  {
    name: 'Mahabaleshwar & Panchgani',
    slug: 'mahabaleshwar-and-panchgani',
    image: '/assets/pkg-mahabaleshwar.jpg',
    pickupLocation: 'Pune',
    destination: 'Mahabaleshwar & Panchgani',
    durationDays: 2,
    durationNights: 1,
    duration: '2 Days / 1 Night',
    availableVehicles: ['Sedan', 'Ertiga', 'Innova Crysta', 'Tempo Traveller 13 Seater'],
    pricingType: 'STARTING_FROM',
    priceOnRequest: false,
    packagePrice: 5999,
    kmCovered: '',
    extraKmCharge: '',
    facilities: { ...DEFAULT_FACILITIES },
    customFacilities: [],
    placesCovered: ['Panchgani Table Land', 'Mapro Garden', 'Venna Lake', 'Arthur Seat', 'Mahabaleshwar Temple'],
    itinerary: [],
    description:
      'Refreshing 2-day hill station getaway covering Panchgani Table Land, Mapro Garden, Venna Lake, Arthur Seat, and Mahabaleshwar viewpoints with hill-experienced drivers.',
    additionalConditions: '',
    isPublished: true,
  },
];

function serializePackageMeta(body) {
  const pricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST'].includes(body.pricingType)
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
    priceConfirmedByOwner: true,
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

  const LOCAL_PREVIEW_DEFAULTS = {
    'ashtavinayak-darshan': { price: 8499, image: '/assets/pkg-ashtavinayak.jpg' },
    'shirdi-and-shani-shingnapur': { price: 5999, image: '/assets/pkg-shirdi.jpg' },
    'mahabaleshwar-and-panchgani': { price: 5999, image: '/assets/pkg-mahabaleshwar.jpg' },
  };
  const resolvedSlug = meta.slug || slugifyPackageName(row.name);
  const previewDefault =
    process.env.NODE_ENV !== 'production' && !meta.priceConfirmedByOwner
      ? LOCAL_PREVIEW_DEFAULTS[resolvedSlug]
      : null;

  let pricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST'].includes(meta.pricingType)
    ? meta.pricingType
    : meta.priceOnRequest === false && row.baseFare > 0
      ? 'FIXED'
      : 'ON_REQUEST';
  let priceOnRequest = pricingType === 'ON_REQUEST';
  let packagePrice = priceOnRequest ? 0 : parseFloat(meta.packagePrice ?? row.baseFare ?? 0);

  if (previewDefault && priceOnRequest) {
    pricingType = 'STARTING_FROM';
    priceOnRequest = false;
    packagePrice = previewDefault.price;
  }

  const genericImages = new Set(['/assets/sedan.webp', '/assets/suv.webp', '/assets/luxury.jpg', '/assets/minibus.jpg']);
  const resolvedImage =
    previewDefault && (!row.image || genericImages.has(row.image))
      ? previewDefault.image
      : row.image || '/assets/pkg-mahabaleshwar.jpg';

  const vehiclesArr = normalizeVehiclesArray(meta.availableVehicles);

  return {
    id: row.id,
    slug: resolvedSlug,
    name: row.name,
    image: resolvedImage,
    pickupLocation: meta.pickupLocation || row.city || 'Pune',
    destination: meta.destination || '',
    durationDays: meta.durationDays ?? null,
    durationNights: meta.durationNights ?? null,
    duration: formatDurationLabel(meta.durationDays, meta.durationNights, meta.duration || ''),
    availableVehicles: vehiclesArr,
    pricingType,
    priceOnRequest,
    packagePrice,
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

async function ensureInitialPackagesSeeded() {
  const count = await prisma.localVehicle.count({
    where: { category: 'PACKAGE' },
  });
  if (count > 0) return;

  for (let i = 0; i < DEFAULT_INITIAL_PACKAGES.length; i++) {
    const pkg = DEFAULT_INITIAL_PACKAGES[i];
    await prisma.localVehicle.create({
      data: {
        name: pkg.name,
        city: pkg.pickupLocation,
        category: 'PACKAGE',
        image: pkg.image,
        description: serializePackageMeta(pkg),
        seatingCapacity: 4,
        durationHours: 24,
        baseFare: 0,
        extraHourCharge: 0,
        parkingEnabled: false,
        parkingAmount: 0,
        status: 'AVAILABLE',
        isActive: pkg.isPublished,
        displayOrder: i + 1,
      },
    });
  }
}

const listPublicPackages = async (req, res, next) => {
  try {
    await ensureInitialPackagesSeeded();
    const rows = await prisma.localVehicle.findMany({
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

    await ensureInitialPackagesSeeded();
    const rows = await prisma.localVehicle.findMany({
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
    await ensureInitialPackagesSeeded();
    const rows = await prisma.localVehicle.findMany({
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
    const { name, image, pickupLocation, destination, pricingType, priceOnRequest, packagePrice, isPublished } = req.body;
    if (!name || !name.trim()) {
      return next(new AppError('Package name is required.', 400));
    }
    if (!destination || !destination.trim()) {
      return next(new AppError('Destination is required.', 400));
    }

    const resolvedPricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST'].includes(pricingType)
      ? pricingType
      : priceOnRequest
        ? 'ON_REQUEST'
        : 'FIXED';
    const isOnRequest = resolvedPricingType === 'ON_REQUEST';
    const numericPrice = isOnRequest ? 0 : Math.max(0, parseFloat(packagePrice) || 0);
    if (!isOnRequest && numericPrice <= 0) {
      return next(new AppError('Please enter a valid package amount or select Price on Request.', 400));
    }

    const created = await prisma.localVehicle.create({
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
    const existing = await prisma.localVehicle.findUnique({ where: { id } });
    if (!existing || existing.category !== 'PACKAGE') {
      return next(new AppError('Package not found.', 404));
    }

    // Support quick publish/unpublish toggle
    if (
      Object.keys(req.body).length === 1 &&
      req.body.isPublished !== undefined
    ) {
      const updatedToggle = await prisma.localVehicle.update({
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

    if (!merged.name || !merged.name.trim()) {
      return next(new AppError('Package name is required.', 400));
    }
    if (!merged.destination || !merged.destination.trim()) {
      return next(new AppError('Destination is required.', 400));
    }

    const resolvedPricingType = ['FIXED', 'STARTING_FROM', 'ON_REQUEST'].includes(merged.pricingType)
      ? merged.pricingType
      : merged.priceOnRequest
        ? 'ON_REQUEST'
        : 'FIXED';
    const isOnRequest = resolvedPricingType === 'ON_REQUEST';
    const numericPrice = isOnRequest ? 0 : Math.max(0, parseFloat(merged.packagePrice) || 0);
    if (!isOnRequest && numericPrice <= 0) {
      return next(new AppError('Please enter a valid package amount or select Price on Request.', 400));
    }

    const updated = await prisma.localVehicle.update({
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
    const existing = await prisma.localVehicle.findUnique({ where: { id } });
    if (!existing || existing.category !== 'PACKAGE') {
      return next(new AppError('Package not found.', 404));
    }

    await prisma.localVehicle.delete({ where: { id } });
    res.json({
      success: true,
      message: `Package "${existing.name}" deleted successfully.`,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listPublicPackages,
  getPublicPackageBySlug,
  listAdminPackages,
  createPackage,
  updatePackage,
  deletePackage,
};
