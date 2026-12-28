const express = require('express');
const SupportTicket = require('../models/SupportTicket');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

const VALID_CATEGORIES = [
  'Order Not Received',
  'Payment Problem',
  'Order Cancellation',
  'Refund Request',
  'Delivery Problem',
  'Food Quality Issue',
  'Other',
];

// POST /api/support - Customer submits a support ticket
router.post('/', protect, async (req, res, next) => {
  try {
    const { customerName, email, phone, orderId, issueCategory, message } = req.body;
    if (!customerName?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Name, email, and message are required.' });
    }
    if (!VALID_CATEGORIES.includes(issueCategory)) {
      return res.status(400).json({ message: 'Please select a valid issue category.' });
    }

    const ticket = await SupportTicket.create({
      customerId: req.user._id,
      customerName: customerName.trim(),
      email: email.trim().toLowerCase(),
      phone: String(phone || req.user.phone || '').trim(),
      orderId: String(orderId || '').trim(),
      issueCategory,
      message: message.trim(),
      ticketStatus: 'Open',
    });

    await Notification.create({
      targetRole: 'admin',
      title: `New Support Ticket (${issueCategory})`,
      message: `${ticket.customerName}: ${ticket.message.slice(0, 80)}`,
      type: 'system',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('support:new', ticket);

    res.status(201).json({
      message: 'Support ticket submitted successfully. Our team will contact you shortly.',
      ticket,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/support/my - Authenticated customer's own tickets
router.get('/my', protect, async (req, res, next) => {
  try {
    const tickets = await SupportTicket.find({ customerId: req.user._id }).sort({ createdAt: -1 });
    res.json(tickets);
  } catch (err) {
    next(err);
  }
});

// GET /api/support - Admin: view all support tickets
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const tickets = await SupportTicket.find().sort({ createdAt: -1 });
    res.json(tickets);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/support/:id/status - Admin: update ticket status
router.patch('/:id/status', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { ticketStatus, adminNote } = req.body;
    const ticket = await SupportTicket.findByIdAndUpdate(
      req.params.id,
      { ticketStatus, ...(adminNote !== undefined ? { adminNote } : {}) },
      { new: true }
    );
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    res.json(ticket);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
