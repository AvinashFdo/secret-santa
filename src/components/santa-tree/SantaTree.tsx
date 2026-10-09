"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { createSantaTreeScene, ORNAMENTS, type Ornament, type SantaTreeScene } from "./createSantaTreeScene";

export interface SantaTreeProps {
  /** Called when an ornament is clicked/tapped (or activated via its hidden button).
   *  The tree doesn't crack anything itself; set `crackedIndex` to do that. */
  onOrnamentClick?: (ornament: Ornament) => void;
  /** When false, ornaments ignore hover and clicks and the hidden buttons are disabled. */
  interactive?: boolean;
  /** The ornament shown cracked open. Changing it from null animates the crack;
   *  a value present on mount renders the end state directly. Only the first value sticks. */
  crackedIndex?: number | null;
  className?: string;
  style?: CSSProperties;
}

const visuallyHidden: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};

/** Fixed-camera 3D Christmas tree whose baubles act as a picker. Transparent background; fills its box. */
export function SantaTree({ onOrnamentClick, interactive = true, crackedIndex = null, className, style }: SantaTreeProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SantaTreeScene | null>(null);
  const latest = useRef({ onOrnamentClick, interactive, crackedIndex });

  useEffect(() => {
    latest.current = { onOrnamentClick, interactive, crackedIndex };
  });

  useEffect(() => {
    const scene = createSantaTreeScene(hostRef.current!, {
      onOrnamentClick: (o) => latest.current.onOrnamentClick?.(o),
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    const { interactive, crackedIndex } = latest.current;
    scene.setInteractive(interactive);
    if (crackedIndex != null) scene.crack(crackedIndex, { animate: false });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setInteractive(interactive);
  }, [interactive]);

  useEffect(() => {
    // No-op when the scene already restored this index on mount.
    if (crackedIndex != null) sceneRef.current?.crack(crackedIndex, { animate: true });
  }, [crackedIndex]);

  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%", ...style }}>
      <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
      {/* Canvas baubles aren't keyboard-reachable, so mirror them as hidden buttons. */}
      <div style={visuallyHidden}>
        {ORNAMENTS.map((o) => (
          <button
            key={o.index}
            type="button"
            disabled={!interactive}
            onClick={() => onOrnamentClick?.(o)}
            aria-label={`Ornament ${o.index + 1} of ${ORNAMENTS.length}, ${o.color}${o.index === crackedIndex ? ", opened" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}
