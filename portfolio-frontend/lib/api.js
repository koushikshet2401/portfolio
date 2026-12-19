import axios from 'axios'

function normalizeApiUrl(url) {
  const trimmed = (url || '').trim().replace(/\/+$/, '')
  if (!trimmed) return 'http://localhost:5000/api'
  if (trimmed === '/api-proxy' || trimmed.endsWith('/api')) return trimmed
  return `${trimmed}/api`
}

const CONFIGURED_API_URL = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL)

export function resolveApiUrl() {
  if (typeof window !== 'undefined') {
    const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    const pointsToLocal = /localhost|127\.0\.0\.1/.test(CONFIGURED_API_URL)
    if (!isLocalHost && pointsToLocal) {
      return '/api-proxy'
    }
  }
  return CONFIGURED_API_URL
}

export function resolveAssetUrl(assetPath) {
  if (!assetPath) return ''
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://')) {
    if (typeof window !== 'undefined') {
      const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
      if (!isLocalHost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/uploads\//.test(assetPath)) {
        return assetPath.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, '')
      }
    }
    return assetPath
  }
  if (assetPath.startsWith('/uploads/')) {
    const apiBase = resolveApiUrl()
    if (apiBase === '/api-proxy') return assetPath
    return `${apiBase.replace(/\/api$/, '')}${assetPath}`
  }
  return assetPath
}

// Create axios instance
const api = axios.create({
  baseURL: CONFIGURED_API_URL,
  withCredentials: true,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add dynamic baseURL and auth token to requests
api.interceptors.request.use((config) => {
  config.baseURL = resolveApiUrl()

  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('adminToken')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  // If sending FormData, delete Content-Type so browser sets boundary correctly
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }
  return config
})

// Projects API
export const projectsAPI = {
  getAll: () => api.get('/projects'),
  getOne: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
}

// Messages API
export const messagesAPI = {
  getAll: () => api.get('/messages'),
  getOne: (id) => api.get(`/messages/${id}`),
  create: (data) => api.post('/messages', data),
  markAsRead: (id) => api.put(`/messages/${id}/read`),
  delete: (id) => api.delete(`/messages/${id}`),
}

// Profile API
export const profileAPI = {
  get: () => api.get('/profile'),
  update: (data) => api.put('/profile', data),
  updateResume: async (resumeUrl) => {
    try {
      return await api.put('/profile/resume', { resumeUrl })
    } catch (error) {
      if (error?.response?.status === 404) {
        const existingRes = await api.get('/profile')
        const existing = existingRes.data?.data
        const payload = existing
          ? { ...existing, resumeUrl }
          : {
              name: 'Koushik D Shet',
              title: 'Full-Stack Developer / Backend Engineer',
              bio: 'I build AI-powered products, scalable backend systems, and real-time web experiences.',
              resumeUrl,
            }
        return await api.put('/profile', payload)
      }
      throw error
    }
  },
}

// Visitors API
export const visitorsAPI = {
  track: (data) => api.post('/visitors/track', data),
  trackEngagement: (data) => api.post('/visitors/engagement', data),
  getStats: () => api.get('/visitors/stats'),
  getAll: () => api.get('/visitors'),
}

// Admin AI & Knowledge Base API
export const aiAdminAPI = {
  // Settings & Cache
  getSettings: () => api.get('/admin/ai/settings'),
  updateSettings: (data) => api.put('/admin/ai/settings', data),
  getCacheStats: () => api.get('/admin/ai/cache/stats'),
  clearCache: () => api.post('/admin/ai/cache/clear'),

  // Test Chat & Chats Inspector
  testChat: (data) => api.post('/admin/ai/test-chat', data, { timeout: 30000 }),
  listChats: (params) => api.get('/admin/ai/chats', { params }),
  getChatDetail: (sessionId) => api.get(`/admin/ai/chats/${sessionId}`),
  updateChatStatus: (sessionId, status) => api.patch(`/admin/ai/chats/${sessionId}/status`, { status }),

  // Knowledge Base
  listSources: () => api.get('/admin/ai/kb/sources'),
  getSourceChunks: (id) => api.get(`/admin/ai/kb/sources/${id}/chunks`),
  uploadResume: (formData) => api.post('/admin/ai/kb/upload', formData, { timeout: 60000 }),
  crawlUrl: (data) => api.post('/admin/ai/kb/crawl', data, { timeout: 60000 }),
  addNote: (data) => api.post('/admin/ai/kb/note', data, { timeout: 30000 }),
  reindexSource: (id) => api.post(`/admin/ai/kb/sources/${id}/reindex`, {}, { timeout: 60000 }),
  deleteSource: (id) => api.delete(`/admin/ai/kb/sources/${id}`),
}

// Public Portfolio Chat API
export const chatAPI = {
  sendMessage: (data) => api.post('/chat', data, { timeout: 30000 }),
  sendFeedback: (data) => api.post('/chat/feedback', data),
}

// Internships API
export const internshipsAPI = {
  getAll: () => api.get('/internships'),
  getOne: (id) => api.get(`/internships/${id}`),
  create: (data) => api.post('/internships', data),
  update: (id, data) => api.put(`/internships/${id}`, data),
  delete: (id) => api.delete(`/internships/${id}`),
}

// Certificates API
export const certificatesAPI = {
  getAll: () => api.get('/certificates'),
  getOne: (id) => api.get(`/certificates/${id}`),
  create: (data) => api.post('/certificates', data),
  update: (id, data) => api.put(`/certificates/${id}`, data),
  delete: (id) => api.delete(`/certificates/${id}`),
}

// Dashboard Stats API
export const dashboardAPI = {
  getStats: (range = '14d') => api.get(`/dashboard/stats?range=${range}`),
}

// Upload API
export const uploadAPI = {
  uploadFile: async (file) => {
    const formData = new FormData()
    formData.append('file', file)

    const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null
    const apiBase = resolveApiUrl()

    // Native fetch guarantees the browser generates multipart/form-data with the correct boundary
    const response = await fetch(`${apiBase}/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    })

    const result = await response.json()
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'File upload failed')
    }
    return {
      data: result,
      success: result.success,
      url: result.url || result.data?.url,
      fullUrl: result.fullUrl || result.data?.fullUrl,
    }
  },
}

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  logout: () => api.post('/auth/logout'),
  verifyToken: () => api.get('/auth/verify'),
}

const EMPTY_STATS = {
  visitors: {
    totalUnique: 0,
    todayUnique: 0,
    todayNew: 0,
    todayReturning: 0,
    totalViews: 0,
    dailyTraffic: [],
    topPages: [],
    recentVisitors: [],
  },
  projects: { total: 0, featured: 0 },
  internships: { total: 0 },
  certificates: { total: 0 },
  feedback: { total: 0, unread: 0, recent: [] },
}

// Unified Stats Fetcher (hits /dashboard/stats with date range support)
export const fetchStats = async (range = '14d') => {
  try {
    const res = await dashboardAPI.getStats(range)
    if (res.data && res.data.data) {
      return res.data.data
    }
  } catch (error) {
    // Do not spam protected fallback requests when unauthorized
    if (error?.response?.status === 401 || error?.response?.status === 403) {
      throw error
    }
  }

  // Graceful fallback only if unified endpoint is unavailable on non-auth errors
  try {
    const [projectsRes, internshipsRes, certsRes, messagesRes, visitorsRes] = await Promise.all([
      api.get('/projects').catch(() => ({ data: { data: [] } })),
      api.get('/internships').catch(() => ({ data: { data: [] } })),
      api.get('/certificates').catch(() => ({ data: { data: [] } })),
      api.get('/messages').catch(() => ({ data: { data: [] } })),
      api.get('/visitors/stats').catch(() => ({ data: { total: 0, today: 0 } })),
    ])

    const projects = projectsRes.data?.data || []
    const internships = internshipsRes.data?.data || []
    const certificates = certsRes.data?.data || []
    const messages = messagesRes.data?.data || []
    const visitors = visitorsRes.data || {}

    return {
      visitors: {
        totalUnique: visitors.total || 0,
        todayUnique: visitors.today || 0,
        todayNew: visitors.today || 0,
        todayReturning: 0,
        totalViews: visitors.totalPageViews || visitors.total || 0,
        dailyTraffic: [],
        topPages: [],
        recentVisitors: [],
      },
      projects: {
        total: projects.length,
        featured: projects.filter((p) => p.featured).length,
      },
      internships: {
        total: internships.length,
      },
      certificates: {
        total: certificates.length,
      },
      feedback: {
        total: messages.length,
        unread: messages.filter((m) => !m.read).length,
        recent: messages.slice(0, 5),
      },
    }
  } catch (err) {
    console.error('Failed to load portfolio stats:', err)
    return EMPTY_STATS
  }
}

export default api
