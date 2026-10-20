import { CardDecor, SNOW_COVER, Stamp } from "@/components/card-ui/decor";
import ui from "@/components/card-ui/cardUi.module.css";
import styles from "./SignInCard.module.css";

/** The closed card's cover, with a Microsoft sign-in button in place of the "tap to open" hint. */
export function SignInCard({ action, message }: { action: () => Promise<void>; message: string | null }) {
  return (
    <main className={ui.page}>
      <div className={`${ui.paper} ${styles.card}`}>
        <CardDecor snow={SNOW_COVER} />
        <div className={styles.content}>
          <Stamp className={styles.stamp} />
          <h1 className={styles.title}>
            Secret
            <br />
            Santa
          </h1>
          <div className={styles.divider} aria-hidden>
            <span className={styles.dividerLine} />
            <span className={styles.dividerDiamond} />
            <span className={styles.dividerLine} />
          </div>
          <p className={styles.lead}>Sign in with your Microsoft account to open your card.</p>
          <form action={action}>
            <button type="submit" className={styles.button}>
              Sign in with Microsoft
            </button>
          </form>
          {message && (
            <p role="alert" className={styles.error}>
              {message}
            </p>
          )}
        </div>
      </div>
      <p className={ui.quietText}>NEXT Education Group · NEXT Campus</p>
    </main>
  );
}
