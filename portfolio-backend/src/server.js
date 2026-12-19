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

// Serve uploaded static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))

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
