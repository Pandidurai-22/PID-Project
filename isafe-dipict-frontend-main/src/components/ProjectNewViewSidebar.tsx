import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { usePnidsList } from '../api/hooks/usePnids'
import { useProject } from '../api/hooks/useProjects'
import { PidWorkspaceMicroHelp } from './PidWorkspaceMicroHelp'
import styles from './ProjectNewViewSidebar.module.css'

function routeKind(pathname: string): 'overview' | 'analysis' | 'pid' {
  const normalized = pathname.replace(/\/+$/, '')
  if (/^\/project\/new-view\/[^/]+$/.test(normalized)) return 'overview'
  if (/^\/project\/new-view\/[^/]+\/analysis$/.test(normalized)) return 'analysis'
  return 'pid'
}

export function ProjectNewViewSidebar({
  projectId,
  collapsed,
  onToggleCollapsed,
}: {
  projectId?: string
  collapsed: boolean
  onToggleCollapsed: () => void
}) {
  const location = useLocation()
  const params = useParams<{ projectId?: string; pidId?: string }>()
  const effectiveProjectId = projectId ?? params.projectId
  const selectedPidId = params.pidId ?? null

  const kind = routeKind(location.pathname)
  const analysisPanel = new URLSearchParams(location.search).get('panel')
  const isOverview = kind === 'overview'
  const isAnalysis = kind === 'analysis'
  const isPid = kind === 'pid'
  const isTagVerificationAnalysis = isAnalysis && analysisPanel === 'tag'

  const { data: project } = useProject(effectiveProjectId)
  const { rows: pids } = usePnidsList(effectiveProjectId)

  const pidNestedDefaultId = useMemo(() => {
    return selectedPidId ?? pids[0]?.id ?? null
  }, [selectedPidId, pids])

  const [pidsSectionOpen, setPidsSectionOpen] = useState(true)
  const [projectSectionOpen, setProjectSectionOpen] = useState(true)
  const [pidNestedOpenId, setPidNestedOpenId] = useState<string | null>(pidNestedDefaultId)

  useEffect(() => {
    // Route-driven hierarchy: keep only the active branch expanded.
    if (kind === 'analysis') {
      setPidsSectionOpen(false)
      setProjectSectionOpen(true)
    } else if (kind === 'pid') {
      setPidsSectionOpen(true)
      setProjectSectionOpen(false)
    } else {
      setPidsSectionOpen(true)
      setProjectSectionOpen(true)
    }
  }, [kind])

  useEffect(() => {
    setPidNestedOpenId(pidNestedDefaultId)
  }, [pidNestedDefaultId])

  if (!effectiveProjectId) return null

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''}`}>
      <div className={styles.sidebarHeader}>
        <div className={styles.projectTitleRow}>
          <div className={styles.projectIcon} aria-hidden>
            <span className="material-symbols-outlined text-on-primary-container text-lg">factory</span>
          </div>
          <div className={styles.projectText}>
            <h2 className={styles.projectName}>{project?.name ?? 'Project'}</h2>
            <p className={styles.projectSubtitle}>{project?.description ?? 'Core Workspace'}</p>
            <p className={styles.projectSubtitle}>
              Status: {project?.status?.trim() ? project.status : '—'} | Verification:{' '}
              {project?.verification_status?.trim() ? project.verification_status : '—'}
            </p>
          </div>
          <button
            type="button"
            className={styles.sidebarToggle}
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <span className="material-symbols-outlined">{collapsed ? 'chevron_right' : 'chevron_left'}</span>
          </button>
        </div>
      </div>

      <nav className={styles.nav}>
        {/* Project details (links to analyses) */}
        <div className={styles.section}>
          <button
            type="button"
            className={[
              styles.sectionButton,
              projectSectionOpen ? styles.sectionButtonOpen : '',
              isAnalysis ? styles.sectionButtonActive : '',
            ].join(' ')}
            aria-expanded={projectSectionOpen}
            onClick={() => setProjectSectionOpen((o) => !o)}
          >
            <span className={styles.sectionButtonLeft}>
              <span className={styles.sectionIcon} aria-hidden>
                <span className="material-symbols-outlined" style={{ fontVariationSettings: '"FILL" 0' }}>
                  folder_open
                </span>
              </span>
              <span className={styles.sectionLabel}>Project details</span>
            </span>
            <span className={styles.sectionChevron} aria-hidden>
              <span className="material-symbols-outlined">
                {projectSectionOpen ? 'expand_less' : 'expand_more'}
              </span>
            </span>
          </button>

          {!collapsed && projectSectionOpen && (
            <div className={styles.projectBody}>
              <Link
                to={`/project/new-view/${effectiveProjectId}`}
                className={`${styles.nestedLink} ${isOverview ? styles.nestedLinkActive : ''}`}
              >
                Overview
              </Link>
              <Link
                to={`/project/new-view/${effectiveProjectId}/analysis`}
                className={`${styles.nestedLink} ${
                  isAnalysis && !isTagVerificationAnalysis ? styles.nestedLinkActive : ''
                }`}
              >
                Component Summary
              </Link>
              <Link
                to={`/project/new-view/${effectiveProjectId}/analysis?panel=tag`}
                className={`${styles.nestedLink} ${isTagVerificationAnalysis ? styles.nestedLinkActive : ''}`}
              >
                Tag verification analysis
              </Link>
              <div className={styles.nestedUpcoming}>
                Venting compliance analysis
              </div>
            </div>
          )}
        </div>

        {/* P&ID Section */}
        <div className={styles.section}>
          <div className={styles.sectionTopRow}>
            <button
              type="button"
              className={[
                styles.sectionButton,
                pidsSectionOpen ? styles.sectionButtonOpen : '',
                isPid ? styles.sectionButtonActive : '',
              ].join(' ')}
              aria-expanded={pidsSectionOpen}
              onClick={() => setPidsSectionOpen((o) => !o)}
            >
              <span className={styles.sectionButtonLeft}>
                <span className={styles.sectionIcon} aria-hidden>
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: '"FILL" 0' }}>
                    account_tree
                  </span>
                </span>
                <span className={styles.sectionLabel}>P&ID</span>
              </span>
              <span className={styles.sectionChevron} aria-hidden>
                <span className="material-symbols-outlined">
                  {pidsSectionOpen ? 'expand_less' : 'expand_more'}
                </span>
              </span>
            </button>
            {!collapsed ? <PidWorkspaceMicroHelp buttonClassName={styles.hintTrigger} /> : null}
          </div>

          {!collapsed && pidsSectionOpen && (
            <div className={styles.pidsBody}>
              {pids.map((pid) => {
                const expanded = pidNestedOpenId === pid.id
                const isActive = selectedPidId === pid.id && isPid
                return (
                  <div key={pid.id} className={styles.pidItem}>
                    <button
                      type="button"
                      className={`${styles.pidRow} ${isActive ? styles.pidRowActive : ''}`}
                      onClick={() => setPidNestedOpenId((cur) => (cur === pid.id ? null : pid.id))}
                    >
                      <span className={styles.pidRowIcon} aria-hidden>
                        <span className="material-symbols-outlined" style={{ fontVariationSettings: '"FILL" 0' }}>
                          description
                        </span>
                      </span>
                      <span className={styles.pidRowText} title={pid.id}>
                        {pid.name}
                      </span>
                      <span className={styles.pidRowChevron} aria-hidden>
                        <span className="material-symbols-outlined">
                          {expanded ? 'expand_more' : 'chevron_right'}
                        </span>
                      </span>
                    </button>

                    {expanded && (
                      <div className={styles.nested}>
                        <Link
                          to={`/project/new-view/${effectiveProjectId}/pid/${pid.id}`}
                          className={`${styles.nestedLink} ${isActive ? styles.nestedLinkActive : ''}`}
                        >
                          Component Summary
                        </Link>
                        <div className={styles.nestedUpcoming}>
                          Tag verification analysis
                        </div>
                        <div className={styles.nestedUpcoming}>
                          Venting compliance analysis
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Support/Docs */}
        {!collapsed && <div className={styles.footerLinks}>
          <div className="flex items-center gap-3 py-1.5 px-3 text-gray-500 hover:text-white transition-all cursor-pointer">
            <span className="material-symbols-outlined text-sm" aria-hidden>
              help
            </span>
            <span className="font-medium text-[11px] uppercase tracking-wider">Support</span>
          </div>
          <div className="flex items-center gap-3 py-1.5 px-3 text-gray-500 hover:text-white transition-all cursor-pointer">
            <span className="material-symbols-outlined text-sm" aria-hidden>
              article
            </span>
            <span className="font-medium text-[11px] uppercase tracking-wider">Docs</span>
          </div>
        </div>}
      </nav>
    </aside>
  )
}

