import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, QrCode, XCircle, PlusCircle, Download } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

const TABS = ['All', 'Upcoming', 'Confirmed', 'Completed', 'Cancelled'];

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [qrModal, setQrModal] = useState(null);
  const [tab, setTab] = useState('All');
  const { socket, addToast } = useSocket();

  const loadBookings = () => {
    api.get('/reservations/my').then(({ data }) => setBookings(Array.isArray(data) ? data : [])).catch(() => {});
  };

  useEffect(() => {
    loadBookings();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = () => loadBookings();
    socket.on('reservation:updated', onUpdated);
    return () => socket.off('reservation:updated', onUpdated);
  }, [socket]);

  const filtered = useMemo(() => {
    if (tab === 'All') return bookings;
    if (tab === 'Upcoming') return bookings.filter((b) => ['Pending', 'Confirmed', 'Seated'].includes(b.status));
    return bookings.filter((b) => b.status === tab);
  }, [bookings, tab]);

  const cancelBooking = async (id) => {
    await api.patch(`/reservations/${id}/status`, { status: 'Cancelled', cancelReason: 'Cancelled by guest' });
    addToast('Booking Cancelled', 'Your reservation has been cancelled.', 'info');
    loadBookings();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">My Reservations</h1>
          <p className="text-xs sm:text-sm text-zinc-500">Track upcoming, confirmed, completed, and cancelled table bookings</p>
        </div>
        <Link to="/reserve" className="px-4 py-2.5 rounded-xl btn-chilli text-xs font-extrabold inline-flex items-center gap-1.5">
          <PlusCircle className="w-4 h-4" /> Book a Table
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              tab === t
                ? 'bg-[#B91C1C] text-[#FACC15] shadow'
                : 'bg-white dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
          No {tab === 'All' ? '' : tab.toLowerCase()} table reservations found.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((b) => (
            <div key={b._id} className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-extrabold text-red-600">{b.bookingId}</span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  b.status === 'Confirmed' ? 'bg-emerald-500/10 text-emerald-600' :
                  b.status === 'Completed' ? 'bg-purple-500/10 text-purple-600' :
                  b.status === 'Cancelled' ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'
                }`}>
                  {b.status}
                </span>
              </div>
              <p className="font-bold text-base">Table {b.table?.tableNumber || 'Pending Assignment'} • {b.diningArea}</p>
              <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> {b.date} | {b.startTime} - {b.endTime} ({b.guests} Guests)
              </p>
              {b.occasion !== 'Regular Dining' && (
                <p className="text-xs text-orange-500 font-semibold">Occasion: {b.occasion} ({b.specialPackage})</p>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const resp = await api.get(`/reservations/${b._id}/pdf`, { responseType: 'blob' });
                      const url = window.URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `ChilliExpress-Booking-${b.bookingId}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      window.URL.revokeObjectURL(url);
                    } catch {
                      addToast('Error', 'Unable to download booking PDF.', 'error');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#B91C1C] text-[#FACC15] text-xs font-bold flex items-center gap-1.5 hover:bg-red-700"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                {b.qrCodeDataUrl && (
                  <button onClick={() => setQrModal(b)} className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5" /> Show QR
                  </button>
                )}
                {['Pending', 'Confirmed'].includes(b.status) && (
                  <button onClick={() => cancelBooking(b._id)} className="px-3.5 py-2 rounded-xl border border-red-500/40 text-red-600 text-xs font-bold flex items-center gap-1.5 hover:bg-red-600/10">
                    <XCircle className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {qrModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setQrModal(null)}>
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl max-w-sm w-full text-center space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-extrabold text-lg">{qrModal.bookingId}</h3>
            <img src={qrModal.qrCodeDataUrl} alt="QR Code" className="w-48 h-48 mx-auto rounded-xl bg-white p-2" />
            <p className="text-xs text-zinc-500">Table {qrModal.table?.tableNumber} • {qrModal.date} {qrModal.startTime}</p>
            <button onClick={() => setQrModal(null)} className="w-full py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
