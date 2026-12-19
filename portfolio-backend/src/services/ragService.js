const KnowledgeChunk = require('../models/KnowledgeChunk')
const { createEmbeddingModel } = require('./aiClient')
const { getCachedEmbedding, setCachedEmbedding } = require('./cacheService')

/**
 * Compute cosine similarity between two equal-length numeric vectors.
 */
const cosineSimilarity = (a, b) => {
  if (!a || !b || a.length !== b.length || a.length === 0) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  return denom === 0 ? 0 : dot / denom
}

/**
 * Embed a query (with LRU cache) and retrieve top-K most relevant KnowledgeChunks.
 */
exports.retrieveRelevantChunks = async (query, topK = 5, minScore = 0.25) => {
  let queryVector = getCachedEmbedding(query)
  if (!queryVector) {
    const embeddingModel = createEmbeddingModel()
    queryVector = await embeddingModel.embedQuery(query)
    setCachedEmbedding(query, queryVector)
  }

  // Optional Atlas Vector Search path if configured
  if (process.env.USE_ATLAS_VECTOR_SEARCH === 'true') {
    const atlasResults = await KnowledgeChunk.aggregate([
      {
        $vectorSearch: {
          index: process.env.ATLAS_VECTOR_INDEX || 'vector_index',
          path: 'embedding',
          queryVector,
          numCandidates: Math.max(topK * 10, 50),
          limit: topK
        }
      },
      {
        $project: {
          _id: 1,
          sourceId: 1,
          chunkIndex: 1,
          content: 1,
          metadata: 1,
          score: { $meta: 'vectorSearchScore' }
        }
      }
    ])
    return atlasResults.filter((doc) => doc.score >= minScore)
  }

  // Portable in-process cosine similarity over MongoDB chunks
  const allChunks = await KnowledgeChunk.find()
    .select('_id sourceId chunkIndex content metadata embedding')
    .lean()

  const scored = allChunks
    .map((chunk) => ({
      _id: chunk._id,
      sourceId: chunk.sourceId,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      metadata: chunk.metadata,
      score: cosineSimilarity(queryVector, chunk.embedding)
    }))
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)

  return scored
}
