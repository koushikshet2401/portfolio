const jwt = require('jsonwebtoken')

/**
 * Extract JWT from Authorization Bearer header or HttpOnly cookie.
 */
const extractToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1]
  }
  if (req.cookies && req.cookies.token && req.cookies.token !== 'none') {
    return req.cookies.token
  }
  return null
}

// Protect routes - verify JWT token
exports.protect = async (req, res, next) => {
  try {
    const token = extractToken(req)

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to access this route'
      })
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      req.user = {
        ...decoded,
        role: decoded.role || 'visitor'
      }
      next()
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      })
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    })
  }
}

// Role-Based Access Control (RBAC) middleware
exports.requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      })
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}`
      })
    }

    next()
  }
}

// Optional auth - attaches req.user if valid token exists, otherwise continues as guest
exports.optionalAuth = (req, res, next) => {
  const token = extractToken(req)
  if (!token) {
    return next()
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = {
      ...decoded,
      role: decoded.role || 'visitor'
    }
  } catch (_) {
    // Ignore invalid/expired token for public optional-auth routes
  }
  next()
}
