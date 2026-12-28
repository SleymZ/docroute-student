import Link from "next/link";

import { AuthNavigation } from "./AuthNavigation";
import { LogoMark, LogoWord } from "./Logo";
import styles from "./Header.module.css";

export function Header() {
  return (
    <header className={styles.header} data-print-hide="">
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="DocRoute — home">
          <LogoMark size={38} className={styles.brandMark} />
          <LogoWord className={styles.brandName} />
          <span className={styles.beta}>Beta</span>
        </Link>
        <AuthNavigation />
      </div>
    </header>
  );
}
