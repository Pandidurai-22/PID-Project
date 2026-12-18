import { useEffect, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Breadcrumbs } from './Breadcrumbs'
import { InstituteBrand } from './InstituteBrand'
import { useAuth } from '../context/AuthContext'
import { useWorkspacePanel } from '../context/WorkspacePanelContext'
import styles from './AppShell.module.css'

const VisibilityIcon = ({ visible }: { visible: boolean }) => (
  <span className={styles.breadcrumbBtnIcon} aria-hidden>
    {visible ? (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    )}
  </span>
)

type AppShellProps = {
  children: ReactNode
}

const isWorkspaceRoute = (path: string) => /^\/projects\/[^/]+\/pid\/[^/]+$/.test(path)
const isProjectNewViewPidRoute = (path: string) =>
  /^\/project\/new-view\/[^/]+\/pid\/[^/]+$/.test(path)
const isProjectAnalysisRoute = (path: string) => /^\/projects\/[^/]+\/analysis$/.test(path)
const isDrawingOrCheckRoute = (path: string) =>
  path.startsWith('/project/new-view/') || /^\/projects\/[^/]+\/(?:pid|analysis)(?:\/|$)/.test(path)

function getProjectIdFromAnalysisPath(path: string): string | null {
  const m = path.match(/^\/projects\/([^/]+)\/analysis$/)
  return m?.[1] ?? null
}

export function AppShell({ children }: AppShellProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const panel = useWorkspacePanel()
  const { user, logout } = useAuth()

  useEffect(() => {
    const on = isDrawingOrCheckRoute(location.pathname)
    document.documentElement.classList.toggle('institute-work', on)
    return () => document.documentElement.classList.remove('institute-work')
  }, [location.pathname])
  const isDashboardRoute = location.pathname === '/dashboard'
  const isProjectsRoute = location.pathname === '/projects' || location.pathname.startsWith('/projects/')
  const isProjectsListRoute = location.pathname === '/projects'
  const isProjectNewViewRoute = location.pathname.startsWith('/project/new-view/')
  const showNewViewSplitControls = isProjectNewViewPidRoute(location.pathname)
  const isWorkspace = isWorkspaceRoute(location.pathname)
  const shellClass = [
    styles.shell,
    isWorkspaceRoute(location.pathname) ? styles.workspaceRoute : '',
    isDashboardRoute || isProjectsListRoute ? styles.paperRoute : '',
  ]
    .filter(Boolean)
    .join(' ')
  const contentClass = isWorkspace ? `${styles.content} ${styles.workspaceContent}` : styles.content

  return (
    <div className={shellClass}>
      <header className={styles.instituteHeader}>
        <div className={styles.tricolor} aria-hidden>
          <span className={styles.saffron} />
          <span className={styles.band} />
          <span className={styles.green} />
        </div>
        <div className={styles.instituteBar}>
          <InstituteBrand to="/dashboard" />
          <nav className={styles.instituteNav} aria-label="Main">
            <Link
              to="/dashboard"
              className={isDashboardRoute ? styles.instituteNavActive : styles.instituteNavLink}
              aria-current={isDashboardRoute ? 'page' : undefined}
            >
              Dashboard
            </Link>
            <Link
              to="/projects"
              className={isProjectsRoute ? styles.instituteNavActive : styles.instituteNavLink}
              aria-current={isProjectsRoute ? 'page' : undefined}
            >
              Projects
            </Link>
          </nav>
          {panel?.shellNavSubtitle ? (
            <span className={styles.instituteContext} title={panel.shellNavSubtitle}>
              {panel.shellNavSubtitle}
            </span>
          ) : null}

          <div className={styles.instituteTools}>
            {showNewViewSplitControls && panel ? (
              <div
                className={styles.newViewPanelGroup}
                role="group"
                aria-label="Workspace panels: show or hide P&ID drawing and component table"
              >
                <button
                  type="button"
                  className={`${styles.newViewPanelBtn} ${
                    panel.showLeftPanel ? styles.newViewPanelBtnActive : styles.newViewPanelBtnInactive
                  }`}
                  aria-pressed={panel.showLeftPanel}
                  title={panel.showLeftPanel ? 'Hide P&ID drawing' : 'Show P&ID drawing'}
                  aria-label={
                    panel.showLeftPanel
                      ? 'P&ID drawing visible. Hide drawing panel.'
                      : 'P&ID drawing hidden. Show drawing panel.'
                  }
                  onClick={() => panel.setShowLeftPanel(!panel.showLeftPanel)}
                >
                  <span className={styles.newViewPanelBtnIconWrap} aria-hidden>
                    <span
                      className={`material-symbols-outlined ${styles.newViewPanelBtnIcon}`}
                      style={{
                        fontVariationSettings: `"FILL" ${panel.showLeftPanel ? 1 : 0}, "wght" 500, "GRAD" 0, "opsz" 24`,
                      }}
                    >
                      {panel.showLeftPanel ? 'visibility' : 'visibility_off'}
                    </span>
                  </span>
                  <span className={styles.newViewPanelLabel}>{'P&ID'}</span>
                </button>
                <div className={styles.newViewPanelDivider} aria-hidden />
                <button
                  type="button"
                  className={`${styles.newViewPanelBtn} ${
                    panel.showRightPanel ? styles.newViewPanelBtnActive : styles.newViewPanelBtnInactive
                  }`}
                  aria-pressed={panel.showRightPanel}
                  title={
                    panel.showRightPanel ? 'Hide component summary table' : 'Show component summary table'
                  }
                  aria-label={
                    panel.showRightPanel
                      ? 'Component table visible. Hide table panel.'
                      : 'Component table hidden. Show table panel.'
                  }
                  onClick={() => panel.setShowRightPanel(!panel.showRightPanel)}
                >
                  <span className={styles.newViewPanelBtnIconWrap} aria-hidden>
                    <span
                      className={`material-symbols-outlined ${styles.newViewPanelBtnIcon}`}
                      style={{
                        fontVariationSettings: `"FILL" ${panel.showRightPanel ? 1 : 0}, "wght" 500, "GRAD" 0, "opsz" 24`,
                      }}
                    >
                      {panel.showRightPanel ? 'visibility' : 'visibility_off'}
                    </span>
                  </span>
                  <span className={styles.newViewPanelLabel}>Table</span>
                </button>
              </div>
            ) : null}
            <div className={styles.account}>
              <span className={styles.accountName}>{user?.name ?? 'Signed in'}</span>
              <button
                type="button"
                className={styles.signOut}
                onClick={() => {
                  logout()
                  navigate('/')
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      <div
        className={`${contentClass} ${
          isDashboardRoute || isProjectsListRoute || isProjectNewViewRoute ? styles.projectNewViewContent : ''
        }`}
      >
        {!isDashboardRoute && !isProjectsListRoute && !isProjectNewViewRoute && (
          <div className={styles.breadcrumbRow}>
            <Breadcrumbs />
            <div className={styles.breadcrumbActions}>
              {isProjectAnalysisRoute(location.pathname) && (() => {
                const projectId = getProjectIdFromAnalysisPath(location.pathname)
                const panelParam = new URLSearchParams(location.search).get('panel') ?? 'component'
                return (
                  <div className={styles.breadcrumbActionGroup}>
                    <span className={styles.breadcrumbActionLabel}>Analysis</span>
                    <select
                      className={styles.breadcrumbSelect}
                      value={panelParam}
                      aria-label="Select analysis"
                      onChange={(e) => {
                        if (!projectId) return
                        const next = e.target.value
                        navigate(`/projects/${projectId}/analysis?panel=${encodeURIComponent(next)}`)
                      }}
                    >
                      <option value="component">Component Summary</option>
                      <option value="tag">Tag ID Verification</option>
                      <option value="venting">Venting Compliance</option>
                    </select>
                  </div>
                )
              })()}

              {isWorkspaceRoute(location.pathname) && panel && (
                <>
                  <button
                    type="button"
                    className={`${styles.breadcrumbBtn} ${panel.showSidebar ? styles.breadcrumbBtnActive : ''}`}
                    title="Toggle analysis sidebar"
                    aria-pressed={panel.showSidebar}
                    onClick={panel.toggleSidebar}
                  >
                    <VisibilityIcon visible={panel.showSidebar} />
                    Sidebar
                  </button>
                  <button
                    type="button"
                    className={`${styles.breadcrumbBtn} ${panel.showLeftPanel ? styles.breadcrumbBtnActive : ''}`}
                    title="Toggle P&ID panel"
                    aria-pressed={panel.showLeftPanel}
                    onClick={panel.toggleLeftPanel}
                  >
                    <VisibilityIcon visible={panel.showLeftPanel} />
                    P&ID
                  </button>
                  <button
                    type="button"
                    className={`${styles.breadcrumbBtn} ${panel.showRightPanel ? styles.breadcrumbBtnActive : ''}`}
                    title="Toggle Results panel"
                    aria-pressed={panel.showRightPanel}
                    onClick={panel.toggleRightPanel}
                  >
                    <VisibilityIcon visible={panel.showRightPanel} />
                    Results
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
