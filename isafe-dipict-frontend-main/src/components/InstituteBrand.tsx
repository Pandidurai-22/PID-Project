import { Link } from 'react-router-dom'
import instituteLogo from '../assets/logo_w_name.png'
import styles from './InstituteBrand.module.css'

type InstituteBrandProps = {
  to: string
}

export function InstituteBrand({ to }: InstituteBrandProps) {
  return (
    <Link to={to} className={styles.brand}>
      <img src={instituteLogo} alt="" className={styles.logo} />
      <span className={styles.text}>
        <span className={styles.name}>ISAFE DEPICT</span>
        <span className={styles.sub}>IIT Madras · Chemical Engineering</span>
      </span>
    </Link>
  )
}
