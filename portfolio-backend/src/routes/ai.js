const express = require('express')
const router = express.Router()
const { protect, requireRole } = require('../middleware/auth')
const { aiRateLimiter, validateAiInput } = require('../middleware/aiGuardrails')
const {
  createChatModel,
  DEFAULT_CHAT_MODEL,
  DEFAULT_EMBEDDING_MODEL
} = require('../services/aiClient')

// Protected health check for AI subsystem (RBAC: viewer, admin, super_admin)
router.get(
  '/health',
  protect,
  requireRole('super_admin', 'admin', 'viewer'),
  (req, res) => {
    return res.json({
      success: true,
      configured: Boolean(process.env.AI_API_KEY),
      chatModel: DEFAULT_CHAT_MODEL,
      embeddingModel: DEFAULT_EMBEDDING_MODEL,
      user: {
        email: req.user.email,
        role: req.user.role
      }
    })
  }
)

// Protected test ping to verify LangChain + Gemini + Guardrails end-to-end
router.post(
  '/ping',
  protect,
  requireRole('super_admin', 'admin'),
  aiRateLimiter,
  validateAiInput,
  async (req, res) => {
    try {
      const model = createChatModel({ temperature: 0.2, maxOutputTokens: 150 })
      const response = await model.invoke(req.sanitizedMessage)
      return res.json({
        success: true,
        reply: response.content,
        model: DEFAULT_CHAT_MODEL
      })
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to invoke LangChain Gemini model'
      })
    }
  }
)

module.exports = router
