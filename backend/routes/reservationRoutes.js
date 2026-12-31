const express = require('express');
const QRCode = require('qrcode');
const Table = require('../models/Table');
const Reservation = require('../models/Reservation');
const RestaurantSettings = require('../models/RestaurantSettings');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/authMiddleware');
const { sendEmail, sendBookingConfirmationEmail } = require('../utils/emailService');
const { streamBookingPdf, generateBookingPdfBuffer } = require('../utils/bookingPdfGenerator');

const router = express.Router();

const timeToMinutes = (timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
};

const minutesToTime = (mins) => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

// PROTECTED: Get restaurant tables
router.get('/tables', protect, async (req, res, next) => {
  try {
    const { diningArea } = req.query;
    const filter = {};
    if (diningArea && diningArea !== 'All') filter.diningArea = diningArea;
    const tables = await Table.find(filter).sort({ diningArea: 1, tableNumber: 1 });
    res.json(tables);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Create/Update/Block table
router.post('/tables', protect, authorize('admin'), async (req, res, next) => {
  try {
    const table = await Table.create(req.body);
    res.status(201).json(table);
  } catch (err) {
    next(err);
  }
});

router.put('/tables/:id', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const table = await Table.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!table) return res.status(404).json({ message: 'Table not found' });
    const io = req.app.get('io');
    if (io) io.emit('table:updated', table);
    res.json(table);
  } catch (err) {
    next(err);
  }
});

router.delete('/tables/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    await Table.findByIdAndDelete(req.params.id);
    res.json({ message: 'Table deleted' });
  } catch (err) {
    next(err);
  }
});

// PROTECTED: Check available tables for date, startTime, durationMinutes, guests, diningArea
router.get('/available', protect, async (req, res, next) => {
  try {
    const { date, startTime, durationMinutes = 60, guests = 2, diningArea } = req.query;
    if (!date || !startTime) {
      return res.status(400).json({ message: 'Date and startTime are required' });
    }

    const settings = (await RestaurantSettings.findOne()) || {
      openingTime: '08:00',
      closingTime: '23:30',
      minBookingDuration: 30,
      maxBookingDuration: 240,
    };

    const startMin = timeToMinutes(startTime);
    const dur = Number(durationMinutes);
    const endMin = startMin + dur;
    const openMin = timeToMinutes(settings.openingTime);
    const closeMin = timeToMinutes(settings.closingTime);

    if (dur < settings.minBookingDuration || dur > settings.maxBookingDuration) {
      return res.status(400).json({
        message: `Reservation duration must be between ${settings.minBookingDuration} and ${settings.maxBookingDuration} minutes`,
      });
    }

    if (startMin < openMin || endMin > closeMin) {
      return res.status(400).json({
        message: `Restaurant hours are ${settings.openingTime} to ${settings.closingTime}`,
      });
    }

    const tableFilter = {
      isBlocked: false,
      isAvailable: true,
      capacity: { $gte: Number(guests) },
    };
    if (diningArea && diningArea !== 'All') tableFilter.diningArea = diningArea;

    const candidateTables = await Table.find(tableFilter).sort({ capacity: 1, tableNumber: 1 });

    // Find overlapping active reservations on that date
    const overlapping = await Reservation.find({
      date,
      status: { $in: ['Pending', 'Confirmed', 'Seated'] },
      startMinutes: { $lt: endMin },
      endMinutes: { $gt: startMin },
    }).select('table');

    const bookedTableIds = new Set(overlapping.map((r) => r.table.toString()));
    const availableTables = candidateTables.filter((t) => !bookedTableIds.has(t._id.toString()));

    res.json({
      availableTables,
      endTime: minutesToTime(endMin),
      totalChecked: candidateTables.length,
    });
  } catch (err) {
    next(err);
  }
});

// CUSTOMER: Create reservation (with strict overlap prevention)
router.post('/', protect, async (req, res, next) => {
  try {
    const {
      tableId,
      date,
      startTime,
      durationMinutes,
      guests,
      diningArea,
      occasion,
      specialPackage,
      preOrderedItems,
      specialRequests,
      guestName,
      guestEmail,
      guestPhone,
    } = req.body;

    const settings = (await RestaurantSettings.findOne()) || {
      openingTime: '08:00',
      closingTime: '23:30',
      minBookingDuration: 30,
      maxBookingDuration: 240,
      advanceBookingCharge: 0,
    };

    const startMin = timeToMinutes(startTime);
    const dur = Number(durationMinutes);
    const endMin = startMin + dur;
    const endTime = minutesToTime(endMin);

    if (dur < settings.minBookingDuration || dur > settings.maxBookingDuration) {
      return res.status(400).json({
        message: `Duration must be between ${settings.minBookingDuration} and ${settings.maxBookingDuration} minutes`,
      });
    }

    const openMin = timeToMinutes(settings.openingTime);
    const closeMin = timeToMinutes(settings.closingTime);
    if (startMin < openMin || endMin > closeMin) {
      return res.status(400).json({
        message: `Booking must be within opening hours (${settings.openingTime} - ${settings.closingTime})`,
      });
    }

    const table = await Table.findById(tableId);
    if (!table || table.isBlocked || !table.isAvailable) {
      return res.status(400).json({ message: 'Selected table is unavailable or blocked' });
    }
    if (table.capacity < Number(guests)) {
      return res.status(400).json({ message: `Table ${table.tableNumber} seats up to ${table.capacity} guests` });
    }

    // Double-booking / overlap check
    const conflict = await Reservation.findOne({
      table: table._id,
      date,
      status: { $in: ['Pending', 'Confirmed', 'Seated'] },
      startMinutes: { $lt: endMin },
      endMinutes: { $gt: startMin },
    });

    if (conflict) {
      return res.status(409).json({
        message: `Table ${table.tableNumber} is already booked from ${conflict.startTime} to ${conflict.endTime} on ${date}. Please choose another slot or table.`,
      });
    }

    const bookingId = `CE-RES-${Date.now().toString().slice(-6)}`;
    const qrPayload = JSON.stringify({
      bookingId,
      restaurant: 'CHILLI EXPRESS',
      table: table.tableNumber,
      diningArea: table.diningArea,
      date,
      time: `${startTime} - ${endTime}`,
      guests,
    });
    const qrCodeDataUrl = await QRCode.toDataURL(qrPayload);

    const reservation = await Reservation.create({
      bookingId,
      user: req.user._id,
      guestName: guestName || req.user.name,
      guestEmail: guestEmail || req.user.email,
      guestPhone: guestPhone || req.user.phone || '+91 0000000000',
      table: table._id,
      diningArea: diningArea || table.diningArea,
      date,
      startTime,
      endTime,
      startMinutes: startMin,
      endMinutes: endMin,
      durationMinutes: dur,
      guests: Number(guests),
      occasion: occasion || 'Regular Dining',
      specialPackage: specialPackage || 'None',
      preOrderedItems: preOrderedItems || [],
      advanceAmount: settings.advanceBookingCharge || 0,
      paymentStatus: settings.advanceBookingCharge > 0 ? 'Pending' : 'Not Required',
      status: 'Pending',
      qrCodeDataUrl,
      specialRequests: specialRequests || '',
    });

    const populated = await reservation.populate('table');

    await Notification.create({
      targetRole: 'admin',
      title: 'New Table Reservation',
      message: `${reservation.guestName} booked ${table.tableNumber} (${table.diningArea}) on ${date} at ${startTime}.`,
      type: 'reservation',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) io.emit('reservation:new', populated);

    // Generate booking PDF (clearly labeled Pending Approval) and email customer + notify admin
    generateBookingPdfBuffer(populated)
      .then((pdfBuffer) => sendBookingConfirmationEmail({ reservation: populated, pdfBuffer }))
      .catch(() => {});

    if (settings.contactEmail) {
      sendEmail({
        to: settings.contactEmail,
        subject: `[Admin Alert] New Table Booking ${bookingId} (Pending Approval)`,
        html: `<p><strong>New Table Reservation Received</strong></p>
          <p>Booking ID: <b>${bookingId}</b><br/>
          Guest: ${reservation.guestName} (${reservation.guestPhone})<br/>
          Table: ${table.tableNumber} (${table.diningArea})<br/>
          Date &amp; Time: ${date} | ${startTime} - ${endTime}<br/>
          Guests: ${guests}</p>`,
      }).catch(() => {});
    }

    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER: My bookings
router.get('/my', protect, async (req, res, next) => {
  try {
    const bookings = await Reservation.find({ user: req.user._id })
      .populate('table')
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    next(err);
  }
});

// ADMIN/STAFF: All bookings
router.get('/', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const { date, status } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (status && status !== 'All') filter.status = status;
    const bookings = await Reservation.find(filter)
      .populate('table')
      .populate('user', 'name email phone')
      .sort({ date: -1, startMinutes: 1 });
    res.json(bookings);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER/ADMIN/STAFF: Download Booking PDF Pass
router.get('/:id/pdf', protect, async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate('table');
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });

    const isOwner = reservation.user && reservation.user.toString() === req.user._id.toString();
    const isStaffOrAbove = ['admin', 'staff'].includes(req.user.role);
    if (!isOwner && !isStaffOrAbove) {
      return res.status(403).json({ message: 'Not authorized to download this booking PDF' });
    }
    return streamBookingPdf(reservation, res);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER/ADMIN/STAFF: Cancel or reschedule
router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate('table');
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });

    const isOwner = reservation.user && reservation.user.toString() === req.user._id.toString();
    const isStaffOrAbove = ['admin', 'staff'].includes(req.user.role);
    if (!isOwner && !isStaffOrAbove) {
      return res.status(403).json({ message: 'Not authorized to modify this reservation' });
    }

    const { status, cancelReason, date, startTime, durationMinutes, tableId } = req.body;

    // Table reassignment with double-booking prevention
    let targetTableId = reservation.table?._id || reservation.table;
    if (tableId && tableId.toString() !== targetTableId?.toString()) {
      const newTable = await Table.findById(tableId);
      if (!newTable || newTable.isBlocked || !newTable.isAvailable) {
        return res.status(400).json({ message: 'Selected table is unavailable or blocked.' });
      }
      if (newTable.capacity < reservation.guests) {
        return res.status(400).json({
          message: `Table ${newTable.tableNumber} seats up to ${newTable.capacity} guests (reservation has ${reservation.guests}).`,
        });
      }
      targetTableId = newTable._id;
    }

    const nextDate = date || reservation.date;
    const nextStartTime = startTime || reservation.startTime;
    const nextDur = Number(durationMinutes || reservation.durationMinutes);
    const nextStartMin = timeToMinutes(nextStartTime);
    const nextEndMin = nextStartMin + nextDur;
    const nextStatus = status || reservation.status;

    if (
      ['Pending', 'Confirmed', 'Seated'].includes(nextStatus) &&
      (tableId || date || startTime || durationMinutes || status)
    ) {
      const conflict = await Reservation.findOne({
        _id: { $ne: reservation._id },
        table: targetTableId,
        date: nextDate,
        status: { $in: ['Pending', 'Confirmed', 'Seated'] },
        startMinutes: { $lt: nextEndMin },
        endMinutes: { $gt: nextStartMin },
      });
      if (conflict) {
        return res.status(409).json({
          message: `Double-booking prevented: Table is already booked from ${conflict.startTime} to ${conflict.endTime} on ${nextDate}.`,
        });
      }
    }

    if (tableId && targetTableId.toString() !== (reservation.table?._id || reservation.table)?.toString()) {
      const newTable = await Table.findById(targetTableId);
      reservation.table = newTable._id;
      reservation.diningArea = newTable.diningArea;
    }

    if (date || startTime || durationMinutes) {
      reservation.date = nextDate;
      reservation.startTime = nextStartTime;
      reservation.durationMinutes = nextDur;
      reservation.startMinutes = nextStartMin;
      reservation.endMinutes = nextEndMin;
      reservation.endTime = minutesToTime(nextEndMin);
    }

    if (status) {
      reservation.status = status;
      if (status === 'Cancelled') {
        reservation.cancelledAt = new Date();
        reservation.cancelReason = cancelReason || 'Cancelled by user';
      }
      if (status === 'Seated' && reservation.table) {
        await Table.findByIdAndUpdate(reservation.table._id || reservation.table, { occupancyStatus: 'Occupied' });
      }
      if (status === 'Completed' && reservation.table) {
        await Table.findByIdAndUpdate(reservation.table._id || reservation.table, {
          occupancyStatus: 'Cleaning',
          cleaningStatus: 'Needs Cleaning',
        });
      }
    }

    await reservation.save();
    await reservation.populate('table');

    if (isStaffOrAbove && reservation.user) {
      await Notification.create({
        user: reservation.user,
        targetRole: 'customer',
        title: `Reservation ${reservation.bookingId} ${reservation.status}`,
        message: `Table ${reservation.table?.tableNumber || ''} on ${reservation.date} (${reservation.startTime}) is now ${reservation.status}.`,
        type: 'reservation',
        link: '/my-bookings',
      });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('reservation:updated', reservation);
      if (reservation.user) io.to(`user:${reservation.user}`).emit('reservation:updated', reservation);
    }

    // When admin/staff confirms a booking, generate the Confirmed PDF and email the customer
    if (status === 'Confirmed' && reservation.guestEmail && !reservation.guestEmail.endsWith('@anonymized.local')) {
      generateBookingPdfBuffer(reservation)
        .then((pdfBuffer) => sendBookingConfirmationEmail({ reservation, pdfBuffer }))
        .catch(() => {});
    }

    res.json(reservation);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
