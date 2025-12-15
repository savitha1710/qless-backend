const express = require('express');
const router = express.Router();

const {
  getAvailableSlots,
  createBooking,
  getMyBookings,
  cancelBooking
} = require('../controllers/bookingController');

const protect = require('../middlewares/authMiddleware');

// User Booking Routes
router.get('/available-slots', protect, getAvailableSlots);
router.post('/', protect, createBooking);
router.get('/my-bookings', protect, getMyBookings);
router.put('/:id/cancel', protect, cancelBooking);

module.exports = router;
