const PDFDocument = require('pdfkit');

const streamOrderInvoice = (order, res) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=ChilliExpress-${order.orderNumber}.pdf`);
  doc.pipe(res);

  // Header
  doc.rect(0, 0, 595, 95).fill('#18181b');
  doc.fillColor('#dc2626').fontSize(24).font('Helvetica-Bold').text('CHILLI EXPRESS', 50, 28);
  doc.fillColor('#f4f4f5').fontSize(10).font('Helvetica').text('New Bypass Road, NH-30A, Daniyawan (Patna) | Contact: +91 9128666600', 50, 58);
  doc.fillColor('#ffffff').fontSize(12).font('Helvetica-Bold').text('TAX INVOICE', 440, 35, { align: 'right' });

  doc.fillColor('#18181b').fontSize(11).font('Helvetica-Bold').text(`Order #: ${order.orderNumber}`, 50, 115);
  doc.font('Helvetica').fontSize(10).text(`Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`, 50, 132);
  doc.text(`Order Type: ${order.orderType}${order.tableNumber ? ` (Table ${order.tableNumber})` : ''}`, 50, 148);
  doc.text(`Payment: ${order.paymentMethod} (${order.paymentStatus})`, 50, 164);

  doc.font('Helvetica-Bold').text('Billed To:', 340, 115);
  doc.font('Helvetica').text(order.customerName, 340, 132);
  doc.text(order.customerPhone, 340, 148);
  if (order.deliveryAddress?.street) {
    doc.text(`${order.deliveryAddress.street}, ${order.deliveryAddress.city || ''}`, 340, 164, { width: 200 });
  }

  // Table header
  let y = 205;
  doc.rect(50, y, 495, 24).fill('#dc2626');
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
  doc.text('Item', 60, y + 7);
  doc.text('Qty', 310, y + 7);
  doc.text('Price', 380, y + 7);
  doc.text('Total', 470, y + 7);

  y += 30;
  doc.fillColor('#18181b').font('Helvetica');
  order.items.forEach((item) => {
    doc.text(item.name, 60, y, { width: 240 });
    doc.text(String(item.quantity), 315, y);
    doc.text(`INR ${item.price.toFixed(2)}`, 380, y);
    doc.text(`INR ${(item.price * item.quantity).toFixed(2)}`, 470, y);
    y += 22;
  });

  y += 12;
  doc.moveTo(50, y).lineTo(545, y).strokeColor('#e4e4e7').stroke();
  y += 14;

  const summaryRows = [
    ['Subtotal', `INR ${order.subtotal.toFixed(2)}`],
    ['GST', `INR ${order.gstAmount.toFixed(2)}`],
    ['Delivery Charge', `INR ${order.deliveryCharge.toFixed(2)}`],
    ['Discount', `- INR ${(order.discountAmount || 0).toFixed(2)}`],
  ];

  summaryRows.forEach(([label, val]) => {
    doc.font('Helvetica').fontSize(10).text(label, 350, y);
    doc.text(val, 470, y);
    y += 18;
  });

  doc.font('Helvetica-Bold').fontSize(12).fillColor('#dc2626');
  doc.text('Grand Total', 350, y + 4);
  doc.text(`INR ${order.totalAmount.toFixed(2)}`, 470, y + 4);

  doc.fillColor('#71717a').fontSize(9).font('Helvetica').text(
    'Thank you for dining with CHILLI EXPRESS! Visit us again.',
    50,
    760,
    { align: 'center', width: 495 }
  );

  doc.end();
};

module.exports = { streamOrderInvoice };
