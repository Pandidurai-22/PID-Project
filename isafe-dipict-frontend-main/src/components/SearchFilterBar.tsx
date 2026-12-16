import styles from './SearchFilterBar.module.css'

type SearchFilterBarProps = {
  searchValue: string
  onSearchChange: (v: string) => void
  placeholder?: string
}

export function SearchFilterBar({
  searchValue,
  onSearchChange,
  placeholder = 'Search',
}: SearchFilterBarProps) {
  return (
    <div className={styles.bar}>
      <span className={styles.icon} aria-hidden>
        search
      </span>
      <input
        type="search"
        className={styles.input}
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </div>
  )
}
