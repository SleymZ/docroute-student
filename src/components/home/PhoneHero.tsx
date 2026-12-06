import styles from "./PhoneHero.module.css";

// The map is three static masks (public/map, scripts/phone-map-masks.mjs)
// coloured with CSS, so it follows the theme and adds nothing to the HTML.
// The overlay uses the same crop of the 1100×600 home map; cities projected
// with mapProjection: Bratislava 567,343; Prague 526,298.
export function MapArt() {
  return (
    <span className={styles.map}>
      <span className={styles.layerEurope} />
      <span className={styles.layerListed} />
      <span className={styles.layerRoute} />
      <svg className={styles.overlay} viewBox="130 60 640 520" aria-hidden="true">
        <path className={styles.arc} d="M150 600 C 260 470, 420 380, 567 343" />
        <circle className={styles.pulse} cx="567" cy="343" r="10" />
        <circle className={styles.city} cx="567" cy="343" r="7" />
        <circle className={styles.city} cx="526" cy="298" r="6" />
        <text className={styles.label} x="582" y="368">Bratislava</text>
        <text className={styles.label} x="478" y="284">Prague</text>
      </svg>
    </span>
  );
}
