import { Link, useLocation } from 'react-router-dom'
import styles from './Breadcrumbs.module.css'

export function Breadcrumbs() {
  const location = useLocation()
  const segments = location.pathname.split('/').filter(Boolean)
  if (segments.length === 0) return <nav className={styles.crumb}>Home</nav>

  const items: { label: string; path: string }[] = []
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (seg === 'projects') {
      items.push({ label: 'Projects', path: '/projects' })
    } else if (seg === 'analysis' && segments[i - 1]) {
      const projectId = segments[i - 1]
      items.push({ label: `Project ${projectId}`, path: `/projects/${projectId}/pid` })
      items.push({ label: 'Component Summary', path: `/projects/${projectId}/analysis` })
    } else if (seg === 'pid' && segments[i - 1]) {
      const projectId = segments[i - 1]
      const pidId = segments[i + 1]
      const path = pidId
        ? `/projects/${projectId}/pid/${pidId}`
        : `/projects/${projectId}/pid`
      const label = pidId ? `P&ID ${pidId}` : `Project ${projectId} — P&ID`
      items.push({ label, path })
      if (pidId) i++
    }
  }

  return (
    <nav className={styles.crumb} aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      {items.map((item, i) => (
        <span key={item.path + i}>
          <span className={styles.sep}>/</span>
          {i === items.length - 1 ? (
            <span className={styles.current}>{item.label}</span>
          ) : (
            <Link to={item.path}>{item.label}</Link>
          )}
        </span>
      ))}
    </nav>
  )
}
