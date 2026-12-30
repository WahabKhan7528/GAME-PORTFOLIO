import styles from './Archive.module.css'

/** The empty room as a drawing, for when the canvas behind the page does not show it: no 3D, or reduced motion */
export function EmptyRoom() {
  return (
    <svg className={styles.drawing} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path className={styles.lit} d="M176 99H1424V801H176zM176 801L0 900H1600L1424 801z" />
      <path d="M0 0L176 99M1600 0L1424 99M0 900L176 801M1600 900L1424 801M176 99H1424V801H176z" />
      <path className={styles.faint} d="M488 99V801M1112 99V801M176 450H1424M488 801L400 900M1112 801L1200 900M88 0V900M1512 0V900" />
      <path className={styles.solid} d="M795 0H805V96H795zM740 128L780 96H820L860 128z" />
      <path className={styles.sheet} d="M478 262H1122V624H478z" />
    </svg>
  )
}
