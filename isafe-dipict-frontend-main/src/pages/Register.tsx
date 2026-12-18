import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import campus from '../assets/nac.jpg'
import { PublicHeader } from '../components/PublicHeader'
import { useAuth } from '../context/AuthContext'
import styles from './gate.module.css'

function readProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('read'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('image'))
      image.onload = () => {
        const size = 160
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const context = canvas.getContext('2d')
        if (!context) {
          reject(new Error('canvas'))
          return
        }
        const scale = Math.max(size / image.width, size / image.height)
        const width = image.width * scale
        const height = image.height * scale
        context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export function Register() {
  const { user, ready, register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [avatar, setAvatar] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!ready) return <div className={styles.page} />
  if (user) return <Navigate to="/dashboard" replace />

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    const message = register(name, email, password, avatar)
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
              Profile photo
              <input
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) {
                    setAvatar(null)
                    return
                  }
                  void readProfilePhoto(file)
                    .then(setAvatar)
                    .catch(() => setError('Could not read that photo.'))
                }}
              />
            </label>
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
