const express = require('express')
const router = express.Router()
const { protect, requireRole } = require('../middleware/auth')
const { aiRateLimiter, validateAiInput } = require('../middleware/aiGuardrails')
const {
  getSettings,
  updateSettings,
  getCacheStatus,
  clearCache,
  testChat,
  listChatSessions,
  getChatSessionDetail,
  updateChatSessionStatus
} = require('../controllers/aiAdminController')

// Settings
router.get('/settings', protect, requireRole('super_admin', 'admin', 'viewer'), getSettings)
router.put('/settings', protect, requireRole('super_admin', 'admin'), updateSettings)

// Cache controls
router.get('/cache/stats', protect, requireRole('super_admin', 'admin', 'viewer'), getCacheStatus)
router.post('/cache/clear', protect, requireRole('super_admin', 'admin'), clearCache)

// Admin test sandbox
router.post(
  '/test-chat',
  protect,
  requireRole('super_admin', 'admin'),
  aiRateLimiter,
  validateAiInput,
  testChat
)

// Admin Chats inspector
router.get('/chats', protect, requireRole('super_admin', 'admin', 'viewer'), listChatSessions)
router.get('/chats/:sessionId', protect, requireRole('super_admin', 'admin', 'viewer'), getChatSessionDetail)
router.patch('/chats/:sessionId/status', protect, requireRole('super_admin', 'admin'), updateChatSessionStatus)

module.exports = router
