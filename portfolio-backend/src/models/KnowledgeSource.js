const mongoose = require('mongoose')

const knowledgeSourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    sourceType: {
      type: String,
      enum: ['resume_pdf', 'resume_text', 'web_crawl', 'manual_note'],
      required: true,
      index: true
    },
    sourceUrl: {
      type: String,
      default: null,
      trim: true
    },
    filePath: {
      type: String,
      default: null
    },
    contentHash: {
      type: String,
      required: true,
      index: true
    },
    rawText: {
      type: String,
      select: false,
      default: ''
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'indexed', 'failed'],
      default: 'pending',
      index: true
    },
    errorMessage: {
      type: String,
      default: null
    },
    chunkCount: {
      type: Number,
      default: 0
    },
    lastCrawledAt: {
      type: Date,
      default: null
    },
    lastIndexedAt: {
      type: Date,
      default: null
    },
    createdBy: {
      type: String,
      default: 'admin'
    }
  },
  {
    timestamps: true
  }
)

module.exports = mongoose.model('KnowledgeSource', knowledgeSourceSchema)
