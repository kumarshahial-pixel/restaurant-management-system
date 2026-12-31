const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false, unique: true, sparse: true },
    employeeId: { type: String, required: true, unique: true },
    fullName: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    roleTitle: { type: String, default: 'Kitchen Staff', trim: true },
    joiningDate: { type: Date, default: Date.now },
    monthlySalary: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    department: {
      type: String,
      enum: ['Service', 'Kitchen', 'Cleaning', 'Host', 'Delivery', 'Management'],
      default: 'Service',
    },
    shift: {
      type: String,
      enum: ['Morning', 'Afternoon', 'Evening', 'Full Day'],
      default: 'Full Day',
    },
    salaryPayments: [
      {
        month: { type: String, required: true }, // YYYY-MM
        amount: { type: Number, required: true, min: 1 },
        paymentDate: { type: Date, default: Date.now },
        paymentMethod: {
          type: String,
          enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque'],
          default: 'Cash',
        },
        notes: { type: String, default: '' },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        recordedByName: { type: String, default: '' },
      },
    ],
    assignedTables: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Table' }],
    tasks: [
      {
        title: { type: String, required: true },
        description: { type: String, default: '' },
        tableNumber: { type: String, default: '' },
        status: {
          type: String,
          enum: ['Pending', 'In Progress', 'Completed'],
          default: 'Pending',
        },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isOnDuty: { type: Boolean, default: true },
    weeklyRestDay: {
      type: String,
      enum: ['None', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      default: 'None',
    },
    leaves: [
      {
        startDate: { type: String, required: true }, // YYYY-MM-DD
        endDate: { type: String, required: true }, // YYYY-MM-DD
        reason: { type: String, required: true, trim: true },
        status: {
          type: String,
          enum: ['Pending', 'Approved', 'Rejected'],
          default: 'Pending',
        },
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reviewedByName: { type: String, default: '' },
        reviewedAt: { type: Date },
        adminNote: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    attendanceHistory: [
      {
        date: { type: String, required: true }, // YYYY-MM-DD
        status: {
          type: String,
          enum: ['Present', 'Absent', 'On Leave', 'Off Duty', 'Weekly Rest'],
          default: 'Present',
        },
        note: { type: String, default: '' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedByName: { type: String, default: '' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Staff', staffSchema);
