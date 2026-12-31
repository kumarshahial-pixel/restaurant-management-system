const User = require('../models/User');
const Order = require('../models/Order');
const Reservation = require('../models/Reservation');
const Payment = require('../models/Payment');
const LoyaltyPoints = require('../models/LoyaltyPoints');
const Notification = require('../models/Notification');
const RegistrationOtp = require('../models/RegistrationOtp');
const Review = require('../models/Review');
const SupportTicket = require('../models/SupportTicket');
const { runWithTransaction } = require('./transaction');

/**
 * Permanently deletes a customer account, scrubs personal data, anonymizes
 * historical orders/bookings while preserving financial transaction & audit records,
 * and deletes the User document so all existing JWT tokens immediately fail auth.
 */
const permanentlyDeleteCustomerAccount = async (targetUserId, { deletedBy = 'admin', actorName = '' } = {}) => {
  return runWithTransaction(async (session) => {
    const opts = session ? { session } : {};
    const target = await User.findById(targetUserId, null, opts);
    if (!target) {
      const err = new Error('Customer account not found');
      err.statusCode = 404;
      throw err;
    }
    if (target.isPrimaryOwner || target.role === 'admin') {
      const err = new Error('Primary Admin/Owner account cannot be deleted');
      err.statusCode = 403;
      throw err;
    }

    const anonLabel = `Deleted Customer (${target.customerId || 'ANON'})`;

    const orderRes = await Order.updateMany(
      { user: target._id },
      {
        $set: {
          user: null,
          customerName: anonLabel,
          customerPhone: 'DELETED',
          customerEmail: '',
          'deliveryAddress.street': 'Anonymized',
        },
      },
      opts
    );

    const reservationRes = await Reservation.updateMany(
      { user: target._id },
      {
        $set: {
          user: null,
          guestName: anonLabel,
          guestEmail: 'deleted@anonymized.local',
          guestPhone: 'DELETED',
        },
      },
      opts
    );

    // Preserve financial Payment records for audit/accounting, unlink personal User ref
    const paymentRes = await Payment.updateMany(
      { user: target._id },
      { $set: { user: null } },
      opts
    );

    await Review.updateMany({ user: target._id }, { $set: { user: null, userName: anonLabel } }, opts);
    await SupportTicket.updateMany(
      { user: target._id },
      { $set: { user: null, customerName: anonLabel, customerEmail: '', customerPhone: 'DELETED' } },
      opts
    );

    await LoyaltyPoints.deleteMany({ user: target._id }, opts);
    await Notification.deleteMany({ user: target._id }, opts);
    if (target.email) {
      await RegistrationOtp.deleteMany({ email: target.email.toLowerCase() }, opts);
    }

    // Increment tokenVersion just in case, then delete the User document permanently
    await User.deleteOne({ _id: target._id }, opts);

    await Notification.create(
      [
        {
          targetRole: 'admin',
          title: 'Customer Account Permanently Deleted',
          message: `Account ${target.customerId || target._id} was permanently deleted (${deletedBy}${actorName ? ` by ${actorName}` : ''}). ${orderRes.modifiedCount || 0} orders and ${reservationRes.modifiedCount || 0} bookings anonymized; ${paymentRes.modifiedCount || 0} payment records preserved.`,
          type: 'system',
          link: '/admin',
        },
      ],
      opts
    );

    return {
      deletedUserId: target._id,
      customerId: target.customerId || '',
      anonymizedOrders: orderRes.modifiedCount || 0,
      anonymizedReservations: reservationRes.modifiedCount || 0,
      preservedPayments: paymentRes.modifiedCount || 0,
    };
  });
};

module.exports = { permanentlyDeleteCustomerAccount };
