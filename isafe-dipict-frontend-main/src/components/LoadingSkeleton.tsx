import styles from './LoadingSkeleton.module.css'

type LoadingSkeletonProps = {
  lines?: number
}

export function LoadingSkeleton({ lines = 5 }: LoadingSkeletonProps) {
  return (
    <div className={styles.wrap}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={styles.line} />
      ))}
    </div>
  )
}
