// Keep a snapshot in the existing text column so later catalogue edits cannot
// change what the customer saw. Older enquiries remain plain text.
const prefix = '[AJ_PACKAGE_V1]';

function packageSnapshot(pkg) {
  const { id, name, duration, pricingType, packagePrice, additionalConditions } = pkg;
  const price = pkg.priceOnRequest ? 'Price on request'
    : `${pkg.distanceFare ? 'Estimated ' : pricingType === 'STARTING_FROM' ? 'Starting from ' : ''}₹${packagePrice.toLocaleString('en-IN')} per vehicle`;
  const lines = [];
  const fare = pkg.distanceFare;
  if (fare) {
    lines.push(fare.tripType + ' · ' + pkg.availableVehicles[0],
      'Estimated vehicle fare: ' + fare.km + ' km × ₹' + fare.rate + '/km = ₹' + fare.base);
    if (fare.permit != null) lines.push('RTO permit (' + duration + '): ₹' + fare.permit);
    for (const charge of fare.charges) lines.push(charge.name + ': ₹' + charge.amount);
  }
  if (pkg.kmCovered) {
    lines.push(`KM Covered: ${pkg.kmCovered}${pkg.extraKmCharge ? ' | Extra KM: ' + pkg.extraKmCharge : ''}`);
  }
  const labels = { food: 'Food / Meals', hotelStay: 'Hotel Stay', sightseeing: 'Sightseeing',
    fuel: 'Fuel', toll: 'Toll Charges', parking: 'Parking Charges', driverFood: 'Driver Food' };
  const facilities = Object.entries(pkg.facilities).map(([key, value]) => ({ ...value, name: labels[key] }));
  for (const item of [...facilities, ...pkg.customFacilities]) {
    if (!item.name || !['INCLUDED', 'EXTRA'].includes(item.status)) continue;
    const extra = item.status === 'EXTRA';
    const detail = item.details ? ` (${item.details})` : '';
    const amount = extra && item.amount ? ` - ${item.amount}` : '';
    lines.push(`${extra ? 'Extra' : 'Included'}: ${item.name}${detail}${amount}`);
  }
  if (additionalConditions) lines.push(`Conditions: ${additionalConditions}`);
  return { id, name, duration, pricingType, packagePrice, additionalConditions, price, ...(fare && { vehicle: pkg.availableVehicles[0], tripType: fare.tripType, driverFood: pkg.facilities.driverFood.status }), info: lines.join('\n') };
}

function encodePackageMessage(packageDetails, message) {
  return prefix + JSON.stringify({ packageDetails, message });
}

function unpackEnquiry(enquiry) {
  if (!enquiry.message?.startsWith(prefix)) return enquiry;
  // A doubled marker escapes ordinary notes that start with the reserved text.
  if (enquiry.message.startsWith(prefix + prefix)) {
    return { ...enquiry, message: enquiry.message.slice(prefix.length) };
  }
  try {
    const { packageDetails, message } = JSON.parse(enquiry.message.slice(prefix.length));
    if (typeof packageDetails?.id === 'string' && typeof packageDetails.name === 'string' &&
        typeof packageDetails.price === 'string' && typeof packageDetails.info === 'string' &&
        typeof packageDetails.duration === 'string' && (message === null || typeof message === 'string')) {
      return { ...enquiry, packageDetails, message };
    }
  } catch {
    // A legacy plain-text message may happen to start with this marker.
  }
  return enquiry;
}

module.exports = { prefix, packageSnapshot, encodePackageMessage, unpackEnquiry };
