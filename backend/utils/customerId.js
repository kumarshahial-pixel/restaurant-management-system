const Counter = require('../models/Counter');
const User = require('../models/User');

const CUSTOMER_ID_PREFIX = 'CE-CUST-';
const COUNTER_KEY = 'customer_id';

const formatCustomerId = (seq) => `${CUSTOMER_ID_PREFIX}${String(seq).padStart(6, '0')}`;

/**
 * Ensures the atomic counter is at least as high as the highest existing CE-CUST-XXXXXX in Users.
 */
async function syncCustomerCounterFloor() {
  const existing = await User.find({ customerId: { $regex: /^CE-CUST-\d+$/ } })
    .select('customerId')
    .lean();

  let maxSeq = 0;
  for (const u of existing) {
    const num = parseInt(String(u.customerId).replace(CUSTOMER_ID_PREFIX, ''), 10);
    if (!Number.isNaN(num) && num > maxSeq) {
      maxSeq = num;
    }
  }

  const current = await Counter.findById(COUNTER_KEY);
  if (!current) {
    try {
      await Counter.create({ _id: COUNTER_KEY, seq: maxSeq });
    } catch {
      // Another concurrent request created it; update floor if needed
      await Counter.updateOne({ _id: COUNTER_KEY, seq: { $lt: maxSeq } }, { $set: { seq: maxSeq } });
    }
  } else if (current.seq < maxSeq) {
    await Counter.updateOne({ _id: COUNTER_KEY, seq: { $lt: maxSeq } }, { $set: { seq: maxSeq } });
  }
}

/**
 * Atomically generates the next unique Customer ID (e.g., CE-CUST-000001).
 * Safe under concurrent registrations.
 */
async function generateNextCustomerId() {
  await syncCustomerCounterFloor();

  for (let attempt = 0; attempt < 10; attempt++) {
    const counter = await Counter.findOneAndUpdate(
      { _id: COUNTER_KEY },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const candidate = formatCustomerId(counter.seq);
    const exists = await User.exists({ customerId: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error('Unable to generate a unique Customer ID after multiple attempts.');
}

/**
 * Safely backfills missing customerId values for existing customer accounts.
 */
async function backfillMissingCustomerIds() {
  const missing = await User.find({
    role: 'customer',
    $or: [{ customerId: { $exists: false } }, { customerId: null }, { customerId: '' }],
  })
    .sort({ createdAt: 1, _id: 1 })
    .select('_id customerId')
    .lean();

  if (missing.length === 0) return 0;

  let updated = 0;
  for (const cust of missing) {
    const nextId = await generateNextCustomerId();
    const res = await User.updateOne(
      {
        _id: cust._id,
        $or: [{ customerId: { $exists: false } }, { customerId: null }, { customerId: '' }],
      },
      { $set: { customerId: nextId } }
    );
    if (res.modifiedCount > 0) updated += 1;
  }
  return updated;
}

module.exports = {
  CUSTOMER_ID_PREFIX,
  formatCustomerId,
  generateNextCustomerId,
  backfillMissingCustomerIds,
};
