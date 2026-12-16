import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

type WorkspacePanelContextValue = {
  showLeftPanel: boolean
  showRightPanel: boolean
  showSidebar: boolean
  toggleLeftPanel: () => void
  toggleRightPanel: () => void
  toggleSidebar: () => void
  setShowLeftPanel: (show: boolean) => void
  setShowRightPanel: (show: boolean) => void
  setShowSidebar: (show: boolean) => void
  /** Shown in AppShell next to main nav (e.g. run panel title on new-view P&ID workspace). */
  shellNavSubtitle: string | null
  setShellNavSubtitle: (label: string | null) => void
}

const WorkspacePanelContext = createContext<WorkspacePanelContextValue | null>(
  null
)

export function WorkspacePanelProvider({ children }: { children: ReactNode }) {
  const [showLeftPanel, setShowLeftPanelState] = useState(true)
  const [showRightPanel, setShowRightPanelState] = useState(true)
  const [showSidebar, setShowSidebarState] = useState(true)
  const [shellNavSubtitle, setShellNavSubtitle] = useState<string | null>(null)

  const setShowLeftPanel = useCallback((show: boolean) => {
    if (!show) setShowRightPanelState(true)
    setShowLeftPanelState(show)
  }, [])

  const setShowRightPanel = useCallback((show: boolean) => {
    if (!show) setShowLeftPanelState(true)
    setShowRightPanelState(show)
  }, [])

  const toggleLeftPanel = useCallback(() => {
    setShowLeftPanelState((left) => {
      const next = !left
      if (!next) {
        setShowRightPanelState((right) => (right ? right : true))
      }
      return next
    })
  }, [])

  const toggleRightPanel = useCallback(() => {
    setShowRightPanelState((right) => {
      const next = !right
      if (!next) {
        setShowLeftPanelState((left) => (left ? left : true))
      }
      return next
    })
  }, [])

  const toggleSidebar = useCallback(() => setShowSidebarState((s) => !s), [])
  const setShowSidebar = useCallback((show: boolean) => setShowSidebarState(show), [])

  const value = useMemo(
    () => ({
      showLeftPanel,
      showRightPanel,
      showSidebar,
      toggleLeftPanel,
      toggleRightPanel,
      toggleSidebar,
      setShowLeftPanel,
      setShowRightPanel,
      setShowSidebar,
      shellNavSubtitle,
      setShellNavSubtitle,
    }),
    [
      showLeftPanel,
      showRightPanel,
      showSidebar,
      toggleLeftPanel,
      toggleRightPanel,
      toggleSidebar,
      setShowLeftPanel,
      setShowRightPanel,
      setShowSidebar,
      shellNavSubtitle,
    ]
  )
  return (
    <WorkspacePanelContext.Provider value={value}>
      {children}
    </WorkspacePanelContext.Provider>
  )
}

export function useWorkspacePanel() {
  const ctx = useContext(WorkspacePanelContext)
  if (!ctx) return null
  return ctx
}
