import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import campus from '../assets/nac.jpg'
import { PublicHeader } from '../components/PublicHeader'
import { useAuth } from '../context/AuthContext'
import styles from './gate.module.css'

export function Login() {
  const { user, ready, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!ready) return <div className={styles.page} />
  if (user) return <Navigate to="/dashboard" replace />

  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
  const destination = fromPath && fromPath !== '/login' && fromPath !== '/register' ? fromPath : '/dashboard'

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const message = login(email, password)
    if (message) {
      setError(message)
      return
    }
    navigate(destination, { replace: true })
  }

  return (
    <div className={styles.page}>
      <PublicHeader />
      <div className={styles.split}>
        <main className={styles.splitMain}>
        <section className={styles.card}>
          <p className={styles.kicker}>ISAFE DEPICT</p>
          <h1 className={styles.cardTitle}>Sign in</h1>
          <p className={styles.lead}>Use your registered email to open the workspace.</p>
          <form className={styles.form} onSubmit={onSubmit}>
            <label className={styles.field}>
              Email
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className={styles.field}>
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error ? (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            ) : null}
            <button type="submit" className={`${styles.primary} ${styles.submit}`}>
              Sign in
            </button>
          </form>
          <p className={styles.switch}>
            No account yet? <Link to="/register">Register</Link>
          </p>
        </section>
        </main>
        <aside className={styles.photo}>
          <img src={campus} alt="New Academic Complex, IIT Madras" />
          <div className={styles.photoCaption}>
            <strong>Indian Institute of Technology Madras</strong>
            <span>Department of Chemical Engineering</span>
          </div>
        </aside>
      </div>
    </div>
  )
}
