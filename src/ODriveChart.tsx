import { ReactElement } from "react";

import { FitText } from "./ESTOPPanel";
import { GraphSample, graphGeometry } from "./odriveGraph";
import { formatMeasurementNumber, measurementUnitConversion } from "./odriveNumber";

export function ODriveChart({
  samples,
  field,
  now,
  unit,
  value,
  fontFamily,
  numberFontFamily,
  fontSize,
  label,
  onClose,
  onUnitClick,
  unitActionLabel,
}: {
  samples: GraphSample[];
  field: string;
  now: number;
  unit?: string;
  value: string;
  fontFamily: string;
  numberFontFamily: string;
  fontSize: number;
  label: string;
  onClose: () => void;
  onUnitClick?: () => void;
  unitActionLabel?: string;
}): ReactElement {
  const { scale, offset } = measurementUnitConversion(unit);
  const graph = graphGeometry(samples, field, now, scale, offset);
  const smallFont = Math.max(9, Math.round(fontSize * 0.4));
  const UnitElement = onUnitClick ? "button" : "div";
  const formatBound = (bound: number): string => formatMeasurementNumber(bound, unit);
  return (
    <div
      role="group"
      aria-label={
        graph
          ? `${label}, live value ${value} ${unit ?? ""}, last ten seconds, range ${formatBound(graph.min)} to ${formatBound(graph.max)}`
          : `${label}, live value ${value} ${unit ?? ""}, waiting for graph data`
      }
      style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, position: "relative" }}
    >
      <button
        type="button"
        aria-label={`Close ${label} graph`}
        title="Click the graph to return to the normal status readout"
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          padding: 0,
          border: 0,
          background: "transparent",
          color: "inherit",
          cursor: "zoom-out",
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ display: "block", overflow: "hidden" }}
        >
          {[0, 50, 100].map((y) => (
            <line
              key={y}
              x1="0"
              x2="100"
              y1={y}
              y2={y}
              stroke="#354d50"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {graph && (
            <line
              x1="0"
              x2="100"
              y1={graph.zeroY}
              y2={graph.zeroY}
              stroke="#78d1d6"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {graph?.paths.map((path, index) => (
            <path
              key={index}
              d={path}
              fill="none"
              stroke="#78d1d6"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </svg>
        {(["max", "min"] as const).map((bound) => (
          <div
            key={bound}
            style={{
              position: "absolute",
              left:
                graph &&
                ((bound === "max" && graph.zeroY > 0 && graph.zeroY < 20) ||
                  (bound === "min" && graph.zeroY < 100 && graph.zeroY > 80))
                  ? "min(32px, 12%)"
                  : 0,
              top: bound === "max" ? 0 : undefined,
              bottom: bound === "min" ? 0 : undefined,
              width: "min(64px, 25%)",
              height: `${smallFont + 3}px`,
              color: "#a8c3c6",
              background: "#151a1c",
            }}
          >
            <FitText
              text={graph ? formatBound(graph[bound]) : "--"}
              accessibleLabel={bound === "max" ? "Maximum" : "Minimum"}
              maxFontSize={smallFont}
              minFontSize={7}
              fontFamily={numberFontFamily}
              announce={false}
              align="left"
              noWrap
            />
          </div>
        ))}
        {graph && graph.zeroY > 0 && graph.zeroY < 100 && (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: `clamp(0px, calc(${graph.zeroY}% - ${(smallFont + 3) / 2}px), calc(100% - ${smallFont + 3}px))`,
              width: "24px",
              height: `${smallFont + 3}px`,
              background: "#151a1c",
            }}
          >
            <FitText
              text="0"
              accessibleLabel="Zero"
              maxFontSize={smallFont}
              minFontSize={7}
              fontFamily={numberFontFamily}
              announce={false}
              align="left"
              noWrap
            />
          </div>
        )}
        <div
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: "min(120px, 40%)",
            height: `${smallFont + 3}px`,
            background: "#151a1c",
          }}
        >
          <FitText
            text={`Live ${value}`}
            accessibleLabel={`Live value ${value}${unit ? ` ${unit}` : ""}`}
            color="#00ff00"
            maxFontSize={smallFont}
            minFontSize={7}
            fontFamily={numberFontFamily}
            announce={false}
            align="right"
            noWrap
            uppercase={false}
          />
        </div>
        {!graph && (
          <div style={{ position: "absolute", inset: 0 }}>
            <FitText
              text="Waiting for data"
              accessibleLabel="Waiting for graph data"
              maxFontSize={smallFont}
              minFontSize={7}
              fontFamily={fontFamily}
              noWrap
              uppercase={false}
            />
          </div>
        )}
      </button>
      {unit && (
        <UnitElement
          type={onUnitClick ? "button" : undefined}
          aria-label={unitActionLabel}
          title={unitActionLabel}
          onClick={onUnitClick}
          style={{
            position: "absolute",
            bottom: 0,
            left: "40%",
            width: "20%",
            height: `${smallFont + 3}px`,
            background: "#151a1c",
            padding: 0,
            border: 0,
            cursor: onUnitClick ? "pointer" : undefined,
            pointerEvents: onUnitClick ? undefined : "none",
          }}
        >
          <FitText
            text={unit}
            accessibleLabel={`${unit} units`}
            color="#78d1d6"
            maxFontSize={smallFont}
            minFontSize={7}
            fontFamily={fontFamily}
            noWrap
            uppercase={false}
          />
        </UnitElement>
      )}
    </div>
  );
}
