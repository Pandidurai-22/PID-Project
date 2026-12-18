import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import campus from '../assets/nac.jpg'
import { PublicHeader } from '../components/PublicHeader'
import { useAuth } from '../context/AuthContext'
import styles from './gate.module.css'

export function Register() {
  const { user, ready, register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!ready) return <div className={styles.page} />
  if (user) return <Navigate to="/dashboard" replace />

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    const message = register(name, email, password)
    if (message) {
      setError(message)
      return
    }
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className={styles.page}>
      <PublicHeader />
      <div className={styles.split}>
        <main className={styles.splitMain}>
        <section className={styles.card}>
          <p className={styles.kicker}>ISAFE DEPICT</p>
          <h1 className={styles.cardTitle}>Register</h1>
          <p className={styles.lead}>Create an account for the research workspace.</p>
          <form className={styles.form} onSubmit={onSubmit}>
            <label className={styles.field}>
              Name
              <input
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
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
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className={styles.field}>
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
            {error ? (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            ) : null}
            <button type="submit" className={`${styles.primary} ${styles.submit}`}>
              Create account
            </button>
          </form>
          <p className={styles.switch}>
            Already registered? <Link to="/login">Sign in</Link>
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
