// ============================================================
// Reusable On-Demand Quotation PDF Service (PDFKit)
// Generates branded AJ Travels Pune quotation PDFs in memory.
// No physical files are persisted on disk.
// ============================================================

const TRIP_TYPE_LABELS = {
  ONE_WAY: 'One Way',
  ROUND_TRIP: 'Round Trip',
  LOCAL: 'Local Rental',
  AIRPORT_TRANSFER: 'Airport Transfer',
  OUTSTATION_RENTAL: 'Outstation Rental',
};

const QUOTE_STATUS_LABELS = {
  QUOTED: 'Quoted',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  SUPERSEDED: 'Superseded',
  EXPIRED: 'Expired',
  BOOKED: 'Confirmed Booking',
};

const BRAND = {
  name: 'AJ TRAVELS PUNE',
  tagline: 'Vehicle Rental & Outstation Cab Quotation',
  phone: '+91 7447443536',
  website: 'www.ajtravelspune.com',
  email: 'ajtravelpune@gmail.com',
  address: 'Old Mumbai-Pune Highway, Nashik Phata, Kasarwadi, Pimpri-Chinchwad, Pune 411034',
};

function formatPdfCurrency(val) {
  const num = Number(val) || 0;
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return 'To be confirmed';
  const isoMatch = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const dt = new Date(
      Date.UTC(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, parseInt(isoMatch[3], 10))
    );
    return dt.toLocaleDateString('en-IN', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return String(dateStr).trim();
}

function formatDisplayPhone(phone) {
  if (!phone) return 'N/A';
  const raw = String(phone).trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    const ten = digits.slice(2);
    return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return raw;
}

function formatSmartTitle(text) {
  if (!text) return '';
  const str = String(text).trim();
  if (!str) return '';
  // Gently capitalize all-lowercase tokens while keeping acronyms / mixed-case (PNQ, BOM, T2, SUV) intact
  return str
    .split(/\s+/)
    .map((word) => {
      if (word === word.toLowerCase() && /^[a-z]/.test(word)) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      }
      return word;
    })
    .join(' ');
}

function resolvePdfData({ quote, enquiry }) {
  const qd = quote.quoteDetails || null;
  const quoteRef = quote.id ? `Q-${quote.id.slice(-6).toUpperCase()}` : 'Q-DRAFT';
  const issuedDate = quote.createdAt
    ? new Date(quote.createdAt).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : formatReadableDate(new Date().toISOString().slice(0, 10));

  const rawStatus = quote.bookingId ? 'BOOKED' : quote.status || 'QUOTED';
  const statusLabel = QUOTE_STATUS_LABELS[rawStatus] || rawStatus;
  const tripCode = qd?.tripType || quote.tripType || 'ONE_WAY';
  const tripLabel = TRIP_TYPE_LABELS[tripCode] || tripCode;

  if (qd) {
    const isSelfDrive = qd.rentalType === 'SELF_DRIVE';
    const rentalLabel = isSelfDrive ? 'Vehicle Only (Self-drive)' : 'With Driver';
    const showReturn = Boolean(
      qd.returnDate &&
        (qd.pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripCode))
    );
    const days = qd.totalRentalDays || 1;

    const billableRows = [];
    const termRows = [];

    if (qd.pricingType === 'PER_DAY') {
      const totalRent = qd.totalVehicleRent ?? (Number(qd.rateAmount) || 0) * days;
      const rentLabel =
        days > 1
          ? `Vehicle Rent (${days} Days x ${formatPdfCurrency(qd.rateAmount)}/day)`
          : 'Vehicle Rent (1 Day)';
      billableRows.push({ label: rentLabel, value: formatPdfCurrency(totalRent) });
    } else {
      billableRows.push({
        label: 'Fixed Trip Fare',
        value: formatPdfCurrency(qd.rateAmount ?? qd.totalVehicleRent ?? quote.baseFare),
      });
    }

    if (qd.totalKmCovered && Number(qd.totalKmCovered) > 0) {
      termRows.push({ label: 'Total KM Covered', value: `${qd.totalKmCovered} km` });
    }
    if (qd.extraKmCharge && Number(qd.extraKmCharge) > 0) {
      termRows.push({ label: 'Extra KM Charge (beyond limit)', value: `${formatPdfCurrency(qd.extraKmCharge)}/km` });
    }

    const chargeEntries = [
      { key: 'toll', label: 'Toll Charges' },
      { key: 'parking', label: 'Parking Charges' },
      ...(!isSelfDrive ? [{ key: 'driverFood', label: 'Driver Food Charges' }] : []),
      { key: 'fuel', label: 'Fuel Charges' },
    ];

    let hasExtraAsActuals = false;
    for (const entry of chargeEntries) {
      const ch = qd.charges?.[entry.key];
      if (!ch || ch.status === 'NOT_APPLICABLE') continue;
      if (ch.status === 'INCLUDED') {
        termRows.push({ label: entry.label, value: 'Included in Fare' });
      } else if (ch.status === 'EXTRA_AS_ACTUALS') {
        termRows.push({ label: entry.label, value: 'Excluded (Payable Separately)' });
        hasExtraAsActuals = true;
      } else if (ch.status === 'FIXED') {
        billableRows.push({ label: entry.label, value: formatPdfCurrency(ch.amount || 0) });
      }
    }

    const includeReturnPolicy =
      qd.appliesReturnPolicy !== undefined
        ? qd.appliesReturnPolicy
        : qd.pricingType === 'PER_DAY' || ['ROUND_TRIP', 'LOCAL', 'OUTSTATION_RENTAL'].includes(tripCode);

    return {
      quoteRef,
      issuedDate,
      status: rawStatus,
      statusLabel,
      customerName: formatSmartTitle(qd.customerName || enquiry?.name || 'Customer'),
      customerPhone: formatDisplayPhone(qd.customerPhone || enquiry?.phone || ''),
      pickup: formatSmartTitle(qd.pickupLocation || enquiry?.pickup || 'As discussed'),
      destination: formatSmartTitle(qd.destination || enquiry?.destination || 'As discussed'),
      vehicle: formatSmartTitle(qd.vehicleDisplay || quote.vehicleName || quote.vehicleCategory || 'Cab'),
      tripLabel,
      rentalLabel,
      pickupDateText: formatReadableDate(qd.pickupDate),
      returnDateText: showReturn ? formatReadableDate(qd.returnDate) : null,
      durationText: showReturn ? `${days} ${days === 1 ? 'Day' : 'Days'}` : null,
      billableRows,
      termRows,
      pricingRows: [...billableRows, ...termRows],
      totalAmount: formatPdfCurrency(qd.totalQuotedAmount ?? quote.totalFare),
      hasExtraAsActuals,
      additionalInfo: qd.additionalInfo && qd.additionalInfo.trim() ? qd.additionalInfo.trim() : null,
      rentalCondition: includeReturnPolicy
        ? 'The vehicle must be returned by midnight (12:00 AM) at the end of the final rental day. If the rental extends beyond midnight, an additional day\'s rental charges will apply.'
        : null,
    };
  }

  // Fallback for legacy quotes without quoteDetails
  const baseFare = Number(quote.baseFare) || 0;
  const toll = Number(quote.tollCharges) || 0;
  const parking = Number(quote.parkingCharges) || 0;
  const driver = Number(quote.driverAllowance) || 0;
  const total = Number(quote.totalFare) || baseFare + toll + parking + driver;

  const billableRows = [{ label: 'Base Fare', value: formatPdfCurrency(baseFare) }];
  if (toll > 0) billableRows.push({ label: 'Toll Charges', value: formatPdfCurrency(toll) });
  if (parking > 0) billableRows.push({ label: 'Parking Charges', value: formatPdfCurrency(parking) });
  if (driver > 0) billableRows.push({ label: 'Driver Allowance', value: formatPdfCurrency(driver) });

  const termRows = [];
  if (quote.additionalCharges?.includedKm) {
    termRows.push({ label: 'Total KM Covered', value: `${quote.additionalCharges.includedKm} km` });
  }
  if (quote.additionalCharges?.extraKmRate) {
    termRows.push({
      label: 'Extra KM Charge (beyond limit)',
      value: `${formatPdfCurrency(quote.additionalCharges.extraKmRate)}/km`,
    });
  }

  return {
    quoteRef,
    issuedDate,
    status: rawStatus,
    statusLabel,
    customerName: formatSmartTitle(enquiry?.name || 'Customer'),
    customerPhone: formatDisplayPhone(enquiry?.phone || ''),
    pickup: formatSmartTitle(enquiry?.pickup || 'As discussed'),
    destination: formatSmartTitle(enquiry?.destination || 'As discussed'),
    vehicle: formatSmartTitle(quote.vehicleName || quote.vehicleCategory || 'Cab'),
    tripLabel,
    rentalLabel: 'With Driver',
    pickupDateText: formatReadableDate(enquiry?.travelDate),
    returnDateText: null,
    durationText: null,
    billableRows,
    termRows,
    pricingRows: [...billableRows, ...termRows],
    totalAmount: formatPdfCurrency(total),
    hasExtraAsActuals: false,
    additionalInfo: quote.terms || null,
    rentalCondition: null,
  };
}

/**
 * Generates an on-demand A4 branded PDF Buffer for a saved quotation.
 */
function generateQuotationPdfBuffer({ quote, enquiry }) {
  const data = resolvePdfData({ quote, enquiry });

  return new Promise((resolve, reject) => {
    try {
      // Load PDFKit only on download, from its installed location so its font
      // dependencies can resolve their adjacent binary files after bundling.
      const { createRequire } = require('node:module');
      const loadPdf = createRequire(__filename);
      const PDFDocument = loadPdf('pdfkit');
      // Explicit font imports let Vercel trace both faces used by this document.
      PDFDocument.registerStdFonts(
        loadPdf('pdfkit/standard-fonts/Helvetica'),
        loadPdf('pdfkit/standard-fonts/HelveticaBold')
      );
      const doc = new PDFDocument({
        size: 'A4',
        margin: 40,
        info: {
          Title: `AJ Travels Pune Quotation ${data.quoteRef}`,
          Author: 'AJ Travels Pune',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const startX = doc.page.margins.left;
      const maxContentY = doc.page.height - doc.page.margins.bottom - 50;
      let y = doc.page.margins.top;

      // ── 1. Branded Header Card ───────────────────────────────────────────
      doc.roundedRect(startX, y, pageWidth, 72, 6).fill('#0F172A');
      doc.rect(startX, y + 68, pageWidth, 4).fill('#0284C7');

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(17)
        .text(BRAND.name, startX + 18, y + 14);

      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(9.5)
        .text(BRAND.tagline, startX + 18, y + 36);

      doc
        .fillColor('#38BDF8')
        .font('Helvetica')
        .fontSize(8.5)
        .text(`${BRAND.phone}  |  ${BRAND.website}`, startX + 18, y + 51);

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(`Ref: ${data.quoteRef}`, startX + 18, y + 14, {
          width: pageWidth - 36,
          align: 'right',
        });

      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(9)
        .text(`Issued: ${data.issuedDate}`, startX + 18, y + 32, {
          width: pageWidth - 36,
          align: 'right',
        });

      doc
        .fillColor('#38BDF8')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(`Status: ${data.statusLabel}`, startX + 18, y + 48, {
          width: pageWidth - 36,
          align: 'right',
        });

      y += 88;

      // Greeting
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`Dear ${data.customerName},`, startX, y);
      y += 15;

      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(9.5)
        .text('Thank you for choosing AJ Travels Pune. Please find your detailed trip quotation below.', startX, y);
      y += 22;

      // ── 2. Trip Details Grid (Dynamic Row Heights) ──────────────────────
      const tripRows = [
        ['Customer Name', data.customerName, 'Contact Number', data.customerPhone || 'N/A'],
        ['Pickup Location', data.pickup, 'Destination', data.destination],
        ['Vehicle', data.vehicle, 'Trip Type', data.tripLabel],
        ['Rental Type', data.rentalLabel, 'Pickup Date', data.pickupDateText],
      ];
      if (data.returnDateText) {
        tripRows.push(['Return Date', data.returnDateText, 'Duration', data.durationText || '-']);
      }

      doc
        .fillColor('#0284C7')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('TRIP DETAILS', startX, y);
      y += 14;

      const padX = 14;
      const colGap = 16;
      const colW = (pageWidth - padX * 2 - colGap) / 2;

      const measuredRows = tripRows.map(([l1, v1, l2, v2]) => {
        doc.font('Helvetica-Bold').fontSize(9.5);
        const h1 = doc.heightOfString(String(v1), { width: colW });
        const h2 = doc.heightOfString(String(v2), { width: colW });
        const rowH = Math.max(28, 12 + Math.max(h1, h2) + 8);
        return { l1, v1, l2, v2, rowH };
      });

      const boxHeight = measuredRows.reduce((sum, r) => sum + r.rowH, 16);
      const boxTop = y;
      doc.roundedRect(startX, boxTop, pageWidth, boxHeight, 6).fillAndStroke('#F8FAFC', '#CBD5E1');

      let rowY = boxTop + 10;
      measuredRows.forEach((row, idx) => {
        doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(row.l1, startX + padX, rowY, { width: colW });
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(String(row.v1), startX + padX, rowY + 11, {
          width: colW,
        });

        const col2X = startX + padX + colW + colGap;
        doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(row.l2, col2X, rowY, { width: colW });
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(String(row.v2), col2X, rowY + 11, {
          width: colW,
        });

        rowY += row.rowH;
        if (idx < measuredRows.length - 1) {
          doc
            .strokeColor('#E2E8F0')
            .lineWidth(0.5)
            .moveTo(startX + padX, rowY - 3)
            .lineTo(startX + pageWidth - padX, rowY - 3)
            .stroke();
        }
      });

      y = boxTop + boxHeight + 18;

      // ── 3. Fare Breakdown (Additive Charges Only) ────────────────────────
      doc
        .fillColor('#0284C7')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('FARE BREAKDOWN (INCLUDED IN TOTAL)', startX, y);
      y += 14;

      const fareTableTop = y;
      const headerRowH = 22;
      const priceRowH = 22;

      // Table Header
      doc.rect(startX, y, pageWidth, headerRowH).fill('#EFF6FF');
      doc
        .strokeColor('#CBD5E1')
        .lineWidth(0.75)
        .moveTo(startX, y + headerRowH)
        .lineTo(startX + pageWidth, y + headerRowH)
        .stroke();
      doc.fillColor('#1E3A8A').font('Helvetica-Bold').fontSize(8.5).text('Fare Component', startX + 12, y + 6, {
        width: pageWidth * 0.62,
      });
      doc.fillColor('#1E3A8A').font('Helvetica-Bold').fontSize(8.5).text('Amount (Rs.)', startX + 12, y + 6, {
        width: pageWidth - 24,
        align: 'right',
      });
      y += headerRowH;

      data.billableRows.forEach((row, idx) => {
        const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
        doc.rect(startX, y, pageWidth, priceRowH).fill(bg);
        doc
          .strokeColor('#E2E8F0')
          .lineWidth(0.5)
          .moveTo(startX, y + priceRowH)
          .lineTo(startX + pageWidth, y + priceRowH)
          .stroke();

        doc.fillColor('#334155').font('Helvetica').fontSize(9.5).text(row.label, startX + 12, y + 6, {
          width: pageWidth * 0.62,
        });
        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text(row.value, startX + 12, y + 6, {
            width: pageWidth - 24,
            align: 'right',
          });
        y += priceRowH;
      });

      // Attached Total Quoted Amount Row inside Fare Table + Accent Highlight
      const totalRowH = data.hasExtraAsActuals ? 40 : 28;
      doc.rect(startX, y, pageWidth, totalRowH).fill('#F0FDF4');
      doc
        .strokeColor('#86EFAC')
        .lineWidth(1)
        .moveTo(startX, y)
        .lineTo(startX + pageWidth, y)
        .stroke();

      const totalTextY = data.hasExtraAsActuals ? y + 7 : y + 8;
      doc
        .fillColor('#15803D')
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text('Total Quoted Amount', startX + 12, totalTextY);
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(data.totalAmount, startX + 12, totalTextY - 1, {
          width: pageWidth - 24,
          align: 'right',
        });

      if (data.hasExtraAsActuals) {
        doc
          .fillColor('#166534')
          .font('Helvetica')
          .fontSize(8.2)
          .text('Note: Charges marked as Excluded below are payable separately.', startX + 12, y + 24);
      }

      y += totalRowH;
      doc.lineWidth(0.75).rect(startX, fareTableTop, pageWidth, y - fareTableTop).stroke('#CBD5E1');
      y += 16;

      // ── 4. KM Allowance & Applicable Terms (Non-Additive Items) ──────────
      if (data.termRows.length > 0) {
        if (y + data.termRows.length * 20 + 40 > maxContentY) {
          doc.addPage();
          y = doc.page.margins.top;
        }
        doc
          .fillColor('#0284C7')
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text('KM ALLOWANCE & APPLICABLE CHARGE TERMS', startX, y);
        y += 14;

        const termsTop = y;
        const termRowH = 21;
        data.termRows.forEach((row, idx) => {
          const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          doc.rect(startX, y, pageWidth, termRowH).fill(bg);
          if (idx < data.termRows.length - 1) {
            doc
              .strokeColor('#E2E8F0')
              .lineWidth(0.5)
              .moveTo(startX, y + termRowH)
              .lineTo(startX + pageWidth, y + termRowH)
              .stroke();
          }

          doc.fillColor('#334155').font('Helvetica').fontSize(9).text(row.label, startX + 12, y + 6, {
            width: pageWidth * 0.52,
          });
          doc
            .fillColor('#0F172A')
            .font('Helvetica-Bold')
            .fontSize(9)
            .text(row.value, startX + 12, y + 6, {
              width: pageWidth - 24,
              align: 'right',
            });
          y += termRowH;
        });

        doc.lineWidth(0.75).rect(startX, termsTop, pageWidth, y - termsTop).stroke('#CBD5E1');
        y += 16;
      }

      // ── 5. Additional Information (if entered) ───────────────────────────
      if (data.additionalInfo) {
        doc.font('Helvetica').fontSize(9.5);
        const infoHeight = doc.heightOfString(data.additionalInfo, { width: pageWidth - 24 });
        const boxH = Math.max(38, infoHeight + 24);
        if (y + boxH > maxContentY) {
          doc.addPage();
          y = doc.page.margins.top;
        }
        doc.roundedRect(startX, y, pageWidth, boxH, 5).fillAndStroke('#F8FAFC', '#E2E8F0');
        doc
          .fillColor('#0284C7')
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text('ADDITIONAL INFORMATION', startX + 12, y + 8);
        doc
          .fillColor('#334155')
          .font('Helvetica')
          .fontSize(9)
          .text(data.additionalInfo, startX + 12, y + 21, { width: pageWidth - 24 });
        y += boxH + 12;
      }

      // ── 6. Rental Conditions & Confirmation Note ─────────────────────────
      const notesList = [];
      if (data.rentalCondition) {
        notesList.push(`Rental Return Policy: ${data.rentalCondition}`);
      }
      notesList.push(
        `Confirmation: Reply on WhatsApp or call ${BRAND.phone} to confirm vehicle availability and booking.`
      );

      doc.font('Helvetica').fontSize(8.8);
      const notesBody = notesList.join('\n');
      const notesH = doc.heightOfString(notesBody, { width: pageWidth - 24, lineGap: 3 });
      const notesBoxH = notesH + 26;

      if (y + notesBoxH > maxContentY) {
        doc.addPage();
        y = doc.page.margins.top;
      }

      doc.roundedRect(startX, y, pageWidth, notesBoxH, 5).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('TERMS & BOOKING CONFIRMATION', startX + 12, y + 8);
      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(8.8)
        .text(notesBody, startX + 12, y + 21, { width: pageWidth - 24, lineGap: 3 });
      y += notesBoxH + 14;

      // ── 7. Footer Sign-off (Pinned cleanly on current page, never spills) ─
      const minFooterY = doc.page.height - doc.page.margins.bottom - 38;
      const footerY = y <= minFooterY - 10 ? minFooterY : y;

      doc
        .strokeColor('#CBD5E1')
        .lineWidth(0.75)
        .moveTo(startX, footerY)
        .lineTo(startX + pageWidth, footerY)
        .stroke();

      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(
          `${BRAND.name}  |  ${BRAND.phone}  |  ${BRAND.email}  |  ${BRAND.website}`,
          startX,
          footerY + 8,
          { width: pageWidth, align: 'center', lineBreak: false }
        );

      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(7.8)
        .text(BRAND.address, startX, footerY + 22, {
          width: pageWidth,
          align: 'center',
          lineBreak: false,
        });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateQuotationPdfBuffer,
  resolvePdfData,
};
