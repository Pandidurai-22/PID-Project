import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProjectsList } from '../api/hooks/useProjects'
import type { ProjectRow } from '../api/mappers/projects'
import type { Project } from '../api/types/projects'
import { useAuth } from '../context/AuthContext'
import styles from './Home.module.css'

function formatRelative(dateStr: string): string {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '—'
  const days = Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000))
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function Home() {
  const { user } = useAuth()
  const { projects, rows, isLoading, isError } = useProjectsList()
  const [meterOn, setMeterOn] = useState(false)

  const ordered = useMemo(() => {
    const rowById = new Map(rows.map((row) => [row.id, row]))
    return [...(projects ?? [])]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((project) => ({
        project,
        row: rowById.get(project.id),
        when: formatRelative(project.updatedAt),
      }))
      .filter((item): item is { project: Project; row: ProjectRow; when: string } => Boolean(item.row))
  }, [projects, rows])

  const latest = ordered[0]
  const recent = ordered.slice(1, 7)
  const waitingAll = ordered.filter((item) => item.row.pidCount === 0)
  const waiting = waitingAll.slice(0, 4)
  const busiest = [...ordered].sort((a, b) => b.row.pidCount - a.row.pidCount).slice(0, 5)
  const busiestMax = Math.max(1, ...busiest.map((item) => item.row.pidCount))
  const projectCount = rows.length
  const drawingCount = rows.reduce((sum, row) => sum + row.pidCount, 0)
  const withDrawings = rows.filter((row) => row.pidCount > 0).length
  const covered = projectCount === 0 ? 0 : Math.round((withDrawings / projectCount) * 100)

  useEffect(() => {
    if (isLoading || projectCount === 0) return
    const frame = requestAnimationFrame(() => setMeterOn(true))
    return () => cancelAnimationFrame(frame)
  }, [isLoading, projectCount])

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>Department of Chemical Engineering</p>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.lead}>
            {isLoading
              ? 'Loading projects…'
              : isError
                ? 'Projects could not be loaded.'
                : projectCount === 0
                  ? `${user?.name ?? 'Signed in'}. Create a project, then upload its P&IDs.`
                  : `${user?.name ?? 'Signed in'}. Continue the latest project, or finish one that still needs a drawing.`}
          </p>
        </div>
        <Link className={styles.secondary} to="/projects?create=1">
          New project
        </Link>
      </header>

      <div className={styles.board}>
        <div className={styles.mainCol}>
          <section className={styles.continueCard} aria-labelledby="continue-work">
            {isLoading ? (
              <h2 id="continue-work" className={styles.continueName}>
                Loading projects…
              </h2>
            ) : latest ? (
              <>
                <p className={styles.kicker} id="continue-work">
                  Continue
                </p>
                <h2 className={styles.continueName}>{latest.row.name}</h2>
                <p className={styles.continueMeta}>
                  {latest.row.pidCount} P&amp;ID{latest.row.pidCount === 1 ? '' : 's'} · {latest.when}
                  {latest.row.status ? ` · ${latest.row.status}` : ''}
                </p>
                <div className={styles.meterBlock}>
                  <div className={styles.meterTrack} aria-hidden>
                    <span className={styles.meterFill} style={{ width: meterOn ? `${covered}%` : '0%' }} />
                  </div>
                  <p className={styles.meterLabel}>
                    {withDrawings} of {projectCount} projects have drawings · {drawingCount} P&amp;IDs
                  </p>
                </div>
                <Link className={styles.primary} to={`/project/new-view/${latest.project.id}`}>
                  Open project
                  <span className="material-symbols-outlined" aria-hidden>
                    arrow_forward
                  </span>
                </Link>
              </>
            ) : (
              <>
                <p className={styles.kicker} id="continue-work">
                  Start
                </p>
                <h2 className={styles.continueName}>No projects yet</h2>
                <p className={styles.continueMeta}>Create the first project, then upload its drawings.</p>
                <Link className={styles.primary} to="/projects?create=1">
                  New project
                </Link>
              </>
            )}
          </section>

          <section className={styles.panel} aria-labelledby="recent-projects">
            <div className={styles.panelHead}>
              <h2 id="recent-projects" className={styles.panelTitle}>
                Recent
              </h2>
              <Link className={styles.panelLink} to="/projects">
                All projects
              </Link>
            </div>
            {isLoading ? (
              <p className={styles.empty}>Loading projects…</p>
            ) : isError ? (
              <p className={styles.empty}>Could not load projects.</p>
            ) : recent.length === 0 ? (
              <p className={styles.empty}>{latest ? 'This is the only project so far.' : 'No projects yet.'}</p>
            ) : (
              <div className={styles.rows}>
                {recent.map(({ project, row, when }, index) => (
                  <Link
                    key={project.id}
                    className={styles.row}
                    style={{ animationDelay: `${80 + index * 45}ms` }}
                    to={`/project/new-view/${project.id}`}
                  >
                    <span className={styles.rowName}>{row.name}</span>
                    <span className={styles.rowMeta}>
                      {row.pidCount} P&amp;ID{row.pidCount === 1 ? '' : 's'}
                    </span>
                    <span className={styles.rowWhen}>{when}</span>
                    <span className={`material-symbols-outlined ${styles.chevron}`} aria-hidden>
                      chevron_right
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className={styles.charts}>
          <section className={styles.chartCard} aria-labelledby="drawing-coverage">
            <div className={styles.chartHead}>
              <h2 id="drawing-coverage" className={styles.panelTitle}>
                Drawing coverage
              </h2>
              <p className={styles.chartNote}>{drawingCount} P&amp;IDs</p>
            </div>
            <div className={styles.coverage}>
              <div
                className={styles.donut}
                style={{ ['--covered' as string]: meterOn ? `${covered}%` : '0%' }}
                role="img"
                aria-label={`${covered} percent of projects have a drawing`}
              >
                <div className={styles.donutHole}>
                  <div>
                    <div className={styles.donutValue}>{isLoading ? '—' : `${covered}%`}</div>
                    <div className={styles.donutLabel}>with drawings</div>
                  </div>
                </div>
              </div>
              <dl className={styles.legend}>
                <div>
                  <dt>
                    <span className={styles.swatch} aria-hidden />
                    With drawings
                  </dt>
                  <dd>
                    <strong>{isLoading ? '—' : withDrawings}</strong>
                  </dd>
                </div>
                <div>
                  <dt>
                    <span className={`${styles.swatch} ${styles.swatchMuted}`} aria-hidden />
                    Need a drawing
                  </dt>
                  <dd>
                    <strong>{isLoading ? '—' : Math.max(0, projectCount - withDrawings)}</strong>
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section className={`${styles.chartCard} ${styles.chartCardGrow}`} aria-labelledby="pid-chart">
            <div className={styles.chartHead}>
              <h2 id="pid-chart" className={styles.panelTitle}>
                P&amp;IDs by project
              </h2>
            </div>
            {isLoading ? (
              <p className={styles.empty}>Loading projects…</p>
            ) : busiest.length === 0 ? (
              <p className={styles.empty}>Counts appear after the first project is created.</p>
            ) : (
              <div className={styles.bars}>
                {busiest.map(({ project, row }) => (
                  <Link key={project.id} className={styles.barRow} to={`/project/new-view/${project.id}`}>
                    <span className={styles.barName}>{row.name}</span>
                    <span className={styles.barCount}>{row.pidCount}</span>
                    <span className={styles.barTrack}>
                      <span
                        className={styles.barFill}
                        style={{ width: meterOn ? `${Math.round((row.pidCount / busiestMax) * 100)}%` : '0%' }}
                      />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className={styles.side} aria-labelledby="needs-drawing">
            <div className={styles.sideHead}>
              <h2 id="needs-drawing" className={styles.panelTitle}>
                Needs a drawing
              </h2>
              <p className={styles.sideCount}>{isLoading ? '—' : waitingAll.length}</p>
            </div>
            {isLoading ? (
              <p className={styles.empty}>Checking projects…</p>
            ) : waiting.length === 0 ? (
              <p className={styles.empty}>
                {projectCount === 0
                  ? 'New projects will show up here until a P&ID is uploaded.'
                  : 'Every listed project has at least one drawing.'}
              </p>
            ) : (
              <div className={styles.queue}>
                {waiting.map(({ project, row }) => (
                  <Link key={project.id} className={styles.queueItem} to={`/project/new-view/${project.id}`}>
                    <span className={styles.queueName}>{row.name}</span>
                    <span className={styles.queueAction}>Open</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </main>
  )
}
