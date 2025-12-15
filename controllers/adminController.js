const Booking = require('../models/Booking');
const TokenCounter = require('../models/TokenCounter');
const User = require('../models/User');

// @desc    Admin login
// @route   POST /api/admin/login
// @access  Public
exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email, role: 'admin' });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials or not an admin' });
    }

    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: '30d'
    });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all bookings for a date
// @route   GET /api/admin/bookings?date=YYYY-MM-DD
// @access  Private/Admin
exports.getAllBookings = async (req, res) => {
  try {
    const { date } = req.query;
    
    let query = {};
    if (date) {
      const selectedDate = new Date(date);
      selectedDate.setHours(0, 0, 0, 0);
      query.date = selectedDate;
    } else {
      // Default to today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      query.date = today;
    }

    const bookings = await Booking.find(query)
      .populate('userId', 'name email phone')
      .sort({ tokenNumber: 1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current token info
// @route   GET /api/admin/current-token?date=YYYY-MM-DD
// @access  Private/Admin
exports.getCurrentToken = async (req, res) => {
  try {
    const { date } = req.query;
    
    let selectedDate;
    if (date) {
      selectedDate = new Date(date);
    } else {
      selectedDate = new Date();
    }
    selectedDate.setHours(0, 0, 0, 0);

    let tokenCounter = await TokenCounter.findOne({ date: selectedDate });
    
    if (!tokenCounter) {
      tokenCounter = await TokenCounter.create({
        date: selectedDate,
        currentToken: 0,
        lastToken: 0
      });
    }

    res.json(tokenCounter);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update current serving token
// @route   PUT /api/admin/current-token
// @access  Private/Admin
exports.updateCurrentToken = async (req, res) => {
  try {
    const { date, action } = req.body; // action: 'next', 'reset', or 'set'
    
    let selectedDate;
    if (date) {
      selectedDate = new Date(date);
    } else {
      selectedDate = new Date();
    }
    selectedDate.setHours(0, 0, 0, 0);

    let tokenCounter = await TokenCounter.findOne({ date: selectedDate });
    
    if (!tokenCounter) {
      tokenCounter = await TokenCounter.create({
        date: selectedDate,
        currentToken: 0,
        lastToken: 0
      });
    }

    if (action === 'next') {
      tokenCounter.currentToken += 1;
      
      // Update booking status to 'serving'
      const currentBooking = await Booking.findOne({
        date: selectedDate,
        tokenNumber: tokenCounter.currentToken
      });
      
      if (currentBooking) {
        currentBooking.status = 'serving';
        await currentBooking.save();
      }

      // Mark previous token as completed
      if (tokenCounter.currentToken > 1) {
        const previousBooking = await Booking.findOne({
          date: selectedDate,
          tokenNumber: tokenCounter.currentToken - 1
        });
        
        if (previousBooking && previousBooking.status === 'serving') {
          previousBooking.status = 'completed';
          await previousBooking.save();
        }
      }
    } else if (action === 'reset') {
      tokenCounter.currentToken = 0;
    } else if (action === 'set' && req.body.tokenNumber !== undefined) {
      tokenCounter.currentToken = req.body.tokenNumber;
    }

    tokenCounter.updatedAt = Date.now();
    await tokenCounter.save();

    res.json({
      message: 'Token updated successfully',
      tokenCounter
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update booking status
// @route   PUT /api/admin/bookings/:id/status
// @access  Private/Admin
exports.updateBookingStatus = async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'serving', 'completed', 'skipped', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const booking = await Booking.findById(req.params.id);
    
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    booking.status = status;
    await booking.save();

    res.json({
      message: 'Booking status updated',
      booking
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get dashboard statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
exports.getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayBookings = await Booking.countDocuments({ date: today });
    const pendingBookings = await Booking.countDocuments({ 
      date: today, 
      status: 'pending' 
    });
    const completedBookings = await Booking.countDocuments({ 
      date: today, 
      status: 'completed' 
    });
    const totalUsers = await User.countDocuments({ role: 'user' });

    res.json({
      todayBookings,
      pendingBookings,
      completedBookings,
      totalUsers
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};