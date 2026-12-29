const PDFDocument = require('pdfkit');

const formatISTDateTime = (dateVal) => {
  if (!dateVal) return 'Date unavailable';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  const datePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${datePart}, ${timePart} IST`;
};

const renderOrderInvoice = (doc, order) => {
  // Header
  doc.rect(0, 0, 595, 102).fill('#2D1B14');
  doc.fillColor('#FACC15').fontSize(24).font('Helvetica-Bold').text('CHILLI EXPRESS', 50, 24);
  doc
    .fillColor('#FDE68A')
    .fontSize(9.5)
    .font('Helvetica')
    .text('New Bypass Road, NH-30A, Daniyawan (Patna)', 50, 54)
    .text('Support: +91 91286 66600  |  chilliexpress.patna@gmail.com  |  Manager: Anish Kumar', 50, 68);
  doc.fillColor('#FFFFFF').fontSize(12).font('Helvetica-Bold').text('ORDER RECEIPT', 430, 32, { align: 'right' });

  doc.fillColor('#18181B').fontSize(11).font('Helvetica-Bold').text(`Order ID: ${order.orderNumber}`, 50, 120);
  doc.font('Helvetica').fontSize(9.5);
  doc.text(`Placed On: ${formatISTDateTime(order.createdAt)}`, 50, 137);
  doc.text(`Order Type: ${order.orderType}${order.tableNumber ? ` (Table ${order.tableNumber})` : ''}`, 50, 152);
  doc.text(`Order Status: ${order.status}`, 50, 167);
  doc.text(`Payment: ${order.paymentMethod} (${order.paymentStatus})`, 50, 182);
  if (order.utrNumber) {
    doc.text(`UTR / Ref: ${order.utrNumber}`, 50, 197);
  }

  doc.font('Helvetica-Bold').text('Customer Details:', 335, 120);
  doc.font('Helvetica').text(order.customerName || 'Guest', 335, 137);
  doc.text(`Phone: ${order.customerPhone || 'N/A'}`, 335, 152);
  if (order.customerEmail) {
    doc.text(`Email: ${order.customerEmail}`, 335, 167, { width: 210 });
  }
  if (order.orderType === 'Delivery' && order.deliveryAddress?.street) {
    doc.text(
      `Address: ${order.deliveryAddress.street}, ${order.deliveryAddress.city || ''} - ${order.deliveryAddress.pincode || ''}`,
      335,
      182,
      { width: 210 }
    );
  }

  // Table header
  let y = 225;
  doc.rect(50, y, 495, 24).fill('#B91C1C');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9.5);
  doc.text('Item & Variant', 60, y + 7);
  doc.text('Qty', 310, y + 7);
  doc.text('Price', 380, y + 7);
  doc.text('Total', 470, y + 7);

  y += 30;
  doc.fillColor('#18181B').font('Helvetica').fontSize(9.5);
  (order.items || []).forEach((item) => {
    const label =
      item.portion && item.portion !== 'Regular' && !String(item.name).includes(`(${item.portion})`)
        ? `${item.name} (${item.portion})`
        : item.name;
    doc.text(label, 60, y, { width: 240 });
    doc.text(String(item.quantity), 315, y);
    doc.text(`INR ${Number(item.price || 0).toFixed(2)}`, 380, y);
    doc.text(`INR ${(Number(item.price || 0) * Number(item.quantity || 0)).toFixed(2)}`, 470, y);
    y += 22;
  });

  y += 12;
  doc.moveTo(50, y).lineTo(545, y).strokeColor('#E4E4E7').stroke();
  y += 14;

  const summaryRows = [
    ['Subtotal', `INR ${Number(order.subtotal || 0).toFixed(2)}`],
    ['Discount', `- INR ${Number(order.discountAmount || 0).toFixed(2)}`],
    ['Delivery Charge', `INR ${Number(order.deliveryCharge || 0).toFixed(2)}`],
  ];
  if (Number(order.gstAmount || 0) > 0) {
    summaryRows.splice(1, 0, ['GST', `INR ${Number(order.gstAmount || 0).toFixed(2)}`]);
  }

  summaryRows.forEach(([label, val]) => {
    doc.font('Helvetica').fontSize(9.5).fillColor('#27272A').text(label, 350, y);
    doc.text(val, 470, y);
    y += 18;
  });

  doc.font('Helvetica-Bold').fontSize(12).fillColor('#B91C1C');
  doc.text('Final Total', 350, y + 4);
  doc.text(`INR ${Number(order.totalAmount || 0).toFixed(2)}`, 470, y + 4);

  doc.fillColor('#71717A').fontSize(8.5).font('Helvetica').text(
    'Thank you for ordering from CHILLI EXPRESS! For support call +91 91286 66600.',
    50,
    760,
    { align: 'center', width: 495 }
  );
};

const streamOrderInvoice = (order, res) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=ChilliExpress-${order.orderNumber}.pdf`);
  doc.pipe(res);
  renderOrderInvoice(doc, order);
  doc.end();
};

const generateOrderInvoiceBuffer = (order) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      renderOrderInvoice(doc, order);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });

module.exports = { streamOrderInvoice, generateOrderInvoiceBuffer, formatISTDateTime };
