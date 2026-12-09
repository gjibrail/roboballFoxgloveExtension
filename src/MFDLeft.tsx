import { ReactElement, ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

import { formatLiveNumber } from "./liveNumber";
import {
  MFDGraphRange,
  MFDTrace,
  MFD_TRACE_COUNT,
  clampMFDGraphWindow,
  mfdGraphBarHeight,
  mfdGraphGeometry,
  mfdGraphPosition,
  mfdGraphTraceValue,
  smoothMFDGraphRange,
  zoomMFDGraphWindow,
} from "./mfdGraph";
import { GRAPH_WINDOW_MS } from "./odriveGraph";

export type MFDLeftMode = "navigation" | "graph";

const CYAN = "#75dbe4";
const GREEN = "#83dcaa";
const WHITE = "#e9f1f1";

function NumberCells({ text, characters }: { text: string; characters: number }): ReactElement {
  return (
    <span
      data-mfd-number=""
      style={{
        display: "inline-grid",
        gridTemplateColumns: `repeat(${Math.max(characters, text.length)}, 1ch)`,
        textAlign: "center",
        whiteSpace: "pre",
      }}
    >
      {text
        .padStart(characters, " ")
        .split("")
        .map((character, index) => (
          <span key={index}>{character}</span>
        ))}
    </span>
  );
}

function FittedText({
  text,
  size,
  color,
  align = "left",
  fontFamily,
  children,
  clip = false,
}: {
  text: string;
  size: number;
  color: string;
  align?: "left" | "right" | "center";
  fontFamily?: string;
  children?: ReactNode;
  clip?: boolean;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const span = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (clip) {
      return;
    }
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
  }, [text, size, fontFamily, clip]);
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
        fontFamily,
      }}
    >
      <span
        ref={span}
        style={{
          whiteSpace: "nowrap",
          lineHeight: 1.15,
          fontSize: size,
          flexShrink: clip ? 0 : undefined,
        }}
      >
        {children ?? text}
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

function useSmoothGraphRange(
  graph: ReturnType<typeof mfdGraphGeometry>,
  lockedRange: MFDGraphRange | undefined,
): MFDGraphRange | undefined {
  const [range, setRange] = useState<MFDGraphRange>();
  const current = useRef<MFDGraphRange>();
  const target = useRef<MFDGraphRange>();
  const data = useRef<MFDGraphRange>();
  const frame = useRef<number>();
  const previousTime = useRef<number>();
  const targetMin = graph?.min;
  const targetMax = graph?.max;
  const dataMin = graph?.dataMin;
  const dataMax = graph?.dataMax;

  useLayoutEffect(() => {
    if (lockedRange) {
      if (frame.current != undefined) {
        cancelAnimationFrame(frame.current);
        frame.current = undefined;
      }
      current.current = lockedRange;
      setRange(lockedRange);
      return;
    }
    if (
      targetMin == undefined ||
      targetMax == undefined ||
      dataMin == undefined ||
      dataMax == undefined
    ) {
      if (frame.current != undefined) {
        cancelAnimationFrame(frame.current);
        frame.current = undefined;
      }
      current.current = undefined;
      target.current = undefined;
      data.current = undefined;
      setRange(undefined);
      return;
    }
    const goal = {
      min: Math.min(targetMin, dataMin),
      max: Math.max(targetMax, dataMax),
    };
    target.current = goal;
    data.current = { min: dataMin, max: dataMax };
    const safe = current.current
      ? {
          min: Math.min(current.current.min, dataMin),
          max: Math.max(current.current.max, dataMax),
        }
      : target.current;
    if (current.current?.min !== safe.min || current.current.max !== safe.max) {
      current.current = safe;
      setRange(safe);
    }
    if (frame.current == undefined && (safe.min !== goal.min || safe.max !== goal.max)) {
      previousTime.current = undefined;
      const animate = (time: number): void => {
        const active = current.current;
        const activeGoal = target.current;
        const visible = data.current;
        if (!active || !activeGoal || !visible) {
          frame.current = undefined;
          return;
        }
        const elapsed = previousTime.current == undefined ? 16 : time - previousTime.current;
        previousTime.current = time;
        const next = smoothMFDGraphRange(active, activeGoal, visible, elapsed);
        current.current = next;
        setRange(next);
        if (next.min === activeGoal.min && next.max === activeGoal.max) {
          frame.current = undefined;
        } else {
          frame.current = requestAnimationFrame(animate);
        }
      };
      frame.current = requestAnimationFrame(animate);
    }
  }, [targetMin, targetMax, dataMin, dataMax, lockedRange]);

  useEffect(
    () => () => {
      if (frame.current != undefined) {
        cancelAnimationFrame(frame.current);
        frame.current = undefined;
      }
    },
    [],
  );
  if (lockedRange) {
    return lockedRange;
  }
  if (!graph) {
    return undefined;
  }
  return range
    ? { min: Math.min(range.min, graph.dataMin), max: Math.max(range.max, graph.dataMax) }
    : { min: Math.min(graph.min, graph.dataMin), max: Math.max(graph.max, graph.dataMax) };
}

export function TimeSeriesGraph({
  traces,
  now,
  index,
  fontSize,
  lineWidth,
  simulated,
  numberFontFamily,
  tiled,
  cursor: controlledCursor,
  onCursorChange,
  onPlotClick,
  label,
  playback,
  singleTrace,
  showAlignmentBounds = false,
}: {
  traces: MFDTrace[];
  now: number;
  index: number;
  fontSize: number;
  lineWidth: number;
  simulated: boolean;
  numberFontFamily: string;
  tiled: boolean;
  cursor?: number;
  onCursorChange?: (position: number | undefined) => void;
  onPlotClick: () => void;
  label?: string;
  playback?: { paused: boolean; onToggle: () => void };
  showAlignmentBounds?: boolean;
  singleTrace?: {
    liveValue: string;
    formatValue: (value: number) => string;
    onUnitClick?: () => void;
    unitActionLabel?: string;
    onTitleClick?: () => void;
    titleActionLabel?: string;
  };
}): ReactElement {
  const [snapshot, setSnapshot] = useState<{ traces: MFDTrace[]; now: number }>();
  const [localCursor, setLocalCursor] = useState<number>();
  const cursor = onCursorChange ? controlledCursor : localCursor;
  const updateCursor = onCursorChange ?? setLocalCursor;
  const paused = playback?.paused ?? snapshot != undefined;
  const graphLabel = label ?? `graph ${index + 1}`;
  const [view, setView] = useState({ duration: GRAPH_WINDOW_MS, offset: 0 });
  const [lockedRange, setLockedRange] = useState<MFDGraphRange>();
  const drag = useRef<{ x: number; y: number; offset: number; width: number; moved: boolean }>();
  const graphElement = useRef<HTMLDivElement>(null);
  const plotElement = useRef<HTMLDivElement>(null);
  const data = snapshot
    ? {
        ...snapshot,
        traces: snapshot.traces.map((trace, traceIndex) => ({
          ...trace,
          color: traces[traceIndex]?.color ?? trace.color,
          title: traces[traceIndex]?.title ?? trace.title,
          unit: traces[traceIndex]?.unit ?? trace.unit,
        })),
      }
    : { traces, now };
  const window = clampMFDGraphWindow(data.now, view.duration, view.offset);
  const graph = mfdGraphGeometry(data.traces, window.start, window.end, lockedRange);
  const range = useSmoothGraphRange(graph, lockedRange);
  const top = graph && range && !lockedRange ? 100 - mfdGraphPosition(graph.max, range) * 100 : 0;
  const bottom =
    graph && range && !lockedRange ? 100 - mfdGraphPosition(graph.min, range) * 100 : 100;
  const zeroY = range ? 100 - mfdGraphPosition(0, range) * 100 : undefined;
  const maxLabel = range ? formatLiveNumber(range.max) : "--";
  const barHeight = mfdGraphBarHeight(fontSize);
  const topBar = useRef<HTMLDivElement>(null);
  const [barFontSize, setBarFontSize] = useState(barHeight * 0.75);
  useLayoutEffect(() => {
    const element = topBar.current;
    if (!element) {
      return;
    }
    const measure = (): void => {
      setBarFontSize(element.getBoundingClientRect().height * 0.75);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  const columns = Array.from({ length: singleTrace ? 1 : MFD_TRACE_COUNT }, (_, traceIndex) => {
    const trace = data.traces[traceIndex];
    return {
      trace,
      title: singleTrace
        ? (trace?.title ?? graphLabel)
        : (trace?.title ?? "")
            .trim()
            .replace(/\bangle\b/gi, "A")
            .replace(/\btorque\b/gi, "T")
            .replace(/\bvelocity\b/gi, "V") || `Trace ${traceIndex + 1}`,
      active: trace != undefined && (trace.path !== "" || trace.samples.length > 0),
    };
  });
  const gridColumns = `min(64px, 20%) repeat(${columns.length}, minmax(0, 1fr)) min(${5 * barHeight}px, 40%)`;
  useEffect(() => {
    const element = graphElement.current;
    if (!element) {
      return;
    }
    const wheel = (event: WheelEvent): void => {
      if (event.deltaY === 0) {
        return;
      }
      event.preventDefault();
      const bounds = plotElement.current?.getBoundingClientRect();
      if (!bounds) {
        return;
      }
      if (bounds.width <= 0) {
        return;
      }
      const delta =
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1);
      const factor = Math.exp(Math.max(-2, Math.min(2, delta * 0.002)));
      const anchor = (event.clientX - bounds.left) / bounds.width;
      setView((previous) =>
        zoomMFDGraphWindow(data.now, previous.duration, previous.offset, factor, anchor),
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", wheel);
    };
  }, [data.now]);
  const cursorTime = cursor == undefined ? undefined : window.start + cursor * window.duration;
  const age =
    cursorTime == undefined
      ? undefined
      : `-${(Math.max(0, data.now - cursorTime) / 1000).toFixed(2)}`;
  const statusText = age == undefined ? "LIVE" : `${age} s ago`;
  const alignmentBounds = showAlignmentBounds ? "inset 0 0 0 1px #ff00ff" : undefined;
  const invalidTraces = data.traces.filter((trace) => {
    const last = trace.samples[trace.samples.length - 1];
    return last != undefined && !Number.isFinite(last.values.value);
  });
  const buttonStyle = {
    color: CYAN,
    background: "#1d2427",
    border: 0,
    padding: 0,
    flex: `0 1 ${barHeight}px`,
    minWidth: 0,
    cursor: "pointer",
    font: "inherit",
    fontSize: barFontSize,
    lineHeight: 1.15,
    overflow: "hidden",
  };
  return (
    <div
      ref={graphElement}
      role="group"
      aria-label={`${label ?? `Graph ${index + 1}`}, ${paused ? "paused" : "live"}, ${range ? `range ${formatLiveNumber(range.min)} to ${formatLiveNumber(range.max)}` : "no data"}`}
      style={{
        flex: "1 1 0",
        minWidth: 0,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        touchAction: "none",
        padding: "4px 0",
        background: tiled ? "#1d2427" : undefined,
        borderRadius: tiled ? 4 : undefined,
      }}
    >
      <div
        ref={plotElement}
        style={{
          flex: "1 1 0",
          order: 1,
          minWidth: 0,
          minHeight: 0,
          position: "relative",
          overflow: "hidden",
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || event.target !== event.currentTarget) {
            return;
          }
          const bounds = event.currentTarget.getBoundingClientRect();
          if (bounds.width <= 0) {
            return;
          }
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            offset: window.offset,
            width: bounds.width,
            moved: false,
          };
          updateCursor(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)));
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (bounds.width <= 0) {
            return;
          }
          updateCursor(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)));
          if (drag.current) {
            drag.current.moved ||=
              Math.hypot(event.clientX - drag.current.x, event.clientY - drag.current.y) >= 4;
            if (drag.current.moved) {
              const offset =
                drag.current.offset +
                ((event.clientX - drag.current.x) / drag.current.width) * window.duration;
              setView(clampMFDGraphWindow(data.now, window.duration, offset));
            }
          }
        }}
        onPointerUp={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          const inside =
            event.clientX >= bounds.left &&
            event.clientX <= bounds.right &&
            event.clientY >= bounds.top &&
            event.clientY <= bounds.bottom;
          if (drag.current && !drag.current.moved && inside) {
            onPlotClick();
          }
          drag.current = undefined;
          if (!inside) {
            updateCursor(undefined);
          }
        }}
        onPointerCancel={() => {
          drag.current = undefined;
          updateCursor(undefined);
        }}
        onPointerLeave={() => {
          if (!drag.current) {
            updateCursor(undefined);
          }
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ display: "block", pointerEvents: "none" }}
        >
          {zeroY != undefined && zeroY > 0.001 && zeroY < 99.999 && (
            <line
              x1="0"
              x2="100"
              y1={zeroY}
              y2={zeroY}
              stroke={WHITE}
              strokeWidth={lineWidth}
              vectorEffect="non-scaling-stroke"
            />
          )}
          <g transform={`translate(0 ${top}) scale(1 ${(bottom - top) / 100})`}>
            {graph?.paths.map((paths, trace) =>
              paths.map((path, pathIndex) => (
                <path
                  key={`${trace}-${pathIndex}`}
                  d={path}
                  fill="none"
                  stroke={data.traces[trace]!.color}
                  strokeWidth={lineWidth}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )),
            )}
          </g>
          {cursor != undefined && (
            <line
              data-mfd-cursor=""
              x1={cursor * 100}
              x2={cursor * 100}
              y1="0"
              y2="100"
              stroke={WHITE}
              strokeWidth={lineWidth}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {!graph && (
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <FittedText
              text={
                data.traces.some((trace) => trace.path)
                  ? "NO DATA"
                  : simulated
                    ? "NO SIMULATED SIGNALS SELECTED"
                    : "GRAPH TOPIC NOT CONFIGURED"
              }
              size={fontSize}
              color={WHITE}
              align="center"
            />
          </div>
        )}
      </div>
      <div
        ref={topBar}
        data-mfd-graph-bar="top"
        style={{
          padding: "0 4px",
          order: 0,
          flex: `0 0 min(50%, ${barHeight}px)`,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: gridColumns,
          overflow: "hidden",
          boxShadow: alignmentBounds,
        }}
      >
        <div data-graph-corner="left" style={{ minWidth: 0, boxShadow: alignmentBounds }}>
          <FittedText
            text={maxLabel}
            size={barFontSize}
            color="#a8c3c6"
            fontFamily={numberFontFamily}
            clip
          />
        </div>
        {columns.map(({ trace, title, active }, traceIndex) => {
          const TitleContainer = singleTrace?.onTitleClick ? "button" : "div";
          return (
            <TitleContainer
              key={traceIndex}
              data-mfd-trace={traceIndex}
              type={singleTrace?.onTitleClick ? "button" : undefined}
              aria-label={singleTrace?.titleActionLabel}
              title={
                singleTrace?.onTitleClick
                  ? "Link all drives to this page and measurement"
                  : undefined
              }
              onClick={singleTrace?.onTitleClick}
              style={{
                minWidth: 0,
                padding: "0 2px",
                boxShadow: alignmentBounds,
                ...(singleTrace?.onTitleClick
                  ? { border: 0, background: "transparent", font: "inherit", cursor: "pointer" }
                  : {}),
              }}
            >
              {active && trace && (
                <FittedText
                  text={title}
                  size={barFontSize}
                  color={trace.color}
                  align="center"
                  clip
                />
              )}
            </TitleContainer>
          );
        })}
        <div
          data-graph-corner="right"
          style={{
            position: "relative",
            display: "flex",
            justifyContent: "flex-end",
            minWidth: 0,
            overflow: "hidden",
            boxShadow: alignmentBounds,
          }}
        >
          <button
            type="button"
            aria-label={`${paused ? "Resume" : "Pause"} ${playback ? "all graphs" : graphLabel}`}
            title={`${paused ? "Resume" : "Pause"} ${playback ? "recording for all graphs" : "graph"}`}
            aria-pressed={paused}
            style={buttonStyle}
            onClick={() => {
              if (playback) {
                playback.onToggle();
              } else if (snapshot) {
                setSnapshot(undefined);
              } else {
                setSnapshot({ traces, now });
              }
            }}
          >
            <svg
              width={barFontSize}
              height={barFontSize}
              viewBox="0 0 16 16"
              aria-hidden="true"
              style={{ display: "block", maxWidth: "100%" }}
            >
              {paused ? (
                <path d="M4 2 L13 8 L4 14 Z" fill="currentColor" />
              ) : (
                <path d="M4 2 H6.5 V14 H4 Z M9.5 2 H12 V14 H9.5 Z" fill="currentColor" />
              )}
            </svg>
          </button>
          <button
            type="button"
            aria-label={`${lockedRange ? "Unlock" : "Lock"} ${graphLabel} Y axis`}
            title={lockedRange ? "Unlock Y axis" : "Lock Y axis (out-of-range values are clipped)"}
            aria-pressed={lockedRange != undefined}
            disabled={!range}
            style={{ ...buttonStyle, opacity: range ? 1 : 0.5 }}
            onClick={() => {
              setLockedRange(lockedRange ? undefined : range);
            }}
          >
            <svg
              width={barFontSize}
              height={barFontSize}
              viewBox="0 0 16 16"
              aria-hidden="true"
              style={{ display: "block", maxWidth: "100%" }}
            >
              <path
                d={lockedRange ? "M4 7 V5 A4 4 0 0 1 12 5 V7" : "M4 7 V5 A4 4 0 0 1 11.5 3"}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <rect x="3" y="7" width="10" height="7" rx="1" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={`Zoom in ${graphLabel}`}
            style={buttonStyle}
            onClick={() => {
              setView(zoomMFDGraphWindow(data.now, window.duration, window.offset, 0.5, 1));
            }}
          >
            +
          </button>
          <button
            type="button"
            aria-label={`Zoom out ${graphLabel}`}
            style={buttonStyle}
            onClick={() => {
              setView(zoomMFDGraphWindow(data.now, window.duration, window.offset, 2, 1));
            }}
          >
            −
          </button>
          <button
            type="button"
            aria-label={`Reset ${graphLabel} zoom`}
            style={buttonStyle}
            onClick={() => {
              setView({ duration: GRAPH_WINDOW_MS, offset: 0 });
            }}
          >
            ↺
          </button>
          {showAlignmentBounds && (
            <div
              data-graph-control-bounds=""
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                border: "1px solid #ff00ff",
                boxSizing: "border-box",
                pointerEvents: "none",
                zIndex: 1,
              }}
            />
          )}
        </div>
      </div>
      <div
        data-mfd-graph-bar="bottom"
        style={{
          padding: "0 4px",
          order: 2,
          flex: `0 0 min(50%, ${barHeight}px)`,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: gridColumns,
          overflow: "hidden",
          boxShadow: alignmentBounds,
        }}
      >
        <div data-graph-corner="left" style={{ minWidth: 0, boxShadow: alignmentBounds }}>
          <FittedText
            text={range ? formatLiveNumber(range.min) : "--"}
            size={barFontSize}
            color="#a8c3c6"
            fontFamily={numberFontFamily}
            clip
          />
        </div>
        {columns.map(({ trace, active }, traceIndex) => {
          const value =
            trace &&
            mfdGraphTraceValue(trace.samples, data.now, window.start, window.end, cursorTime);
          const unit = trace?.unit.trim() ?? "";
          const reading = {
            text: singleTrace
              ? cursorTime == undefined
                ? singleTrace.liveValue
                : value == undefined
                  ? "--"
                  : singleTrace.formatValue(value)
              : formatLiveNumber(value),
            characters: 5,
          };
          reading.characters = Math.max(reading.characters, reading.text.length);
          const text = `${reading.text}${unit ? ` ${unit}` : ""}`;
          const ValueContainer = singleTrace?.onUnitClick ? "button" : "div";
          return (
            <ValueContainer
              key={traceIndex}
              data-mfd-trace={traceIndex}
              type={singleTrace?.onUnitClick ? "button" : undefined}
              aria-label={singleTrace?.unitActionLabel}
              onClick={singleTrace?.onUnitClick}
              style={{
                minWidth: 0,
                padding: "0 2px",
                boxShadow: alignmentBounds,
                ...(singleTrace
                  ? {
                      border: 0,
                      background: "transparent",
                      font: "inherit",
                      cursor: singleTrace.onUnitClick ? "pointer" : undefined,
                    }
                  : {}),
              }}
            >
              {active && trace && (
                <FittedText
                  text={text}
                  size={barFontSize}
                  color={singleTrace && cursorTime == undefined ? GREEN : trace.color}
                  align="center"
                  fontFamily={numberFontFamily}
                  clip
                >
                  <NumberCells text={reading.text} characters={reading.characters} />
                  {unit ? ` ${unit}` : ""}
                </FittedText>
              )}
            </ValueContainer>
          );
        })}
        <div
          data-graph-corner="right"
          title={
            invalidTraces.length > 0
              ? invalidTraces.map((trace) => trace.path).join(", ")
              : undefined
          }
          style={{
            minWidth: 0,
            minHeight: 0,
            display: "grid",
            gridTemplateRows: "1fr",
            boxShadow: alignmentBounds,
          }}
        >
          <div data-graph-time="" style={{ minWidth: 0, minHeight: 0 }}>
            <FittedText
              text={invalidTraces.length > 0 ? "INVALID GRAPH DATA" : statusText}
              size={barFontSize}
              color={
                invalidTraces.length > 0
                  ? "#f2c94c"
                  : age != undefined
                    ? WHITE
                    : paused || !graph
                      ? "#6f7a7c"
                      : GREEN
              }
              align="right"
              fontFamily={numberFontFamily}
              clip
            >
              {invalidTraces.length > 0 ? (
                "INVALID GRAPH DATA"
              ) : age != undefined ? (
                <>
                  <NumberCells text={age} characters={6} />
                  {" s ago"}
                </>
              ) : (
                statusText
              )}
            </FittedText>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MFDLeft({
  mode,
  graphs,
  now,
  graphKey,
  lineWidth,
  simulated,
  fontFamily,
  numberFontFamily,
  fontSize,
  showAlignmentBounds = false,
}: {
  mode: MFDLeftMode;
  graphs: MFDTrace[][];
  now: number;
  graphKey: string;
  lineWidth: number;
  simulated: boolean;
  fontFamily: string;
  numberFontFamily: string;
  fontSize: number;
  showAlignmentBounds?: boolean;
}): ReactElement {
  const [hover, setHover] = useState<{ index: number; position: number }>();
  const [sharedCursor, setSharedCursor] = useState(false);
  useEffect(() => {
    setHover(undefined);
    setSharedCursor(false);
  }, [graphKey, mode, graphs.length]);
  const size = Number.isFinite(fontSize) ? Math.max(8, Math.min(fontSize, 100)) : 16;
  return (
    <div
      style={{
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        padding: mode === "graph" ? 0 : 8,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        background: mode === "graph" && graphs.length > 1 ? "transparent" : "#1d2427",
        borderRadius: "4px",
        color: WHITE,
        fontFamily,
        overflow: "hidden",
      }}
    >
      {mode === "navigation" ? (
        <Navigation key={fontFamily} fontSize={size} />
      ) : (
        graphs.map((traces, index) => (
          <TimeSeriesGraph
            key={`${graphKey}:${index}`}
            traces={traces}
            now={now}
            index={index}
            fontSize={size}
            lineWidth={lineWidth}
            simulated={simulated}
            numberFontFamily={numberFontFamily}
            tiled={graphs.length > 1}
            showAlignmentBounds={showAlignmentBounds}
            cursor={hover && (sharedCursor || hover.index === index) ? hover.position : undefined}
            onCursorChange={(position) => {
              setHover(position == undefined ? undefined : { index, position });
            }}
            onPlotClick={() => {
              setSharedCursor((current) => !current);
            }}
          />
        ))
      )}
    </div>
  );
}
