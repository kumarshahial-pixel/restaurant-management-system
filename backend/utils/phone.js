/**
 * Normalize Indian mobile numbers to canonical 10-digit format (e.g. "9876543210").
 * Accepts: "9876543210", "+919876543210", "+91 98765 43210", "919876543210", "09876543210".
 * Returns null if not a valid 10-digit Indian mobile number starting with 6-9.
 */
const normalizeIndianPhone = (raw) => {
  if (raw === undefined || raw === null) return null;
  let digits = String(raw).replace(/[\s\-().+]/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }
  return digits;
};

const formatIndianPhone = (raw) => {
  const norm = normalizeIndianPhone(raw);
  if (!norm) return String(raw || '').trim();
  return `+91 ${norm.slice(0, 5)} ${norm.slice(5)}`;
};

module.exports = { normalizeIndianPhone, formatIndianPhone };
