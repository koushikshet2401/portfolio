const mongoose = require('mongoose')

const knowledgeChunkSchema = new mongoose.Schema(
  {
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KnowledgeSource',
      required: true,
      index: true
    },
    chunkIndex: {
      type: Number,
      required: true
    },
    content: {
      type: String,
      required: true
    },
    embedding: {
      type: [Number],
      required: true
    },
    metadata: {
      sectionTitle: { type: String, default: '' },
      url: { type: String, default: '' },
      pageNumber: { type: Number, default: null },
      sourceType: { type: String, default: '' },
      title: { type: String, default: '' }
    },
    tokenCount: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
)

knowledgeChunkSchema.index({ sourceId: 1, chunkIndex: 1 })

module.exports = mongoose.model('KnowledgeChunk', knowledgeChunkSchema)
