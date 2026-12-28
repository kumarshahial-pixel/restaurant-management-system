const nodemailer = require('nodemailer');

const getSmtpUser = () => process.env.SMTP_USER || process.env.EMAIL_USER || '';
const getSmtpPass = () => process.env.SMTP_PASS || process.env.EMAIL_PASS || '';
const getEmailFrom = () =>
  process.env.EMAIL_FROM || process.env.FROM_EMAIL || getSmtpUser() || 'noreply@chilliexpress.in';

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

const sendEmail = async ({ to, subject, html }) => {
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
  });
};

const sendOtpEmail = async ({ to, name, otp, expiryMinutes = 5 }) => {
  const safeName = name ? String(name).replace(/[<>]/g, '') : 'Valued Customer';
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
                      Password Reset Verification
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
                      We received a request to reset the password for your <strong>Chilli Express</strong> account. Use the One-Time Password (OTP) below to verify your identity:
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
                      If you did not request a password reset, you can safely ignore this email—your account remains secure.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background:#2D1B14;padding:18px 32px;text-align:center;color:#FDE68A;font-size:12px;">
                    <strong>Chilli Express Restaurant</strong> &bull; New Bypass Road, NH-30A, Daniyawan (Patna) &bull; Contact: 9128666600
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
    subject: 'Chilli Express – Password Reset OTP',
    html,
  });
};

module.exports = { sendEmail, sendOtpEmail, isSmtpConfigured };
