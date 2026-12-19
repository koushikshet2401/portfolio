const crypto = require('crypto')
const express = require('express')
const router = express.Router()
const ChatMessage = require('../models/ChatMessage')
const { optionalAuth } = require('../middleware/auth')
const { aiRateLimiter, validateAiInput } = require('../middleware/aiGuardrails')
const { handleChatTurn } = require('../services/aiOrchestrator')

const hashIp = (ip) =>
  crypto.createHash('sha256').update(String(ip || 'unknown')).digest('hex').slice(0, 16)

// Public portfolio chat endpoint
router.post('/', optionalAuth, aiRateLimiter, validateAiInput, async (req, res) => {
  try {
    const result = await handleChatTurn({
      sessionId: req.body?.sessionId,
      message: req.sanitizedMessage,
      user: req.user || null,
      visitorInfo: {
        name: req.user?.name || req.body?.visitorName || 'Portfolio Visitor',
        email: req.user?.email || '',
        ipHash: hashIp(req.ip),
        userAgent: req.headers['user-agent'] || ''
      }
    })

    return res.json({
      success: true,
      sessionId: result.sessionId,
      messageId: result.messageId,
      reply: result.reply,
      sources: result.sources,
      route: result.route,
      cacheHit: result.cacheHit
    })
  } catch (error) {
    if (error.code === 'SESSION_CLOSED') {
      return res.status(403).json({
        success: false,
        code: 'SESSION_CLOSED',
        message: error.message
      })
    }
    return res.status(500).json({
      success: false,
      message: 'Sorry, something went wrong. Please try again in a moment.'
    })
  }
})

// Public feedback endpoint (thumbs up / down)
router.post('/feedback', aiRateLimiter, async (req, res) => {
  try {
    const { messageId, feedback } = req.body
    if (!messageId || !['up', 'down'].includes(feedback)) {
      return res.status(400).json({ success: false, message: 'Valid messageId and feedback (up/down) required' })
    }

    const updated = await ChatMessage.findByIdAndUpdate(
      messageId,
      { feedback },
      { new: true }
    )
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Message not found' })
    }

    return res.json({ success: true, feedback: updated.feedback })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
})

module.exports = router
