const Booking = require('../models/Booking');
const TokenCounter = require('../models/TokenCounter');

// Available slots configuration
const AVAILABLE_SLOTS = [
  "09:00 AM - 10:00 AM",
  "10:00 AM - 11:00 AM",
  "11:00 AM - 12:00 PM",
  "12:00 PM - 01:00 PM",
  "02:00 PM - 03:00 PM",
  "03:00 PM - 04:00 PM",
  "04:00 PM - 05:00 PM"
];

const MAX_SLOTS_PER_TIME = 5; // Max bookings per slot

// @desc    Get available slots for a date
// @route   GET /api/bookings/available-slots?date=YYYY-MM-DD
// @access  Private
exports.getAvailableSlots = async (req, res) => {
  try {
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ message: 'Date is required' });
    }

    const selectedDate = new Date(date);
    selectedDate.setHours(0, 0, 0, 0);

    // Get all bookings for the selected date
    const bookings = await Booking.find({
      date: selectedDate,
      status: { $nin: ['cancelled'] }
    });

    // Count bookings per slot
    const slotCounts = {};
    bookings.forEach(booking => {
      slotCounts[booking.slot] = (slotCounts[booking.slot] || 0) + 1;
    });

    // Prepare available slots
    const availableSlots = AVAILABLE_SLOTS.map(slot => ({
      slot,
      available: MAX_SLOTS_PER_TIME - (slotCounts[slot] || 0),
      total: MAX_SLOTS_PER_TIME,
      isFull: (slotCounts[slot] || 0) >= MAX_SLOTS_PER_TIME
    }));

    res.json({
      date: selectedDate,
      slots: availableSlots
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new booking
// @route   POST /api/bookings
// @access  Private
exports.createBooking = async (req, res) => {
  try {
    const { customerName, phone, email, date, slot } = req.body;

    if (!customerName || !phone || !date || !slot) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const selectedDate = new Date(date);
    selectedDate.setHours(0, 0, 0, 0);

    // Check if slot is valid
    if (!AVAILABLE_SLOTS.includes(slot)) {
      return res.status(400).json({ message: 'Invalid time slot' });
    }

    // Check slot availability
    const existingBookings = await Booking.countDocuments({
      date: selectedDate,
      slot,
      status: { $nin: ['cancelled'] }
    });

    if (existingBookings >= MAX_SLOTS_PER_TIME) {
      return res.status(400).json({ message: 'This slot is fully booked' });
    }

    // Get or create token counter for the date
    let tokenCounter = await TokenCounter.findOne({ date: selectedDate });
    
    if (!tokenCounter) {
      tokenCounter = await TokenCounter.create({
        date: selectedDate,
        currentToken: 0,
        lastToken: 0
      });
    }

    // Generate new token number
    const tokenNumber = tokenCounter.lastToken + 1;
    tokenCounter.lastToken = tokenNumber;
    await tokenCounter.save();

    // Create booking
    const booking = await Booking.create({
      customerName,
      phone,
      email,
      date: selectedDate,
      slot,
      tokenNumber,
      userId: req.user._id,
      status: 'pending'
    });

    res.status(201).json({
      message: 'Booking created successfully',
      booking: {
        _id: booking._id,
        customerName: booking.customerName,
        phone: booking.phone,
        date: booking.date,
        slot: booking.slot,
        tokenNumber: booking.tokenNumber,
        status: booking.status
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user bookings
// @route   GET /api/bookings/my-bookings
// @access  Private
exports.getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .sort({ date: -1, createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Cancel booking
// @route   PUT /api/bookings/:id/cancel
// @access  Private
exports.cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user owns this booking
    if (booking.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (booking.status === 'completed' || booking.status === 'cancelled') {
      return res.status(400).json({ message: 'Cannot cancel this booking' });
    }

    booking.status = 'cancelled';
    await booking.save();

    res.json({ message: 'Booking cancelled successfully', booking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};