'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  Users,
  Eye,
  Layers,
  FolderKanban,
  Mail,
  Briefcase,
  Award,
  Check,
  ChevronRight,
} from 'lucide-react'
import { fetchStats, messagesAPI } from '@/lib/api'
import { useAdminUI } from '@/components/admin/AdminContext'

const DATE_RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '14d', label: '14 days' },
  { id: '30d', label: '30 days' },
  { id: 'all', label: 'All time' },
]

function Sparkline({ data = [] }) {
  if (!data || data.length < 2) return null
  const values = data.map((d) => d.uniqueVisitors || 0)
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const w = 120
  const h = 36
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w
      const y = h - ((v - min) / span) * (h - 6) - 3
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ flexShrink: 0 }}>
      <polyline
        fill="none"
        stroke="var(--adm-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  )
}

export default function AdminDashboard() {
  const { registerRefresh, showToast, setUnreadCount, setDbConnected } = useAdminUI()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [dateRange, setDateRange] = useState('14d')
  const [chartMetric, setChartMetric] = useState('unique')
  const [selectedDay, setSelectedDay] = useState(null)
  const [showVisitorsModal, setShowVisitorsModal] = useState(false)

  const loadStats = useCallback(
    async (range = dateRange) => {
      try {
        const data = await fetchStats(range)
        if (data) {
          setStats(data)
          setUnreadCount(data.feedback?.unread || 0)
          setDbConnected(true)
          const days = data.visitors?.dailyTraffic || []
          if (days.length > 0) {
            setSelectedDay(days[days.length - 1])
          }
        }
      } catch (error) {
        console.error('Failed to load dashboard stats:', error)
        setDbConnected(false)
        showToast('Failed to load analytics', 'error')
      } finally {
        setLoading(false)
      }
    },
    [dateRange, setDbConnected, setUnreadCount, showToast]
  )

  useEffect(() => {
    setLoading(true)
    loadStats(dateRange)
  }, [dateRange, loadStats])

  useEffect(() => {
    return registerRefresh(() => loadStats(dateRange))
  }, [registerRefresh, loadStats, dateRange])

  const handleMarkAsRead = async (id) => {
    try {
      await messagesAPI.markAsRead(id)
      setStats((prev) => {
        if (!prev) return prev
        const nextUnread = Math.max(0, (prev.feedback?.unread || 1) - 1)
        setUnreadCount(nextUnread)
        return {
          ...prev,
          feedback: {
            ...prev.feedback,
            unread: nextUnread,
            recent: (prev.feedback?.recent || []).map((m) =>
              m._id === id ? { ...m, read: true } : m
            ),
          },
        }
      })
      showToast('Marked as read', 'success')
    } catch {
      showToast('Could not update message', 'error')
    }
  }

  if (loading && !stats) {
    return (
      <div style={{ display: 'grid', gap: '14px' }}>
        <div className="adm-skeleton" style={{ height: '44px' }} />
        <div className="adm-skeleton" style={{ height: '132px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
          <div className="adm-skeleton" style={{ height: '92px' }} />
          <div className="adm-skeleton" style={{ height: '92px' }} />
          <div className="adm-skeleton" style={{ height: '92px' }} />
          <div className="adm-skeleton" style={{ height: '92px' }} />
        </div>
        <div className="adm-skeleton" style={{ height: '200px' }} />
      </div>
    )
  }

  const trafficData = stats?.visitors?.dailyTraffic || []
  const getMetricValue = (d) => {
    if (!d) return 0
    if (chartMetric === 'unique') return d.uniqueVisitors || 0
    if (chartMetric === 'sessions') return d.sessions || 0
    return d.pageViews || 0
  }

  const maxTrafficVal = Math.max(...trafficData.map(getMetricValue), 1)
  const rangeViewsTotal =
    stats?.summary?.rangePageViews ??
    trafficData.reduce((acc, c) => acc + (c.pageViews || 0), 0)

  const deviceTotal =
    (stats?.visitors?.deviceBreakdown || []).reduce((acc, d) => acc + d.count, 0) || 1

  const statItems = [
    {
      label: 'Range Views',
      value: rangeViewsTotal,
      icon: Eye,
      onClick: () => document.getElementById('traffic-trend')?.scrollIntoView({ behavior: 'smooth' }),
    },
    {
      label: 'Pages / Visit',
      value: stats?.summary?.avgPagesPerSession || '1.0',
      icon: Layers,
      onClick: () => document.getElementById('top-pages')?.scrollIntoView({ behavior: 'smooth' }),
    },
    {
      label: 'Projects',
      value: stats?.projects?.total || 0,
      sub: `${stats?.projects?.featured || 0} featured`,
      icon: FolderKanban,
      href: '/admin/projects',
    },
    {
      label: 'Unread Msgs',
      value: stats?.feedback?.unread || 0,
      sub: `${stats?.feedback?.total || 0} total`,
      icon: Mail,
      href: '/admin/messages',
    },
    {
      label: 'Experience',
      value: stats?.internships?.total || 0,
      icon: Briefcase,
      href: '/admin/internships',
    },
    {
      label: 'Certificates',
      value: stats?.certificates?.total || 0,
      icon: Award,
      href: '/admin/certificates',
    },
  ]

  const activeRangeLabel = DATE_RANGES.find((r) => r.id === dateRange)?.label || '14 days'
  const displayedUniqueVisitors =
    dateRange === 'all'
      ? stats?.visitors?.totalUnique || 0
      : stats?.summary?.rangeUnique ?? stats?.visitors?.totalUnique ?? 0
  const recentVisitors = stats?.visitors?.recentVisitors || []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
      {/* Date Range Chips */}
      <div className="adm-chips-row" role="tablist" aria-label="Date range filter">
        {DATE_RANGES.map((r) => (
          <button
            key={r.id}
            role="tab"
            aria-selected={dateRange === r.id}
            onClick={() => setDateRange(r.id)}
            className={`adm-chip ${dateRange === r.id ? 'active' : ''}`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Hero Metric: Unique Visitors (clickable to inspect visitor list) */}
      <section
        className="adm-card"
        aria-label="Unique visitors"
        role="button"
        tabIndex={0}
        onClick={() => setShowVisitorsModal(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setShowVisitorsModal(true)
          }
        }}
        style={{ cursor: 'pointer', transition: 'border-color 150ms ease' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.75rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: 'var(--adm-muted)',
                marginBottom: '6px',
              }}
            >
              <Users size={14} strokeWidth={1.5} />
              <span>Unique Visitors ({activeRangeLabel})</span>
            </div>
            <div
              className="adm-mono"
              style={{ fontSize: '2.1rem', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em' }}
            >
              {displayedUniqueVisitors.toLocaleString()}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--adm-muted)', marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span>
                Today:{' '}
                <span className="adm-mono" style={{ color: 'var(--adm-text)', fontWeight: 600 }}>
                  {stats?.visitors?.todayUnique || 0}
                </span>{' '}
                ({stats?.visitors?.todayNew || 0} new · {stats?.visitors?.todayReturning || 0} returning)
              </span>
              {dateRange !== 'all' && (
                <span>
                  · All-time:{' '}
                  <span className="adm-mono" style={{ color: 'var(--adm-text)', fontWeight: 600 }}>
                    {(stats?.visitors?.totalUnique || 0).toLocaleString()}
                  </span>
                </span>
              )}
              <span style={{ color: 'var(--adm-accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                View visitors <ChevronRight size={13} strokeWidth={2} />
              </span>
            </div>
          </div>

          <Sparkline data={trafficData} />
        </div>
      </section>

      {/* 2-Column Stat Grid (every box clickable) */}
      <section aria-label="Key metrics">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '10px',
          }}
        >
          {statItems.map((item) => {
            const Icon = item.icon
            const cardInner = (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color: 'var(--adm-muted)',
                    fontSize: '0.76rem',
                    marginBottom: '8px',
                  }}
                >
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.label}
                  </span>
                  <Icon size={15} strokeWidth={1.5} />
                </div>
                <div className="adm-mono" style={{ fontSize: '1.45rem', fontWeight: 700, lineHeight: 1.1 }}>
                  {item.value}
                </div>
                {item.sub && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--adm-muted)', marginTop: '4px' }}>
                    {item.sub}
                  </div>
                )}
              </>
            )

            if (item.href) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="adm-card"
                  style={{
                    padding: '14px',
                    textDecoration: 'none',
                    color: 'inherit',
                    display: 'block',
                    cursor: 'pointer',
                  }}
                >
                  {cardInner}
                </Link>
              )
            }

            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="adm-card"
                style={{
                  padding: '14px',
                  textAlign: 'left',
                  color: 'inherit',
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                {cardInner}
              </button>
            )
          })}
        </div>
      </section>

      {/* Responsive Traffic Chart (Tap to inspect) */}
      <section id="traffic-trend" className="adm-card" aria-label="Traffic trend">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '12px',
          }}
        >
          <span className="adm-section-label" style={{ margin: 0 }}>
            Traffic Trend
          </span>

          <div style={{ display: 'flex', gap: '4px', background: 'var(--adm-bg)', padding: '3px', borderRadius: '10px', border: '1px solid var(--adm-border)' }}>
            {[
              { id: 'unique', label: 'Unique' },
              { id: 'sessions', label: 'Sessions' },
              { id: 'views', label: 'Views' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setChartMetric(m.id)}
                style={{
                  minHeight: '32px',
                  padding: '0 10px',
                  borderRadius: '7px',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: chartMetric === m.id ? 'var(--adm-raised)' : 'transparent',
                  color: chartMetric === m.id ? 'var(--adm-accent)' : 'var(--adm-muted)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Touch-friendly selected day readout */}
        {selectedDay && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.8rem',
              padding: '8px 10px',
              borderRadius: '8px',
              background: 'var(--adm-bg)',
              border: '1px solid var(--adm-border)',
              marginBottom: '12px',
            }}
          >
            <span className="adm-mono" style={{ color: 'var(--adm-muted)' }}>
              {selectedDay.date}
            </span>
            <span className="adm-mono" style={{ fontWeight: 600, color: 'var(--adm-accent)' }}>
              {getMetricValue(selectedDay)} {chartMetric}
            </span>
          </div>
        )}

        {trafficData.length === 0 ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--adm-muted)', fontSize: '0.85rem' }}>
            No traffic recorded for this range.
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: '4px',
              height: '140px',
              paddingTop: '8px',
              overflowX: trafficData.length > 20 ? 'auto' : 'visible',
            }}
          >
            {trafficData.map((d, idx) => {
              const val = getMetricValue(d)
              const pct = Math.max(6, Math.round((val / maxTrafficVal) * 100))
              const isSelected = selectedDay?.date === d.date
              return (
                <button
                  key={`${d.date || 'day'}-${idx}`}
                  type="button"
                  onClick={() => setSelectedDay(d)}
                  aria-label={`${d.date}: ${val} ${chartMetric}`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '100%',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '24px',
                      height: `${pct}%`,
                      borderRadius: '4px 4px 2px 2px',
                      background: isSelected ? 'var(--adm-accent)' : 'var(--adm-raised)',
                      border: isSelected ? 'none' : '1px solid var(--adm-border-strong)',
                      transition: 'height 180ms ease-out, background-color 150ms ease-out',
                    }}
                  />
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Top Pages & Devices */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '12px',
        }}
      >
        <section id="top-pages" className="adm-card">
          <h2 className="adm-section-label">Top Pages</h2>
          {(stats?.visitors?.topPages || []).length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--adm-muted)' }}>No page views yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {(stats.visitors.topPages || []).slice(0, 5).map((p, idx) => (
                <div
                  key={`${p.page || 'page'}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 0',
                    borderTop: idx === 0 ? 'none' : '1px solid var(--adm-border)',
                  }}
                >
                  <span
                    className="adm-mono"
                    style={{
                      fontSize: '0.82rem',
                      overflowWrap: 'anywhere',
                      minWidth: 0,
                    }}
                  >
                    {p.page || '/'}
                  </span>
                  <span className="adm-mono" style={{ fontSize: '0.82rem', color: 'var(--adm-muted)', flexShrink: 0 }}>
                    {p.views ?? p.count ?? 0}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section id="top-pages" className="adm-card">
          <h2 className="adm-section-label">Devices</h2>
          {(stats?.visitors?.deviceBreakdown || []).length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--adm-muted)' }}>No device data yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {(stats.visitors.deviceBreakdown || []).map((d, idx) => {
                const pct = Math.round((d.count / deviceTotal) * 100)
                return (
                  <div key={`${d.device || 'unknown'}-${idx}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '5px' }}>
                      <span style={{ textTransform: 'capitalize' }}>{d.device || 'Unknown'}</span>
                      <span className="adm-mono" style={{ color: 'var(--adm-muted)' }}>
                        {pct}% ({d.count})
                      </span>
                    </div>
                    <div style={{ height: '6px', borderRadius: '999px', background: 'var(--adm-bg)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--adm-accent)' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Messages */}
      <section className="adm-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h2 className="adm-section-label" style={{ margin: 0 }}>
            Recent Messages
          </h2>
          <Link
            href="/admin/messages"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              fontSize: '0.8rem',
              color: 'var(--adm-accent)',
              textDecoration: 'none',
              minHeight: '44px',
            }}
          >
            <span>View all</span>
            <ChevronRight size={15} strokeWidth={1.5} />
          </Link>
        </div>

        {(stats?.feedback?.recent || []).length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--adm-muted)' }}>No messages yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {(stats.feedback.recent || []).slice(0, 4).map((msg, idx) => (
              <div
                key={msg._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 0',
                  borderTop: idx === 0 ? 'none' : '1px solid var(--adm-border)',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    {!msg.read && (
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '999px',
                          background: 'var(--adm-accent)',
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {msg.name || 'Visitor'}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.8rem',
                      color: 'var(--adm-muted)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {msg.message}
                  </p>
                </div>

                {!msg.read && (
                  <button
                    onClick={() => handleMarkAsRead(msg._id)}
                    className="adm-icon-btn"
                    aria-label="Mark message as read"
                  >
                    <Check size={16} strokeWidth={1.5} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Visitor Activity Modal */}
      {showVisitorsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Recent Visitors"
          onClick={() => setShowVisitorsModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.65)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="adm-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(640px, 100%)',
              maxHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
                  Recent Visitors ({activeRangeLabel})
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--adm-muted)' }}>
                  Showing {recentVisitors.length} latest visitors in this range
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVisitorsModal(false)}
                className="adm-icon-btn"
                aria-label="Close visitor details"
                style={{ fontSize: '1.1rem', fontWeight: 700 }}
              >
                ×
              </button>
            </div>

            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentVisitors.length === 0 ? (
                <p style={{ margin: '12px 0', fontSize: '0.85rem', color: 'var(--adm-muted)' }}>
                  No visitors recorded in this range.
                </p>
              ) : (
                recentVisitors.map((v) => (
                  <div
                    key={v._id || v.visitorId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--adm-bg)',
                      border: '1px solid var(--adm-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {v.anonymousLabel} ·{' '}
                        <span style={{ color: 'var(--adm-muted)', fontWeight: 500 }}>
                          {v.device} · {v.browser} ({v.os})
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--adm-muted)', marginTop: '2px' }}>
                        Source: {v.referrer}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.76rem' }}>
                      <div className="adm-mono" style={{ fontWeight: 600, color: 'var(--adm-accent)' }}>
                        {v.totalVisits} visits · {v.totalSessions} sessions
                      </div>
                      <div style={{ color: 'var(--adm-muted)' }}>
                        {v.lastVisit ? new Date(v.lastVisit).toLocaleString() : ''}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
