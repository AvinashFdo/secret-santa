import type { ReactNode } from "react";
import Link from "next/link";
import { CardDecor, SNOW_MESSAGE, Stamp } from "@/components/card-ui/decor";
import ui from "@/components/card-ui/cardUi.module.css";
import type { AdminOverview, Pair, PendingPerson } from "@/lib/admin";
import { CopyEmailsButton } from "./CopyEmailsButton";
import { LocalTime } from "./LocalTime";
import styles from "./AdminView.module.css";

interface AdminViewProps {
  data: AdminOverview;
  adminEmail: string;
  showPairs: boolean;
  /** Rendered under the panel (e.g. a sign-out button). */
  footer?: ReactNode;
}

/** Read-only overview of who has opened their card. No actions change data. */
export function AdminView({ data, adminEmail, showPairs, footer }: AdminViewProps) {
  const { opened, total, byDomain, pending, openedList } = data;

  return (
    <main className={ui.page}>
      <div className={`${ui.paper} ${styles.panel}`}>
        <CardDecor snow={SNOW_MESSAGE} />
        <div className={styles.content}>
          <header className={styles.header}>
            <Stamp />
            <h1 className={styles.title}>Secret Santa admin</h1>
            <p className={styles.signedIn}>
              Signed in as <strong>{adminEmail}</strong> · read-only
            </p>
          </header>

          <section className={styles.summary} aria-label="Progress">
            <p className={styles.bigCount}>
              {opened} of {total} opened
            </p>
            <Progress opened={opened} total={total} label="Overall" />
            <ul className={styles.domains}>
              {byDomain.map((d) => (
                <li key={d.domain}>
                  <span className={styles.domainName}>{d.domain}</span>
                  <span className={styles.domainCount}>
                    {d.opened} of {d.total} opened
                  </span>
                  <Progress opened={d.opened} total={d.total} label={d.domain} small />
                </li>
              ))}
            </ul>
          </section>

          <div className={styles.actions}>
            <CopyEmailsButton className={styles.button} emails={pending.map((p) => p.email)} />
            <a className={styles.button} href="/admin/export" download>
              Download all (CSV)
            </a>
            <a className={styles.button} href="/admin/export?view=unrevealed" download>
              Download pending only (CSV)
            </a>
            <Link
              className={`${styles.button} ${styles.toggle}`}
              href={showPairs ? "/admin" : "/admin?pairs=1"}
              prefetch={false}
              data-on={showPairs}
            >
              Show pairs: <span className={styles.toggleState}>{showPairs ? "On" : "Off"}</span>
            </Link>
          </div>

          <section className={styles.listSection}>
            <h2 className={styles.listTitle}>
              Pending <span className={styles.listCount}>{pending.length}</span>
            </h2>
            {pending.length === 0 ? (
              <p className={styles.empty}>Everyone has opened their card.</p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Domain</th>
                    {showPairs && <th>Giver → Receiver</th>}
                  </tr>
                </thead>
                <tbody>
                  {pending.map((p) => (
                    <tr key={p.email}>
                      <PersonCells person={p} />
                      {showPairs && <PairCell giver={p.name} pair={p.pair} />}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className={styles.listSection}>
            <h2 className={styles.listTitle}>
              Opened <span className={styles.listCount}>{openedList.length}</span>
            </h2>
            {openedList.length === 0 ? (
              <p className={styles.empty}>Nobody has opened their card yet.</p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Domain</th>
                    <th>Opened</th>
                    {showPairs && <th>Giver → Receiver</th>}
                  </tr>
                </thead>
                <tbody>
                  {openedList.map((p) => (
                    <tr key={p.email}>
                      <PersonCells person={p} />
                      <td className={styles.nowrap}>
                        <LocalTime iso={p.revealedAt} />
                      </td>
                      {showPairs && <PairCell giver={p.name} pair={p.pair} />}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
      {footer}
    </main>
  );
}

function PersonCells({ person }: { person: PendingPerson }) {
  return (
    <>
      <td className={styles.name}>{person.name}</td>
      <td>{person.email}</td>
      <td className={styles.muted}>{person.domain}</td>
    </>
  );
}

function PairCell({ giver, pair }: { giver: string; pair?: Pair }) {
  if (!pair) return <td className={styles.muted}>-</td>;
  return (
    <td>
      {giver} → <span className={styles.name}>{pair.recipientName}</span>
      <span className={styles.subEmail}>{pair.recipientEmail}</span>
    </td>
  );
}

function Progress({ opened, total, label, small }: { opened: number; total: number; label: string; small?: boolean }) {
  const pct = total === 0 ? 0 : Math.round((opened / total) * 100);
  return (
    <div
      className={`${styles.bar} ${small ? styles.barSmall : ""}`}
      role="progressbar"
      aria-label={`${label}: ${opened} of ${total} opened`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={opened}
    >
      <div className={styles.barFill} style={{ width: `${pct}%` }} />
    </div>
  );
}
