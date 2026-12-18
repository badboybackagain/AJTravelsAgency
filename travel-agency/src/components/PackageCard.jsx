import React from 'react';
import { AlertCircle, ArrowRight, Car, CheckCircle2, Clock, MapPin, Navigation, Send } from 'lucide-react';
import { resolveMediaUrl } from '../utils/mediaUtils';

const facilityLabels = {
  food: 'Food / Meals', hotelStay: 'Hotel Stay', sightseeing: 'Sightseeing',
  fuel: 'Fuel', toll: 'Toll Charges', parking: 'Parking Charges', driverFood: 'Driver Food',
};
const priceLabels = {
  STARTING_FROM: 'Starting from', FIXED: 'Fixed price', DISTANCE: 'Estimated total',
};
const money = value => '₹' + Number(value).toLocaleString('en-IN');

function Facilities({ pkg }) {
  const items = [
    ...Object.entries(facilityLabels).map(([key, name]) => ({ name, ...pkg.facilities?.[key] })),
    ...(pkg.customFacilities || []),
  ];
  const list = status => items
    .filter(item => item?.name && item.status === status)
    .map(item => [
      item.name, item.details && '(' + item.details + ')', status === 'EXTRA' && item.amount,
    ].filter(Boolean).join(' '))
    .join(' · ');
  const included = list('INCLUDED');
  const extra = list('EXTRA');
  return (
    <>
      {included && <div className="pkg-meta-item"><CheckCircle2 size={15} color="#059669" />
        <span><strong>Included</strong> · {included}</span></div>}
      {extra && <div className="pkg-meta-item"><AlertCircle size={15} color="#D97706" />
        <span><strong>Extra</strong> · {extra}</span></div>}
    </>
  );
}

function FareDetails({ fare, duration }) {
  return (
    <>
      {fare.km != null && fare.rate != null && (
        <div className="pkg-row">
          <span>{fare.km} km × {money(fare.rate)}/km</span>
          {fare.base != null && <strong>{money(fare.base)}</strong>}
        </div>
      )}
      {fare.permit != null && (
        <div className="pkg-row">
          <span>RTO Permit{duration && ' (' + duration + ')'}</span>
          <strong>{money(fare.permit)}</strong>
        </div>
      )}
      {fare.charges?.map((charge, i) => charge.name && charge.amount != null && (
        <div key={i} className="pkg-row">
          <span>{charge.name}</span><strong>{money(charge.amount)}</strong>
        </div>
      ))}
    </>
  );
}

export function PackageCard({ pkg, onEnquire }) {
  const fare = pkg.pricingType === 'DISTANCE' && pkg.distanceFare;
  const onRequest = pkg.pricingType === 'ON_REQUEST' || pkg.priceOnRequest;
  const vehicles = Array.isArray(pkg.availableVehicles)
    ? pkg.availableVehicles.filter(Boolean).join(', ') : pkg.availableVehicles;
  const route = [pkg.pickupLocation && 'From ' + pkg.pickupLocation, pkg.destination]
    .filter(Boolean).join(' → ');

  return (
    <article className="pkg-card">
      <div>
        {pkg.image && (
          <div className="pkg-card-media">
            <img src={resolveMediaUrl(pkg.image)} alt={pkg.name} loading="lazy" className="pkg-card-img" />
            <div className="pkg-card-media-overlay" />
            {pkg.duration && <span className="pkg-duration-badge"><Clock size={13} />{pkg.duration}</span>}
          </div>
        )}
        <div className="pkg-card-body">
          <h2 className="pkg-card-title">{pkg.name}</h2>
          {!pkg.image && pkg.duration && <div className="pkg-meta-item"><Clock size={15} />{pkg.duration}</div>}
          {route && <div className="pkg-meta-item"><MapPin size={15} /><span>{route}</span></div>}
          {fare?.tripType && <div className="pkg-meta-item"><Navigation size={15} />{fare.tripType}</div>}
          {vehicles && <div className="pkg-meta-item"><Car size={15} /><span>{vehicles}</span></div>}
          {pkg.description && <p>{pkg.description}</p>}
          {pkg.placesCovered?.length > 0 && <p><strong>Stops</strong> · {pkg.placesCovered.join(' · ')}</p>}
          {pkg.itinerary?.map((day, i) => (
            <p key={i}><strong>Day {day.day} {day.title}</strong> {day.description}</p>
          ))}
        </div>
      </div>
      <div className="pkg-card-details">
        {fare && <FareDetails fare={fare} duration={pkg.duration} />}
        {pkg.kmCovered && <p><strong>KM covered</strong> {pkg.kmCovered}</p>}
        {pkg.extraKmCharge && <p><strong>Extra km</strong> {pkg.extraKmCharge}</p>}
        <Facilities pkg={pkg} />
        {pkg.additionalConditions && <p className="pkg-conditions">{pkg.additionalConditions}</p>}
      </div>
      <div className="pkg-card-footer">
        {onRequest ? <strong className="pkg-price-value">Price on Request</strong> :
          pkg.packagePrice != null && (
            <div className="pkg-row pkg-total">
              <span>{priceLabels[pkg.pricingType]}</span>
              <strong className="pkg-price-value">{money(pkg.packagePrice)}</strong>
            </div>
          )}
        <button type="button" onClick={() => onEnquire(pkg)} className="pkg-enquire-btn">
          <Send size={15} /><span>Enquire Now</span><ArrowRight size={14} className="pkg-btn-arrow" />
        </button>
      </div>
    </article>
  );
}
