import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { InstituteBrand } from './InstituteBrand'
import styles from '../pages/gate.module.css'

export function PublicHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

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
              <Link to="/dashboard" className={styles.primary}>
                Dashboard
              </Link>
              <button
                type="button"
                className={styles.signOut}
                onClick={() => {
                  logout()
                  navigate('/')
                }}
              >
                Sign out
              </button>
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
