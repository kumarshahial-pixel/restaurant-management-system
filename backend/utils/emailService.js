const nodemailer = require('nodemailer');
const { formatISTDateTime } = require('./invoiceGenerator');

const getSmtpUser = () => process.env.SMTP_USER || process.env.EMAIL_USER || '';
const getSmtpPass = () => process.env.SMTP_PASS || process.env.EMAIL_PASS || '';
const getEmailFrom = () =>
  process.env.EMAIL_FROM || process.env.FROM_EMAIL || getSmtpUser() || 'chilliexpress.patna@gmail.com';

const isSmtpConfigured = () => {
  const user = getSmtpUser();
  const pass = getSmtpPass();
  return Boolean(
    user &&
      pass &&
      !user.includes('your_email') &&
      !pass.includes('your_app_password') &&
      !pass.includes('your_gmail_app_password')
  );
};

const createTransporter = () => {
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: {
      user: getSmtpUser(),
      pass: getSmtpPass(),
    },
  });
};

const sendEmail = async ({ to, subject, html, attachments = [] }) => {
  if (!to) throw new Error('Recipient email is required');
  if (!isSmtpConfigured()) {
    throw new Error(
      'SMTP email credentials are not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in backend/.env.'
    );
  }
  const transporter = createTransporter();
  return transporter.sendMail({
    from: `"${process.env.FROM_NAME || 'Chilli Express'}" <${getEmailFrom()}>`,
    to,
    subject,
    html,
    ...(attachments.length > 0 ? { attachments } : {}),
  });
};

const escapeHtml = (val) => String(val || '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

const sendOtpEmail = async ({ to, name, otp, expiryMinutes = 5, purpose = 'reset' }) => {
  const safeName = name ? escapeHtml(name) : 'Valued Customer';
  const isRegister = purpose === 'register';
  const heading = isRegister ? 'Email Verification OTP' : 'Password Reset Verification';
  const intro = isRegister
    ? 'Welcome to <strong>Chilli Express</strong>! Please enter the One-Time Password (OTP) below to verify your email address and complete your registration:'
    : 'We received a request to reset the password for your <strong>Chilli Express</strong> account. Use the One-Time Password (OTP) below to verify your identity:';
  const ignoreText = isRegister
    ? 'If you did not try to create a Chilli Express account, you can safely ignore this email.'
    : 'If you did not request a password reset, you can safely ignore this email—your account remains secure.';

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background-color:#FFF8F0;font-family:'Segoe UI',Arial,sans-serif;color:#2D1B14;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
          <tr>
            <td align="center">
              <table width="100%" style="max-width:540px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #F3E4D8;box-shadow:0 12px 30px rgba(45,27,20,0.08);">
                <tr>
                  <td style="background:linear-gradient(135deg,#B91C1C 0%,#7F1D1D 100%);padding:28px 32px;text-align:center;">
                    <div style="display:inline-block;background:#FACC15;color:#2D1B14;font-weight:800;font-size:12px;letter-spacing:1.5px;padding:4px 12px;border-radius:999px;margin-bottom:10px;">
                      CHILLI EXPRESS
                    </div>
                    <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:800;letter-spacing:0.3px;">
                      ${heading}
                    </h1>
                    <p style="margin:6px 0 0;color:#FDE68A;font-size:13px;">
                      New Bypass Road, NH-30A, Daniyawan (Patna)
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 14px;font-size:16px;font-weight:600;">
                      Hello ${safeName},
                    </p>
                    <p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#4B362E;">
                      ${intro}
                    </p>
                    <div style="background:#FFF8F0;border:2px dashed #B91C1C;border-radius:14px;padding:22px;text-align:center;margin:0 0 22px;">
                      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#7F1D1D;margin-bottom:8px;">
                        Your 6-Digit Verification OTP
                      </div>
                      <div style="font-size:36px;font-weight:800;letter-spacing:10px;color:#B91C1C;font-family:monospace;">
                        ${otp}
                      </div>
                    </div>
                    <p style="margin:0 0 14px;font-size:14px;color:#4B362E;">
                      This OTP is valid for <strong>${expiryMinutes} minutes</strong> and can only be used once.
                    </p>
                    <div style="background:#FEF2F2;border-left:4px solid #DC2626;padding:12px 16px;border-radius:8px;margin-bottom:20px;">
                      <p style="margin:0;font-size:13px;font-weight:700;color:#991B1B;">
                        Security Warning: Never share this OTP with anyone. Chilli Express staff will never ask for your OTP or password.
                      </p>
                    </div>
                    <p style="margin:0;font-size:13px;color:#78655D;line-height:1.5;">
                      ${ignoreText}
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background:#2D1B14;padding:18px 32px;text-align:center;color:#FDE68A;font-size:12px;">
                    <strong>Chilli Express Restaurant</strong> &bull; New Bypass Road, NH-30A, Daniyawan (Patna) &bull; Support: +91 91286 66600
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: isRegister ? 'Chilli Express – Registration Email Verification OTP' : 'Chilli Express – Password Reset OTP',
    html,
  });
};

const sendDeliveryReceiptEmail = async ({ order, pdfBuffer }) => {
  const safeName = escapeHtml(order.customerName || 'Valued Customer');
  const placedAt = formatISTDateTime(order.createdAt);
  const deliveredAt = formatISTDateTime(new Date());
  const addressText =
    order.orderType === 'Delivery' && order.deliveryAddress?.street
      ? `${escapeHtml(order.deliveryAddress.street)}, ${escapeHtml(order.deliveryAddress.city || '')} - ${escapeHtml(order.deliveryAddress.pincode || '')}`
      : `${escapeHtml(order.orderType)}${order.tableNumber ? ` (Table ${escapeHtml(order.tableNumber)})` : ''}`;

  const itemRows = (order.items || [])
    .map((it) => {
      const label =
        it.portion && it.portion !== 'Regular' && !String(it.name).includes(`(${it.portion})`)
          ? `${it.name} (${it.portion})`
          : it.name;
      return `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #F3E4D8;font-size:13px;">${escapeHtml(label)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #F3E4D8;font-size:13px;text-align:center;">${it.quantity}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #F3E4D8;font-size:13px;text-align:right;">&#8377;${Number(it.price).toFixed(2)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #F3E4D8;font-size:13px;text-align:right;font-weight:700;">&#8377;${(Number(it.price) * Number(it.quantity)).toFixed(2)}</td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background-color:#FFF8F0;font-family:'Segoe UI',Arial,sans-serif;color:#2D1B14;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 14px;">
          <tr>
            <td align="center">
              <table width="100%" style="max-width:620px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #F3E4D8;box-shadow:0 12px 30px rgba(45,27,20,0.08);">
                <tr>
                  <td style="background:linear-gradient(135deg,#2D1B14 0%,#7F1D1D 60%,#B91C1C 100%);padding:28px 32px;text-align:center;">
                    <div style="display:inline-block;background:#FACC15;color:#2D1B14;font-weight:800;font-size:12px;letter-spacing:1.5px;padding:4px 14px;border-radius:999px;margin-bottom:10px;">
                      CHILLI EXPRESS
                    </div>
                    <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:800;">
                      Order Delivered! Thank You
                    </h1>
                    <p style="margin:6px 0 0;color:#FDE68A;font-size:13px;">
                      Your official receipt for Order <strong>${escapeHtml(order.orderNumber)}</strong>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:28px 32px;">
                    <p style="margin:0 0 12px;font-size:16px;font-weight:700;">Dear ${safeName},</p>
                    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4B362E;">
                      Thank you for ordering from <strong>Chilli Express</strong>! Your order has been delivered. We hope you enjoy your meal.
                    </p>

                    <table width="100%" cellpadding="0" cellspacing="0" style="background:#FFF8F0;border:1px solid #EAD8C8;border-radius:12px;padding:14px;margin-bottom:20px;font-size:13px;">
                      <tr>
                        <td style="padding:4px 0;"><strong>Order ID:</strong> ${escapeHtml(order.orderNumber)}</td>
                        <td style="padding:4px 0;text-align:right;"><strong>Status:</strong> Delivered</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;"><strong>Order Date:</strong> ${placedAt}</td>
                        <td style="padding:4px 0;text-align:right;"><strong>Delivered:</strong> ${deliveredAt}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;"><strong>Payment:</strong> ${escapeHtml(order.paymentMethod)} (${escapeHtml(order.paymentStatus)})</td>
                        <td style="padding:4px 0;text-align:right;"><strong>Mode:</strong> ${escapeHtml(order.orderType)}</td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding:6px 0 0;"><strong>Delivery Address:</strong> ${addressText}</td>
                      </tr>
                    </table>

                    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;">
                      <thead>
                        <tr style="background:#B91C1C;color:#FFFFFF;font-size:12px;text-transform:uppercase;">
                          <th style="padding:10px 8px;text-align:left;">Item &amp; Variant</th>
                          <th style="padding:10px 8px;text-align:center;">Qty</th>
                          <th style="padding:10px 8px;text-align:right;">Price</th>
                          <th style="padding:10px 8px;text-align:right;">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${itemRows}
                      </tbody>
                    </table>

                    <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin-bottom:20px;">
                      <tr>
                        <td style="padding:4px 0;color:#6B4F43;">Subtotal</td>
                        <td style="padding:4px 0;text-align:right;font-weight:700;">&#8377;${Number(order.subtotal || 0).toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#059669;">Discount</td>
                        <td style="padding:4px 0;text-align:right;color:#059669;font-weight:700;">-&#8377;${Number(order.discountAmount || 0).toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#6B4F43;">Delivery Charges</td>
                        <td style="padding:4px 0;text-align:right;font-weight:700;">&#8377;${Number(order.deliveryCharge || 0).toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td style="padding:10px 0 0;border-top:2px solid #EAD8C8;font-size:16px;font-weight:800;color:#B91C1C;">Final Amount (${escapeHtml(order.paymentStatus)})</td>
                        <td style="padding:10px 0 0;border-top:2px solid #EAD8C8;text-align:right;font-size:18px;font-weight:800;color:#B91C1C;">&#8377;${Number(order.totalAmount || 0).toFixed(2)}</td>
                      </tr>
                    </table>

                    <div style="background:#FFF8F0;border-left:4px solid #FACC15;padding:12px 16px;border-radius:8px;font-size:12px;color:#4B362E;">
                      <strong>Need Assistance?</strong><br/>
                      Manager: Anish Kumar &bull; Customer Support: <a href="tel:+919128666600" style="color:#B91C1C;font-weight:700;">+91 91286 66600</a> &bull;
                      Email: <a href="mailto:chilliexpress.patna@gmail.com" style="color:#B91C1C;">chilliexpress.patna@gmail.com</a>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="background:#2D1B14;padding:18px 32px;text-align:center;color:#FDE68A;font-size:12px;">
                    <strong>Chilli Express</strong> &bull; New Bypass Road, NH-30A, Daniyawan (Patna) &bull; +91 91286 66600
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  const attachments = pdfBuffer
    ? [{ filename: `ChilliExpress-${order.orderNumber}.pdf`, content: pdfBuffer, contentType: 'application/pdf' }]
    : [];

  return sendEmail({
    to: order.customerEmail,
    subject: `Chilli Express Receipt – Order ${order.orderNumber} Delivered`,
    html,
    attachments,
  });
};

const sendPaymentStatusEmail = async ({ order, status, reason = '' }) => {
  if (!order.customerEmail || !isSmtpConfigured()) return null;
  const isPaid = status === 'Paid';
  const safeName = escapeHtml(order.customerName || 'Valued Customer');
  const html = `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background-color:#FFF8F0;font-family:'Segoe UI',Arial,sans-serif;color:#2D1B14;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 14px;">
          <tr>
            <td align="center">
              <table width="100%" style="max-width:540px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #F3E4D8;">
                <tr>
                  <td style="background:${isPaid ? '#065F46' : '#991B1B'};padding:24px 28px;text-align:center;color:#FFFFFF;">
                    <h1 style="margin:0;font-size:22px;font-weight:800;">
                      ${isPaid ? 'UPI Payment Verified' : 'UPI Payment Rejected'}
                    </h1>
                    <p style="margin:6px 0 0;font-size:13px;opacity:0.9;">Order ${escapeHtml(order.orderNumber)}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:26px 28px;font-size:14px;line-height:1.6;">
                    <p>Hello <strong>${safeName}</strong>,</p>
                    ${
                      isPaid
                        ? `<p>Your UPI QR payment of <strong>&#8377;${order.totalAmount}</strong> has been verified by Chilli Express. Your payment status is now <strong>Paid</strong>.</p>`
                        : `<p>Unfortunately, your UPI QR payment submission for Order <strong>${escapeHtml(order.orderNumber)}</strong> was rejected.</p><p><strong>Reason:</strong> ${escapeHtml(reason || 'Transaction could not be verified')}</p><p>Please visit <strong>My Orders</strong> in your Chilli Express account to upload a corrected payment screenshot, or call +91 91286 66600.</p>`
                    }
                  </td>
                </tr>
                <tr>
                  <td style="background:#2D1B14;padding:16px 28px;text-align:center;color:#FDE68A;font-size:12px;">
                    Chilli Express &bull; New Bypass Road, NH-30A, Daniyawan (Patna) &bull; +91 91286 66600
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
  return sendEmail({
    to: order.customerEmail,
    subject: `Chilli Express – Payment ${isPaid ? 'Verified' : 'Rejected'} for ${order.orderNumber}`,
    html,
  });
};

const sendBookingConfirmationEmail = async ({ reservation, pdfBuffer }) => {
  const safeName = escapeHtml(reservation.guestName || 'Valued Guest');
  const isConfirmed = ['Confirmed', 'Seated', 'Completed'].includes(reservation.status);
  const isCancelled = reservation.status === 'Cancelled';
  const statusLabel = isConfirmed ? 'Confirmed' : isCancelled ? 'Cancelled' : 'Pending Approval';
  const tableNo = reservation.table?.tableNumber || 'To be assigned';

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background-color:#FFF8F0;font-family:'Segoe UI',Arial,sans-serif;color:#2D1B14;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
          <tr>
            <td align="center">
              <table width="100%" style="max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #EAD8C8;">
                <tr>
                  <td style="background:linear-gradient(135deg,#2D1B14 0%,#7F1D1D 60%,#B91C1C 100%);padding:26px 30px;text-align:center;">
                    <div style="display:inline-block;background:#FACC15;color:#2D1B14;font-weight:800;font-size:11px;letter-spacing:1.4px;padding:4px 12px;border-radius:999px;margin-bottom:8px;">
                      CHILLI EXPRESS &bull; TABLE RESERVATION
                    </div>
                    <h1 style="margin:0;color:#FFFFFF;font-size:22px;font-weight:800;">
                      Table Booking ${escapeHtml(statusLabel)}
                    </h1>
                    <p style="margin:6px 0 0;color:#FDE68A;font-size:12.5px;">
                      Chilli Express, Daniyawan, Patna &bull; +91 91286 66600
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:28px 30px;">
                    <p style="margin:0 0 12px;font-size:15px;">Hello <strong>${safeName}</strong>,</p>
                    <p style="margin:0 0 18px;font-size:14px;color:#4B362E;line-height:1.5;">
                      ${
                        isConfirmed
                          ? 'Your table reservation at <strong>Chilli Express</strong> is <strong>Confirmed</strong>! Your official booking PDF pass is attached to this email.'
                          : isCancelled
                          ? 'Your table reservation at <strong>Chilli Express</strong> has been cancelled.'
                          : 'Thank you for requesting a table at <strong>Chilli Express</strong>! Your booking is currently <strong>Pending Approval</strong>. You will receive your confirmed booking pass once approved.'
                      }
                    </p>
                    <div style="background:#FFF8F0;border:1px solid #EAD8C8;border-radius:12px;padding:16px 20px;margin-bottom:20px;">
                      <table width="100%" cellpadding="4" cellspacing="0" style="font-size:13.5px;color:#2D1B14;">
                        <tr><td><strong>Booking ID:</strong></td><td align="right">${escapeHtml(reservation.bookingId)}</td></tr>
                        <tr><td><strong>Booking Status:</strong></td><td align="right"><strong>${escapeHtml(statusLabel)}</strong></td></tr>
                        <tr><td><strong>Date:</strong></td><td align="right">${escapeHtml(reservation.date)}</td></tr>
                        <tr><td><strong>Time:</strong></td><td align="right">${escapeHtml(reservation.startTime)} - ${escapeHtml(reservation.endTime)}</td></tr>
                        <tr><td><strong>Table Category:</strong></td><td align="right">${escapeHtml(reservation.diningArea)}</td></tr>
                        <tr><td><strong>Table / Cabin No.:</strong></td><td align="right">${escapeHtml(tableNo)}</td></tr>
                        <tr><td><strong>Guests:</strong></td><td align="right">${Number(reservation.guests || 1)}</td></tr>
                      </table>
                    </div>
                    <p style="margin:0;font-size:12.5px;color:#6B4F43;">
                      <strong>Address:</strong> Chilli Express, Daniyawan, Patna<br/>
                      <strong>Contact:</strong> +91 91286 66600
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background:#2D1B14;padding:16px 30px;text-align:center;color:#FDE68A;font-size:12px;">
                    <strong>Chilli Express</strong> &bull; Daniyawan, Patna &bull; +91 91286 66600
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return sendEmail({
    to: reservation.guestEmail,
    subject: `Chilli Express Booking ${statusLabel} - ${reservation.bookingId}`,
    html,
    ...(pdfBuffer
      ? {
          attachments: [
            {
              filename: `ChilliExpress-Booking-${reservation.bookingId}.pdf`,
              content: pdfBuffer,
              contentType: 'application/pdf',
            },
          ],
        }
      : {}),
  });
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  sendDeliveryReceiptEmail,
  sendPaymentStatusEmail,
  sendBookingConfirmationEmail,
  isSmtpConfigured,
};
