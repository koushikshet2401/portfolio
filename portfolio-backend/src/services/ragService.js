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

const STOP_WORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'of', 'for', 'and', 'or', 'to', 'in', 'on', 'at', 'by',
  'with', 'about', 'what', 'which', 'who', 'where', 'when', 'how', 'give', 'tell', 'me', 'his',
  'her', 'their', 'my', 'your', 'koushik', 'shet', 'a', 'an', 'can', 'you', 'please', 'does', 'do'
])

const extractKeywords = (query) => {
  return String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9.\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .slice(0, 6)
}

/**
 * Embed a query (with LRU cache) and retrieve top-K most relevant KnowledgeChunks,
 * combining vector cosine similarity with a lexical keyword boost for exact terms (e.g. CGPA).
 */
exports.retrieveRelevantChunks = async (query, topK = 5, minScore = 0.2) => {
  let queryVector = getCachedEmbedding(query)
  if (!queryVector) {
    const embeddingModel = createEmbeddingModel()
    queryVector = await embeddingModel.embedQuery(query)
    setCachedEmbedding(query, queryVector)
  }

  const keywords = extractKeywords(query)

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
    const filtered = atlasResults.filter((doc) => doc.score >= minScore)
    if (filtered.length > 0 || keywords.length === 0) {
      return filtered
    }
    // Lexical fallback if vector search missed exact keywords
    const regexes = keywords.map((kw) => new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))
    const lexicalDocs = await KnowledgeChunk.find({
      $or: regexes.map((r) => ({ content: r }))
    })
      .select('_id sourceId chunkIndex content metadata')
      .limit(topK)
      .lean()
    return lexicalDocs.map((doc) => ({ ...doc, score: Math.max(minScore, 0.5) }))
  }

  // Portable in-process cosine similarity + keyword boost over MongoDB chunks
  const allChunks = await KnowledgeChunk.find()
    .select('_id sourceId chunkIndex content metadata embedding')
    .lean()

  const scored = allChunks
    .map((chunk) => {
      const vecScore = cosineSimilarity(queryVector, chunk.embedding)
      const lowerContent = (chunk.content || '').toLowerCase()
      const matchedKeywords = keywords.filter((kw) => lowerContent.includes(kw)).length
      const keywordBoost = keywords.length > 0 ? (matchedKeywords / keywords.length) * 0.35 : 0
      return {
        _id: chunk._id,
        sourceId: chunk.sourceId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        metadata: chunk.metadata,
        score: Math.min(1, vecScore + keywordBoost),
        matchedKeywords
      }
    })
    .filter((item) => item.score >= minScore || item.matchedKeywords > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)

  return scored
}
