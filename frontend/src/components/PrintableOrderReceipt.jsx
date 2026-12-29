import { useState } from 'react';
import { Printer, FileDown, X } from 'lucide-react';
import api from '../api/axios';
import Logo from './Logo';
import { formatISTDate, formatISTTime } from '../utils/dateTime';

export default function PrintableOrderReceipt({ order, onClose }) {
  const [layout, setLayout] = useState('a4'); // 'a4' | 'thermal'
  const [downloading, setDownloading] = useState(false);

  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const res = await api.get(`/orders/${order._id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ChilliExpress-${order.orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const orderDate = formatISTDate(order.createdAt);
  const orderTime = order.createdAt ? formatISTTime(order.createdAt) : 'Time unavailable';

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 print:static print:bg-white print:p-0">
      <div className="bg-white text-zinc-900 rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border-2 border-[#FACC15] print:shadow-none print:border-0 print:max-w-none print:max-h-none print:rounded-none print:overflow-visible">
        {/* Toolbar (hidden during print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-[#2D1B14] text-white rounded-t-3xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLayout('a4')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                layout === 'a4' ? 'bg-[#FACC15] text-[#2D1B14]' : 'bg-white/10 text-white'
              }`}
            >
              A4 Layout
            </button>
            <button
              type="button"
              onClick={() => setLayout('thermal')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                layout === 'thermal' ? 'bg-[#FACC15] text-[#2D1B14]' : 'bg-white/10 text-white'
              }`}
            >
              Thermal (80mm)
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Receipt
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" /> {downloading ? 'Downloading...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20"
              aria-label="Close receipt preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div
          id="printable-receipt-area"
          className={`mx-auto bg-white text-zinc-900 ${
            layout === 'thermal'
              ? 'max-w-[320px] p-4 text-[11px] font-mono leading-snug'
              : 'p-8 text-sm'
          }`}
        >
          {/* Brand Header */}
          <div className={`text-center border-b-2 border-dashed border-zinc-300 pb-4 ${layout === 'thermal' ? 'space-y-1' : 'space-y-1.5'}`}>
            <div className="flex justify-center">
              <Logo />
            </div>
            <p className="text-xs font-bold text-zinc-700">New Bypass Road, NH-30A, Daniyawan (Patna)</p>
            <p className="text-xs text-zinc-600">
              Support: +91 91286 66600 &bull; chilliexpress.patna@gmail.com
            </p>
            <p className="text-[11px] text-zinc-500">Manager: Anish Kumar</p>
          </div>

          {/* Order & Customer Metadata */}
          <div className={`grid ${layout === 'thermal' ? 'grid-cols-1 gap-2' : 'grid-cols-2 gap-4'} py-4 border-b border-zinc-200`}>
            <div className="space-y-1">
              <div><strong>Order ID:</strong> {order.orderNumber}</div>
              <div><strong>Order Date:</strong> {orderDate}</div>
              <div><strong>Order Time:</strong> {orderTime} (IST)</div>
              <div><strong>Order Type:</strong> {order.orderType}{order.tableNumber ? ` (Table ${order.tableNumber})` : ''}</div>
              <div><strong>Order Status:</strong> {order.status}</div>
            </div>
            <div className="space-y-1">
              <div><strong>Customer:</strong> {order.customerName}</div>
              <div><strong>Phone:</strong> {order.customerPhone}</div>
              {order.customerEmail && <div className="break-all"><strong>Email:</strong> {order.customerEmail}</div>}
              <div><strong>Payment:</strong> {order.paymentMethod} ({order.paymentStatus})</div>
              {order.utrNumber && <div><strong>UTR:</strong> {order.utrNumber}</div>}
            </div>
          </div>

          {order.orderType === 'Delivery' && order.deliveryAddress?.street && (
            <div className="py-2.5 border-b border-zinc-200 text-xs">
              <strong>Delivery Address:</strong> {order.deliveryAddress.street}, {order.deliveryAddress.city} - {order.deliveryAddress.pincode}
              {order.deliveryDistanceKm ? ` (${order.deliveryDistanceKm} KM)` : ''}
            </div>
          )}

          {/* Items Table */}
          <div className="py-4 border-b border-zinc-200">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-zinc-800 text-left text-xs uppercase">
                  <th className="py-1.5">Item</th>
                  <th className="py-1.5 text-center">Qty</th>
                  <th className="py-1.5 text-right">Rate</th>
                  <th className="py-1.5 text-right">Amt</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((it, idx) => (
                  <tr key={idx} className="border-b border-zinc-100">
                    <td className="py-1.5 pr-2">
                      {it.name}
                      {it.portion && it.portion !== 'Regular' && !String(it.name).includes(`(${it.portion})`)
                        ? ` (${it.portion})`
                        : ''}
                    </td>
                    <td className="py-1.5 text-center">{it.quantity}</td>
                    <td className="py-1.5 text-right">₹{Number(it.price || 0).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-bold">₹{(Number(it.price || 0) * Number(it.quantity || 0)).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals (Saved Order Totals Only) */}
          <div className="py-4 space-y-1.5">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₹{Number(order.subtotal || 0).toFixed(2)}</span>
            </div>
            {Number(order.discountAmount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Discount</span>
                <span>-₹{Number(order.discountAmount || 0).toFixed(2)}</span>
              </div>
            )}
            {Number(order.gstAmount || 0) > 0 && (
              <div className="flex justify-between">
                <span>GST</span>
                <span>₹{Number(order.gstAmount || 0).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery Charges</span>
              <span>₹{Number(order.deliveryCharge || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold border-t-2 border-zinc-800 pt-2 mt-2">
              <span>Final Payable</span>
              <span>₹{Number(order.totalAmount || 0).toFixed(2)}</span>
            </div>
          </div>

          <div className="text-center pt-3 border-t border-dashed border-zinc-300 text-[11px] text-zinc-500">
            Thank you for dining with Chilli Express! Visit us again.
          </div>
        </div>
      </div>
    </div>
  );
}
