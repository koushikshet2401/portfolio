'use client'

import { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react'
import { messagesAPI } from '@/lib/api'

const AdminUIContext = createContext(null)

export function AdminUIProvider({ children }) {
  const [theme, setTheme] = useState('dark')
  const [unreadCount, setUnreadCount] = useState(0)
  const [dbConnected, setDbConnected] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [toast, setToast] = useState(null)

  const refreshFnRef = useRef(null)
  const toastTimerRef = useRef(null)

  useEffect(() => {
    const saved = localStorage.getItem('admin-ui-theme')
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved)
    }

    // Fetch initial unread message count for tab bar badge
    messagesAPI
      .getAll()
      .then((res) => {
        const list = res.data?.data || []
        setUnreadCount(list.filter((m) => !m.read).length)
        setDbConnected(true)
      })
      .catch(() => {
        // Keep silent if offline
      })
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark'
      localStorage.setItem('admin-ui-theme', next)
      return next
    })
  }, [])

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ message, type })
    toastTimerRef.current = setTimeout(() => setToast(null), 3200)
  }, [])

  const registerRefresh = useCallback((fn) => {
    refreshFnRef.current = fn
    return () => {
      if (refreshFnRef.current === fn) refreshFnRef.current = null
    }
  }, [])

  const triggerRefresh = useCallback(async () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    try {
      if (typeof refreshFnRef.current === 'function') {
        await refreshFnRef.current()
      }
      setDbConnected(true)
      showToast('Synced', 'success')
    } catch {
      setDbConnected(false)
      showToast('Sync failed', 'error')
    } finally {
      setIsRefreshing(false)
    }
  }, [isRefreshing, showToast])

  return (
    <AdminUIContext.Provider
      value={{
        theme,
        toggleTheme,
        unreadCount,
        setUnreadCount,
        dbConnected,
        setDbConnected,
        isRefreshing,
        registerRefresh,
        triggerRefresh,
        showToast,
        toast,
      }}
    >
      {children}
    </AdminUIContext.Provider>
  )
}

export function useAdminUI() {
  const ctx = useContext(AdminUIContext)
  if (!ctx) {
    return {
      theme: 'dark',
      toggleTheme: () => {},
      unreadCount: 0,
      setUnreadCount: () => {},
      dbConnected: true,
      setDbConnected: () => {},
      isRefreshing: false,
      registerRefresh: () => () => {},
      triggerRefresh: () => {},
      showToast: () => {},
      toast: null,
    }
  }
  return ctx
}
