const mongoose = require('mongoose');

/**
 * Executes `fn(session)` inside a MongoDB transaction when supported (replica set),
 * falling back to direct execution without a session on standalone MongoDB instances.
 */
const runWithTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    if (
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('Transactions are not supported')
    ) {
      return await fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};

module.exports = { runWithTransaction };
