import { ReactElement } from "react";

import { TimeSeriesGraph } from "./MFDLeft";
import { formatLiveNumber } from "./liveNumber";
import { GraphSample } from "./odriveGraph";
import { measurementUnitConversion } from "./odriveNumber";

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
  title,
  onTitleClick,
  titleActionLabel,
  onClose,
  onUnitClick,
  unitActionLabel,
  paused,
  onTogglePause,
  showAlignmentBounds = false,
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
  title: string;
  onTitleClick: () => void;
  titleActionLabel: string;
  onClose: () => void;
  onUnitClick?: () => void;
  unitActionLabel?: string;
  paused: boolean;
  onTogglePause: () => void;
  showAlignmentBounds?: boolean;
}): ReactElement {
  const conversion = measurementUnitConversion(unit);
  const converted = samples.map((sample) => {
    const raw = sample.values[field];
    return {
      time: sample.time,
      breakBefore: sample.breakBefore,
      values: {
        value:
          typeof raw === "number" && Number.isFinite(raw)
            ? raw * conversion.scale + conversion.offset
            : NaN,
      },
    };
  });
  return (
    <div
      style={{
        display: "flex",
        flex: "1 1 0",
        minWidth: 0,
        minHeight: 0,
        fontFamily,
      }}
      title={`Drag to pan; scroll to zoom; click the plot to restore ${label} readouts`}
    >
      <TimeSeriesGraph
        key={`${field}:${unit ?? ""}`}
        traces={[{ path: field, title, color: "#75dbe4", unit: unit ?? "", samples: converted }]}
        now={now}
        index={0}
        fontSize={fontSize}
        lineWidth={2}
        simulated={false}
        numberFontFamily={numberFontFamily}
        tiled={false}
        showAlignmentBounds={showAlignmentBounds}
        label={label}
        playback={{ paused, onToggle: onTogglePause }}
        singleTrace={{
          liveValue: value,
          formatValue: formatLiveNumber,
          onUnitClick,
          unitActionLabel,
          onTitleClick,
          titleActionLabel,
        }}
        onPlotClick={onClose}
      />
    </div>
  );
}
