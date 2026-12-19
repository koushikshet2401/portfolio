'use client'

import { useState, useEffect, useCallback } from 'react'
import { aiAdminAPI } from '@/lib/api'

const cardStyle = {
  background: '#ffffff',
  borderRadius: '12px',
  padding: '1.5rem',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
  border: '1px solid #e2e8f0',
  marginBottom: '1.5rem',
}

const inputStyle = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  fontSize: '0.95rem',
  outline: 'none',
  background: '#fff',
  color: '#0f172a',
}

const btnPrimary = {
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  color: '#fff',
  border: 'none',
  borderRadius: '8px',
  padding: '0.65rem 1.25rem',
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: '0.9rem',
}

const btnSecondary = {
  background: '#f1f5f9',
  color: '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  padding: '0.5rem 0.9rem',
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: '0.85rem',
}

export default function KnowledgeBasePage() {
  const [activeTab, setActiveTab] = useState('resume')
  const [sources, setSources] = useState([])
  const [cacheStats, setCacheStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState({ type: '', text: '' })

  // Resume upload state
  const [resumeFile, setResumeFile] = useState(null)
  const [resumeTitle, setResumeTitle] = useState('')

  // Crawler state
  const [crawlUrl, setCrawlUrl] = useState('http://localhost:3000')
  const [maxPages, setMaxPages] = useState(5)
  const [crawlResults, setCrawlResults] = useState([])

  // Manual note state
  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')

  // Chunks modal state
  const [inspectingSource, setInspectingSource] = useState(null)
  const [chunks, setChunks] = useState([])

  // AISettings state
  const [settings, setSettings] = useState({
    systemPrompt: '',
    modelName: 'gemini-3.5-flash-lite',
    temperature: 0.3,
    topK: 5,
    maxTokensPerResponse: 1024,
    kbVersion: 1,
  })

  const showBanner = (type, text) => {
    setBanner({ type, text })
    setTimeout(() => setBanner({ type: '', text: '' }), 5000)
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [sourcesRes, settingsRes, cacheRes] = await Promise.all([
        aiAdminAPI.listSources(),
        aiAdminAPI.getSettings(),
        aiAdminAPI.getCacheStats(),
      ])
      setSources(sourcesRes.data?.sources || [])
      if (settingsRes.data?.settings) {
        setSettings(settingsRes.data.settings)
      }
      setCacheStats(cacheRes.data?.stats || null)
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Failed to load Knowledge Base data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleUploadResume = async (e) => {
    e.preventDefault()
    if (!resumeFile) return showBanner('error', 'Please select a PDF, TXT, or MD file')
    setBusy(true)
    try {
      const formData = new FormData()
      formData.append('file', resumeFile)
      if (resumeTitle.trim()) formData.append('title', resumeTitle.trim())
      const res = await aiAdminAPI.uploadResume(formData)
      showBanner(
        'success',
        res.data?.skipped ? 'Identical resume already indexed' : 'Resume uploaded and indexed!'
      )
      setResumeFile(null)
      setResumeTitle('')
      await loadData()
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Resume upload failed')
    } finally {
      setBusy(false)
    }
  }

  const handleCrawl = async (e) => {
    e.preventDefault()
    if (!crawlUrl.trim()) return showBanner('error', 'Please enter a portfolio URL')
    setBusy(true)
    setCrawlResults([])
    try {
      const res = await aiAdminAPI.crawlUrl({
        url: crawlUrl.trim(),
        maxPages: Number(maxPages) || 5,
      })
      setCrawlResults(res.data?.results || [])
      showBanner('success', `Crawled ${res.data?.crawledCount || 0} page(s)`)
      await loadData()
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Web crawl failed')
    } finally {
      setBusy(false)
    }
  }

  const handleAddNote = async (e) => {
    e.preventDefault()
    if (!noteTitle.trim() || !noteContent.trim()) {
      return showBanner('error', 'Title and content are required')
    }
    setBusy(true)
    try {
      await aiAdminAPI.addNote({ title: noteTitle.trim(), content: noteContent.trim() })
      showBanner('success', 'Note indexed into Knowledge Base!')
      setNoteTitle('')
      setNoteContent('')
      await loadData()
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Failed to add note')
    } finally {
      setBusy(false)
    }
  }

  const handleInspectChunks = async (source) => {
    try {
      const res = await aiAdminAPI.getSourceChunks(source._id)
      setInspectingSource(source)
      setChunks(res.data?.chunks || [])
    } catch (err) {
      showBanner('error', 'Failed to load chunks')
    }
  }

  const handleReindex = async (id) => {
    setBusy(true)
    try {
      await aiAdminAPI.reindexSource(id)
      showBanner('success', 'Source re-indexed successfully')
      await loadData()
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Re-index failed')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this source and all its vector chunks?')) return
    setBusy(true)
    try {
      await aiAdminAPI.deleteSource(id)
      showBanner('success', 'Source deleted')
      await loadData()
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Delete failed')
    } finally {
      setBusy(false)
    }
  }

  const handleClearCache = async () => {
    try {
      const res = await aiAdminAPI.clearCache()
      setCacheStats(res.data?.stats || null)
      showBanner('success', 'All AI caches cleared')
    } catch {
      showBanner('error', 'Failed to clear cache')
    }
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await aiAdminAPI.updateSettings({
        systemPrompt: settings.systemPrompt,
        modelName: settings.modelName,
        temperature: Number(settings.temperature),
        topK: Number(settings.topK),
        maxTokensPerResponse: Number(settings.maxTokensPerResponse),
      })
      setSettings(res.data.settings)
      showBanner('success', 'AI Settings saved & cache refreshed')
    } catch (err) {
      showBanner('error', err?.response?.data?.message || 'Failed to save settings')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', color: '#0f172a' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0 }}>AI Knowledge Base</h1>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0' }}>
            Upload your resume, crawl your portfolio, and configure the RAG system prompt.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {cacheStats && (
            <span
              style={{
                background: '#eef2ff',
                color: '#4338ca',
                padding: '0.45rem 0.85rem',
                borderRadius: '999px',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              Cache: {cacheStats.responses} ans · {cacheStats.embeddings} emb · KB v{settings.kbVersion}
            </span>
          )}
          <button onClick={handleClearCache} style={btnSecondary}>
            Clear AI Cache
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            marginBottom: '1.25rem',
            fontWeight: 500,
            background: banner.type === 'error' ? '#fef2f2' : '#ecfdf5',
            color: banner.type === 'error' ? '#b91c1c' : '#065f46',
            border: `1px solid ${banner.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
          }}
        >
          {banner.text}
        </div>
      )}

      {/* Ingestion Tabs */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          {[
            { id: 'resume', label: 'Upload Resume (PDF/TXT)' },
            { id: 'crawl', label: 'Portfolio Web Crawler' },
            { id: 'note', label: 'Manual Note' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                ...btnSecondary,
                background: activeTab === tab.id ? '#667eea' : '#f8fafc',
                color: activeTab === tab.id ? '#fff' : '#334155',
                borderColor: activeTab === tab.id ? '#667eea' : '#e2e8f0',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'resume' && (
          <form onSubmit={handleUploadResume} style={{ display: 'grid', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                Title (optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Koushik_Resume_2026"
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                Resume File (.pdf, .txt, .md)
              </label>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                style={inputStyle}
              />
            </div>
            <div>
              <button type="submit" disabled={busy} style={btnPrimary}>
                {busy ? 'Indexing...' : 'Upload & Index Resume'}
              </button>
            </div>
          </form>
        )}

        {activeTab === 'crawl' && (
          <form onSubmit={handleCrawl} style={{ display: 'grid', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                  Portfolio URL
                </label>
                <input
                  type="url"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  placeholder="https://your-portfolio.com"
                  style={inputStyle}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                  Max Pages
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={maxPages}
                  onChange={(e) => setMaxPages(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <button type="submit" disabled={busy} style={btnPrimary}>
                {busy ? 'Crawling & Embedding...' : 'Crawl Portfolio'}
              </button>
            </div>
            {crawlResults.length > 0 && (
              <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', fontSize: '0.85rem' }}>
                <strong>Crawl Summary:</strong>
                <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem' }}>
                  {crawlResults.map((r, i) => (
                    <li key={i}>
                      {r.url} — {r.error ? `Error: ${r.error}` : `${r.chunkCount} chunks indexed`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        )}

        {activeTab === 'note' && (
          <form onSubmit={handleAddNote} style={{ display: 'grid', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                Note Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g., Availability & Relocation"
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                Content
              </label>
              <textarea
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add any extra bio, FAQs, or project details..."
                style={inputStyle}
                required
              />
            </div>
            <div>
              <button type="submit" disabled={busy} style={btnPrimary}>
                {busy ? 'Indexing...' : 'Save & Index Note'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Indexed Sources Table */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 0, marginBottom: '1rem' }}>
          Indexed Knowledge Sources ({sources.length})
        </h2>

        {loading ? (
          <p style={{ color: '#64748b' }}>Loading sources...</p>
        ) : sources.length === 0 ? (
          <p style={{ color: '#64748b' }}>No knowledge sources indexed yet. Upload your resume or crawl your portfolio above.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Title</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Type</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Chunks</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Indexed At</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((src) => (
                  <tr key={src._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>
                      <div>{src.title}</div>
                      {src.sourceUrl && (
                        <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 400 }}>{src.sourceUrl}</div>
                      )}
                    </td>
                    <td style={{ padding: '0.75rem 0.5rem' }}>{src.sourceType}</td>
                    <td style={{ padding: '0.75rem 0.5rem' }}>
                      <span
                        style={{
                          padding: '0.2rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          background: src.status === 'indexed' ? '#dcfce7' : src.status === 'failed' ? '#fee2e2' : '#fef3c7',
                          color: src.status === 'indexed' ? '#166534' : src.status === 'failed' ? '#991b1b' : '#92400e',
                        }}
                      >
                        {src.status}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem 0.5rem' }}>{src.chunkCount}</td>
                    <td style={{ padding: '0.75rem 0.5rem', color: '#64748b' }}>
                      {src.lastIndexedAt ? new Date(src.lastIndexedAt).toLocaleString() : '—'}
                    </td>
                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                      <button onClick={() => handleInspectChunks(src)} style={btnSecondary}>
                        Chunks
                      </button>
                      <button onClick={() => handleReindex(src._id)} disabled={busy} style={btnSecondary}>
                        Re-index
                      </button>
                      <button
                        onClick={() => handleDelete(src._id)}
                        disabled={busy}
                        style={{ ...btnSecondary, color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* System Prompt & Model Settings */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 0, marginBottom: '1rem' }}>
          System Prompt & RAG Settings
        </h2>
        <form onSubmit={handleSaveSettings} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
              System Prompt
            </label>
            <textarea
              rows={4}
              value={settings.systemPrompt}
              onChange={(e) => setSettings({ ...settings, systemPrompt: e.target.value })}
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>Model Name</label>
              <input
                type="text"
                value={settings.modelName}
                onChange={(e) => setSettings({ ...settings, modelName: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>Temperature (0–1)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="1"
                value={settings.temperature}
                onChange={(e) => setSettings({ ...settings, temperature: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>Top-K Chunks</label>
              <input
                type="number"
                min="1"
                max="20"
                value={settings.topK}
                onChange={(e) => setSettings({ ...settings, topK: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>Max Output Tokens</label>
              <input
                type="number"
                min="100"
                max="4096"
                value={settings.maxTokensPerResponse}
                onChange={(e) => setSettings({ ...settings, maxTokensPerResponse: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>
          <div>
            <button type="submit" disabled={busy} style={btnPrimary}>
              Save AI Settings
            </button>
          </div>
        </form>
      </div>

      {/* Chunks Inspector Modal */}
      {inspectingSource && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: '1.5rem',
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              maxHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                Chunks: {inspectingSource.title} ({chunks.length})
              </h3>
              <button onClick={() => setInspectingSource(null)} style={btnSecondary}>
                Close
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', display: 'grid', gap: '1rem' }}>
              {chunks.map((c) => (
                <div
                  key={c._id}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '0.85rem',
                    fontSize: '0.88rem',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                    Chunk #{c.chunkIndex + 1} · ~{c.tokenCount} tokens
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{c.content}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
