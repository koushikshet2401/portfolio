'use client'

import { useState, useEffect, useRef, Fragment } from 'react'
import { chatAPI, resolveAssetUrl } from '@/lib/api'
import { GlowingShadow } from '@/components/ui/glowing-shadow'

const QUEUE_STORAGE_KEY = 'portfolio-chat-queue-v1'
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000
const MAX_QUEUE_CHATS = 5

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    "Hi! I'm **Koushik's AI Assistant**. Ask me anything about his projects, skills, resume, or experience.",
  feedback: 'none',
}

const STARTER_PROMPTS = [
  'What projects has Koushik built?',
  'What is Koushik’s tech stack?',
  'Tell me about his experience',
]

function KLogo({ size = 28, bgColor = '#0E0E0E', borderColor = '#2a2a2a' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="12" fill={bgColor} />
      <rect x="4" y="4" width="56" height="56" rx="10" fill="none" stroke={borderColor} strokeWidth="2" />
      <path d="M20 16h8v14l13-14h10L36 32l16 16H41L28 34v14h-8V16z" fill="#CC001E" />
    </svg>
  )
}

/**
 * Subtle waterdrop sound synthesized via Web Audio API (no external asset needed).
 */
function playWaterdropSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    const now = ctx.currentTime
    osc.frequency.setValueAtTime(920, now)
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14)
    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.17)
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

/**
 * Lightweight Markdown renderer for bold, italic, inline code, links, and bullet lists.
 */
function renderInline(text, linkColor) {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  const parts = String(text || '').split(tokenRegex)

  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          style={{
            background: 'rgba(128,128,128,0.18)',
            padding: '1px 5px',
            borderRadius: '4px',
            fontSize: '0.84em',
            fontFamily: 'monospace',
          }}
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|mailto:|tel:|\/)[^)]+)\)$/)
    if (linkMatch) {
      const rawUrl = linkMatch[2]
      const href = rawUrl.startsWith('/') ? resolveAssetUrl(rawUrl) : rawUrl
      const isExternal = href.startsWith('http://') || href.startsWith('https://') || rawUrl.startsWith('/')
      return (
        <a
          key={i}
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          style={{ color: linkColor, textDecoration: 'underline', fontWeight: 500 }}
        >
          {linkMatch[1]}
        </a>
      )
    }
    return <Fragment key={i}>{part}</Fragment>
  })
}

function FormattedMessage({ content, linkColor }) {
  const lines = String(content || '').split('\n')
  const blocks = []
  let listItems = []

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems })
      listItems = []
    }
  }

  for (const line of lines) {
    const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/)
    if (bulletMatch) {
      listItems.push(bulletMatch[1])
    } else {
      flushList()
      blocks.push({ type: 'line', text: line })
    }
  }
  flushList()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {blocks.map((block, idx) => {
        if (block.type === 'list') {
          return (
            <ul key={idx} style={{ margin: '2px 0', paddingLeft: '18px', display: 'grid', gap: '3px' }}>
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, linkColor)}</li>
              ))}
            </ul>
          )
        }
        if (!block.text.trim()) {
          return <div key={idx} style={{ height: '4px' }} />
        }
        return <div key={idx}>{renderInline(block.text, linkColor)}</div>
      })}
    </div>
  )
}

const createEmptyChat = () => ({
  localId: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  sessionId: '',
  title: 'New Chat',
  updatedAt: Date.now(),
  isClosed: false,
  messages: [WELCOME_MESSAGE],
})

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [showQueue, setShowQueue] = useState(false)
  const [showWelcomeTip, setShowWelcomeTip] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [theme, setTheme] = useState('dark')

  const [chatQueue, setChatQueue] = useState([createEmptyChat()])
  const [activeLocalId, setActiveLocalId] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)

  const messagesEndRef = useRef(null)
  const playedDropRef = useRef(false)

  // Sync theme, viewport size, 12h-expiring 5-chat queue, and first-visit prompt
  useEffect(() => {
    const syncTheme = () => {
      const current = document.documentElement.getAttribute('data-theme')
      setTheme(current === 'light' ? 'light' : 'dark')
    }
    syncTheme()

    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    const handleResize = () => setIsMobile(window.innerWidth < 640)
    handleResize()
    window.addEventListener('resize', handleResize)

    // Load queue and prune chats older than 12 hours
    let initialQueue = []
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          const cutoff = Date.now() - TWELVE_HOURS_MS
          initialQueue = parsed.filter((c) => c && c.updatedAt > cutoff).slice(0, MAX_QUEUE_CHATS)
        }
      }
    } catch {
      initialQueue = []
    }

    if (initialQueue.length === 0) {
      const fresh = createEmptyChat()
      initialQueue = [fresh]
    }
    setChatQueue(initialQueue)
    setActiveLocalId(initialQueue[0].localId)

    // First-visit greeting tooltip + waterdrop sound
    const visitedBefore = sessionStorage.getItem('portfolio-bot-greeted')
    if (!visitedBefore) {
      sessionStorage.setItem('portfolio-bot-greeted', '1')
      const tipTimer = setTimeout(() => {
        setShowWelcomeTip(true)
        if (!playedDropRef.current) {
          playedDropRef.current = true
          playWaterdropSound()
        }
      }, 1200)
      const hideTimer = setTimeout(() => setShowWelcomeTip(false), 9500)
      return () => {
        clearTimeout(tipTimer)
        clearTimeout(hideTimer)
        observer.disconnect()
        window.removeEventListener('resize', handleResize)
      }
    }

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  // Persist queue (up to 5 chats) to localStorage
  useEffect(() => {
    if (chatQueue.length > 0) {
      try {
        localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(chatQueue.slice(0, MAX_QUEUE_CHATS)))
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [chatQueue])

  const activeChat = chatQueue.find((c) => c.localId === activeLocalId) || chatQueue[0]

  useEffect(() => {
    if (isOpen && !showQueue) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [activeChat?.messages?.length, isOpen, showQueue])

  const isLight = theme === 'light'
  const palette = isLight
    ? {
        surface: '#ffffff',
        surfaceAlt: '#f8fafc',
        border: '#e2e8f0',
        text: '#0f172a',
        textMuted: '#64748b',
        botBubble: '#f1f5f9',
        userBubble: '#CC001E',
        userText: '#ffffff',
        inputBg: '#ffffff',
        logoBg: '#ffffff',
        logoBorder: '#e2e8f0',
        link: '#b91c1c',
        shadow: '0 20px 45px rgba(15, 23, 42, 0.16)',
      }
    : {
        surface: '#111114',
        surfaceAlt: '#18181b',
        border: '#27272a',
        text: '#f4f4f5',
        textMuted: '#a1a1aa',
        botBubble: '#1f1f23',
        userBubble: '#CC001E',
        userText: '#ffffff',
        inputBg: '#18181b',
        logoBg: '#0E0E0E',
        logoBorder: '#2a2a2a',
        link: '#f87171',
        shadow: '0 20px 45px rgba(0, 0, 0, 0.55)',
      }

  const updateActiveChat = (updater) => {
    setChatQueue((prev) => {
      const updated = prev.map((c) => (c.localId === activeChat.localId ? updater(c) : c))
      return updated.slice(0, MAX_QUEUE_CHATS)
    })
  }

  const startNewChat = () => {
    const fresh = createEmptyChat()
    setChatQueue((prev) => [fresh, ...prev].slice(0, MAX_QUEUE_CHATS))
    setActiveLocalId(fresh.localId)
    setShowQueue(false)
  }

  const handleToggleOpen = () => {
    setShowWelcomeTip(false)
    if (!isOpen && !playedDropRef.current) {
      playedDropRef.current = true
      playWaterdropSound()
    }
    setIsOpen((v) => !v)
  }

  const sendMessage = async (textToSend) => {
    const trimmed = (textToSend ?? input).trim()
    if (!trimmed || sending || activeChat.isClosed) return

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed }
    updateActiveChat((c) => ({
      ...c,
      title: c.title === 'New Chat' ? trimmed.slice(0, 36) : c.title,
      updatedAt: Date.now(),
      messages: [...c.messages, userMsg],
    }))
    if (!textToSend) setInput('')
    setSending(true)

    try {
      const res = await chatAPI.sendMessage({
        message: trimmed,
        sessionId: activeChat.sessionId || undefined,
      })

      const data = res.data
      updateActiveChat((c) => ({
        ...c,
        sessionId: data?.sessionId || c.sessionId,
        updatedAt: Date.now(),
        messages: [
          ...c.messages,
          {
            id: data?.messageId || `a-${Date.now()}`,
            messageId: data?.messageId,
            role: 'assistant',
            content: data?.reply || 'Sorry, I could not generate a response.',
            feedback: 'none',
          },
        ],
      }))
    } catch (err) {
      const code = err?.response?.data?.code
      const errMsg =
        err?.response?.data?.message ||
        'Unable to reach the assistant right now. Please try again.'

      updateActiveChat((c) => ({
        ...c,
        isClosed: code === 'SESSION_CLOSED' ? true : c.isClosed,
        updatedAt: Date.now(),
        messages: [
          ...c.messages,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content:
              code === 'SESSION_CLOSED'
                ? 'This chat was closed by the administrator. Click **New Chat** in the queue menu to start a fresh conversation.'
                : errMsg,
            feedback: 'none',
          },
        ],
      }))
    } finally {
      setSending(false)
    }
  }

  const handleFeedback = async (msg, feedback) => {
    if (!msg.messageId) return
    try {
      await chatAPI.sendFeedback({ messageId: msg.messageId, feedback })
      updateActiveChat((c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === msg.id ? { ...m, feedback } : m)),
      }))
    } catch {
      // Ignore feedback errors silently
    }
  }

  const windowWidth = isMobile
    ? 'min(340px, calc(100vw - 28px))'
    : isExpanded
    ? 'min(640px, calc(100vw - 48px))'
    : '380px'

  const windowHeight = isMobile
    ? isExpanded
      ? 'min(540px, 74vh)'
      : 'min(420px, 56vh)'
    : isExpanded
    ? 'min(760px, calc(100vh - 110px))'
    : '520px'

  return (
    <div
      style={{
        position: 'fixed',
        bottom: isMobile ? '18px' : '24px',
        right: isMobile ? '78px' : '92px',
        zIndex: 9999,
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Chat Window */}
      {isOpen && (
        <GlowingShadow
          surface={palette.surface}
          isLight={isLight}
          borderRadius="16px"
          borderWidth="2px"
          style={{
            position: 'fixed',
            bottom: isMobile ? '84px' : '94px',
            right: isMobile ? '12px' : '24px',
            width: windowWidth,
            height: windowHeight,
            color: palette.text,
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '12px 14px',
              background: palette.surfaceAlt,
              borderBottom: `1px solid ${palette.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <KLogo size={32} bgColor={palette.logoBg} borderColor={palette.logoBorder} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.2 }}>
                  Koushik AI
                </div>
                <div style={{ fontSize: '0.74rem', color: palette.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {activeChat.isClosed ? 'Session Closed by Admin' : 'Portfolio & Resume Assistant'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {/* Queue / Recent 5 Chats */}
              <button
                onClick={() => setShowQueue((v) => !v)}
                title="Recent Chats (Last 5 · 12h)"
                aria-label="Recent chats"
                style={{
                  background: showQueue ? 'rgba(204, 0, 30, 0.14)' : 'none',
                  border: `1px solid ${showQueue ? '#CC001E' : 'transparent'}`,
                  borderRadius: '8px',
                  color: showQueue ? '#CC001E' : palette.textMuted,
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '5px 8px',
                }}
              >
                Chats ({chatQueue.length}/5)
              </button>

              {/* Expand / Resize */}
              <button
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Compact size' : 'Expand size'}
                aria-label="Resize chat"
                style={{
                  background: 'none',
                  border: 'none',
                  color: palette.textMuted,
                  fontSize: '1rem',
                  cursor: 'pointer',
                  padding: '4px 7px',
                  lineHeight: 1,
                }}
              >
                {isExpanded ? '🗗' : '⛶'}
              </button>

              {/* Close */}
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                style={{
                  background: 'none',
                  border: 'none',
                  color: palette.textMuted,
                  fontSize: '1.3rem',
                  cursor: 'pointer',
                  padding: '2px 7px',
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
          </div>

          {/* Queue View OR Messages View */}
          {showQueue ? (
            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              style={{
                flex: 1,
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '0.8rem', color: palette.textMuted }}>
                  Last 5 chats (auto-resets every 12h)
                </span>
                <button
                  onClick={startNewChat}
                  style={{
                    background: '#CC001E',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '5px 10px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  + New Chat
                </button>
              </div>

              {chatQueue.map((c) => {
                const isCurrent = c.localId === activeChat.localId
                return (
                  <div
                    key={c.localId}
                    onClick={() => {
                      setActiveLocalId(c.localId)
                      setShowQueue(false)
                    }}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: `1px solid ${isCurrent ? '#CC001E' : palette.border}`,
                      background: isCurrent ? palette.botBubble : palette.surfaceAlt,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.86rem', display: 'flex', justifyContent: 'space-between' }}>
                      <span>{c.title}</span>
                      {c.isClosed && (
                        <span style={{ color: '#ef4444', fontSize: '0.72rem' }}>Closed</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: palette.textMuted, marginTop: '3px' }}>
                      {c.messages.length} messages · {new Date(c.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              style={{
                flex: 1,
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {activeChat.messages.map((msg) => {
                const isUser = msg.role === 'user'
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      maxWidth: '86%',
                      background: isUser ? palette.userBubble : palette.botBubble,
                      color: isUser ? palette.userText : palette.text,
                      padding: '10px 13px',
                      borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      fontSize: '0.88rem',
                      lineHeight: 1.5,
                    }}
                  >
                    {isUser ? (
                      <div>{msg.content}</div>
                    ) : (
                      <FormattedMessage content={msg.content} linkColor={palette.link} />
                    )}

                    {!isUser && msg.messageId && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '6px', opacity: 0.75 }}>
                        <button
                          onClick={() => handleFeedback(msg, 'up')}
                          title="Helpful"
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            color: msg.feedback === 'up' ? '#22c55e' : palette.textMuted,
                            padding: 0,
                          }}
                        >
                          👍
                        </button>
                        <button
                          onClick={() => handleFeedback(msg, 'down')}
                          title="Not helpful"
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            color: msg.feedback === 'down' ? '#ef4444' : palette.textMuted,
                            padding: 0,
                          }}
                        >
                          👎
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}

              {activeChat.messages.length === 1 && !activeChat.isClosed && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                  {STARTER_PROMPTS.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      style={{
                        background: palette.surfaceAlt,
                        color: palette.text,
                        border: `1px solid ${palette.border}`,
                        borderRadius: '999px',
                        padding: '6px 11px',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {sending && (
                <div
                  style={{
                    alignSelf: 'flex-start',
                    background: palette.botBubble,
                    color: palette.textMuted,
                    padding: '8px 12px',
                    borderRadius: '12px',
                    fontSize: '0.84rem',
                  }}
                >
                  Thinking...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendMessage()
            }}
            style={{
              padding: '10px 12px',
              borderTop: `1px solid ${palette.border}`,
              background: palette.surfaceAlt,
              display: 'flex',
              gap: '8px',
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={activeChat.isClosed}
              placeholder={
                activeChat.isClosed
                  ? 'Chat closed by admin — start a New Chat'
                  : 'Ask about Koushik...'
              }
              maxLength={1000}
              style={{
                flex: 1,
                background: palette.inputBg,
                color: palette.text,
                border: `1px solid ${palette.border}`,
                borderRadius: '10px',
                padding: '9px 12px',
                fontSize: '0.88rem',
                outline: 'none',
                opacity: activeChat.isClosed ? 0.6 : 1,
              }}
            />
            <button
              type="submit"
              disabled={sending || !input.trim() || activeChat.isClosed}
              style={{
                background: '#CC001E',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '0 14px',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: sending || !input.trim() || activeChat.isClosed ? 'not-allowed' : 'pointer',
                opacity: sending || !input.trim() || activeChat.isClosed ? 0.6 : 1,
              }}
            >
              Send
            </button>
          </form>
        </GlowingShadow>
      )}

      {/* First-visit Welcome Tooltip */}
      {showWelcomeTip && !isOpen && (
        <div
          onClick={handleToggleOpen}
          style={{
            position: 'absolute',
            bottom: '68px',
            right: '0',
            width: '230px',
            background: palette.surface,
            color: palette.text,
            border: `1px solid ${palette.border}`,
            borderRadius: '12px',
            padding: '10px 12px',
            fontSize: '0.8rem',
            lineHeight: 1.4,
            boxShadow: palette.shadow,
            cursor: 'pointer',
          }}
        >
          <strong>Any doubts?</strong> Ask Koushik’s AI Assistant about his projects or resume!
        </div>
      )}

      {/* Floating Launcher Button with K Logo + Ask Here label (left of scroll-up arrow) */}
      <button
        onClick={handleToggleOpen}
        aria-label="Toggle Koushik AI Assistant"
        style={{
          height: isMobile ? '48px' : '52px',
          padding: isMobile ? '0 12px 0 8px' : '0 16px 0 10px',
          borderRadius: '14px',
          background: palette.logoBg,
          color: palette.text,
          border: `2px solid ${isOpen ? '#CC001E' : palette.logoBorder}`,
          boxShadow: palette.shadow,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          cursor: 'pointer',
          transition: 'transform 0.2s ease, border-color 0.2s ease',
        }}
      >
        <KLogo size={isMobile ? 30 : 34} bgColor={palette.logoBg} borderColor="transparent" />
        <span
          style={{
            fontWeight: 700,
            fontSize: isMobile ? '0.8rem' : '0.88rem',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
          }}
        >
          {isOpen ? 'Close' : isMobile ? 'Ask AI' : 'Ask here'}
        </span>
      </button>
    </div>
  )
}
