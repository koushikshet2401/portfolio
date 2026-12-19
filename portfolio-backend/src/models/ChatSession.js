const mongoose = require('mongoose')

const chatSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    visitorInfo: {
      name: { type: String, default: 'Anonymous Visitor' },
      email: { type: String, default: '' },
      ipHash: { type: String, default: '' },
      userAgent: { type: String, default: '' }
    },
    title: {
      type: String,
      default: 'New Conversation',
      trim: true
    },
    messageCount: {
      type: Number,
      default: 0
    },
    totalTokens: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['active', 'archived', 'flagged', 'closed'],
      default: 'active',
      index: true
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
)

module.exports = mongoose.model('ChatSession', chatSessionSchema)
