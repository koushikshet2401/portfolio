const crypto = require('crypto')
const { LRUCache } = require('lru-cache')

const normalizeKey = (text) =>
  crypto.createHash('sha256').update(String(text || '').trim().toLowerCase()).digest('hex')

// 1. Embedding cache (24h TTL) - avoids re-embedding identical queries
const embeddingCache = new LRUCache({
  max: 500,
  ttl: 24 * 60 * 60 * 1000
})

// 2. Exact RAG/AI response cache (1h TTL) - keyed by kbVersion + normalized query
const responseCache = new LRUCache({
  max: 300,
  ttl: 60 * 60 * 1000
})

// 3. Active AISettings cache (5m TTL)
const settingsCache = new LRUCache({
  max: 5,
  ttl: 5 * 60 * 1000
})

// 4. Portfolio DB tool data cache (10m TTL)
const toolDataCache = new LRUCache({
  max: 50,
  ttl: 10 * 60 * 1000
})

exports.getCachedEmbedding = (query) => embeddingCache.get(normalizeKey(query))
exports.setCachedEmbedding = (query, vector) => embeddingCache.set(normalizeKey(query), vector)

exports.getCachedResponse = (kbVersion, query) =>
  responseCache.get(`rag:${kbVersion}:${normalizeKey(query)}`)

exports.setCachedResponse = (kbVersion, query, payload) =>
  responseCache.set(`rag:${kbVersion}:${normalizeKey(query)}`, payload)

exports.getCachedSettings = () => settingsCache.get('active')
exports.setCachedSettings = (settings) => settingsCache.set('active', settings)
exports.invalidateSettingsCache = () => settingsCache.delete('active')

exports.getCachedToolData = (key) => toolDataCache.get(key)
exports.setCachedToolData = (key, data) => toolDataCache.set(key, data)

exports.clearAllAiCaches = () => {
  embeddingCache.clear()
  responseCache.clear()
  settingsCache.clear()
  toolDataCache.clear()
}

exports.getCacheStats = () => ({
  embeddings: embeddingCache.size,
  responses: responseCache.size,
  settings: settingsCache.size,
  toolData: toolDataCache.size
})
