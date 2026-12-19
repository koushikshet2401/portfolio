const express = require('express')
const fs = require('fs')
const path = require('path')
const multer = require('multer')
const router = express.Router()

const { protect, requireRole } = require('../middleware/auth')
const {
  uploadResume,
  crawlPortfolio,
  addManualNote,
  listSources,
  getSourceChunks,
  reindexSource,
  deleteSource
} = require('../controllers/kbController')

const kbUploadDir = path.join(__dirname, '../../uploads/kb')
fs.mkdirSync(kbUploadDir, { recursive: true })

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, kbUploadDir),
  filename: (_, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
    cb(null, `${Date.now()}-${safeName}`)
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (_, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    if (['.pdf', '.txt', '.md'].includes(ext)) {
      return cb(null, true)
    }
    return cb(new Error('Only .pdf, .txt, and .md files are allowed'))
  }
})

// Read routes (viewer, admin, super_admin)
router.get('/sources', protect, requireRole('super_admin', 'admin', 'viewer'), listSources)
router.get('/sources/:id/chunks', protect, requireRole('super_admin', 'admin', 'viewer'), getSourceChunks)

// Write routes (admin, super_admin)
router.post('/upload', protect, requireRole('super_admin', 'admin'), upload.single('file'), uploadResume)
router.post('/crawl', protect, requireRole('super_admin', 'admin'), crawlPortfolio)
router.post('/note', protect, requireRole('super_admin', 'admin'), addManualNote)
router.post('/sources/:id/reindex', protect, requireRole('super_admin', 'admin'), reindexSource)
router.delete('/sources/:id', protect, requireRole('super_admin', 'admin'), deleteSource)

module.exports = router
