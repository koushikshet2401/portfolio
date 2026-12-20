const mongoose = require('mongoose')

const uploadedFileSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    originalName: {
      type: String,
      default: 'file'
    },
    mimeType: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      default: 0
    },
    data: {
      type: Buffer,
      required: true
    }
  },
  {
    timestamps: true
  }
)

module.exports = mongoose.model('UploadedFile', uploadedFileSchema)
