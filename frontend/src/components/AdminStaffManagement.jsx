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
  CalendarOff,
  CheckCircle2,
  XCircle,
  Clock,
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
  const [leaveModal, setLeaveModal] = useState(null);
  const [attendanceModal, setAttendanceModal] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [leaveForm, setLeaveForm] = useState({ startDate: todayIST, endDate: todayIST, reason: '', status: 'Approved' });
  const [attForm, setAttForm] = useState({ date: todayIST, status: 'Present', note: '' });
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
    const availableCount = staffList.filter((s) => s.liveStatus === 'Available').length;
    const offDutyCount = staffList.filter((s) => s.liveStatus === 'Off Duty').length;
    const onLeaveCount = staffList.filter((s) => s.liveStatus === 'On Leave').length;
    const weeklyRestCount = staffList.filter((s) => s.liveStatus === 'Weekly Rest').length;
    return {
      count: staffList.length,
      activeCount: active.length,
      totalMonthly,
      totalPaid,
      totalRemaining,
      availableCount,
      offDutyCount,
      onLeaveCount,
      weeklyRestCount,
    };
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    if (statusFilter === 'All') return staffList;
    return staffList.filter((s) => s.liveStatus === statusFilter);
  }, [staffList, statusFilter]);

  const pendingLeaveQueue = useMemo(() => {
    const list = [];
    for (const s of staffList) {
      for (const l of s.leaves || []) {
        if (l.status === 'Pending') {
          list.push({ staffId: s._id, staffName: s.displayName, employeeId: s.employeeId, leave: l });
        }
      }
    }
    return list;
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
      const { data } = await api.patch(`/admin/staff/${s._id}/toggle-active`, { isActive: !(s.isActive !== false) });
      addToast('Updated', data.message || `${s.displayName} updated.`, 'success');
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update status.', 'error');
    }
  };

  const handleToggleDuty = async (s) => {
    try {
      await api.patch(`/admin/staff/${s._id}/duty`, { isOnDuty: !s.isOnDuty });
      addToast('Duty Status Updated', `${s.displayName} is now ${!s.isOnDuty ? 'On Duty' : 'Off Duty'}.`, 'success');
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to toggle duty status.', 'error');
    }
  };

  const handleRestDayChange = async (s, weeklyRestDay) => {
    try {
      await api.patch(`/admin/staff/${s._id}/rest-day`, { weeklyRestDay });
      addToast('Rest Day Updated', `${s.displayName} weekly rest day set to ${weeklyRestDay}.`, 'success');
      await loadStaff();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update rest day.', 'error');
    }
  };

  const handleAddLeave = async (e) => {
    e.preventDefault();
    if (!leaveModal) return;
    setSaving(true);
    try {
      const { data } = await api.post(`/admin/staff/${leaveModal._id}/leaves`, leaveForm);
      addToast('Leave Recorded', `Leave added for ${leaveModal.displayName}.`, 'success');
      setLeaveForm({ startDate: todayIST, endDate: todayIST, reason: '', status: 'Approved' });
      await loadStaff();
      setLeaveModal((prev) => ({ ...prev, leaves: data.leaves }));
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to record leave.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLeaveDecision = async (staffId, leaveId, status) => {
    try {
      const { data } = await api.patch(`/admin/staff/${staffId}/leaves/${leaveId}`, { status });
      addToast(`Leave ${status}`, `Leave request marked as ${status}.`, 'success');
      await loadStaff();
      if (leaveModal && leaveModal._id === staffId) {
        setLeaveModal((prev) => ({ ...prev, leaves: data.leaves }));
      }
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update leave.', 'error');
    }
  };

  const handleRecordAttendance = async (e) => {
    e.preventDefault();
    if (!attendanceModal) return;
    setSaving(true);
    try {
      const { data } = await api.post(`/admin/staff/${attendanceModal._id}/attendance`, attForm);
      addToast('Attendance Saved', `Attendance logged for ${attendanceModal.displayName}.`, 'success');
      await loadStaff();
      setAttendanceModal((prev) => ({ ...prev, attendanceHistory: data.attendanceHistory }));
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to record attendance.', 'error');
    } finally {
      setSaving(false);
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

      {/* Live Availability & Leave KPIs + Filter */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Available (On Duty)</div>
            <div className="text-xl font-extrabold text-emerald-600">{totals.availableCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20">
            <div className="text-[11px] font-bold text-orange-700 dark:text-orange-300">Off Duty</div>
            <div className="text-xl font-extrabold text-orange-600">{totals.offDutyCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">On Leave Today</div>
            <div className="text-xl font-extrabold text-amber-600">{totals.onLeaveCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300">Weekly Rest Today</div>
            <div className="text-xl font-extrabold text-blue-600">{totals.weeklyRestCount}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', 'Available', 'Off Duty', 'On Leave', 'Weekly Rest', 'Disabled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                statusFilter === st
                  ? 'bg-[#B91C1C] text-[#FACC15]'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Pending Leave Requests Queue */}
      {pendingLeaveQueue.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-800 space-y-2.5">
          <h3 className="font-extrabold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <CalendarOff className="w-4 h-4" /> Pending Leave Requests ({pendingLeaveQueue.length})
          </h3>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {pendingLeaveQueue.map(({ staffId, staffName, employeeId, leave }) => (
              <div key={leave._id} className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-amber-200 dark:border-zinc-700 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-extrabold">{staffName} <span className="font-mono text-[10px] text-zinc-500">({employeeId})</span></p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{leave.startDate} to {leave.endDate}</p>
                  <p className="text-[11px] italic text-zinc-500">{leave.reason}</p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLeaveDecision(staffId, leave._id, 'Approved')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLeaveDecision(staffId, leave._id, 'Rejected')}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold inline-flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
      ) : filteredStaff.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
          No staff members match the selected filter.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filteredStaff.map((s) => (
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
                        s.liveStatus === 'Available'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : s.liveStatus === 'On Leave'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : s.liveStatus === 'Weekly Rest'
                          ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : s.liveStatus === 'Off Duty'
                          ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                          : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {s.liveStatus || (s.isActive !== false ? 'Available' : 'Disabled')}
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

              {/* Duty, Weekly Rest & Leave Controls */}
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800">
                <button
                  type="button"
                  disabled={s.isActive === false}
                  onClick={() => handleToggleDuty(s)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold disabled:opacity-50 ${
                    s.isOnDuty !== false
                      ? 'bg-emerald-600 text-white'
                      : 'bg-orange-600 text-white'
                  }`}
                >
                  {s.isOnDuty !== false ? 'On Duty' : 'Off Duty'}
                </button>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-bold text-zinc-500">Rest Day:</span>
                  <select
                    value={s.weeklyRestDay || 'None'}
                    onChange={(e) => handleRestDayChange(s, e.target.value)}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 text-[11px] font-bold"
                  >
                    {['None', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLeaveForm({ startDate: todayIST, endDate: todayIST, reason: '', status: 'Approved' });
                    setLeaveModal(s);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-extrabold text-[11px] inline-flex items-center gap-1"
                >
                  <CalendarOff className="w-3.5 h-3.5" /> Leaves ({s.leaves?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttForm({ date: todayIST, status: 'Present', note: '' });
                    setAttendanceModal(s);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-500/15 text-blue-700 dark:text-blue-300 font-extrabold text-[11px] inline-flex items-center gap-1"
                >
                  <Clock className="w-3.5 h-3.5" /> Attendance ({s.attendanceHistory?.length || 0})
                </button>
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

      {/* Leave Management Modal */}
      {leaveModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setLeaveModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Leave Management — {leaveModal.displayName}</h3>
              <button type="button" onClick={() => setLeaveModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddLeave} className="p-3.5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 space-y-2.5">
              <p className="font-extrabold">Record Staff Leave</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 block mb-1">Start Date *</label>
                  <input required type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 block mb-1">End Date *</label>
                  <input required type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700" />
                </div>
              </div>
              <input
                required
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                placeholder="Leave reason (e.g. Medical, Family Function)"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700"
              />
              <div className="flex items-center justify-between gap-2">
                <select value={leaveForm.status} onChange={(e) => setLeaveForm({ ...leaveForm, status: e.target.value })} className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 font-bold">
                  <option value="Approved">Approve Immediately</option>
                  <option value="Pending">Save as Pending Request</option>
                </select>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl btn-chilli font-extrabold">
                  {saving ? 'Saving...' : 'Add Leave'}
                </button>
              </div>
            </form>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {(leaveModal.leaves || []).length === 0 ? (
                <p className="text-center text-zinc-500 py-4">No leave records yet.</p>
              ) : (
                [...leaveModal.leaves].reverse().map((l) => (
                  <div key={l._id} className="p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold">{l.startDate} to {l.endDate}</p>
                      <p className="text-zinc-600 dark:text-zinc-400">{l.reason}</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        l.status === 'Approved' ? 'bg-emerald-500/15 text-emerald-700' : l.status === 'Rejected' ? 'bg-red-500/15 text-red-700' : 'bg-amber-500/15 text-amber-800'
                      }`}>{l.status}</span>
                    </div>
                    {l.status === 'Pending' && (
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => handleLeaveDecision(leaveModal._id, l._id, 'Approved')} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Approve</button>
                        <button type="button" onClick={() => handleLeaveDecision(leaveModal._id, l._id, 'Rejected')} className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold">Reject</button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attendance History Modal */}
      {attendanceModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setAttendanceModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Attendance History — {attendanceModal.displayName}</h3>
              <button type="button" onClick={() => setAttendanceModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordAttendance} className="p-3.5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 grid grid-cols-2 gap-2">
              <input required type="date" value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} className="px-2.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700" />
              <select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })} className="px-2.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 font-bold">
                {['Present', 'Absent', 'On Leave', 'Off Duty', 'Weekly Rest'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <input value={attForm.note} onChange={(e) => setAttForm({ ...attForm, note: e.target.value })} placeholder="Optional note" className="col-span-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700" />
              <button type="submit" disabled={saving} className="col-span-2 py-2 rounded-xl btn-chilli font-extrabold">
                {saving ? 'Saving...' : 'Save Attendance'}
              </button>
            </form>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {(attendanceModal.attendanceHistory || []).length === 0 ? (
                <p className="text-center text-zinc-500 py-4">No attendance entries yet.</p>
              ) : (
                [...attendanceModal.attendanceHistory].reverse().map((a, idx) => (
                  <div key={a._id || idx} className="p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold">{a.date} — {a.status}</p>
                      {a.note && <p className="text-zinc-500">{a.note}</p>}
                    </div>
                    {a.updatedByName && <span className="text-[10px] text-zinc-400">By {a.updatedByName}</span>}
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
