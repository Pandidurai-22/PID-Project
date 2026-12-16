import type { ReactNode } from 'react'
import styles from './DataTable.module.css'

type Column = { key: string; label: string }
/** Values must be renderable as table cells; extra metadata keys (e.g. tags[]) are allowed on rows. */
type Row = Record<string, string | number | string[] | null>

type DataTableProps<T extends Row> = {
  columns: Column[]
  rows: T[]
  emptyMessage?: string
  emptyAction?: ReactNode
  renderCell?: (row: T, key: string) => ReactNode | undefined
}

export function DataTable<T extends Row>({
  columns,
  rows,
  emptyMessage = 'No data',
  emptyAction,
  renderCell,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyText}>{emptyMessage}</p>
        {emptyAction}
      </div>
    )
  }

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead className={styles.thead}>
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={styles.th} scope="col">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
        {rows.map((row, i) => (
          <tr key={i} className={styles.tr}>
            {columns.map((col) => {
              const custom = renderCell?.(row, col.key)
              return (
                <td key={col.key} className={styles.td}>
                  {custom !== undefined ? custom : String((row as Record<string, unknown>)[col.key] ?? '')}
                </td>
              )
            })}
          </tr>
        ))}
        </tbody>
      </table>
    </div>
  )
}
