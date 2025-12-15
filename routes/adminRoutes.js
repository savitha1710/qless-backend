const express = require('express');
const router = express.Router();

const {
  adminLogin,
  getAllBookings,
  getCurrentToken,
  updateCurrentToken,
  updateBookingStatus,
  getDashboardStats
} = require('../controllers/adminController');

const protect = require('../middlewares/authMiddleware');
const adminOnly = require('../middlewares/adminMiddleware');

// Admin Routes
router.post('/login', adminLogin);
router.get('/bookings', protect, adminOnly, getAllBookings);
router.get('/current-token', protect, adminOnly, getCurrentToken);
router.put('/current-token', protect, adminOnly, updateCurrentToken);
router.put('/bookings/:id/status', protect, adminOnly, updateBookingStatus);
router.get('/stats', protect, adminOnly, getDashboardStats);

module.exports = router;
