const express = require('express')
const router = express.Router()
const {
  getProfile,
  updateProfile,
  updateResume
} = require('../controllers/profileController')
const { protect } = require('../middleware/auth')

// Public route
router.get('/', getProfile)

// Protected routes (require authentication)
router.put('/', protect, updateProfile)
router.put('/resume', protect, updateResume)

module.exports = router
