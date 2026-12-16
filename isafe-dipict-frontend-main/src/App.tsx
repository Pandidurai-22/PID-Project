import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { WorkspacePanelProvider } from './context/WorkspacePanelContext'
import { Home } from './pages/Home'
import { Projects } from './pages/Projects'
import { ProjectPidList } from './pages/ProjectPidList'
import { ProjectAnalysis } from './pages/ProjectAnalysis'
import { PidWorkspace } from './pages/PidWorkspace'
import { ProjectNewViewLayout } from './pages/ProjectNewViewLayout'
import { ProjectNewViewOverview } from './pages/ProjectNewViewOverview'

export function App() {
  return (
    <BrowserRouter>
      <WorkspacePanelProvider>
        <AppShell>
          <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId/pid" element={<ProjectPidList />} />
          <Route path="/projects/:projectId/analysis" element={<ProjectAnalysis />} />
          <Route path="/projects/:projectId/pid/:pidId" element={<PidWorkspace />} />
          <Route path="/project/new-view/:projectId" element={<ProjectNewViewLayout />}>
            <Route index element={<ProjectNewViewOverview />} />
            <Route path="pid/:pidId" element={<PidWorkspace />} />
            <Route path="analysis" element={<ProjectAnalysis />} />
          </Route>
          </Routes>
        </AppShell>
      </WorkspacePanelProvider>
    </BrowserRouter>
  )
}
