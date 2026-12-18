import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import campus from '../assets/nac.jpg'
import campusSeal from '../assets/nac1.jpg'
import { PublicHeader } from '../components/PublicHeader'
import { useAuth } from '../context/AuthContext'
import styles from './gate.module.css'

const slides = [
  { src: campus, label: 'New Academic Complex' },
  { src: campusSeal, label: 'IIT Madras' },
]

const notes = [
  'Indian Institute of Technology Madras',
  'Department of Chemical Engineering',
  'ISAFE DEPICT research workspace',
  'Sign in to open projects and P&ID drawings',
  'Component summary, tag verification, and venting checks',
  'Keep each drawing beside its component table',
]

const stages = [
  {
    id: 'projects',
    icon: 'folder_open',
    title: 'Projects',
    hint: 'Plant or study records',
    text: 'Each project holds the site, the drawings, and the checks for one study. Open it from the dashboard after you sign in.',
    signedOut: { to: '/register', label: 'Register to start' },
    signedIn: { to: '/projects', label: 'Open projects' },
  },
  {
    id: 'drawings',
    icon: 'schema',
    title: 'Drawings',
    hint: 'P&ID workspace',
    text: 'Upload a P&ID and keep the drawing beside the component table. The latest project is the first thing on the dashboard.',
    signedOut: { to: '/login', label: 'Sign in' },
    signedIn: { to: '/dashboard', label: 'Go to dashboard' },
  },
  {
    id: 'checks',
    icon: 'fact_check',
    title: 'Checks',
    hint: 'Component, tag, venting',
    text: 'From a project, run component summary, tag verification, and venting compliance against the uploaded drawings.',
    signedOut: { to: '/login', label: 'Sign in to review' },
    signedIn: { to: '/dashboard', label: 'Continue work' },
  },
] as const

export function Landing() {
  const { user } = useAuth()
  const [activeId, setActiveId] = useState<(typeof stages)[number]['id']>('projects')
  const [slide, setSlide] = useState(0)
  const active = stages.find((stage) => stage.id === activeId) ?? stages[0]
  const action = user ? active.signedIn : active.signedOut

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const id = window.setInterval(() => {
      setSlide((current) => (current + 1) % slides.length)
    }, 5000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div className={styles.home}>
      <PublicHeader />
      <div className={styles.homeBackdrop} aria-hidden>
        {slides.map((item, index) => (
          <img
            key={item.label}
            src={item.src}
            alt=""
            className={index === slide ? styles.homeSlideOn : styles.homeSlide}
          />
        ))}
        <div className={styles.homeVeil} />
      </div>

      <main className={styles.main}>
        <div className="flex w-full min-h-0 flex-1 flex-col items-center justify-center">
        <p className={styles.kicker}>Department of Chemical Engineering</p>
        <h1 className={styles.title}>ISAFE DEPICT</h1>
        <p className={styles.lead}>
          A research workspace for piping and instrumentation diagrams. Choose a step to see where it lives in the
          project.
        </p>
        <div className={styles.heroActions}>
          {user ? (
            <Link to="/dashboard" className={styles.primary}>
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className={styles.primary}>
                Sign in
              </Link>
              <Link to="/register" className={styles.secondary}>
                Register
              </Link>
            </>
          )}
          <div className={styles.carousel} role="group" aria-label="Campus photographs">
            <button
              type="button"
              className={styles.carouselBtn}
              aria-label="Previous photograph"
              onClick={() => setSlide((current) => (current - 1 + slides.length) % slides.length)}
            >
              <span className="material-symbols-outlined" aria-hidden>
                chevron_left
              </span>
            </button>
            {slides.map((item, index) => (
              <button
                key={item.label}
                type="button"
                className={index === slide ? styles.carouselDotOn : styles.carouselDot}
                aria-label={item.label}
                aria-current={index === slide ? 'true' : undefined}
                onClick={() => setSlide(index)}
              />
            ))}
            <button
              type="button"
              className={styles.carouselBtn}
              aria-label="Next photograph"
              onClick={() => setSlide((current) => (current + 1) % slides.length)}
            >
              <span className="material-symbols-outlined" aria-hidden>
                chevron_right
              </span>
            </button>
            <span className={styles.carouselLabel}>{slides[slide]?.label}</span>
          </div>
        </div>

        <div className={styles.stageRail} role="tablist" aria-label="Workspace steps">
          {stages.map((stage) => {
            const selected = stage.id === active.id
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={selected ? styles.stageActive : styles.stage}
                onClick={() => setActiveId(stage.id)}
              >
                <span className={`material-symbols-outlined ${styles.stageIcon}`} aria-hidden>
                  {stage.icon}
                </span>
                <span className={styles.stageTitle}>{stage.title}</span>
                <span className={styles.stageHint}>{stage.hint}</span>
              </button>
            )
          })}
        </div>

        <section className={styles.detail} aria-live="polite">
          <div>
            <h2 className={styles.detailTitle}>{active.title}</h2>
            <p className={styles.detailText}>{active.text}</p>
          </div>
          <Link to={action.to} className={styles.primary}>
            {action.label}
          </Link>
        </section>

        </div>
      </main>

      <div className={styles.ticker} aria-label="Important notes">
        <div className={styles.tickerTrack}>
          {[0, 1].map((copy) => (
            <p key={copy} className={styles.tickerCopy}>
              {notes.map((note) => (
                <span key={`${copy}-${note}`}>{note}</span>
              ))}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}
