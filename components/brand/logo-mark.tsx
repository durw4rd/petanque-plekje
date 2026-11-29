import { useId } from "react";
import { BRAND, markGeometry } from "@/lib/brand/mark";

type Props = {
  /** `ink` for light backgrounds, `paper` for dark ones. */
  tone?: "ink" | "paper";
  compact?: boolean;
  className?: string;
  title?: string;
  /** Roll the boules in one after another (respects reduced motion via CSS). */
  animated?: boolean;
};

export function LogoMark({ tone = "ink", compact = false, className, title, animated = false }: Props) {
  const id = useId().replace(/:/g, "");
  const g = markGeometry({ compact });
  const boule = tone === "ink" ? BRAND.ink : BRAND.paper;
  const groove = tone === "ink" ? BRAND.paper : BRAND.ink;
  const b = g.bounds;

  return (
    <svg
      viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`}
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        {g.boules.map((c, i) => (
          <clipPath key={i} id={`${id}-c${i}`}>
            <circle cx={c.cx} cy={c.cy} r={c.r} />
          </clipPath>
        ))}
      </defs>
      {g.boules.map((c, i) => (
        <g
          key={i}
          style={
            animated
              ? { animation: `roll-in 600ms var(--ease-out-soft) ${i * 140}ms both`, transformBox: "fill-box" }
              : undefined
          }
        >
          <circle cx={c.cx} cy={c.cy} r={c.r} fill={boule} />
          {g.grooves[i].length > 0 && (
            <g
              clipPath={`url(#${id}-c${i})`}
              fill="none"
              stroke={groove}
              strokeWidth={g.grooveWidth}
              strokeLinecap="round"
            >
              {g.grooves[i].map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          )}
        </g>
      ))}
      <circle
        cx={g.jack.cx}
        cy={g.jack.cy}
        r={g.jack.r}
        fill={BRAND.terracotta}
        style={animated ? { animation: "roll-in 500ms var(--ease-out-soft) 520ms both" } : undefined}
      />
    </svg>
  );
}
