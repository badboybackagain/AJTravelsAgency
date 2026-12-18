// Run with Node. No database, provider calls or persistent writes.
const assert = require('node:assert/strict');
const rows = [];
let enquiry;
const lookup = ({ where }) => rows.find(row => row.id === where.id);
const mock = (path, exports) => { require.cache[require.resolve(path)] = { loaded: true, exports }; };
mock('../src/utils/prisma', {
  localVehicle: {
    create({ data }) {
      const row = { id: String(rows.length + 1), updatedAt: new Date(), ...data };
      rows.push(row);
      return row;
    },
    update(args) { return Object.assign(lookup(args), args.data); },
    findUnique: lookup, findFirst: lookup, findMany: () => rows,
  },
  enquiry: { findFirst: () => null, create: ({ data }) => (enquiry = { id: 'local', ...data }) },
});
mock('../src/services/whatsappService', {
  sanitizePhoneNumber: value => value, isValidPhoneNumber: () => true, sendEnquiryNotification: async () => {},
});
const packages = require('../src/controllers/packageController');
const { createEnquiry } = require('../src/controllers/enquiryController');
const { unpackEnquiry } = require('../src/utils/packageEnquiry');

const konkan = {
  name: 'Diveagar, Shrivardhan & Harihareshwar',
  destination: 'Diveagar, Shrivardhan & Harihareshwar',
  pickupLocation: 'PCMC, Pune', durationDays: 2, image: '/assets/pkg-konkan.png',
  availableVehicles: ['17 Seater Non-AC'], pricingType: 'DISTANCE',
  distanceFare: { tripType: 'Round Trip', km: 600, rate: 24, permit: 800, charges: [] },
  facilities: { driverFood: { status: 'EXTRA' } },
};

async function call(handler, body, id) {
  let response;
  await handler({ body: structuredClone(body), params: { id } },
    { status() { return this; }, json(value) { response = value; } },
    err => { throw err; });
  return response;
}

async function verify() {
  for (const [name, days, amount, image] of [
    ['Ashtavinayak Darshan', 2, 9999, 'ashtavinayak'],
    ['Shirdi & Shani Shingnapur', 1, 6499, 'shirdi'],
    ['Mahabaleshwar & Panchgani', 2, 8499, 'mahabaleshwar'],
  ]) {
    const { data } = await call(packages.createPackage, {
      name, destination: name, durationDays: days, pickupLocation: 'Pune',
      image: '/assets/pkg-' + image + '.jpg', pricingType: 'STARTING_FROM', packagePrice: amount,
      availableVehicles: ['Sedan', 'Ertiga', 'Innova Crysta', 'Tempo Traveller'],
      additionalConditions: 'Starting price applies to a standard AC Sedan for the complete trip. Toll, Parking & Driver Food extra as actuals.',
    });
    const edited = await call(packages.updatePackage, { name }, data.id);
    assert.equal(edited.data.packagePrice, amount);
    assert.equal(edited.data.pricingType, 'STARTING_FROM');
  }
  await assert.rejects(call(packages.createPackage, { ...konkan, availableVehicles: [] }), /one vehicle/);
  await assert.rejects(call(packages.createPackage, { ...konkan, distanceFare: { ...konkan.distanceFare, rate: -1 } }), /Invalid/);
  const { data } = await call(packages.createPackage, { ...konkan, packagePrice: 1 });
  assert.equal(data.distanceFare.base, 14400);
  assert.equal(data.packagePrice, 15200);
  const edited = await call(packages.updatePackage, {
    distanceFare: { ...konkan.distanceFare, charges: [{ name: 'Test', amount: 50 }] },
  }, data.id);
  assert.equal(edited.data.packagePrice, 15250);
  await call(packages.updatePackage, konkan, data.id);
  const list = await call(packages.listPublicPackages, {});
  assert.deepEqual(list.data.map(p => p.packagePrice), [9999, 6499, 8499, 15200]);
  for (const message of ['', 'Test note']) {
    await call(createEnquiry, { name: 'Local', phone: '9000000000', pickup: 'PCMC, Pune',
      destination: konkan.destination, vehicle: 'Sedan', message, packageId: data.id,
      packageUpdatedAt: data.updatedAt.toISOString() });
    const saved = unpackEnquiry(enquiry);
    assert.equal(saved.vehicle, '17 Seater Non-AC');
    assert.equal(saved.message, message || null);
    assert.match(saved.packageDetails.info, /600 km × ₹24/);
    assert.match(saved.packageDetails.price, /Estimated ₹15,200/);
  }
  return list;
}

if (require.main === module) verify().then(() => console.log('Package and enquiry tests passed'));
module.exports = { verify, call, packages };
