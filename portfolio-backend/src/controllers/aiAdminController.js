const AISettings = require('../models/AISettings')
const ChatSession = require('../models/ChatSession')
const ChatMessage = require('../models/ChatMessage')
const { getActiveSettings, handleChatTurn } = require('../services/aiOrchestrator')
const {
  invalidateSettingsCache,
  clearAllAiCaches,
  getCacheStats
} = require('../services/cacheService')

// GET active AISettings
exports.getSettings = async (req, res) => {
  try {
    const settings = await getActiveSettings()
    return res.json({ success: true, settings })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// PUT update AISettings (systemPrompt, modelName, temperature, topK, maxTokensPerResponse)
exports.updateSettings = async (req, res) => {
  try {
    const { systemPrompt, modelName, temperature, topK, maxTokensPerResponse } = req.body
    const updates = { updatedBy: req.user?.email || 'admin' }

    if (typeof systemPrompt === 'string' && systemPrompt.trim()) {
      updates.systemPrompt = systemPrompt.trim()
    }
    if (typeof modelName === 'string' && modelName.trim()) {
      updates.modelName = modelName.trim()
    }
    if (typeof temperature === 'number') {
      updates.temperature = temperature
    }
    if (typeof topK === 'number') {
      updates.topK = topK
    }
    if (typeof maxTokensPerResponse === 'number') {
      updates.maxTokensPerResponse = maxTokensPerResponse
    }

    const settings = await AISettings.findOneAndUpdate(
      { isActive: true },
      { $set: updates },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    )

    invalidateSettingsCache()
    return res.json({ success: true, settings })
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message })
  }
}

// GET cache stats
exports.getCacheStatus = (req, res) => {
  return res.json({ success: true, stats: getCacheStats() })
}

// POST clear all AI caches
exports.clearCache = (req, res) => {
  clearAllAiCaches()
  return res.json({
    success: true,
    message: 'All AI caches (embeddings, responses, settings, toolData) cleared',
    stats: getCacheStats()
  })
}

// POST admin test-chat sandbox (exercises RAG + MCP Tools + Cache + Router)
exports.testChat = async (req, res) => {
  try {
    const result = await handleChatTurn({
      sessionId: req.body?.sessionId,
      message: req.sanitizedMessage,
      user: req.user,
      visitorInfo: {
        name: req.user?.name || req.user?.email || 'Admin Tester',
        email: req.user?.email || '',
        userAgent: req.headers['user-agent'] || ''
      }
    })

    return res.json({ success: true, ...result })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// GET all ChatSessions for Admin Chats list
exports.listChatSessions = async (req, res) => {
  try {
    const { status, search } = req.query
    const filter = {}
    if (status && ['active', 'archived', 'flagged'].includes(status)) {
      filter.status = status
    }
    if (search) {
      const regex = new RegExp(search, 'i')
      filter.$or = [
        { title: regex },
        { 'visitorInfo.name': regex },
        { 'visitorInfo.email': regex }
      ]
    }

    const sessions = await ChatSession.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(100)
      .lean()

    return res.json({ success: true, count: sessions.length, sessions })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// PATCH update ChatSession status (e.g. close or reopen chat from admin)
exports.updateChatSessionStatus = async (req, res) => {
  try {
    const { status } = req.body
    if (!['active', 'archived', 'flagged', 'closed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid session status' })
    }

    const session = await ChatSession.findOneAndUpdate(
      { sessionId: req.params.sessionId },
      { status },
      { new: true }
    ).lean()

    if (!session) {
      return res.status(404).json({ success: false, message: 'Chat session not found' })
    }

    return res.json({ success: true, session })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// GET single ChatSession + full messages with populated retrievedChunkIds
exports.getChatSessionDetail = async (req, res) => {
  try {
    const session = await ChatSession.findOne({ sessionId: req.params.sessionId }).lean()
    if (!session) {
      return res.status(404).json({ success: false, message: 'Chat session not found' })
    }

    const messages = await ChatMessage.find({ sessionId: req.params.sessionId })
      .populate({
        path: 'retrievedChunkIds',
        select: 'content metadata sourceId chunkIndex'
      })
      .sort({ createdAt: 1 })
      .lean()

    return res.json({ success: true, session, messages })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
