import { Link, useNavigate } from 'react-router-dom'
import { useProjectsList } from '../api/hooks/useProjects'
import type { Project } from '../api/types/projects'

function formatRelative(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return '—'
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000))
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return '—'
  }
}

export function Home() {
  const navigate = useNavigate()
  const { projects, isLoading, isError } = useProjectsList()
  const recentProjects: Project[] = [...(projects ?? [])]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 4)
  const projectCount = projects?.length ?? 0

  return (
    <main className="w-full min-h-[calc(100vh-64px)] pt-24 pb-0 px-6 flex flex-col">
      {/* Hero Section */}
      <section className="mb-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="font-headline text-4xl font-extrabold tracking-tight text-on-surface mb-2">Welcome</h1>
            <p className="text-on-surface-variant text-lg max-w-xl">
              {isLoading
                ? 'Loading…'
                : `You have ${projectCount} project${projectCount !== 1 ? 's' : ''}. Go to projects to manage and upload P&IDs.`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="px-6 py-2.5 rounded-lg border border-primary/20 text-primary font-semibold hover:bg-primary/5 transition-all active:scale-95"
              onClick={() => navigate('/projects')}
            >
              Create project
            </button>
            <button
              type="button"
              className="px-6 py-2.5 rounded-lg bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold hover:opacity-90 transition-all active:scale-95 shadow-lg shadow-primary/10"
              onClick={() => navigate('/projects')}
            >
              View projects
            </button>
          </div>
        </div>
      </section>

      {/* Bento Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Recent Activity Card */}
        <div className="md:col-span-7 bg-surface-container-low rounded-xl overflow-hidden shadow-2xl border border-outline-variant/5">
          <div className="p-6 pb-0">
            <h2 className="font-headline text-sm font-bold uppercase tracking-widest text-primary mb-6 flex items-center gap-2">
              <span className="material-symbols-outlined text-sm" data-icon="history">
                history
              </span>
              Recent Activity
            </h2>
          </div>
          <div className="flex flex-col">
            <div className="grid grid-cols-12 px-6 py-3 bg-surface-container-lowest/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant/60">
              <div className="col-span-7">Project Name</div>
              <div className="col-span-5 text-right">Last Updated</div>
            </div>

            {isLoading ? (
              [0, 1, 2, 3].map((idx) => {
                const isLast = idx === 3
                const icon = idx === 1 ? 'folder' : idx === 2 ? 'inventory' : 'description'
                const bg =
                  idx === 1
                    ? 'bg-tertiary/20'
                    : idx === 2
                      ? 'bg-outline-variant/20'
                      : 'bg-primary-container/20'
                return (
                  <div
                    key={idx}
                    className={`grid grid-cols-12 px-6 py-5 hover:bg-surface-container-high/40 transition-colors group cursor-pointer ${
                      !isLast ? 'border-b border-outline-variant/5' : ''
                    }`}
                  >
                    <div className="col-span-7 flex items-center gap-3">
                      <div className={`w-8 h-8 rounded ${bg} flex items-center justify-center text-primary`}>
                        <span className="material-symbols-outlined text-lg" data-icon={icon}>
                          {icon}
                        </span>
                      </div>
                      <span className="text-on-surface font-medium">Loading…</span>
                    </div>
                    <div className="col-span-5 text-right flex flex-col justify-center">
                      <span className="text-on-surface-variant text-sm">—</span>
                    </div>
                  </div>
                )
              })
            ) : isError ? (
              <div className="px-6 py-8 text-on-surface-variant text-sm">Could not load recent activity.</div>
            ) : recentProjects.length > 0 ? (
              recentProjects.map((project, idx) => {
                const isLast = idx === recentProjects.length - 1
                const icon = idx === 1 ? 'folder' : idx === 2 ? 'inventory' : 'description'
                const bg =
                  idx === 1
                    ? 'bg-tertiary/20'
                    : idx === 2
                      ? 'bg-outline-variant/20'
                      : 'bg-primary-container/20'
                return (
                  <Link
                    key={project.id}
                    to={`/project/new-view/${project.id}`}
                    className={`grid grid-cols-12 px-6 py-5 hover:bg-surface-container-high/40 transition-colors group cursor-pointer ${
                      !isLast ? 'border-b border-outline-variant/5' : ''
                    }`}
                  >
                    <div className="col-span-7 flex items-center gap-3">
                      <div className={`w-8 h-8 rounded ${bg} flex items-center justify-center text-primary`}>
                        <span className="material-symbols-outlined text-lg" data-icon={icon}>
                          {icon}
                        </span>
                      </div>
                      <span className="text-on-surface font-medium">{project.name}</span>
                    </div>
                    <div className="col-span-5 text-right flex flex-col justify-center">
                      <span className="text-on-surface-variant text-sm">{formatRelative(project.updatedAt)}</span>
                    </div>
                  </Link>
                )
              })
            ) : (
              <div className="px-6 py-10 text-on-surface-variant text-sm">No projects yet.</div>
            )}

            <div className="p-4 bg-surface-container-lowest/30 flex justify-center">
              <button
                type="button"
                className="text-xs font-bold uppercase tracking-widest text-primary hover:text-white transition-colors"
                onClick={() => navigate('/projects')}
              >
                See All Activity
              </button>
            </div>
          </div>
        </div>

        {/* About + Stats */}
        <div className="md:col-span-5 flex flex-col gap-6">
          <div className="bg-surface-container-low p-8 rounded-xl border border-outline-variant/5 shadow-2xl relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <span className="material-symbols-outlined text-9xl" data-icon="info">
                info
              </span>
            </div>
            <h2 className="font-headline text-sm font-bold uppercase tracking-widest text-primary mb-4">About ISAFE DEPICT</h2>
            <p className="text-on-surface-variant leading-relaxed text-sm">
              ISAFE DEPICT helps you manage P&amp;ID documents and projects. Create projects, upload P&amp;IDs, and open
              them in the workspace to view and analyze drawings.
            </p>
            <div className="mt-8 flex gap-4">
              <div className="flex-1 p-3 bg-surface-container rounded-lg">
                <p className="text-[10px] uppercase font-bold text-on-surface-variant/50 tracking-tighter mb-1">Status</p>
                <p className="text-xs font-bold text-tertiary flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-tertiary shadow-[0_0_6px_rgba(255,185,96,0.6)]" />
                  System Active
                </p>
              </div>
              <div className="flex-1 p-3 bg-surface-container rounded-lg">
                <p className="text-[10px] uppercase font-bold text-on-surface-variant/50 tracking-tighter mb-1">Version</p>
                <p className="text-xs font-bold text-primary">v2.4.0-Stable</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Information / Help Links */}
      <footer className="mt-auto pt-8 border-t border-outline-variant/10 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex gap-6">
          <a
            className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
            href="#"
            onClick={(e) => e.preventDefault()}
          >
            Documentation
          </a>
          <a
            className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
            href="#"
            onClick={(e) => e.preventDefault()}
          >
            Security Audit
          </a>
          <a
            className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
            href="#"
            onClick={(e) => e.preventDefault()}
          >
            Support
          </a>
        </div>
        <p className="text-[10px] font-medium text-on-surface-variant/40 uppercase tracking-[0.2em]">© 2024 Precision Engineering Systems</p>
      </footer>
    </main>
  )
}
