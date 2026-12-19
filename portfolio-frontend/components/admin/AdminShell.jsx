'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  FolderKanban,
  MessageSquare,
  Mail,
  MoreHorizontal,
  Briefcase,
  Award,
  FileText,
  User,
  Database,
  ExternalLink,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  X,
} from 'lucide-react'
import { authAPI } from '@/lib/api'
import { useAdminUI } from './AdminContext'

const ROUTE_TITLES = {
  '/admin': 'Dashboard',
  '/admin/projects': 'Projects',
  '/admin/internships': 'Experience',
  '/admin/certificates': 'Certificates',
  '/admin/resume': 'Resume',
  '/admin/messages': 'Messages',
  '/admin/profile': 'Profile',
  '/admin/ai/chats': 'AI Chats',
  '/admin/ai/knowledgebase': 'Knowledge Base',
}

export default function AdminShell({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const {
    theme,
    toggleTheme,
    unreadCount,
    dbConnected,
    isRefreshing,
    triggerRefresh,
    toast,
  } = useAdminUI()

  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    setMoreOpen(false)
  }, [pathname])

  const pageTitle = ROUTE_TITLES[pathname] || 'Admin'

  const handleLogout = async () => {
    try {
      await authAPI.logout()
    } catch {
      // Proceed with local cleanup
    }
    localStorage.removeItem('adminToken')
    router.push('/admin/login')
  }

  const primaryTabs = [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/admin/projects', label: 'Projects', icon: FolderKanban },
    { href: '/admin/ai/chats', label: 'Chats', icon: MessageSquare },
    { href: '/admin/messages', label: 'Messages', icon: Mail, badge: unreadCount },
  ]

  const moreItems = [
    { href: '/admin/internships', label: 'Experience', icon: Briefcase },
    { href: '/admin/certificates', label: 'Certificates', icon: Award },
    { href: '/admin/resume', label: 'Resume', icon: FileText },
    { href: '/admin/profile', label: 'Profile', icon: User },
    { href: '/admin/ai/knowledgebase', label: 'Knowledge Base', icon: Database },
  ]

  const isMoreActive = moreItems.some((item) => pathname === item.href)

  return (
    <div className="adm-root" data-admin-theme={theme}>
      {/* Desktop Compact Left Sidebar (>= 1024px) */}
      <aside className="adm-sidebar" aria-label="Admin navigation">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 10px 18px',
            borderBottom: '1px solid var(--adm-border)',
            marginBottom: '12px',
          }}
        >
          <span style={{ fontWeight: 700, fontSize: '0.95rem', letterSpacing: '-0.02em' }}>
            KOUSHIK.ADMIN
          </span>
          <span
            className={`adm-sync-dot ${dbConnected ? '' : 'offline'}`}
            title={dbConnected ? 'MongoDB Connected' : 'Offline'}
          />
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
          {[...primaryTabs, ...moreItems].map((item) => {
            const Icon = item.icon
            const active = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                style={{
                  minHeight: '44px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textDecoration: 'none',
                  fontSize: '0.88rem',
                  fontWeight: active ? 600 : 500,
                  color: active ? 'var(--adm-accent)' : 'var(--adm-muted)',
                  background: active ? 'var(--adm-accent-soft)' : 'transparent',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Icon size={18} strokeWidth={1.5} />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span
                    className="adm-mono"
                    style={{
                      fontSize: '0.72rem',
                      padding: '1px 7px',
                      borderRadius: '999px',
                      background: 'var(--adm-accent)',
                      color: 'var(--adm-accent-fg)',
                      fontWeight: 700,
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        <div
          style={{
            borderTop: '1px solid var(--adm-border)',
            paddingTop: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <button
            onClick={toggleTheme}
            className="adm-btn"
            style={{ justifyContent: 'flex-start', background: 'transparent' }}
          >
            {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="adm-btn"
            style={{ justifyContent: 'flex-start', background: 'transparent' }}
          >
            <ExternalLink size={18} strokeWidth={1.5} />
            <span>View Portfolio</span>
          </a>

          <button
            onClick={handleLogout}
            className="adm-btn adm-btn-danger"
            style={{ justifyContent: 'flex-start' }}
          >
            <LogOut size={18} strokeWidth={1.5} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="adm-shell-body">
        {/* Slim Top App Bar */}
        <header className="adm-topbar">
          <h1 className="adm-topbar-title">{pageTitle}</h1>

          <div className="adm-topbar-actions">
            <span className="adm-sync-dot-wrap" title={dbConnected ? 'MongoDB Connected' : 'Offline'}>
              <span className={`adm-sync-dot ${dbConnected ? '' : 'offline'}`} />
              <span>{dbConnected ? 'Live' : 'Offline'}</span>
            </span>

            <button
              onClick={triggerRefresh}
              className="adm-icon-btn"
              aria-label="Refresh data"
              disabled={isRefreshing}
            >
              <RefreshCw
                size={18}
                strokeWidth={1.5}
                style={{
                  transform: isRefreshing ? 'rotate(180deg)' : 'none',
                  transition: 'transform 300ms ease',
                }}
              />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="adm-main">{children}</main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`adm-toast ${toast.type}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}

      {/* Fixed Bottom Tab Bar (< 1024px) */}
      <nav className="adm-tabbar" aria-label="Primary mobile navigation">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon
          const active = pathname === tab.href
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`adm-tab-btn ${active ? 'active' : ''}`}
            >
              <Icon size={20} strokeWidth={active ? 2 : 1.5} />
              <span>{tab.label}</span>
              {tab.badge > 0 && <span className="adm-badge">{tab.badge > 99 ? '99+' : tab.badge}</span>}
              {active && <span className="adm-tab-indicator" />}
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className={`adm-tab-btn ${isMoreActive || moreOpen ? 'active' : ''}`}
        >
          <MoreHorizontal size={20} strokeWidth={isMoreActive || moreOpen ? 2 : 1.5} />
          <span>More</span>
          {(isMoreActive || moreOpen) && <span className="adm-tab-indicator" />}
        </button>
      </nav>

      {/* "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="adm-sheet-backdrop"
          onClick={() => setMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="More admin sections"
        >
          <div className="adm-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="adm-sheet-handle" />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
              }}
            >
              <span className="adm-section-label" style={{ margin: 0 }}>
                More Sections
              </span>
              <button
                onClick={() => setMoreOpen(false)}
                className="adm-icon-btn"
                aria-label="Close menu"
                style={{ border: 'none' }}
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <div className="adm-more-grid">
              {moreItems.map((item) => {
                const Icon = item.icon
                const active = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className="adm-sheet-item"
                    style={{
                      borderColor: active ? 'var(--adm-accent)' : 'var(--adm-border)',
                      color: active ? 'var(--adm-accent)' : 'var(--adm-text)',
                    }}
                  >
                    <Icon size={18} strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </Link>
                )
              })}

              <button type="button" onClick={toggleTheme} className="adm-sheet-item">
                {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>

              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="adm-sheet-item"
              >
                <ExternalLink size={18} strokeWidth={1.5} />
                <span>View Portfolio</span>
              </a>

              <button
                type="button"
                onClick={handleLogout}
                className="adm-sheet-item danger"
              >
                <LogOut size={18} strokeWidth={1.5} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
