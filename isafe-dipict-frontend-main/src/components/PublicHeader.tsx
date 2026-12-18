import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { InstituteBrand } from './InstituteBrand'
import { ProfileMenu } from './ProfileMenu'
import styles from '../pages/gate.module.css'

export function PublicHeader() {
  const { user } = useAuth()

  return (
    <header className={styles.header}>
      <div className={styles.tricolor} aria-hidden>
        <span className={styles.saffron} />
        <span className={styles.band} />
        <span className={styles.green} />
      </div>
      <div className={styles.bar}>
        <InstituteBrand to="/" />
        <div className={styles.headerActions}>
          {user ? (
            <>
              <Link to="/dashboard" className={styles.textLink}>
                Dashboard
              </Link>
              <ProfileMenu />
            </>
          ) : (
            <>
              <Link to="/login" className={styles.textLink}>
                Sign in
              </Link>
              <Link to="/register" className={styles.primary}>
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
