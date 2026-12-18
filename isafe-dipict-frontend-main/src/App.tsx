import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { RequireAuth } from './components/RequireAuth'
import { AuthProvider } from './context/AuthContext'
import { WorkspacePanelProvider } from './context/WorkspacePanelContext'
import { Home } from './pages/Home'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Projects } from './pages/Projects'
import { ProjectPidList } from './pages/ProjectPidList'
import { ProjectAnalysis } from './pages/ProjectAnalysis'
import { PidWorkspace } from './pages/PidWorkspace'
import { ProjectNewViewLayout } from './pages/ProjectNewViewLayout'
import { ProjectNewViewOverview } from './pages/ProjectNewViewOverview'
import { Register } from './pages/Register'

function AuthenticatedApp() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <WorkspacePanelProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route element={<RequireAuth />}>
              <Route element={<AuthenticatedApp />}>
                <Route path="/dashboard" element={<Home />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/projects/:projectId/pid" element={<ProjectPidList />} />
                <Route path="/projects/:projectId/analysis" element={<ProjectAnalysis />} />
                <Route path="/projects/:projectId/pid/:pidId" element={<PidWorkspace />} />
                <Route path="/project/new-view/:projectId" element={<ProjectNewViewLayout />}>
                  <Route index element={<ProjectNewViewOverview />} />
                  <Route path="pid/:pidId" element={<PidWorkspace />} />
                  <Route path="analysis" element={<ProjectAnalysis />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </WorkspacePanelProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}
