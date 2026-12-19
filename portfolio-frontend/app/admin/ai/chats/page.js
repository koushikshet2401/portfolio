'use client'

import { useState, useEffect, useCallback } from 'react'
import { aiAdminAPI } from '@/lib/api'

const cardStyle = {
  background: '#ffffff',
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
}

const btnPrimary = {
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  color: '#fff',
  border: 'none',
  borderRadius: '8px',
  padding: '0.6rem 1.1rem',
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: '0.88rem',
}

export default function AdminChatsPage() {
  const [sessions, setSessions] = useState([])
  const [selectedSession, setSelectedSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [search, setSearch] = useState('')
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Admin Test Sandbox state
  const [showSandbox, setShowSandbox] = useState(false)
  const [testInput, setTestInput] = useState('')
  const [testSessionId, setTestSessionId] = useState('')
  const [sendingTest, setSendingTest] = useState(false)
  const [sandboxError, setSandboxError] = useState('')

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true)
    try {
      const res = await aiAdminAPI.listChats(search ? { search } : undefined)
      setSessions(res.data?.sessions || [])
    } catch (err) {
      console.error('Failed to load chat sessions:', err)
    } finally {
      setLoadingSessions(false)
    }
  }, [search])

  useEffect(() => {
    loadSessions()
  }, [loadSessions])

  const selectSession = async (sessionId) => {
    setLoadingDetail(true)
    try {
      const res = await aiAdminAPI.getChatDetail(sessionId)
      setSelectedSession(res.data?.session || null)
      setMessages(res.data?.messages || [])
    } catch (err) {
      console.error('Failed to load chat detail:', err)
    } finally {
      setLoadingDetail(false)
    }
  }

  const handleToggleCloseSession = async () => {
    if (!selectedSession) return
    const nextStatus = selectedSession.status === 'closed' ? 'active' : 'closed'
    try {
      const res = await aiAdminAPI.updateChatStatus(selectedSession.sessionId, nextStatus)
      if (res.data?.session) {
        setSelectedSession(res.data.session)
        setSessions((prev) =>
          prev.map((s) =>
            s.sessionId === selectedSession.sessionId ? { ...s, status: nextStatus } : s
          )
        )
      }
    } catch (err) {
      console.error('Failed to update session status:', err)
    }
  }

  const handleSendTest = async (e) => {
    e.preventDefault()
    if (!testInput.trim()) return
    setSendingTest(true)
    setSandboxError('')
    try {
      const res = await aiAdminAPI.testChat({
        message: testInput.trim(),
        sessionId: testSessionId || undefined,
      })
      const sid = res.data?.sessionId
      if (sid) {
        setTestSessionId(sid)
        await loadSessions()
        await selectSession(sid)
      }
      setTestInput('')
    } catch (err) {
      setSandboxError(err?.response?.data?.message || 'Test chat failed')
    } finally {
      setSendingTest(false)
    }
  }

  return (
    <div style={{ maxWidth: '1300px', margin: '0 auto', color: '#0f172a' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.25rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0 }}>AI Chats Inspector</h1>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0' }}>
            View visitor conversations, retrieved RAG chunks, MCP tool calls, and test the bot.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button
            onClick={() => setShowSandbox((v) => !v)}
            style={btnPrimary}
          >
            {showSandbox ? 'Hide Test Sandbox' : 'Test AI Bot'}
          </button>
          <button
            onClick={loadSessions}
            style={{
              background: '#f1f5f9',
              color: '#334155',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '0.6rem 1rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Admin Test Sandbox */}
      {showSandbox && (
        <div style={{ ...cardStyle, padding: '1.25rem', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <strong>Admin Test Sandbox</strong>
            {testSessionId && (
              <button
                onClick={() => setTestSessionId('')}
                style={{ fontSize: '0.8rem', background: 'none', border: 'none', color: '#667eea', cursor: 'pointer' }}
              >
                New Session
              </button>
            )}
          </div>
          <form onSubmit={handleSendTest} style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="Ask a test question (e.g., 'List Koushik projects' or 'What does Koushik specialize in?')"
              style={{
                flex: 1,
                padding: '0.65rem 0.9rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.95rem',
              }}
            />
            <button type="submit" disabled={sendingTest} style={btnPrimary}>
              {sendingTest ? 'Thinking...' : 'Send'}
            </button>
          </form>
          {sandboxError && (
            <p style={{ color: '#dc2626', fontSize: '0.85rem', margin: '0.5rem 0 0' }}>{sandboxError}</p>
          )}
        </div>
      )}

      {/* Split Pane: Sessions List + Transcript */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '340px 1fr',
          gap: '1.25rem',
          minHeight: '620px',
        }}
      >
        {/* Left: Sessions List */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '1rem', borderBottom: '1px solid #e2e8f0' }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, name, or email..."
              style={{
                width: '100%',
                padding: '0.55rem 0.8rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.88rem',
              }}
            />
          </div>

          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loadingSessions ? (
              <p style={{ padding: '1rem', color: '#64748b' }}>Loading chats...</p>
            ) : sessions.length === 0 ? (
              <p style={{ padding: '1rem', color: '#64748b' }}>No chat sessions yet.</p>
            ) : (
              sessions.map((s) => {
                const isSelected = selectedSession?.sessionId === s.sessionId
                return (
                  <div
                    key={s.sessionId}
                    onClick={() => selectSession(s.sessionId)}
                    style={{
                      padding: '0.9rem 1rem',
                      borderBottom: '1px solid #f1f5f9',
                      cursor: 'pointer',
                      background: isSelected ? '#eef2ff' : '#fff',
                      borderLeft: isSelected ? '3px solid #667eea' : '3px solid transparent',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: '0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                      <span>{s.title || 'New Conversation'}</span>
                      {s.status === 'closed' && (
                        <span style={{ fontSize: '0.68rem', background: '#fee2e2', color: '#991b1b', padding: '0.1rem 0.45rem', borderRadius: '999px' }}>
                          CLOSED
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                      {s.visitorInfo?.name || 'Anonymous Visitor'}
                      {s.visitorInfo?.email ? ` (${s.visitorInfo.email})` : ''}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.75rem',
                        color: '#64748b',
                        marginTop: '0.35rem',
                      }}
                    >
                      <span>{s.messageCount || 0} msgs · {s.totalTokens || 0} tok</span>
                      <span>{new Date(s.lastMessageAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Right: Conversation Detail */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {!selectedSession ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b',
                padding: '2rem',
              }}
            >
              Select a chat session on the left to inspect messages, RAG sources, and tool calls.
            </div>
          ) : loadingDetail ? (
            <div style={{ padding: '1.5rem', color: '#64748b' }}>Loading conversation...</div>
          ) : (
            <>
              <div
                style={{
                  padding: '1rem 1.25rem',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{selectedSession.title}</h2>
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    {selectedSession.visitorInfo?.name} · Session ID: {selectedSession.sessionId}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      background: '#f1f5f9',
                      color: '#334155',
                    }}
                  >
                    {selectedSession.totalTokens || 0} total tokens
                  </span>
                  <button
                    onClick={handleToggleCloseSession}
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      padding: '0.35rem 0.75rem',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: selectedSession.status === 'closed' ? '#86efac' : '#fecaca',
                      background: selectedSession.status === 'closed' ? '#dcfce7' : '#fef2f2',
                      color: selectedSession.status === 'closed' ? '#166534' : '#b91c1c',
                    }}
                  >
                    {selectedSession.status === 'closed' ? 'Reopen Chat' : 'Close Chat'}
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'grid', gap: '1rem', alignContent: 'start' }}>
                {messages.map((msg) => {
                  const isUser = msg.role === 'user'
                  return (
                    <div
                      key={msg._id}
                      style={{
                        justifySelf: isUser ? 'end' : 'start',
                        maxWidth: '82%',
                        background: isUser ? '#667eea' : '#f8fafc',
                        color: isUser ? '#fff' : '#0f172a',
                        border: isUser ? 'none' : '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '0.85rem 1rem',
                      }}
                    >
                      <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5, fontSize: '0.93rem' }}>
                        {msg.content}
                      </div>

                      {!isUser && (
                        <div
                          style={{
                            marginTop: '0.65rem',
                            paddingTop: '0.5rem',
                            borderTop: '1px solid #e2e8f0',
                            fontSize: '0.75rem',
                            color: '#64748b',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                          }}
                        >
                          {msg.metrics?.model && <span>Model: {msg.metrics.model}</span>}
                          {typeof msg.metrics?.latencyMs === 'number' && (
                            <span>· {msg.metrics.latencyMs}ms</span>
                          )}
                          {(msg.metrics?.inputTokens > 0 || msg.metrics?.outputTokens > 0) && (
                            <span>
                              · {msg.metrics.inputTokens + msg.metrics.outputTokens} tok
                            </span>
                          )}
                          {msg.metrics?.cacheHit && (
                            <span
                              style={{
                                background: '#dcfce7',
                                color: '#166534',
                                padding: '0.1rem 0.45rem',
                                borderRadius: '4px',
                                fontWeight: 600,
                              }}
                            >
                              CACHE HIT
                            </span>
                          )}
                          {msg.toolCalls?.length > 0 && (
                            <span
                              style={{
                                background: '#e0e7ff',
                                color: '#3730a3',
                                padding: '0.1rem 0.45rem',
                                borderRadius: '4px',
                                fontWeight: 600,
                              }}
                            >
                              Tools: {msg.toolCalls.map((t) => `${t.toolName} (${t.durationMs}ms)`).join(', ')}
                            </span>
                          )}
                          {msg.retrievedChunkIds?.length > 0 && (
                            <details style={{ width: '100%', marginTop: '0.25rem' }}>
                              <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#4338ca' }}>
                                {msg.retrievedChunkIds.length} RAG source chunk(s) used
                              </summary>
                              <div style={{ display: 'grid', gap: '0.4rem', marginTop: '0.4rem' }}>
                                {msg.retrievedChunkIds.map((ch) => (
                                  <div
                                    key={ch._id}
                                    style={{
                                      background: '#fff',
                                      border: '1px solid #e2e8f0',
                                      padding: '0.5rem',
                                      borderRadius: '6px',
                                    }}
                                  >
                                    <strong>{ch.metadata?.title || 'Source'}</strong>
                                    <div style={{ marginTop: '0.2rem', color: '#334155' }}>
                                      {ch.content?.slice(0, 220)}...
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
