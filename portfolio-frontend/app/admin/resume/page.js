'use client'

import { useState, useEffect } from 'react'
import { profileAPI, uploadAPI, resolveAssetUrl } from '@/lib/api'

const DEFAULT_RESUME_PATH = '/resume/Koushik_DS_CV.pdf'

export default function AdminResumePage() {
  const [resumeUrl, setResumeUrl] = useState('')
  const [manualUrl, setManualUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [status, setStatus] = useState({ type: '', text: '' })

  useEffect(() => {
    loadResume()
  }, [])

  const loadResume = async () => {
    try {
      const response = await profileAPI.get()
      const currentUrl = response.data?.data?.resumeUrl || ''
      setResumeUrl(currentUrl)
      setManualUrl(currentUrl)
    } catch (error) {
      console.error('Failed to load resume:', error)
      setStatus({ type: 'error', text: 'Failed to load current resume settings.' })
    } finally {
      setLoading(false)
    }
  }

  const processFileUpload = async (file) => {
    if (!file) return

    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf')

    if (!isPdf) {
      setStatus({ type: 'error', text: 'Please select a valid PDF file (.pdf).' })
      return
    }

    setUploading(true)
    setStatus({ type: '', text: '' })

    try {
      const uploadRes = await uploadAPI.uploadFile(file)
      const uploadedUrl =
        uploadRes.data?.data?.url || uploadRes.data?.url || uploadRes.url

      if (!uploadedUrl) {
        throw new Error('Upload succeeded but no file URL was returned.')
      }

      await profileAPI.updateResume(uploadedUrl)
      setResumeUrl(uploadedUrl)
      setManualUrl(uploadedUrl)
      setStatus({
        type: 'success',
        text: 'Resume uploaded to uploads folder and updated on the live portfolio!'
      })
    } catch (error) {
      console.error('Resume upload failed:', error)
      setStatus({
        type: 'error',
        text: error.message || error.response?.data?.message || 'Failed to upload resume.'
      })
    } finally {
      setUploading(false)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      processFileUpload(file)
    }
    e.target.value = ''
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      processFileUpload(file)
    }
  }

  const handleSaveManualUrl = async (e) => {
    e.preventDefault()
    setSaving(true)
    setStatus({ type: '', text: '' })

    try {
      const trimmed = manualUrl.trim()
      await profileAPI.updateResume(trimmed)
      setResumeUrl(trimmed)
      setManualUrl(trimmed)
      setStatus({
        type: 'success',
        text: 'Resume URL saved and updated on the live portfolio!'
      })
    } catch (error) {
      console.error('Failed to save resume URL:', error)
      setStatus({
        type: 'error',
        text: error.response?.data?.message || 'Failed to save resume URL.'
      })
    } finally {
      setSaving(false)
    }
  }

  const handleResetDefault = async () => {
    setSaving(true)
    setStatus({ type: '', text: '' })
    try {
      await profileAPI.updateResume(DEFAULT_RESUME_PATH)
      setResumeUrl(DEFAULT_RESUME_PATH)
      setManualUrl(DEFAULT_RESUME_PATH)
      setStatus({
        type: 'success',
        text: `Reset resume to default (${DEFAULT_RESUME_PATH}).`
      })
    } catch (error) {
      setStatus({
        type: 'error',
        text: error.response?.data?.message || 'Failed to reset resume URL.'
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="admin-loading">Loading resume settings...</div>
  }

  const effectiveUrl = resumeUrl || DEFAULT_RESUME_PATH
  const resolvedPreviewUrl = resolveAssetUrl(effectiveUrl)

  return (
    <div className="admin-profile">
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ color: '#0f172a', fontSize: '1.85rem', fontWeight: 700, margin: 0 }}>
          Resume / CV Management
        </h1>
      </div>

      {status.text && (
        <div
          className={`form-message ${status.type === 'success' ? 'success' : 'error'}`}
          style={{ marginBottom: '20px' }}
        >
          {status.text}
        </div>
      )}

      <div className="profile-form">
        <div className="form-section">
          <h2>Upload Resume PDF</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '15px' }}>
            Uploaded PDFs are saved to the backend{' '}
            <code style={{ background: '#f1f5f9', color: '#0f172a', padding: '2px 6px', borderRadius: '4px' }}>
              uploads/
            </code>{' '}
            folder and immediately linked to the &ldquo;Download Resume&rdquo; button on the portfolio.
          </p>

          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            disabled={uploading}
            style={{ display: 'none' }}
            id="resume-upload-input"
          />

          <label
            htmlFor="resume-upload-input"
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              padding: '36px 20px',
              borderRadius: '12px',
              border: `2px dashed ${dragActive ? '#667eea' : '#cbd5e1'}`,
              background: dragActive ? '#eef2ff' : '#f8fafc',
              cursor: uploading ? 'not-allowed' : 'pointer',
              textAlign: 'center',
              transition: 'all 0.2s ease'
            }}
          >
            <i
              className={`fas ${uploading ? 'fa-spinner fa-spin' : 'fa-cloud-upload-alt'}`}
              style={{ fontSize: '2rem', color: '#667eea' }}
            ></i>
            <span style={{ fontWeight: 600, fontSize: '1rem', color: '#1e293b' }}>
              {uploading ? 'Uploading resume PDF to server...' : 'Click or drag & drop your Resume PDF here'}
            </span>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
              PDF only · Max 15MB · Saved to /uploads
            </span>
          </label>
        </div>

        <form onSubmit={handleSaveManualUrl} className="form-section">
          <h2>Resume URL / CDN Link</h2>
          <p style={{ color: '#64748b', fontSize: '0.88rem', marginBottom: '12px' }}>
            You can also paste an external URL (e.g., Cloudflare R2 / CDN link) or a relative path.
          </p>
          <div className="form-group">
            <label>Active Resume Path or URL</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder={DEFAULT_RESUME_PATH}
                style={{ flex: 1, minWidth: '240px', color: '#0f172a', background: '#ffffff' }}
              />
              <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
                {saving ? 'Saving...' : 'Save URL'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleResetDefault}
                disabled={saving || uploading}
              >
                Use Default
              </button>
            </div>
          </div>
        </form>

        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '15px' }}>
            <div>
              <h2 style={{ marginBottom: '4px' }}>Current Live Resume</h2>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Source:{' '}
                <code style={{ background: '#f1f5f9', color: '#0f172a', padding: '2px 6px', borderRadius: '4px' }}>
                  {effectiveUrl}
                </code>{' '}
                {!resumeUrl && '(using fallback)'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <a
                href={resolvedPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <i className="fas fa-external-link-alt"></i> Open PDF
              </a>
              <a
                href={resolvedPreviewUrl}
                download
                className="btn btn-primary"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <i className="fas fa-download"></i> Download
              </a>
            </div>
          </div>

          <div
            style={{
              width: '100%',
              height: '520px',
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1px solid #e2e8f0',
              background: '#f8fafc'
            }}
          >
            <iframe
              src={resolvedPreviewUrl}
              title="Resume PDF Preview"
              style={{ width: '100%', height: '100%', border: 'none' }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
