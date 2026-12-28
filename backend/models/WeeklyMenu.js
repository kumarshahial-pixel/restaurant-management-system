const mongoose = require('mongoose');

const weeklyMenuSchema = new mongoose.Schema(
  {
    weekLabel: { type: String, required: true, trim: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD
    endDate: { type: String, required: true },
    days: {
      Monday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
      Tuesday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
      Wednesday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
      Thursday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
      Friday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
      Saturday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
      Sunday: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WeeklyMenu', weeklyMenuSchema);
