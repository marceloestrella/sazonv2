import styles from './SafeArea.module.css'

export function SafeAreaTop() {
  return <div className={styles.top} aria-hidden="true" />
}

export function SafeAreaBottom() {
  return <div className={styles.bottom} aria-hidden="true" />
}
