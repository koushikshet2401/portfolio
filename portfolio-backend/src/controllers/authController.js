const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const User = require('../models/User')

/**
 * Helper to sign JWT and set HttpOnly cookie consistently for local and OAuth logins.
 */
const issueAuthSession = (res, userPayload) => {
  const token = jwt.sign(
    {
      id: userPayload._id ? String(userPayload._id) : undefined,
      email: userPayload.email,
      name: userPayload.name || '',
      role: userPayload.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  )

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  })

  return token
}

// Login (env admin or local DB user)
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      })
    }

    const normalizedEmail = email.toLowerCase().trim()
    const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.toLowerCase().trim()
    const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH

    // 1. Check env-configured super admin first
    if (ADMIN_EMAIL && ADMIN_PASSWORD_HASH && normalizedEmail === ADMIN_EMAIL) {
      const isMatch = await bcrypt.compare(password, ADMIN_PASSWORD_HASH)
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials'
        })
      }

      const user = await User.findOneAndUpdate(
        { email: normalizedEmail },
        {
          email: normalizedEmail,
          role: 'super_admin',
          oauthProvider: 'local',
          lastLoginAt: new Date()
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      )

      const token = issueAuthSession(res, user)
      return res.json({
        success: true,
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role
        }
      })
    }

    // 2. Fallback to local DB user with passwordHash
    const dbUser = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
    if (!dbUser || !dbUser.passwordHash || !dbUser.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      })
    }

    const isMatch = await bcrypt.compare(password, dbUser.passwordHash)
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      })
    }

    dbUser.lastLoginAt = new Date()
    await dbUser.save()

    const token = issueAuthSession(res, dbUser)
    return res.json({
      success: true,
      token,
      user: {
        id: dbUser._id,
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role
      }
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    })
  }
}

// Logout
exports.logout = (req, res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true
  })

  res.json({
    success: true,
    message: 'Logged out successfully'
  })
}

// Verify token
exports.verifyToken = (req, res) => {
  res.json({
    success: true,
    user: req.user
  })
}

// Google OAuth - Redirect to Google consent screen
exports.googleOAuthRedirect = (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const redirectUri = process.env.GOOGLE_REDIRECT_URI
  if (!clientId || !redirectUri) {
    return res.status(501).json({
      success: false,
      message: 'Google OAuth is not configured (missing GOOGLE_CLIENT_ID or GOOGLE_REDIRECT_URI)'
    })
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account'
  })

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`)
}

// Google OAuth - Callback
exports.googleOAuthCallback = async (req, res) => {
  try {
    const { code } = req.query
    if (!code) {
      return res.status(400).json({ success: false, message: 'Missing OAuth code' })
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code'
      })
    })
    const tokenData = await tokenRes.json()
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(401).json({ success: false, message: 'Google token exchange failed' })
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    })
    const profile = await profileRes.json()
    if (!profile.email) {
      return res.status(400).json({ success: false, message: 'Google profile missing email' })
    }

    const normalizedEmail = profile.email.toLowerCase().trim()
    const isEnvAdmin = process.env.ADMIN_EMAIL?.toLowerCase().trim() === normalizedEmail

    const existing = await User.findOne({ email: normalizedEmail })
    const assignedRole = existing?.role || (isEnvAdmin ? 'super_admin' : 'visitor')

    const user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      {
        email: normalizedEmail,
        name: profile.name || existing?.name || '',
        avatarUrl: profile.picture || existing?.avatarUrl || '',
        oauthProvider: 'google',
        oauthId: String(profile.id || ''),
        role: assignedRole,
        lastLoginAt: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )

    const token = issueAuthSession(res, user)
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    return res.redirect(`${frontendUrl}/admin/login?oauth=success&token=${encodeURIComponent(token)}`)
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// GitHub OAuth - Redirect to GitHub consent screen
exports.githubOAuthRedirect = (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID
  const redirectUri = process.env.GITHUB_REDIRECT_URI
  if (!clientId || !redirectUri) {
    return res.status(501).json({
      success: false,
      message: 'GitHub OAuth is not configured (missing GITHUB_CLIENT_ID or GITHUB_REDIRECT_URI)'
    })
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email'
  })

  return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`)
}

// GitHub OAuth - Callback
exports.githubOAuthCallback = async (req, res) => {
  try {
    const { code } = req.query
    if (!code) {
      return res.status(400).json({ success: false, message: 'Missing OAuth code' })
    }

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code: String(code),
        redirect_uri: process.env.GITHUB_REDIRECT_URI
      })
    })
    const tokenData = await tokenRes.json()
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(401).json({ success: false, message: 'GitHub token exchange failed' })
    }

    const headers = {
      Authorization: `Bearer ${tokenData.access_token}`,
      'User-Agent': 'portfolio-backend'
    }
    const [userRes, emailsRes] = await Promise.all([
      fetch('https://api.github.com/user', { headers }),
      fetch('https://api.github.com/user/emails', { headers })
    ])

    const ghUser = await userRes.json()
    const ghEmails = await emailsRes.json()
    const primaryEmail = Array.isArray(ghEmails)
      ? (ghEmails.find((e) => e.primary && e.verified) || ghEmails.find((e) => e.verified))?.email
      : ghUser.email

    if (!primaryEmail) {
      return res.status(400).json({ success: false, message: 'GitHub account has no verified email' })
    }

    const normalizedEmail = primaryEmail.toLowerCase().trim()
    const isEnvAdmin = process.env.ADMIN_EMAIL?.toLowerCase().trim() === normalizedEmail

    const existing = await User.findOne({ email: normalizedEmail })
    const assignedRole = existing?.role || (isEnvAdmin ? 'super_admin' : 'visitor')

    const user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      {
        email: normalizedEmail,
        name: ghUser.name || ghUser.login || existing?.name || '',
        avatarUrl: ghUser.avatar_url || existing?.avatarUrl || '',
        oauthProvider: 'github',
        oauthId: String(ghUser.id || ''),
        role: assignedRole,
        lastLoginAt: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )

    const token = issueAuthSession(res, user)
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    return res.redirect(`${frontendUrl}/admin/login?oauth=success&token=${encodeURIComponent(token)}`)
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// RBAC: List users (admin / super_admin)
exports.listUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean()
    return res.json({ success: true, users })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// RBAC: Update a user's role (super_admin only)
exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body
    const allowedRoles = ['super_admin', 'admin', 'viewer', 'visitor']
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' })
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    )
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    return res.json({ success: true, user })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
