const PDFDocument = require('pdfkit');
const { formatIndianPhone } = require('./phone');

const statusPalette = (status) => {
  switch (status) {
    case 'Confirmed':
    case 'Seated':
    case 'Completed':
      return { bg: '#ECFDF5', border: '#10B981', text: '#065F46', label: status.toUpperCase() };
    case 'Cancelled':
      return { bg: '#FEF2F2', border: '#EF4444', text: '#991B1B', label: 'CANCELLED' };
    default:
      return { bg: '#FFFBEB', border: '#F59E0B', text: '#92400E', label: 'PENDING APPROVAL' };
  }
};

const renderBookingPdf = (doc, reservation) => {
  const palette = statusPalette(reservation.status);
  const tableNumber = reservation.table?.tableNumber || 'To Be Assigned';

  // Top Header Banner
  doc.rect(0, 0, 595, 112).fill('#2D1B14');
  // Logo Badge
  doc.roundedRect(46, 22, 46, 46, 10).fill('#B91C1C');
  doc.fillColor('#FACC15').font('Helvetica-Bold').fontSize(18).text('CE', 46, 36, { width: 46, align: 'center' });

  doc.fillColor('#FACC15').font('Helvetica-Bold').fontSize(24).text('CHILLI EXPRESS', 106, 22);
  doc
    .fillColor('#FDE68A')
    .font('Helvetica')
    .fontSize(9.5)
    .text('Chilli Express, Daniyawan, Patna (New Bypass Road, NH-30A, Bihar)', 106, 52)
    .text('Contact: +91 91286 66600  |  chilliexpress.patna@gmail.com', 106, 67);

  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('TABLE BOOKING PASS', 390, 26, { width: 160, align: 'right' });
  doc
    .fillColor('#FACC15')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(reservation.bookingId, 390, 44, { width: 160, align: 'right' });

  // Status Banner
  doc.roundedRect(46, 128, 503, 38, 8).fillAndStroke(palette.bg, palette.border);
  doc
    .fillColor(palette.text)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(`BOOKING STATUS: ${palette.label}`, 62, 141);
  if (reservation.status === 'Pending') {
    doc
      .font('Helvetica')
      .fontSize(9)
      .text('Pending restaurant approval — confirmed pass will be issued once approved.', 290, 143, {
        width: 245,
        align: 'right',
      });
  }

  // Two-column Details Card
  const cardTop = 182;
  doc.roundedRect(46, cardTop, 503, 235, 10).fillAndStroke('#FFFBF7', '#EAD8C8');

  // Left Column: Reservation Details
  doc.fillColor('#B91C1C').font('Helvetica-Bold').fontSize(11).text('RESERVATION DETAILS', 64, cardTop + 18);
  const leftRows = [
    ['Booking ID', reservation.bookingId],
    ['Booking Date', reservation.date],
    ['Booking Time', `${reservation.startTime} - ${reservation.endTime}`],
    ['Table Category', reservation.diningArea],
    ['Table / Cabin No.', tableNumber],
    ['Number of Guests', `${reservation.guests} Guest(s)`],
    ['Occasion', reservation.occasion || 'Regular Dining'],
  ];

  let y = cardTop + 42;
  leftRows.forEach(([k, v]) => {
    doc.fillColor('#6B4F43').font('Helvetica-Bold').fontSize(9.5).text(k, 64, y, { width: 110 });
    doc.fillColor('#18181B').font('Helvetica').fontSize(9.5).text(String(v || 'N/A'), 176, y, { width: 150 });
    y += 24;
  });

  // Right Column: Customer Details + QR
  doc.fillColor('#B91C1C').font('Helvetica-Bold').fontSize(11).text('CUSTOMER DETAILS', 340, cardTop + 18);
  const rightRows = [
    ['Name', reservation.guestName || 'Guest'],
    ['Mobile', formatIndianPhone(reservation.guestPhone) || 'N/A'],
    ['Email', reservation.guestEmail || 'N/A'],
  ];
  let ry = cardTop + 42;
  rightRows.forEach(([k, v]) => {
    doc.fillColor('#6B4F43').font('Helvetica-Bold').fontSize(9.5).text(`${k}:`, 340, ry);
    doc.fillColor('#18181B').font('Helvetica').fontSize(9.5).text(String(v), 390, ry, { width: 145 });
    ry += 22;
  });

  if (reservation.qrCodeDataUrl && reservation.qrCodeDataUrl.startsWith('data:image/png;base64,')) {
    try {
      const base64 = reservation.qrCodeDataUrl.split(',')[1];
      const qrBuf = Buffer.from(base64, 'base64');
      doc.image(qrBuf, 395, cardTop + 115, { width: 92, height: 92 });
      doc
        .fillColor('#6B4F43')
        .font('Helvetica')
        .fontSize(8)
        .text('Scan at Reception Desk', 375, cardTop + 210, { width: 132, align: 'center' });
    } catch {
      // ignore invalid QR image
    }
  }

  // Special Requests Box
  let nextY = cardTop + 255;
  if (reservation.specialRequests) {
    doc.roundedRect(46, nextY, 503, 52, 8).fillAndStroke('#FFF8F0', '#F3E4D8');
    doc.fillColor('#7F1D1D').font('Helvetica-Bold').fontSize(9.5).text('SPECIAL REQUESTS', 64, nextY + 12);
    doc
      .fillColor('#2D1B14')
      .font('Helvetica')
      .fontSize(9.5)
      .text(reservation.specialRequests, 64, nextY + 28, { width: 465 });
    nextY += 68;
  }

  // Restaurant Info & Guidelines
  doc.roundedRect(46, nextY, 503, 84, 8).fillAndStroke('#2D1B14', '#2D1B14');
  doc.fillColor('#FACC15').font('Helvetica-Bold').fontSize(10).text('VENUE & ARRIVAL INFORMATION', 64, nextY + 14);
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica')
    .fontSize(9)
    .text('Restaurant: Chilli Express, Daniyawan, Patna (New Bypass Road, NH-30A)', 64, nextY + 32)
    .text('Contact: +91 91286 66600  |  Please arrive 10 minutes before your scheduled slot.', 64, nextY + 47)
    .text('Tables are held for 15 minutes past reservation time. Call us for modifications.', 64, nextY + 62);

  doc
    .fillColor('#71717A')
    .font('Helvetica')
    .fontSize(8.5)
    .text('Thank you for choosing CHILLI EXPRESS! We look forward to serving you.', 46, 770, {
      align: 'center',
      width: 503,
    });
};

const streamBookingPdf = (reservation, res) => {
  const doc = new PDFDocument({ margin: 46, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=ChilliExpress-Booking-${reservation.bookingId}.pdf`);
  doc.pipe(res);
  renderBookingPdf(doc, reservation);
  doc.end();
};

const generateBookingPdfBuffer = (reservation) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 46, size: 'A4' });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      renderBookingPdf(doc, reservation);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });

module.exports = { streamBookingPdf, generateBookingPdfBuffer };
