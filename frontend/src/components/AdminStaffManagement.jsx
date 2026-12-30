import { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  IndianRupee,
  Wallet,
  Calendar,
  History,
  X,
  Power,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDate, getISTDateKey } from '../utils/dateTime';

const MONTHS = [
  { id: '01', label: 'January' },
  { id: '02', label: 'February' },
  { id: '03', label: 'March' },
  { id: '04', label: 'April' },
  { id: '05', label: 'May' },
  { id: '06', label: 'June' },
  { id: '07', label: 'July' },
  { id: '08', label: 'August' },
  { id: '09', label: 'September' },
  { id: '10', label: 'October' },
  { id: '11', label: 'November' },
  { id: '12', label: 'December' },
];

export default function AdminStaffManagement() {
  const { addToast } = useSocket();
  const todayIST = getISTDateKey(new Date());
  const [year, setYear] = useState(todayIST.slice(0, 4));
  const [month, setMonth] = useState(todayIST.slice(5, 7));
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    roleTitle: 'Kitchen Staff',
    department: 'Kitchen',
    joiningDate: todayIST,
    monthlySalary: '',
  });

  const [editing, setEditing] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [historyModal, setHistoryModal] = useState(null);
  const [payForm, setPayForm] = useState({
    month: `${todayIST.slice(0, 4)}-${todayIST.slice(5, 7)}`,
    amount: '',
    paymentDate: todayIST,
    paymentMethod: 'Cash',
    notes: '',
  });

  const loadStaff = async (y = year, m = month) => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/staff', { params: { year: y, month: m } });
      setStaffList(Array.isArray(data) ? data : []);
    } catch {
      setStaffList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff(year, month);
  }, [year, month]);

  const totals = useMemo(() => {
    const active = staffList.filter((s) => s.isActive !== false);
    const totalMonthly = active.reduce((s, x) => s + Number(x.monthlySalary || 0), 0);
    const totalPaid = active.reduce((s, x) => s + Number(x.paidForMonth || 0), 0);
    const totalRemaining = active.reduce((s, x) => s + Number(x.remainingForMonth || 0), 0);
    return { count: staffList.length, activeCount: active.length, totalMonthly, totalPaid, totalRemaining };
  }, [staffList]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const salaryStr = String(form.monthlySalary ?? '').trim();
    const salaryNum = Number(salaryStr);
    if (salaryStr === '' || !Number.isFinite(salaryNum) || salaryNum < 0) {
      addToast('Validation Error', 'Please enter a valid non-negative Monthly Salary.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/admin/staff', { ...form, monthlySalary: salaryNum });
      addToast('Staff Added', `${form.fullName} added to team.`, 'success');
      setForm({
        fullName: '',
        phone: '',
        email: '',
        roleTitle: 'Kitchen Staff',
        department: 'Kitchen',
        joiningDate: todayIST,
        monthlySalary: '',
      });
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to add staff member.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    const salaryStr = String(editing.monthlySalary ?? '').trim();
    const salaryNum = Number(salaryStr);
    if (salaryStr === '' || !Number.isFinite(salaryNum) || salaryNum < 0) {
      addToast('Validation Error', 'Monthly salary must be a valid non-negative number.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.put(`/admin/staff/${editing._id}`, {
        fullName: editing.fullName,
        phone: editing.phone,
        email: editing.email,
        roleTitle: editing.roleTitle,
        department: editing.department,
        joiningDate: editing.joiningDate,
        monthlySalary: salaryNum,
        isActive: editing.isActive,
      });
      addToast('Saved', `${editing.fullName} updated.`, 'success');
      setEditing(null);
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update staff.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    const amtStr = String(payForm.amount ?? '').trim();
    const amtNum = Number(amtStr);
    if (amtStr === '' || !Number.isFinite(amtNum) || amtNum <= 0) {
      addToast('Validation Error', 'Please enter a valid payment amount greater than 0.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post(`/admin/staff/${payModal._id}/salary`, {
        ...payForm,
        amount: amtNum,
      });
      addToast('Salary Recorded', `₹${amtNum} recorded for ${payModal.displayName}.`, 'success');
      setPayModal(null);
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to record salary payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s) => {
    try {
      await api.put(`/admin/staff/${s._id}`, { isActive: !(s.isActive !== false) });
      addToast('Updated', `${s.displayName} ${s.isActive !== false ? 'deactivated' : 'activated'}.`, 'success');
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async (s) => {
    if (!window.confirm(`Delete staff member "${s.displayName}"?`)) return;
    try {
      await api.delete(`/admin/staff/${s._id}`);
      addToast('Deleted', `${s.displayName} removed.`, 'success');
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to delete staff.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <Users className="w-3.5 h-3.5" /> Team &amp; Payroll
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Staff Management &amp; Salary Ledger</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Manage staff details, monthly salaries, partial/full payments, and historical payroll records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Calendar className="w-4 h-4 text-[#FACC15]" />
          <select
            aria-label="Salary Month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="admin-select px-3 py-2 rounded-xl border font-bold"
          >
            {MONTHS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Salary Year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="admin-select px-3 py-2 rounded-xl border font-bold"
          >
            {['2027', '2026', '2025', '2024'].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Payroll KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Active Staff</p>
          <p className="text-2xl font-extrabold mt-0.5">{totals.activeCount} / {totals.count}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Total Monthly Salary</p>
          <p className="text-2xl font-extrabold text-[#2D1B14] dark:text-white mt-0.5">
            ₹{totals.totalMonthly.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Paid ({month}/{year})</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-0.5">
            ₹{totals.totalPaid.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Remaining ({month}/{year})</p>
          <p className="text-2xl font-extrabold text-red-600 mt-0.5">
            ₹{totals.totalRemaining.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Add Staff Form */}
      <form
        onSubmit={handleCreate}
        className="p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm"
      >
        <h3 className="font-extrabold text-base flex items-center gap-2">
          <Plus className="w-4 h-4 text-red-600" /> Add New Staff Member
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Full Name *</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="e.g. Rahul Kumar"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Mobile Phone *</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="10-digit mobile"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Email (optional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="staff@example.com"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Role / Designation *</label>
            <input
              required
              value={form.roleTitle}
              onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
              placeholder="Kitchen Staff / Delivery / Waiter"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Department</label>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="admin-select w-full px-3 py-2.5 rounded-xl border font-bold"
            >
              {['Kitchen', 'Service', 'Delivery', 'Host', 'Cleaning', 'Management'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Joining Date</label>
            <input
              type="date"
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              className="admin-date w-full px-3 py-2.5 rounded-xl border font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Monthly Salary (₹) *</label>
            <input
              required
              type="number"
              step="any"
              min="0"
              value={form.monthlySalary}
              onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
              placeholder="e.g. 12000"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl btn-chilli font-extrabold text-xs uppercase">
              {saving ? 'Adding...' : 'Add Staff Member'}
            </button>
          </div>
        </div>
      </form>

      {/* Staff List */}
      {loading ? (
        <p className="text-xs text-zinc-500 text-center py-8">Loading staff...</p>
      ) : staffList.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
          No staff members added yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {staffList.map((s) => (
            <div
              key={s._id}
              className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3 shadow-sm text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-base text-[#2D1B14] dark:text-white">{s.displayName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] font-mono text-[10px] font-bold">
                      {s.employeeId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        s.isActive !== false
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {s.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-zinc-500 mt-0.5">
                    {s.displayRole} • {s.displayPhone}
                    {s.displayEmail ? ` • ${s.displayEmail}` : ''}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Joined: {formatISTDate(s.joiningDate || s.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        _id: s._id,
                        fullName: s.displayName,
                        phone: s.displayPhone,
                        email: s.displayEmail,
                        roleTitle: s.displayRole,
                        department: s.department || 'Service',
                        joiningDate: s.joiningDate ? new Date(s.joiningDate).toISOString().split('T')[0] : todayIST,
                        monthlySalary: String(s.monthlySalary ?? 0),
                        isActive: s.isActive !== false,
                      })
                    }
                    className="p-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 hover:text-red-600"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(s)}
                    className="p-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 hover:text-red-600"
                    title="Toggle Active"
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(s)}
                    className="p-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-zinc-400 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Salary Breakdown for selected Month */}
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800">
                <div>
                  <span className="text-[10px] text-zinc-500 block font-bold">Monthly Salary</span>
                  <span className="font-extrabold text-sm">₹{Number(s.monthlySalary || 0).toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block font-bold">Paid ({month}/{year})</span>
                  <span className="font-extrabold text-sm text-emerald-600">
                    ₹{Number(s.paidForMonth || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block font-bold">Remaining</span>
                  <span className="font-extrabold text-sm text-red-600">
                    ₹{Number(s.remainingForMonth || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPayForm({
                      month: `${year}-${month}`,
                      amount: String(s.remainingForMonth > 0 ? s.remainingForMonth : s.monthlySalary || ''),
                      paymentDate: todayIST,
                      paymentMethod: 'Cash',
                      notes: '',
                    });
                    setPayModal(s);
                  }}
                  className="px-3 py-2 rounded-xl btn-chilli font-extrabold inline-flex items-center gap-1.5"
                >
                  <Wallet className="w-3.5 h-3.5" /> Record Salary Payment
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryModal(s)}
                  className="px-3 py-2 rounded-xl bg-[#2D1B14] text-[#FACC15] font-extrabold inline-flex items-center gap-1.5"
                >
                  <History className="w-3.5 h-3.5" /> Payment History ({s.salaryPayments?.length || 0})
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Staff Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Edit Staff Member</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="font-bold text-zinc-500 block mb-1">Full Name *</label>
                <input
                  required
                  value={editing.fullName}
                  onChange={(e) => setEditing({ ...editing, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Phone *</label>
                <input
                  required
                  value={editing.phone}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Email</label>
                <input
                  type="email"
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Role / Designation</label>
                <input
                  required
                  value={editing.roleTitle}
                  onChange={(e) => setEditing({ ...editing, roleTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Monthly Salary (₹) *</label>
                <input
                  required
                  type="number"
                  step="any"
                  min="0"
                  value={editing.monthlySalary}
                  onChange={(e) => setEditing({ ...editing, monthlySalary: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl btn-chilli font-extrabold">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Salary Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold flex items-center gap-1.5">
                <IndianRupee className="w-5 h-5 text-red-600" /> Record Salary: {payModal.displayName}
              </h3>
              <button type="button" onClick={() => setPayModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Month (YYYY-MM) *</label>
                <input
                  required
                  type="month"
                  value={payForm.month}
                  onChange={(e) => setPayForm({ ...payForm, month: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Amount (₹) *</label>
                <input
                  required
                  type="number"
                  step="any"
                  min="1"
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Payment Date *</label>
                <input
                  required
                  type="date"
                  value={payForm.paymentDate}
                  onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                  className="admin-date w-full px-3 py-2 rounded-xl border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Payment Method</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                  className="admin-select w-full px-3 py-2 rounded-xl border font-bold"
                >
                  {['Cash', 'UPI', 'Bank Transfer', 'Cheque'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="font-bold text-zinc-500 block mb-1">Notes</label>
                <input
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  placeholder="e.g. Advance / Final settlement"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayModal(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl btn-chilli font-extrabold">
                {saving ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setHistoryModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Salary History: {historyModal.displayName}</h3>
              <button type="button" onClick={() => setHistoryModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {(historyModal.salaryPayments || []).length === 0 ? (
                <p className="text-zinc-500 text-center py-6">No salary payments recorded yet.</p>
              ) : (
                [...historyModal.salaryPayments].reverse().map((p, idx) => (
                  <div key={p._id || idx} className="p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-emerald-600">
                        ₹{Number(p.amount).toLocaleString('en-IN')} • {p.paymentMethod}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Month: <strong>{p.month}</strong> • Date: {formatISTDate(p.paymentDate)}
                      </p>
                      {p.notes && <p className="text-[11px] italic text-zinc-500">{p.notes}</p>}
                    </div>
                    {p.recordedByName && (
                      <span className="text-[10px] text-zinc-400">By {p.recordedByName}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
