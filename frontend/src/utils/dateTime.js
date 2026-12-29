export const formatISTDate = (dateVal) => {
  if (!dateVal) return 'Date unavailable';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
};

export const formatISTTime = (dateVal) => {
  if (!dateVal) return 'Time unavailable';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return 'Time unavailable';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
};

export const formatISTDateTime = (dateVal) => {
  if (!dateVal) return 'Date unavailable';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return `${formatISTDate(d)} • ${formatISTTime(d)}`;
};

export const getISTDateKey = (dateVal) => {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return y && m && day ? `${y}-${m}-${day}` : '';
};

export const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const apiBase =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD
      ? 'https://restaurant-management-backend-two.vercel.app/api'
      : 'http://localhost:5000/api');
  const origin = apiBase.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
};
