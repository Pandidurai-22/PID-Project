import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PublicHeader } from '../components/PublicHeader'
import { useAuth } from '../context/AuthContext'
import styles from './Landing.module.css'

const components = [
  {
    tag: 'V-101',
    type: 'Gate valve',
    klass: 'Valves and actuators',
    detail: 'Manual isolation valve on the process line.',
  },
  {
    tag: 'P-101',
    type: 'Centrifugal pump',
    klass: 'Process equipment',
    detail: 'Pump used to transfer process fluid.',
  },
  {
    tag: 'FT-201',
    type: 'Flow meter',
    klass: 'Instrumentation',
    detail: 'Instrument used to measure flow rate.',
  },
  {
    tag: 'RV-101',
    type: 'Relief valve',
    klass: 'Safety and relief',
    detail: 'Device used to release excess pressure.',
  },
  {
    tag: 'HX-101',
    type: 'Heat exchanger',
    klass: 'Process equipment',
    detail: 'Exchanger used to transfer heat between fluids.',
  },
  {
    tag: 'C-101',
    type: 'Column',
    klass: 'Process equipment',
    detail: 'Column used for separation duty.',
  },
]

const checks = [
  {
    title: 'Tag verification',
    text: 'Compare identified tags with the drawing before the sheet is accepted.',
  },
  {
    title: 'Venting compliance',
    text: 'Review venting against the same drawing and keep the result with the project.',
  },
]

const capabilities = [
  {
    n: '01',
    title: 'Read the drawing',
    text: 'Extract components and tags from the P&ID and hold them with the project.',
  },
  {
    n: '02',
    title: 'Review beside the sheet',
    text: 'Keep the component table next to the drawing so an engineer can correct misses.',
  },
  {
    n: '03',
    title: 'Record the checks',
    text: 'Run tag verification and venting compliance on the same drawing record.',
  },
]

export function Landing() {
  const { user } = useAuth()
  const [panel, setPanel] = useState<'components' | 'checks'>('components')
  const [selectedTag, setSelectedTag] = useState(components[0].tag)
  const [held, setHeld] = useState(false)
  const selected = components.find((item) => item.tag === selectedTag) ?? components[0]

  useEffect(() => {
    if (held || panel !== 'components') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      setSelectedTag((current) => {
        const index = components.findIndex((item) => item.tag === current)
        return components[(index + 1) % components.length].tag
      })
    }, 2800)
    return () => window.clearInterval(id)
  }, [held, panel])

  return (
    <div className={styles.home}>
      <PublicHeader />
      <main>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.kicker}>Research product for industrial P&ID review</p>
              <h1 className={styles.title}>ISAFE DEPICT</h1>
              <p className={styles.lead}>
                Developed at IIT Madras for process and instrumentation engineers. The drawing, the extracted
                components, and the tag and venting checks stay in one project.
              </p>
            </div>
            {/* <div className={styles.actions}>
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
                    Create account
                  </Link>
                </>
              )}
            </div> */}
          </div>
        </section>

        <section className={styles.stage} aria-label="Demonstration workspace">
          <div className={styles.stageBar}>
            <span>ISAFE DEPICT workspace</span>
            <span>Demonstration sheet</span>
          </div>
          <div className={styles.stageBody}>
            <figure className={styles.sheet}>
              <img src="/data/P-ID_1.jpg" alt="Demonstration piping and instrumentation diagram" />
              <figcaption>
                {selected.tag} · {selected.type}
              </figcaption>
            </figure>
            <div className={styles.panel}>
              <div className={styles.tabs} role="tablist" aria-label="Workspace panels">
                <button
                  type="button"
                  role="tab"
                  aria-selected={panel === 'components'}
                  className={panel === 'components' ? styles.tabOn : styles.tab}
                  onClick={() => setPanel('components')}
                >
                  Components
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={panel === 'checks'}
                  className={panel === 'checks' ? styles.tabOn : styles.tab}
                  onClick={() => setPanel('checks')}
                >
                  Checks
                </button>
              </div>

              {panel === 'components' ? (
                <>
                  <ul className={styles.compList}>
                    {components.map((item) => {
                      const active = item.tag === selected.tag
                      return (
                        <li key={item.tag}>
                          <button
                            type="button"
                            className={active ? styles.compOn : styles.comp}
                            onClick={() => {
                              setHeld(true)
                              setSelectedTag(item.tag)
                            }}
                          >
                            <span className={styles.compTag}>{item.tag}</span>
                            <span className={styles.compType}>{item.type}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <div className={styles.detail}>
                    <p className={styles.detailKicker}>{selected.klass}</p>
                    <h2 className={styles.detailTitle}>
                      {selected.tag} · {selected.type}
                    </h2>
                    <p className={styles.detailText}>{selected.detail}</p>
                  </div>
                </>
              ) : (
                <div className={styles.checkList}>
                  {checks.map((check) => (
                    <article key={check.title} className={styles.check}>
                      <h2>{check.title}</h2>
                      <p>{check.text}</p>
                      <span>Available in the project</span>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className={styles.capabilities} aria-labelledby="capability-title">
          <h2 id="capability-title" className={styles.sectionTitle}>
            What the research product does
          </h2>
          <div className={styles.capabilityGrid}>
            {capabilities.map((item) => (
              <article key={item.n} className={styles.capability}>
                <span>{item.n}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div>
          <strong>Indian Institute of Technology Madras</strong>
          <span>Department of Chemical Engineering</span>
        </div>
        <p>ISAFE DEPICT · P&ID review for process and instrumentation</p>
      </footer>
    </div>
  )
}
