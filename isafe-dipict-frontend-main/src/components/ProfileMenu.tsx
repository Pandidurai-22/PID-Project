import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import styles from './ProfileMenu.module.css'

function initialsFrom(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
  return letters || 'U'
}

export function ProfileMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)

  useEffect(() => {
    if (!pinned) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setPinned(false)
        setOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinned(false)
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [pinned])

  if (!user) return null

  function close() {
    setPinned(false)
    setOpen(false)
  }

  return (
    <div
      ref={rootRef}
      className={styles.wrap}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false)
      }}
    >
      <button
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          if (pinned) {
            close()
            return
          }
          setPinned(true)
          setOpen(true)
        }}
      >
        {user.avatar ? (
          <img className={styles.avatar} src={user.avatar} alt="" />
        ) : (
          <span className={styles.avatar} aria-hidden>
            {initialsFrom(user.name)}
          </span>
        )}
        <span className={styles.triggerName}>{user.name}</span>
      </button>
      {open ? (
        <div className={styles.popup} role="dialog" aria-label="Profile">
          {user.avatar ? (
            <img className={styles.photo} src={user.avatar} alt="" />
          ) : (
            <span className={styles.photo} aria-hidden>
              {initialsFrom(user.name)}
            </span>
          )}
          <p className={styles.name}>{user.name}</p>
          <p className={styles.email}>{user.email}</p>
          <p className={styles.meta}>Department of Chemical Engineering</p>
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
        </div>
      ) : null}
    </div>
  )
}
