import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Breadcrumbs } from './Breadcrumbs'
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

function getProjectIdFromAnalysisPath(path: string): string | null {
  const m = path.match(/^\/projects\/([^/]+)\/analysis$/)
  return m?.[1] ?? null
}

export function AppShell({ children }: AppShellProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const panel = useWorkspacePanel()
  const isHomeRoute = location.pathname === '/'
  const isProjectsRoute = location.pathname === '/projects' || location.pathname.startsWith('/projects/')
  const isProjectsListRoute = location.pathname === '/projects'
  const isProjectNewViewRoute = location.pathname.startsWith('/project/new-view/')
  const showNewViewSplitControls = isProjectNewViewPidRoute(location.pathname)
  const isWorkspace = isWorkspaceRoute(location.pathname)
  const shellClass = isWorkspaceRoute(location.pathname)
    ? `${styles.shell} ${styles.workspaceRoute}`
    : styles.shell
  const contentClass = isWorkspace ? `${styles.content} ${styles.workspaceContent}` : styles.content

  return (
    <div className={shellClass}>
      <header className="fixed top-0 w-full z-50 bg-[#1d2027]/80 backdrop-blur-md border-b border-[#424752]/15 shadow-[0px_8px_16px_rgba(174,198,255,0.06)] flex justify-between items-center px-6 h-16 w-full">
        <div className="flex items-center gap-4 sm:gap-8 min-w-0">
          <Link
            to="/"
            className="text-xl font-bold tracking-tighter text-[#aec6ff] font-headline whitespace-nowrap max-w-[140px] overflow-hidden text-ellipsis sm:max-w-none"
          >
            ISAFE DEPICT
          </Link>
          <nav className="hidden md:flex items-center gap-6" aria-label="Main">
            <Link
              to="/"
              className={
                isHomeRoute
                  ? "text-[#aec6ff] border-b-2 border-[#5b8def] pb-1 font-['Manrope'] tracking-tight text-sm transition-colors active:scale-95 duration-200"
                  : "text-[#c3c6d4] hover:text-[#aec6ff] transition-colors font-['Manrope'] tracking-tight text-sm active:scale-95 duration-200"
              }
            >
              Dashboard
            </Link>
            <Link
              className={
                isProjectsRoute
                  ? "text-[#aec6ff] border-b-2 border-[#5b8def] pb-1 font-['Manrope'] tracking-tight text-sm transition-colors active:scale-95 duration-200"
                  : "text-[#c3c6d4] hover:text-[#aec6ff] transition-colors font-['Manrope'] tracking-tight text-sm active:scale-95 duration-200"
              }
              to="/projects"
            >
              Projects
            </Link>
          </nav>
          {panel?.shellNavSubtitle ? (
            <>
              <span className="hidden md:inline-block w-px h-4 shrink-0 bg-[#424752]/45" aria-hidden />
              <span
                className="hidden md:inline-block font-['Manrope'] text-sm font-semibold text-[#aec6ff] tracking-tight truncate max-w-[min(320px,30vw)]"
                title={panel.shellNavSubtitle}
              >
                {panel.shellNavSubtitle}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {showNewViewSplitControls && panel ? (
              <div
                className={`${styles.newViewPanelGroup} pr-1.5 mr-0.5 border-r border-[#424752]/30`}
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
            <button type="button" className="p-2 text-[#c3c6d4] hover:bg-[#32353c]/50 rounded-full transition-all" aria-label="Help">
              <span className="material-symbols-outlined" data-icon="help">
                help
              </span>
            </button>
            <button
              type="button"
              className="p-2 text-[#c3c6d4] hover:bg-[#32353c]/50 rounded-full transition-all relative"
              aria-label="Notifications"
            >
              <span className="material-symbols-outlined" data-icon="notifications">
                notifications
              </span>
              <span className="absolute top-2 right-2 w-2 h-2 bg-error rounded-full shadow-[0_0_8px_rgba(255,180,171,0.5)]" />
            </button>
            <button type="button" className="p-2 text-[#c3c6d4] hover:bg-[#32353c]/50 rounded-full transition-all" aria-label="Settings">
              <span className="material-symbols-outlined" data-icon="settings">
                settings
              </span>
            </button>
          </div>

          <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant/30" aria-label="User profile">
            <img
              className="w-full h-full object-cover"
              data-alt="User profile headshot"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCp8GniEQ8PXSXF8FZ5fpoWwUInYe9zUKLI7RONK8FUhPrF-1-g45mboHlaSJgeaLqfvPnvfMPckTrSbA5CcGYeHzUiUBLez0Jxxg6WT5agPzP1rG-W8EMukXXtONgc1WAOC_P25XIndbmGKdpyGFxOSn2gJbGo3Wy_1VexhHbaP3R5kxaOdhGl5pFCyIXwLq_tMX6Le3sAWZSZD_uWBMc32RWigLNkZtlBqKefx0AHyIk_gRnsp0OoYq4iJzc_wytANu7hJbGvgnde"
            />
          </div>
        </div>
      </header>

      <div
        className={`${contentClass} ${
          isHomeRoute || isProjectsListRoute || isProjectNewViewRoute ? styles.projectNewViewContent : ''
        }`}
      >
        {!isHomeRoute && !isProjectsListRoute && !isProjectNewViewRoute && (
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
