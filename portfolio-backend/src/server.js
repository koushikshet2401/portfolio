const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const cookieParser = require('cookie-parser')
const path = require('path')
require('dotenv').config()

const app = express()

// Middleware
const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.FRONTEND_PUBLIC_URL,
  'http://localhost:3000',
  'http://localhost:5500',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5500'
].filter(Boolean)

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true)
    } else {
      callback(null, true) // fallback allow during development just in case
    }
  },
  credentials: true
}))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

// Serve uploaded static files from disk, with MongoDB fallback for ephemeral hosts
const UploadedFile = require('./models/UploadedFile')
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))
app.get('/uploads/:filename', async (req, res, next) => {
  try {
    const filename = req.params.filename
    let doc = await UploadedFile.findOne({ filename })

    if (!doc && filename.toLowerCase().endsWith('.pdf')) {
      // Fallback to latest uploaded PDF if an older ephemeral filename is requested
      doc = await UploadedFile.findOne({ mimeType: 'application/pdf' }).sort({ createdAt: -1 })
    }

    if (doc && doc.data) {
      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream')
      res.setHeader('Content-Disposition', `inline; filename="${doc.originalName || filename}"`)
      res.setHeader('Cache-Control', 'public, max-age=86400')
      return res.send(doc.data)
    }

    if (filename.toLowerCase().endsWith('.pdf')) {
      const localFallbackPdf = path.join(
        __dirname,
        '../../portfolio-frontend/public/resume/Koushik_DS_CV.pdf'
      )
      if (require('fs').existsSync(localFallbackPdf)) {
        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', 'inline; filename="Koushik_Shet_Resume.pdf"')
        return res.sendFile(localFallbackPdf)
      }
      const frontendOrigin = (
        process.env.FRONTEND_PUBLIC_URL ||
        req.get('origin') ||
        process.env.FRONTEND_URL ||
        'http://localhost:3000'
      ).replace(/\/$/, '')
      return res.redirect(`${frontendOrigin}/resume/Koushik_DS_CV.pdf`)
    }

    return next()
  } catch (err) {
    return next(err)
  }
})

// Routes
app.use('/api/auth', require('./routes/auth'))
app.use('/api/projects', require('./routes/projects'))
app.use('/api/messages', require('./routes/messages'))
app.use('/api/profile', require('./routes/profile'))
app.use('/api/visitors', require('./routes/visitors'))
app.use('/api/internships', require('./routes/internships'))
app.use('/api/certificates', require('./routes/certificates'))
app.use('/api/dashboard', require('./routes/dashboard'))
app.use('/api/upload', require('./routes/upload'))
app.use('/api/ai', require('./routes/ai'))
app.use('/api/chat', require('./routes/chat'))
app.use('/api/admin/ai/kb', require('./routes/kb'))
app.use('/api/admin/ai', require('./routes/aiAdmin'))

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' })
})

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack)
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  })
})

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  })
})

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected successfully')
    
    // Start server
    const PORT = process.env.PORT || 5000
    const HOST = process.env.HOST || '0.0.0.0'
    app.listen(PORT, HOST, () => {
      console.log(`🚀 Server running on port ${PORT} (${HOST})`)
      console.log(`📡 API available at http://localhost:${PORT}/api`)
    })
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err)
    process.exit(1)
  })

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server')
  mongoose.connection.close()
  process.exit(0)
})
