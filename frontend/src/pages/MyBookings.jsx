import { useEffect, useState } from 'react';
import { Calendar, QrCode, XCircle } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [qrModal, setQrModal] = useState(null);
  const { addToast } = useSocket();

  const loadBookings = () => {
    api.get('/reservations/my').then(({ data }) => setBookings(data)).catch(() => {});
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const cancelBooking = async (id) => {
    await api.patch(`/reservations/${id}/status`, { status: 'Cancelled', cancelReason: 'Cancelled by guest' });
    addToast('Booking Cancelled', 'Your reservation has been cancelled.', 'info');
    loadBookings();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="text-3xl font-extrabold">My Table Bookings</h1>

      {bookings.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
          You have no table reservations yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {bookings.map((b) => (
            <div key={b._id} className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-red-600">{b.bookingId}</span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  b.status === 'Confirmed' ? 'bg-emerald-500/10 text-emerald-600' :
                  b.status === 'Cancelled' ? 'bg-red-500/10 text-red-600' : 'bg-orange-500/10 text-orange-600'
                }`}>
                  {b.status}
                </span>
              </div>
              <p className="font-bold text-base">Table {b.table?.tableNumber} • {b.diningArea}</p>
              <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> {b.date} | {b.startTime} - {b.endTime} ({b.guests} Guests)
              </p>
              {b.occasion !== 'Regular Dining' && (
                <p className="text-xs text-orange-500 font-semibold">Occasion: {b.occasion} ({b.specialPackage})</p>
              )}
              <div className="flex gap-2 pt-2">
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
