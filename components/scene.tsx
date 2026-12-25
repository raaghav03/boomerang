import { useId } from "react";
import { cn } from "cn";

const TIMES = {
  day: { sky: ["#8fd0f5", "#c9e9f7", "#fdf0d8"], sun: "#fff6d8", glow: "#fff1c4", hills: ["#b9e2b0", "#8dd093", "#63bb7b"] },
  dusk: { sky: ["#2b1450", "#a02b63", "#ff8a4c"], sun: "#ffd27a", glow: "#ffb45e", hills: ["#7c2458", "#4a1a4e", "#241039"] },
};

/** The boomerang's hill. The same place by day and, when you drift, at dusk. */
export function Scene({ time, className = "" }: { time: keyof typeof TIMES; className?: string }) {
  const id = useId();
  const { sky, sun, glow, hills } = TIMES[time];
  return (
    <svg aria-hidden viewBox="0 0 400 520" preserveAspectRatio="xMidYMax slice" className={cn("absolute inset-0 size-full", className)}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset=".48" stopColor={sky[1]} /><stop offset=".82" stopColor={sky[2]} /></linearGradient>
        <radialGradient id={`${id}g`}><stop offset="0" stopColor={glow} stopOpacity=".9" /><stop offset="1" stopColor={glow} stopOpacity="0" /></radialGradient>
        {hills.map((color, i) => <linearGradient key={color} id={`${id}h${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={hills[i + 1] ?? color} /></linearGradient>)}
      </defs>
      <rect width="400" height="520" fill={`url(#${id}s)`} />
      {time === "dusk" && [[40, 60, 1.6], [92, 128, 1.1], [150, 44, 1.3], [214, 96, 1], [262, 38, 1.5], [70, 206, 1], [330, 150, 1.4], [372, 84, 1], [300, 214, 1], [128, 250, 1.2]].map(([x, y, r]) => <circle key={x} className="twinkle" style={{ animationDelay: `${-x / 40}s` }} cx={x} cy={y} r={r} fill="#fff" />)}
      <circle cx="290" cy="330" r="190" fill={`url(#${id}g)`} />
      <circle cx="290" cy="330" r="50" fill={sun} />
      {time === "day" && <g fill="#fff"><path className="drift" opacity=".85" d="M14 312a17 17 0 0 1 17-17 24 24 0 0 1 45-5 19 19 0 0 1 29 22z" /><path className="drift" style={{ animationDelay: "-9s" }} opacity=".6" d="M306 262a12 12 0 0 1 12-12 18 18 0 0 1 34-3 14 14 0 0 1 20 15z" /></g>}
      <path d="M0 372C70 322 130 340 196 366S330 392 400 336V520H0Z" fill={`url(#${id}h0)`} />
      <path d="M0 408C60 392 120 420 190 416S330 362 400 388V520H0Z" fill={`url(#${id}h1)`} />
      <path d="M0 462C90 418 270 418 400 452V520H0Z" fill={`url(#${id}h2)`} />
    </svg>
  );
}
