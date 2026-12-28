const mongoose = require('mongoose');

const supportTicketSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    orderId: { type: String, default: '', trim: true },
    issueCategory: {
      type: String,
      enum: [
        'Order Not Received',
        'Payment Problem',
        'Order Cancellation',
        'Refund Request',
        'Delivery Problem',
        'Food Quality Issue',
        'Other',
      ],
      required: true,
    },
    message: { type: String, required: true, trim: true },
    ticketStatus: {
      type: String,
      enum: ['Open', 'In Progress', 'Resolved', 'Closed'],
      default: 'Open',
    },
    adminNote: { type: String, default: '' },
  },
  { timestamps: true }
);

supportTicketSchema.index({ customerId: 1, createdAt: -1 });
supportTicketSchema.index({ ticketStatus: 1, createdAt: -1 });

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
