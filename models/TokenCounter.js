const mongoose = require('mongoose');

const tokenCounterSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    unique: true
  },
  currentToken: {
    type: Number,
    default: 0
  },
  lastToken: {
    type: Number,
    default: 0
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('TokenCounter', tokenCounterSchema);