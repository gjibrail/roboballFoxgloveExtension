import { ReactElement, useLayoutEffect, useRef } from "react";

import { graphGeometry } from "./odriveGraph";

export type MFDLeftMode = "navigation" | "graph";
export type MFDGraphSample = { time: number; value: number };

const CYAN = "#75dbe4";
const GREEN = "#83dcaa";
const WHITE = "#e9f1f1";

/** Timestamps are milliseconds in the same clock as now. */
export function mfdGraphGeometry(
  samples: readonly MFDGraphSample[],
  now: number,
): ReturnType<typeof graphGeometry> {
  const ordered = samples
    .filter((sample) => Number.isFinite(sample.time))
    .map((sample) => ({ time: sample.time, values: { signal: sample.value } }))
    .sort((a, b) => a.time - b.time);
  return graphGeometry(ordered, "signal", now);
}

function formatValue(value: number): string {
  if (value === 0) {
    return "0";
  }
  const magnitude = Math.abs(value);
  return magnitude >= 10000 || magnitude < 0.001
    ? value.toExponential(2)
    : Number(value.toPrecision(4)).toString();
}

function FittedText({
  text,
  size,
  color,
  align = "left",
}: {
  text: string;
  size: number;
  color: string;
  align?: "left" | "right" | "center";
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const span = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const container = box.current;
    const element = span.current;
    if (!container || !element) {
      return;
    }
    const fit = (): void => {
      let nextSize = size;
      element.style.fontSize = `${nextSize}px`;
      while (
        nextSize > 6 &&
        (element.scrollWidth > container.clientWidth ||
          element.scrollHeight > container.clientHeight)
      ) {
        nextSize -= 1;
        element.style.fontSize = `${nextSize}px`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [text, size]);
  return (
    <div
      ref={box}
      title={text}
      style={{
        minWidth: 0,
        minHeight: 0,
        height: "100%",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent:
          align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start",
        color,
      }}
    >
      <span ref={span} style={{ whiteSpace: "nowrap", lineHeight: 1.15, fontSize: size }}>
        {text}
      </span>
    </div>
  );
}

function Navigation({ fontSize }: { fontSize: number }): ReactElement {
  return (
    <>
      <div
        role="group"
        aria-label="Satellite icon preview, not connected satellite data"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          flex: `0 1 ${Math.min(48, Math.max(24, fontSize * 2))}px`,
          minWidth: 0,
          minHeight: 0,
          marginTop: "-2px",
          color: WHITE,
        }}
      >
        <div
          style={{
            flex: `0 1 ${Math.min(fontSize * 2, 28) * 6.5}px`,
            minWidth: 0,
            height: "100%",
          }}
        >
          <FittedText text="SATELLITES:" size={Math.min(fontSize * 2, 28)} color={WHITE} />
        </div>
        {[0, 1].map((item) => (
          <svg
            key={item}
            viewBox="0 0 40 40"
            width="48"
            height="100%"
            aria-hidden="true"
            style={{ flex: "0 1 48px", minWidth: 0 }}
          >
            <g
              transform="translate(4 8) rotate(-35 16 12)"
              fill="none"
              stroke={GREEN}
              strokeWidth="1.5"
              strokeLinejoin="round"
            >
              <rect x="12" y="8" width="8" height="8" />
              <path d="M12 12H9 M20 12h3 M2 7h7v10H2z M23 7h7v10h-7z M5.5 7v10 M26.5 7v10" />
              <path d="M16 8V5 M13 4a4 4 0 0 1 6 0" />
            </g>
          </svg>
        ))}
      </div>
      <div style={{ flex: "1 1 0", minHeight: 0, minWidth: 0 }}>
        <svg
          viewBox="0 0 400 300"
          width="100%"
          height="100%"
          role="img"
          aria-label="Decorative navigation display, not robot position, heading or scale"
        >
          <g fill="none" stroke={WHITE} strokeWidth="1.5" opacity="0.8">
            <path d="M25 260 A175 175 0 0 1 375 260" />
            <path d="M72 260 A128 128 0 0 1 328 260" opacity="0.65" />
            <path d="M119 260 A81 81 0 0 1 281 260" opacity="0.5" />
            <path d="M25 260 H80 M320 260 H375 M200 85 V101 M76 136 l11 11 M324 136 l-11 11" />
          </g>
          <path
            d="M200 225 L186 262 L200 255 L214 262 Z"
            fill="#151a1c"
            stroke={GREEN}
            strokeWidth="2.5"
          />
          <path d="M200 270 v12 M194 276 h12" stroke={GREEN} strokeWidth="1.5" />
          <text
            x="200"
            y="52"
            textAnchor="middle"
            fill={CYAN}
            fontFamily="inherit"
            fontSize="13"
            letterSpacing="2"
          >
            ILLUSTRATIVE ONLY
          </text>
          <text
            x="200"
            y="297"
            textAnchor="middle"
            fill={WHITE}
            fontFamily="inherit"
            fontSize="11"
            letterSpacing="1"
          >
            NO POSITION / HEADING / SCALE
          </text>
        </svg>
      </div>
    </>
  );
}

function Graph({
  samples,
  now,
  graphLabel,
  fontSize,
}: {
  samples: readonly MFDGraphSample[];
  now: number;
  graphLabel: string;
  fontSize: number;
}): ReactElement {
  const graph = mfdGraphGeometry(samples, now);
  const minor = Math.max(8, fontSize * 0.7);
  const label = graphLabel.trim() || "SIGNAL";
  const latest = graph ? formatValue(graph.lastValue) : "--";
  return (
    <div
      role="group"
      aria-label={`${label}, last ten seconds, ${graph ? `latest ${latest}` : "no data"}`}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        flex: "1 1 0",
        minWidth: 0,
        minHeight: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 4,
          flex: `0 1 ${fontSize * 2}px`,
          minHeight: 0,
          borderBottom: `1px solid ${WHITE}`,
        }}
      >
        <div style={{ flex: "1 1 0", minWidth: 0 }}>
          <FittedText text={label} size={fontSize} color={CYAN} />
        </div>
        <div style={{ flex: "0 1 45%", minWidth: 0 }}>
          <FittedText
            text={`LATEST ${latest}`}
            size={fontSize}
            color={graph ? GREEN : WHITE}
            align="right"
          />
        </div>
      </div>
      <div style={{ display: "flex", gap: 4, flex: "1 1 0", minHeight: 0 }}>
        <div
          style={{
            flex: "0 1 20%",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ height: minor * 1.4, minHeight: 0 }}>
            <FittedText
              text={graph ? formatValue(graph.max) : "--"}
              size={minor}
              color={WHITE}
              align="right"
            />
          </div>
          <div style={{ height: minor * 1.4, minHeight: 0 }}>
            <FittedText
              text={graph ? formatValue(graph.min) : "--"}
              size={minor}
              color={WHITE}
              align="right"
            />
          </div>
        </div>
        <div
          style={{
            flex: "1 1 0",
            minWidth: 0,
            minHeight: 0,
            position: "relative",
            border: `1px solid ${WHITE}`,
          }}
        >
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{ display: "block" }}
          >
            {[25, 50, 75].map((p) => (
              <g key={p} stroke="#294347" strokeWidth="1" vectorEffect="non-scaling-stroke">
                <line x1={p} x2={p} y1="0" y2="100" />
                <line x1="0" x2="100" y1={p} y2={p} />
              </g>
            ))}
            {graph?.paths.map((path, index) => (
              <path
                key={index}
                d={path}
                fill="none"
                stroke={GREEN}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </svg>
          {!graph && (
            <div style={{ position: "absolute", inset: 0 }}>
              <FittedText text="NO DATA" size={fontSize} color={WHITE} align="center" />
            </div>
          )}
        </div>
      </div>
      <div style={{ display: "flex", flex: `0 1 ${minor * 1.5}px`, minHeight: 0 }}>
        <div style={{ flex: "0 1 20%", minWidth: 0 }} />
        <div
          style={{ flex: "1 1 0", display: "flex", justifyContent: "space-between", minWidth: 0 }}
        >
          <div style={{ width: "45%" }}>
            <FittedText text="-10 s" size={minor} color={CYAN} />
          </div>
          <div style={{ width: "45%" }}>
            <FittedText text="NOW" size={minor} color={CYAN} align="right" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MFDLeft({
  mode,
  samples,
  now,
  graphLabel,
  fontFamily,
  fontSize,
}: {
  mode: MFDLeftMode;
  samples: readonly MFDGraphSample[];
  now: number;
  graphLabel: string;
  fontFamily: string;
  fontSize: number;
}): ReactElement {
  const size = Number.isFinite(fontSize) ? Math.max(8, Math.min(fontSize, 100)) : 16;
  return (
    <div
      style={{
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        padding: 8,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        background: "#1d2427",
        borderRadius: "4px",
        color: WHITE,
        fontFamily,
        overflow: "hidden",
      }}
    >
      {mode === "navigation" ? (
        <Navigation key={fontFamily} fontSize={size} />
      ) : (
        <Graph
          key={fontFamily}
          samples={samples}
          now={now}
          graphLabel={graphLabel}
          fontSize={size}
        />
      )}
    </div>
  );
}
