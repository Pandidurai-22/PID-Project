import { Outlet, useLocation, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useWorkspacePanel } from '../context/WorkspacePanelContext'
import { ProjectNewViewSidebar } from '../components/ProjectNewViewSidebar'

function isPidModePath(pathname: string) {
  return /^\/project\/new-view\/[^/]+\/pid\/[^/]+$/.test(pathname)
}

export function ProjectNewViewLayout() {
  const location = useLocation()
  const panel = useWorkspacePanel()
  const { projectId } = useParams<{ projectId: string }>()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const pidMode = isPidModePath(location.pathname)

  useEffect(() => {
    if (!panel) return
    // New-view uses a custom hierarchical sidebar; hide the internal PidWorkspace sidebar.
    panel.setShowSidebar(!pidMode)
    return () => {
      panel.setShowSidebar(true)
    }
  }, [panel, pidMode])

  return (
    <div
      className="relative h-screen overflow-hidden bg-[#f4f2ee] text-[#1c1412]"
      style={{ ['--content-gutter' as any]: '0px' }}
    >
      <ProjectNewViewSidebar
        projectId={projectId}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((v) => !v)}
      />

      {/* Keep PidWorkspace "canvas" mode stable; allow scrolling for analysis/overview. */}
      <div
        className={`${sidebarCollapsed ? 'ml-[72px]' : 'ml-64'} mt-16 h-[calc(100vh-64px)] ${
          pidMode ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        <Outlet />
      </div>
    </div>
  )
}

