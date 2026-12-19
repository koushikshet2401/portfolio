const express = require('express')
const router = express.Router()
const {
  login,
  logout,
  verifyToken,
  googleOAuthRedirect,
  googleOAuthCallback,
  githubOAuthRedirect,
  githubOAuthCallback,
  listUsers,
  updateUserRole
} = require('../controllers/authController')
const { protect, requireRole } = require('../middleware/auth')

// Public routes
router.post('/login', login)
router.post('/logout', logout)

// OAuth2 routes (Google & GitHub)
router.get('/oauth/google', googleOAuthRedirect)
router.get('/oauth/google/callback', googleOAuthCallback)
router.get('/oauth/github', githubOAuthRedirect)
router.get('/oauth/github/callback', githubOAuthCallback)

// Protected routes
router.get('/verify', protect, verifyToken)

// RBAC user management routes
router.get('/users', protect, requireRole('super_admin', 'admin'), listUsers)
router.patch('/users/:id/role', protect, requireRole('super_admin'), updateUserRole)

module.exports = router
