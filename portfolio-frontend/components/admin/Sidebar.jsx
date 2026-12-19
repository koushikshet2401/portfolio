'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { authAPI } from '@/lib/api'

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = async () => {
    try {
      await authAPI.logout()
      localStorage.removeItem('adminToken')
      router.push('/admin/login')
    } catch (error) {
      console.error('Logout failed:', error)
      // Force logout even if API fails
      localStorage.removeItem('adminToken')
      router.push('/admin/login')
    }
  }

  const navItems = [
    { href: '/admin', icon: 'fas fa-home', label: 'Dashboard' },
    { href: '/admin/projects', icon: 'fas fa-folder', label: 'Projects' },
    { href: '/admin/internships', icon: 'fas fa-briefcase', label: 'Internships' },
    { href: '/admin/certificates', icon: 'fas fa-award', label: 'Certificates' },
    { href: '/admin/resume', icon: 'fas fa-file-pdf', label: 'Resume' },
    { href: '/admin/messages', icon: 'fas fa-envelope', label: 'Feedback & Messages' },
    { href: '/admin/profile', icon: 'fas fa-user', label: 'Profile' },
  ]

  const aiNavItems = [
    { href: '/admin/ai/chats', icon: 'fas fa-comments', label: 'Chats' },
    { href: '/admin/ai/knowledgebase', icon: 'fas fa-database', label: 'Knowledge Base' },
  ]

  return (
    <aside className="admin-sidebar">
      <div className="sidebar-header">
        <h2>Portfolio Admin</h2>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item ${pathname === item.href ? 'active' : ''}`}
          >
            <i className={item.icon}></i>
            <span>{item.label}</span>
          </Link>
        ))}

        <div
          style={{
            marginTop: '1rem',
            padding: '0.5rem 1.5rem 0.25rem',
            fontSize: '0.75rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: '#64748b',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <i className="fas fa-robot"></i>
          <span>AI</span>
        </div>

        {aiNavItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item ${pathname === item.href ? 'active' : ''}`}
            style={{ paddingLeft: '2.25rem' }}
          >
            <i className={item.icon}></i>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-footer">
        <a href="/" className="nav-item" target="_blank" rel="noopener noreferrer">
          <i className="fas fa-external-link-alt"></i>
          <span>View Portfolio</span>
        </a>
        
        <button onClick={handleLogout} className="logout-btn">
          <i className="fas fa-sign-out-alt"></i>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}
