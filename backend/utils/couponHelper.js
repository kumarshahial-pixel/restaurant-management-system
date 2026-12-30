const Coupon = require('../models/Coupon');

const getUserUsageCount = (coupon, userId) => {
  if (!Array.isArray(coupon?.usedBy) || !userId) return 0;
  const uid = userId.toString();
  return coupon.usedBy.filter((u) => u.user && u.user.toString() === uid).length;
};

const getUserReservedCount = (coupon, userId, excludeOrderId = null) => {
  if (!Array.isArray(coupon?.reservedBy) || !userId) return 0;
  const uid = userId.toString();
  const exId = excludeOrderId ? excludeOrderId.toString() : null;
  return coupon.reservedBy.filter(
    (r) => r.user && r.user.toString() === uid && (!exId || r.orderId?.toString() !== exId)
  ).length;
};

const getActiveReservedCount = (coupon, excludeOrderId = null) => {
  if (!Array.isArray(coupon?.reservedBy)) return 0;
  const exId = excludeOrderId ? excludeOrderId.toString() : null;
  return coupon.reservedBy.filter((r) => !exId || r.orderId?.toString() !== exId).length;
};

const validateCouponForUser = async ({ code, userId, subtotal, excludeOrderId = null }) => {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, status: 400, message: 'Please enter a coupon code.' };
  }

  const coupon = await Coupon.findOne({ code: cleanCode });
  if (!coupon) {
    return { ok: false, status: 404, message: 'Invalid coupon code.' };
  }

  // Strict ownership check for personal coupons
  if (coupon.couponScope === 'personal' || coupon.assignedTo) {
    if (!coupon.assignedTo || coupon.assignedTo.toString() !== userId.toString()) {
      return { ok: false, status: 403, message: 'This coupon is not valid for your account.' };
    }
  }

  if (!coupon.isActive) {
    return { ok: false, status: 400, message: 'This coupon is currently inactive.' };
  }

  const now = new Date();
  if (coupon.validFrom && new Date(coupon.validFrom) > now) {
    return { ok: false, status: 400, message: 'This coupon is not active yet.' };
  }
  if (new Date(coupon.validUntil) < now) {
    return { ok: false, status: 400, message: 'This coupon has expired.' };
  }

  const reservedCount = getActiveReservedCount(coupon, excludeOrderId);
  if ((coupon.usedCount || 0) + reservedCount >= (coupon.usageLimit || 1)) {
    return { ok: false, status: 400, message: 'Coupon usage limit has been reached.' };
  }

  const perUser = coupon.perUserLimit || 1;
  const userUsed = getUserUsageCount(coupon, userId);
  const userReserved = getUserReservedCount(coupon, userId, excludeOrderId);

  if (userReserved > 0 && userUsed + userReserved >= perUser) {
    return {
      ok: false,
      status: 400,
      message: 'This coupon is already reserved on your pending order awaiting Admin acceptance.',
    };
  }

  if (userUsed + userReserved >= perUser) {
    return {
      ok: false,
      status: 400,
      message:
        perUser === 1
          ? 'You have already used this coupon.'
          : `You have reached the maximum ${perUser} uses for this coupon.`,
    };
  }

  const orderSubtotal = Number(subtotal) || 0;
  if (orderSubtotal < (coupon.minOrderAmount || 0)) {
    return {
      ok: false,
      status: 400,
      message: `Minimum order amount ₹${coupon.minOrderAmount} required.`,
    };
  }

  const discount =
    coupon.discountType === 'percentage'
      ? Math.round(Math.min((orderSubtotal * coupon.discountValue) / 100, coupon.maxDiscount || 500))
      : Math.round(Math.min(coupon.discountValue, orderSubtotal));

  return { ok: true, coupon, discount };
};

const reserveCouponForOrder = async ({ coupon, userId, order, discountApplied }) => {
  if (!coupon || !order) return;
  await Coupon.updateOne(
    {
      _id: coupon._id,
      'reservedBy.orderId': { $ne: order._id },
      'usedBy.orderId': { $ne: order._id },
    },
    {
      $push: {
        reservedBy: {
          user: userId,
          orderId: order._id,
          orderNumber: order.orderNumber,
          discountApplied: Number(discountApplied) || 0,
          validUntilAtPlacement: coupon.validUntil,
          reservedAt: new Date(),
        },
      },
    }
  );
  order.couponId = coupon._id;
  order.couponStatus = 'Reserved';
  order.couponDiscountAmount = Number(discountApplied) || 0;
  await order.save();
};

const redeemReservedCouponForOrder = async (order) => {
  if (!order || !order.couponCode) return;
  if (order.couponStatus === 'Redeemed') return;

  const coupon = order.couponId
    ? await Coupon.findById(order.couponId)
    : await Coupon.findOne({ code: order.couponCode.trim().toUpperCase() });

  if (!coupon) {
    order.couponStatus = 'Redeemed';
    await order.save();
    return;
  }

  // Prevent duplicate redemption if already in usedBy
  const alreadyRedeemed = Array.isArray(coupon.usedBy)
    && coupon.usedBy.some((u) => u.orderId && u.orderId.toString() === order._id.toString());

  if (!alreadyRedeemed) {
    const reservation = Array.isArray(coupon.reservedBy)
      ? coupon.reservedBy.find((r) => r.orderId && r.orderId.toString() === order._id.toString())
      : null;
    const discountApplied = reservation?.discountApplied ?? order.couponDiscountAmount ?? order.discountAmount ?? 0;

    await Coupon.updateOne(
      { _id: coupon._id, 'usedBy.orderId': { $ne: order._id } },
      {
        $pull: { reservedBy: { orderId: order._id } },
        $inc: { usedCount: 1 },
        $push: {
          usedBy: {
            user: order.user,
            orderId: order._id,
            orderNumber: order.orderNumber,
            discountApplied,
            usedAt: new Date(),
          },
        },
      }
    );
  } else {
    await Coupon.updateOne(
      { _id: coupon._id },
      { $pull: { reservedBy: { orderId: order._id } } }
    );
  }

  order.couponId = coupon._id;
  order.couponStatus = 'Redeemed';
  await order.save();
};

const releaseReservedCouponForOrder = async (order) => {
  if (!order || !order.couponCode) return;
  if (order.couponStatus === 'Redeemed' || order.couponStatus === 'Released') return;

  const query = order.couponId
    ? { _id: order.couponId }
    : { code: order.couponCode.trim().toUpperCase() };

  await Coupon.updateOne(query, {
    $pull: { reservedBy: { orderId: order._id } },
  });

  order.couponStatus = 'Released';
  await order.save();
};

module.exports = {
  getUserUsageCount,
  getUserReservedCount,
  getActiveReservedCount,
  validateCouponForUser,
  reserveCouponForOrder,
  redeemReservedCouponForOrder,
  releaseReservedCouponForOrder,
};
