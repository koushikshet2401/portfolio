const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    name: {
      type: String,
      trim: true,
      default: ''
    },
    avatarUrl: {
      type: String,
      default: ''
    },
    role: {
      type: String,
      enum: ['super_admin', 'admin', 'viewer', 'visitor'],
      default: 'visitor',
      index: true
    },
    oauthProvider: {
      type: String,
      enum: ['local', 'google', 'github'],
      default: 'local'
    },
    oauthId: {
      type: String,
      default: null
    },
    passwordHash: {
      type: String,
      select: false
    },
    isActive: {
      type: Boolean,
      default: true
    },
    lastLoginAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
)

userSchema.index({ oauthProvider: 1, oauthId: 1 }, { sparse: true })

module.exports = mongoose.model('User', userSchema)
