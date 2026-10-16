import ui from "./cardUi.module.css";

export function Stamp({ className = "" }: { className?: string }) {
  return (
    <div className={`${ui.stamp} ${className}`}>
      <span>Next Christmas · 2026</span>
    </div>
  );
}

/** Snow texture and the double gold-foil frame shared by every panel. */
export function CardDecor({ snow }: { snow: SnowDot[] }) {
  return (
    <>
      {snow.map((d, i) => (
        <span
          key={i}
          className={ui.snow}
          style={{ left: d.left, top: d.top, width: d.size, height: d.size, background: d.background }}
        />
      ))}
      <div className={ui.frameOuter} />
      <div className={ui.frameInner} />
    </>
  );
}

export interface SnowDot {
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

export const SNOW_COVER = makeSnow(11);
export const SNOW_TREE = makeSnow(29);
export const SNOW_MESSAGE = makeSnow(47);
