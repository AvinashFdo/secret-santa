"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { SantaTree, type Ornament } from "@/components/santa-tree";
import { useRevealGame, type RevealFn, type RevealResult } from "./useRevealGame";
import styles from "./SecretSantaCard.module.css";

export interface SecretSantaCardProps {
  /** Personal link token; keys the reveal lock. */
  token: string;
  employeeName: string;
  /** The reveal recorded on a previous visit, if any. Only then does the page
   *  load with the recipient's name. */
  initialReveal: RevealResult | null;
  /** Records the pick on the server and returns the recipient. */
  onReveal: RevealFn;
}

/** Below this available width the card folds vertically (mobile layout). */
const WIDE_MIN = 720;

/**
 * Page shell. Measures the available width (the layout switches on the
 * container, not the viewport) and only then mounts the card, so the card is
 * never server-rendered: its first render already knows the layout, so a
 * restored reveal shows without a flash of the closed cover or a replayed flip.
 */
export function SecretSantaCard(props: SecretSantaCardProps) {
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
    <main ref={pageRef} className={styles.page}>
      {avail !== null && <Card {...props} avail={avail} />}
    </main>
  );
}

function Card({ token, employeeName, initialReveal, onReveal, avail }: SecretSantaCardProps & { avail: number }) {
  const { state, phase, open, pick } = useRevealGame(token, initialReveal, onReveal);
  const { opened, hasRevealed, pickedIndex, recipientName } = state;
  const wide = avail >= WIDE_MIN;
  const pw = wide ? Math.min(470, Math.floor(avail / 2)) : Math.min(440, avail);
  const ph = wide ? 640 : 610;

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
      style={{ "--pw": `${pw}px`, "--ph": `${ph}px` } as CSSProperties}
    >
      <div className={styles.book}>
        <div ref={treePanelRef} className={`${styles.paper} ${styles.treePanel}`}>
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
            className={`${styles.paper} ${styles.face} ${styles.cover}`}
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

          <div className={`${styles.paper} ${styles.face} ${styles.message}`}>
            <CardDecor snow={SNOW_MESSAGE} />
            <div className={`${styles.spine} ${styles.spineEnd}`} />
            <div className={styles.messageContent}>
              <Stamp className={styles.messageStamp} />
              <h1 className={styles.heading}>
                <span className={styles.headingLead}>Pick an ornament to find your</span>
                <span className={styles.headingTitle}>Secret Santa</span>
              </h1>
              <p className={styles.blurb}>
                Every ornament looks the same from here — only your click reveals who&apos;s waiting.
              </p>
              <div className={styles.choosingAs}>
                Choosing as <span className={styles.choosingName}>{employeeName}</span>
              </div>
              <div className={styles.resultArea} aria-live="polite">
                {pickedIndex === null && (
                  <p className={styles.helper}>
                    {wide
                      ? "Tap any ornament on the tree — go with your gut. You only get one pick."
                      : "Tap any ornament on the tree below — go with your gut. You only get one pick."}
                  </p>
                )}
                {phase === "revealed" && (
                  <div className={styles.result}>
                    <div className={styles.lockedStamp}>
                      <span>Locked in</span>
                    </div>
                    <div className={styles.resultLabel}>You are giving a gift to</div>
                    <div className={styles.recipient}>{recipientName}</div>
                    <div className={styles.finePrint}>This result can&apos;t be changed — no re-picking.</div>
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

function Stamp({ className }: { className: string }) {
  return (
    <div className={`${styles.stamp} ${className}`}>
      <span>Next Christmas · 2026</span>
    </div>
  );
}

/** Snow texture and the double gold-foil frame shared by every panel. */
function CardDecor({ snow }: { snow: SnowDot[] }) {
  return (
    <>
      {snow.map((d, i) => (
        <span
          key={i}
          className={styles.snow}
          style={{ left: d.left, top: d.top, width: d.size, height: d.size, background: d.background }}
        />
      ))}
      <div className={styles.frameOuter} />
      <div className={styles.frameInner} />
    </>
  );
}

interface SnowDot {
  left: string;
  top: string;
  size: string;
  background: string;
}

/** 26 static dots per panel, scattered with a fixed seed. */
function makeSnow(seed: number): SnowDot[] {
  let s = seed;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  return Array.from({ length: 26 }, () => {
    const size = `${(1.5 + r() * 2.5).toFixed(1)}px`;
    const left = `${(r() * 100).toFixed(1)}%`;
    const top = `${(r() * 100).toFixed(1)}%`;
    return { left, top, size, background: `oklch(0.97 0.01 85 / ${(0.12 + r() * 0.22).toFixed(2)})` };
  });
}

const SNOW_COVER = makeSnow(11);
const SNOW_TREE = makeSnow(29);
const SNOW_MESSAGE = makeSnow(47);
