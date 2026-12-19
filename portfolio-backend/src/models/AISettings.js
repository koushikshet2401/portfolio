const mongoose = require('mongoose')

const aiSettingsSchema = new mongoose.Schema(
  {
    systemPrompt: {
      type: String,
      default:
        "You are Koushik Shet's AI portfolio assistant. Answer questions accurately using ONLY the provided portfolio context and tools. If the answer is not in the context, politely state that you don't have that information and suggest contacting Koushik directly."
    },
    modelName: {
      type: String,
      default: 'gemini-3.5-flash-lite'
    },
    temperature: {
      type: Number,
      default: 0.3,
      min: 0,
      max: 1
    },
    topK: {
      type: Number,
      default: 5,
      min: 1,
      max: 20
    },
    maxTokensPerResponse: {
      type: Number,
      default: 1024
    },
    kbVersion: {
      type: Number,
      default: 1
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    updatedBy: {
      type: String,
      default: 'system'
    }
  },
  {
    timestamps: true
  }
)

module.exports = mongoose.model('AISettings', aiSettingsSchema)
