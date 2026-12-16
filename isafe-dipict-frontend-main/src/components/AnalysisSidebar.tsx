import { CollapsiblePanel } from './CollapsiblePanel'
import { RunSelectorTabs, type RunItem } from './RunSelectorTabs'
import styles from './AnalysisSidebar.module.css'

const STAR_ICON = '★'

type AnalysisSidebarProps = {
  pidOptions: { value: string; label: string }[]
  selectedPidId: string | null
  onSelectPid: (id: string) => void
  componentRuns: RunItem[]
  tagRuns: RunItem[]
  ventingRuns: RunItem[]
  selectedComponentRunId: string | null
  selectedTagRunId: string | null
  selectedVentingRunId: string | null
  onSelectComponentRun: (id: string) => void
  onSelectTagRun: (id: string) => void
  onSelectVentingRun: (id: string) => void
  onNewComponentRun?: () => void
  onNewTagRun?: () => void
  onNewVentingRun?: () => void
  onRenameComponentRun?: (runId: string) => void
  onDeleteComponentRun?: (runId: string) => void
  onHideComponentRun?: (runId: string) => void
  onRenameTagRun?: (runId: string) => void
  onDeleteTagRun?: (runId: string) => void
  onHideTagRun?: (runId: string) => void
  onRenameVentingRun?: (runId: string) => void
  onDeleteVentingRun?: (runId: string) => void
  onHideVentingRun?: (runId: string) => void
  className?: string
}

export function AnalysisSidebar({
  pidOptions,
  selectedPidId,
  onSelectPid,
  componentRuns,
  tagRuns,
  ventingRuns,
  selectedComponentRunId,
  selectedTagRunId,
  selectedVentingRunId,
  onSelectComponentRun,
  onSelectTagRun,
  onSelectVentingRun,
  onNewComponentRun,
  onNewTagRun,
  onNewVentingRun,
  onRenameComponentRun,
  onDeleteComponentRun,
  onHideComponentRun,
  onRenameTagRun,
  onDeleteTagRun,
  onHideTagRun,
  onRenameVentingRun,
  onDeleteVentingRun,
  onHideVentingRun,
  className,
}: AnalysisSidebarProps) {
  return (
    <aside className={`${styles.sidebar} ${className ?? ''}`.trim()}>
      <div className={styles.pidSection}>
        <label className={styles.label}>P&ID Name</label>
        <select
          className={styles.select}
          value={selectedPidId ?? ''}
          onChange={(e) => onSelectPid(e.target.value)}
          aria-label="Select P&ID"
        >
          <option value="">P&ID Name</option>
          {pidOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.panels}>
        <CollapsiblePanel
          title="Component Summary"
          icon={STAR_ICON}
          defaultOpen
        >
          <RunSelectorTabs
            runs={componentRuns}
            selectedRunId={selectedComponentRunId}
            onSelectRun={onSelectComponentRun}
            onNewRun={onNewComponentRun}
            onRenameRun={onRenameComponentRun}
            onDeleteRun={onDeleteComponentRun}
            onHideRun={onHideComponentRun}
            ariaLabel="Component Summary runs"
          />
        </CollapsiblePanel>
        <CollapsiblePanel
          title="Tag Verification Analysis"
          icon={STAR_ICON}
        >
          <RunSelectorTabs
            runs={tagRuns}
            selectedRunId={selectedTagRunId}
            onSelectRun={onSelectTagRun}
            onNewRun={onNewTagRun}
            onRenameRun={onRenameTagRun}
            onDeleteRun={onDeleteTagRun}
            onHideRun={onHideTagRun}
            ariaLabel="Tag Verification runs"
          />
        </CollapsiblePanel>
        <CollapsiblePanel
          title="Venting Compliance Analysis"
          icon={STAR_ICON}
        >
          <RunSelectorTabs
            runs={ventingRuns}
            selectedRunId={selectedVentingRunId}
            onSelectRun={onSelectVentingRun}
            onNewRun={onNewVentingRun}
            onRenameRun={onRenameVentingRun}
            onDeleteRun={onDeleteVentingRun}
            onHideRun={onHideVentingRun}
            ariaLabel="Venting Compliance runs"
          />
        </CollapsiblePanel>
      </div>
    </aside>
  )
}
