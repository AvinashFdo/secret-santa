"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { CardDecor, SNOW_COVER, SNOW_MESSAGE, SNOW_TREE, Stamp } from "@/components/card-ui/decor";
import ui from "@/components/card-ui/cardUi.module.css";
import { SantaTree, type Ornament } from "@/components/santa-tree";
import { GIFT_BUDGET_TEXT, NO_WISHES_TEXT, WISHES_HEADING_TEXT } from "@/lib/constants";
import { useRevealGame, type RevealFn, type RevealResult } from "./useRevealGame";
import styles from "./SecretSantaCard.module.css";

export interface SecretSantaCardProps {
  employeeName: string;
  /** The reveal recorded on a previous visit, if any. Only then does the page
   *  load with the recipient's name. */
  initialReveal: RevealResult | null;
  /** Records the pick on the server and returns the recipient. */
  onReveal: RevealFn;
  /** Rendered under the card (e.g. a sign-out button). */
  footer?: ReactNode;
}

/** Below this available width the card folds vertically (mobile layout). */
const WIDE_MIN = 720;

/**
 * Page shell. Measures the available width (the layout switches on the
 * container, not the viewport) and only then mounts the card, so the card is
 * never server-rendered: its first render already knows the layout, so a
 * restored reveal shows without a flash of the closed cover or a replayed flip.
 */
export function SecretSantaCard({ footer, ...props }: SecretSantaCardProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = pageRef.current!;
    const ro = new ResizeObserver(() => {
      const next = el.clientWidth - 28;
      setAvail((prev) =>
        prev !== null && Math.abs(prev - next) <= 2 && prev < WIDE_MIN === next < WIDE_MIN ? prev : next,
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <main ref={pageRef} className={ui.page}>
      {avail !== null && (
        <>
          <Card {...props} avail={avail} />
          {footer}
        </>
      )}
    </main>
  );
}

function Card({ employeeName, initialReveal, onReveal, avail }: Omit<SecretSantaCardProps, "footer"> & { avail: number }) {
  const { state, phase, open, pick } = useRevealGame(initialReveal, onReveal);
  const { opened, hasRevealed, pickedIndex, recipientName, recipientWishes } = state;
  const wide = avail >= WIDE_MIN;
  const pw = wide ? Math.min(470, Math.floor(avail / 2)) : Math.min(440, avail);
  const baseHeight = wide ? 640 : 610;

  // Once revealed, long wishes can need more room than the designed page
  // height (mostly on phones). Grow both pages to fit instead of clipping or
  // scrolling. Never shrinks below the design height.
  const revealed = phase === "revealed";
  const contentRef = useRef<HTMLDivElement>(null);
  const [fitHeight, setFitHeight] = useState(0);
  useLayoutEffect(() => {
    const el = contentRef.current;
    const face = el?.parentElement;
    if (!revealed || !el || !face) return;
    const measure = () => {
      const cs = getComputedStyle(face);
      // scrollHeight is the full content height (children don't shrink); the
      // content box sits in -4px margins, and 2px is a rounding buffer.
      const need = Math.ceil(el.scrollHeight - 8 + 2 + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
      setFitHeight((prev) => (Math.abs(prev - need) > 1 ? need : prev));
    };
    // Re-measure when sizes change (web fonts, wrapping); watch the children
    // too, as the content box itself is capped at the page height.
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of el.children) ro.observe(child);
    // The result slides in 10px, which briefly inflates scrollHeight.
    el.addEventListener("animationend", measure);
    return () => {
      ro.disconnect();
      el.removeEventListener("animationend", measure);
    };
  }, [revealed, wide, pw]);
  const ph = revealed ? Math.max(baseHeight, fitHeight) : baseHeight;

  // Keyboard users who open the card land on the first ornament button.
  const treePanelRef = useRef<HTMLDivElement>(null);
  const openedByKeyboard = useRef(false);
  useEffect(() => {
    if (opened && openedByKeyboard.current) {
      openedByKeyboard.current = false;
      treePanelRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    }
  }, [opened]);

  const onCoverKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openedByKeyboard.current = true;
      open();
    }
  };

  return (
    <div
      className={styles.stage}
      data-layout={wide ? "wide" : "narrow"}
      data-opened={opened}
      data-revealed={phase === "revealed"}
      style={{ "--pw": `${pw}px`, "--ph": `${ph}px` } as CSSProperties}
    >
      <div className={styles.book}>
        <div ref={treePanelRef} className={`${ui.paper} ${styles.treePanel}`}>
          <CardDecor snow={SNOW_TREE} />
          <div className={`${styles.spine} ${styles.spineStart}`} />
          <div className={styles.treeViewport}>
            <div className={styles.treeGlow} />
            <div className={styles.treeGround} />
            <SantaTree
              style={{ position: "absolute", inset: 0 }}
              interactive={opened && !hasRevealed}
              crackedIndex={pickedIndex}
              onOrnamentClick={(o: Ornament) => pick(o.index)}
            />
          </div>
        </div>

        <div className={styles.flap}>
          <div
            role="button"
            tabIndex={opened ? -1 : 0}
            aria-label="Open your card"
            aria-hidden={opened || undefined}
            onClick={open}
            onKeyDown={onCoverKey}
            className={`${ui.paper} ${styles.face} ${styles.cover}`}
          >
            <CardDecor snow={SNOW_COVER} />
            <div className={styles.coverContent}>
              <Stamp className={styles.coverStamp} />
              <div className={styles.coverTitle}>
                Secret
                <br />
                Santa
              </div>
              <div className={styles.divider}>
                <span className={styles.dividerLine} />
                <span className={styles.dividerDiamond} />
                <span className={styles.dividerLine} />
              </div>
              <div className={styles.cardFor}>A card for {employeeName}</div>
              <span className={styles.hint}>Tap the card to open</span>
            </div>
            <div className={styles.coverShade} />
          </div>

          <div className={`${ui.paper} ${styles.face} ${styles.message}`}>
            <CardDecor snow={SNOW_MESSAGE} />
            <div className={`${styles.spine} ${styles.spineEnd}`} />
            <div ref={contentRef} className={styles.messageContent}>
              <Stamp className={styles.messageStamp} />
              <h1 className={styles.heading}>
                <span className={styles.headingLead}>Pick an ornament to find your</span>
                <span className={styles.headingTitle}>Secret Santa</span>
              </h1>
              {/* Pick instructions; dropped once the result shows, to make room for wishes. */}
              {phase !== "revealed" && (
                <p className={styles.blurb}>
                  Every ornament looks the same from here. Only your click reveals who&apos;s waiting.
                </p>
              )}
              <div className={styles.choosingAs}>
                Choosing as <span className={styles.choosingName}>{employeeName}</span>
              </div>
              <div className={styles.resultArea} aria-live="polite">
                {pickedIndex === null && (
                  <p className={styles.helper}>
                    {wide
                      ? "Tap any ornament on the tree. Go with your gut. You only get one pick."
                      : "Tap any ornament on the tree below. Go with your gut. You only get one pick."}
                  </p>
                )}
                {phase === "revealed" && (
                  <div className={styles.result}>
                    <div className={styles.lockedStamp}>
                      <span>Locked in</span>
                    </div>
                    <div className={styles.resultLabel}>You are giving a gift to</div>
                    <div className={styles.recipient}>{recipientName}</div>
                    {/* Plain text only: React escapes these, never HTML or links. */}
                    <div className={styles.wishes}>
                      {recipientWishes.length > 0 ? (
                        <>
                          <div className={styles.wishesHeading}>{WISHES_HEADING_TEXT}</div>
                          <ul className={styles.wishList}>
                            {recipientWishes.map((wish, i) => (
                              <li key={i}>{wish}</li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <p className={styles.noWishes}>{NO_WISHES_TEXT}</p>
                      )}
                    </div>
                    <div className={styles.finePrint}>This result can&apos;t be changed. No re-picking.</div>
                    <div className={`${styles.finePrint} ${styles.budget}`}>{GIFT_BUDGET_TEXT}</div>
                  </div>
                )}
                {phase === "error" && (
                  <p className={styles.helper}>
                    We couldn&apos;t save your pick. Refresh the page to try again.
                  </p>
                )}
              </div>
            </div>
            <div className={styles.messageShade} />
          </div>
        </div>
      </div>
    </div>
  );
}
