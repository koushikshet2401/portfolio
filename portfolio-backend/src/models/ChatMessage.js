const mongoose = require('mongoose')

const chatMessageSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system', 'tool'],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    retrievedChunkIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'KnowledgeChunk'
      }
    ],
    toolCalls: [
      {
        toolName: { type: String },
        args: { type: mongoose.Schema.Types.Mixed },
        durationMs: { type: Number }
      }
    ],
    guardrailFlags: [
      {
        type: String
      }
    ],
    metrics: {
      traceId: { type: String, default: '' },
      model: { type: String, default: '' },
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
      latencyMs: { type: Number, default: 0 },
      cacheHit: { type: Boolean, default: false },
      estimatedCostUsd: { type: Number, default: 0 }
    },
    feedback: {
      type: String,
      enum: ['none', 'up', 'down'],
      default: 'none'
    }
  },
  {
    timestamps: true
  }
)

chatMessageSchema.index({ sessionId: 1, createdAt: 1 })

module.exports = mongoose.model('ChatMessage', chatMessageSchema)
