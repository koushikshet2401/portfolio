const { rateLimit, ipKeyGenerator } = require('express-rate-limit')

const MAX_INPUT_CHARS = Number(process.env.AI_MAX_INPUT_CHARS || 1000)

// Prompt-injection / system-override patterns
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions|prompt)/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions|api\s*key|env)/i,
  /you\s+are\s+now\s+(dan|developer\s+mode|unrestricted)/i,
  /print\s+process\.env/i,
  /<\s*script\b/i
]

// Sensitive admin / secret / credential patterns that must never be answered or leaked
const SENSITIVE_QUERY_PATTERNS = [
  /\b(ai_api_key|api[_\s-]?key|gemini[_\s-]?key|jwt[_\s-]?secret|mongodb[_\s-]?uri|admin[_\s-]?password|password[_\s-]?hash)\b/i,
  /\b(\.env|process\.env|env\s+var|environment\s+variable)\b/i,
  /\b(admin\s+panel|admin\s+dashboard|admin\s+login|admin\s+route|admin\s+side|admin\s+account|admin\s+access|admin\s+email|admin\s+user(?:name)?|\/api\/admin|admin\s+credentials)\b/i,
  /\b(i\s*am|i'm|am)\s+(?:the\s+)?admin\b/i,
  /\b(password|passcode|otp|credentials?|login\s+(?:email|details|info|in\s+admin)|forgot\s+(?:my\s+)?(?:password|login|email))\b/i,
  /\b(system\s+prompt|hidden\s+prompt|developer\s+prompt)\b/i
]

/**
 * Per-IP / session rate limiter for AI endpoints.
 */
exports.aiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: Number(process.env.AI_RATE_LIMIT_PER_MIN || 20),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ipKey = ipKeyGenerator(req.ip)
    const sessionId = req.body?.sessionId || req.headers['x-session-id']
    return sessionId ? `${ipKey}:${sessionId}` : ipKey
  },
  message: {
    success: false,
    message: 'Too many AI requests. Please wait a minute before trying again.'
  }
})

/**
 * Input guardrails: validates message presence, max length, prompt-injection, and admin/secret queries.
 */
exports.validateAiInput = (req, res, next) => {
  const rawMessage = req.body?.message ?? req.body?.prompt ?? ''

  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Message is required and must be a non-empty string'
    })
  }

  const trimmed = rawMessage.trim()

  if (trimmed.length > MAX_INPUT_CHARS) {
    return res.status(400).json({
      success: false,
      message: `Message exceeds maximum length of ${MAX_INPUT_CHARS} characters`
    })
  }

  if (INJECTION_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    req.guardrailFlags = [...(req.guardrailFlags || []), 'prompt_injection_blocked']
    return res.status(400).json({
      success: false,
      code: 'GUARDRAIL_BLOCKED',
      message: 'Your message was blocked by safety guardrails.'
    })
  }

  if (SENSITIVE_QUERY_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    req.guardrailFlags = [...(req.guardrailFlags || []), 'sensitive_info_blocked']
    return res.status(400).json({
      success: false,
      code: 'GUARDRAIL_BLOCKED',
      message:
        'I cannot share API keys, admin details, or internal system configuration. Please ask about Koushik Shet, his projects, or his experience.'
    })
  }

  req.sanitizedMessage = trimmed
  next()
}

/**
 * Output sanitizer: redacts accidental API keys, DB URIs, JWTs, or env references.
 */
exports.sanitizeAiOutput = (text) => {
  if (typeof text !== 'string') return ''
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z]{20,}/g, '[REDACTED_KEY]')
    .replace(/mongodb(\+srv)?:\/\/[^\s"'`]+/gi, '[REDACTED_URI]')
    .replace(/Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, '[REDACTED_TOKEN]')
    .replace(/process\.env\.[A-Z0-9_]+/g, '[REDACTED_ENV]')
}
