const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeId: { type: String, required: true, unique: true },
    department: {
      type: String,
      enum: ['Service', 'Kitchen', 'Cleaning', 'Host', 'Delivery'],
      default: 'Service',
    },
    shift: {
      type: String,
      enum: ['Morning', 'Afternoon', 'Evening', 'Full Day'],
      default: 'Full Day',
    },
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
