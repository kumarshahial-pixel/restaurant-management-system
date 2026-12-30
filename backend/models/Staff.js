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
  },
  { timestamps: true }
);

module.exports = mongoose.model('Staff', staffSchema);
