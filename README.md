# RAD RoboBall Extension

[Foxglove](https://foxglove.dev) allows developers to create [extensions](https://docs.foxglove.dev/docs/visualization/extensions/introduction), or custom code that is loaded and executed inside the Foxglove application. This can be used to add custom panels. Extensions are authored in TypeScript using the `@foxglove/extension` SDK.

## Panels

- **ESTOP**: enable and ODrive axis state indicators.
- **CONTROLLER**: controller, autonomy, and control-platform indicators. The Control
  Platform arrows send configured nonblank names as ROS requests; verify that those
  names are supported by the robot. When publishing is unavailable, the platform
  value is yellow and its accessible label and tooltip explain why.
- **BATTERY**: live cell-voltage bars and optional status and imbalance ribbons.
- **MFD**: a multifunction display with a navigation placeholder or configurable
  ten-second numeric graph on the left two-thirds and eight live gauges on the right
  third. Navigation includes a satellite icon preview, not connected-satellite data.
  A carousel changes the left page and shows the saved RoboBall number (2, 3, or 4;
  default 4). CPU temperature and gear use centered vertical gauges with typography
  matched to the circular gauges where space permits. Click a gauge to enlarge it
  within the gauge section; click it again or press Escape to restore all gauges.
  Click the Navigation, Robot State Graph, or Gauges title to expand that section;
  click it again to restore the split view. Click either temperature unit to switch
  both gauges between Celsius and Fahrenheit; click the speed unit to switch mph
  and m/s. Click either angle unit to switch both angles between degrees and
  radians. Click the angle title to switch DRIVE θ and STEER φ. Click a pressure
  number box to switch between measured and temperature-normalized pressure;
  TRUE appears in cyan in the normalized mode, and the existing needle follows
  that value. Six circular positions are configurable independently, including
  DRIVE, STEER and PRESSURE; duplicates are allowed. The angle uses measured
  robot-state positions. Click its number box to show the commanded value in
  magenta with a CMD label, a magenta command needle and white pivot, and opaque
  darker magenta shading between it and the measured needle, which draws on top.
  Click again to return to the measured value without a command marker.
  Missing command data is shown explicitly.
  The angle spans −90 to 135 degrees and warns at ±75 degrees.
  Expanded wide gauge sections place the bars in a separate column, with their
  titles and maximum labels aligned and the bar outlines' bottoms aligned
  with the ring bottoms and horizontal gaps matched between all four columns.
  Circular diameters and bar outlines with their number boxes
  determine horizontal centering independently of labels and units. Endpoint labels
  are not stretched; unusually long labels may extend beyond the gauge area.
  Split-view focused circular gauges leave extra fixed room for endpoint labels;
  focused bars center their title and number box vertically.
  Alternate-unit scales round outward to convenient bounds;
  saved base-unit ranges are unchanged. Numeric readouts use rounding hysteresis;
  three-digit angles omit decimals. Needles and warnings track live values.
  TRUE pressure
  assumes psi gauge pressure and uses the TEMP sensor as a proxy for gas temperature.
  TEMP defaults to the VectorNav sensor, which is not necessarily gas or ambient
  temperature. Earlier ODrive-based angle paths and the degree override are replaced
  by configurable radian-based measured and command paths. Other saved topic choices
  are preserved. Speed input is linear m/s, converted to mph or displayed in m/s;
  the robot calculates its effective radius from its own configuration. Verify the
  robot-specific radius parameters before relying on speed.
  Gauge topics and display ranges are
  configurable. Tick counts are configurable per gauge except gear: circular
  counts include the endpoints (2–40), CPU temperature counts interior ticks
  (0–40), and gear keeps its integer ticks. Units and default scales are documented in the handoff and
  require verification against the robot. The scales are not hardware safety
  limits. Below-range readings remain visible without a below-range indication.
  Page, unit, gauge positions, and gauge-mode choices are saved; page, unit, and
  gauge-mode choices can be changed on the panel itself.
  Developer mode supports manual values and optional animated gauge
  simulation, including angle commands that lead the simulated measurements.
- **ODRIVE**: four drive/steer quadrants with Controller Status, ODrive Status, and
  Controls pages. Advanced status is the only status source. Clicking a page title
  switches all four cards to that page and clears zoom. Clicking a numeric status
  value expands it within its quadrant; clicking the enlarged value restores it.
  Clicking a measurement name instead opens a ten-second, auto-ranging quick graph.
  Its y-axis includes zero; its green LIVE value shows the latest status, even while
  graph recording is paused. Units use the panel's cyan-blue label color below the graph.
  Numeric telemetry remains accessible without continuously announcing each value
  update; discrete status and operation feedback retain their live announcements.
  Click the focused measurement title to sync that page and graph or zoom across all
  four quadrants; click the graph to return to the normal readout. PAUSE freezes
  and stops recording all graphs in the panel until RESUME; live status continues updating.
  Graph history is transient, limited to one sample per 25 ms bucket, and starts
  over on a seek or topic change;
  playback pauses can still trigger the three-second NO DATA timeout. Use Foxglove's
  plot panel for longer histories. NO DATA grays the drive title block. Numeric values are rounded to at
  most four digits, excluding decimal points and units, with scientific fallback.
  Measurements retain two decimal places (one for temperatures and power);
  velocity in rpm and position in deg use rounded integers, with scientific notation only above the
  four-digit limit. Velocity in rps rounds tiny readings to 0.00 at two decimals.
  Monospace numbers and separate unit columns reduce shifting as values change.
  All normal measurement names, values, and units use one shared fitted font size
  across all four drives, reserving room for the longest names and numeric formats.
  Font fitting responds to layout changes, not changing measurement values.
  Unit labels are limited to three characters. Click any velocity unit to toggle
  all drives between rps and rpm (1 rps = 60 rpm). Position units cycle through
  rev, rad, and deg (1 rev = 2*pi rad = 360 deg); rev/rad use two decimals.
  Temperature units toggle between Celsius and Fahrenheit for both FET and motor
  temperatures on all drives, with one decimal in either unit.
  Choices are saved and also available under Measurements in panel settings.
  Focused values, graph history, live values, and graph bounds use the selected
  units; recorded telemetry stays in rev, rps, and Celsius.
  Labels use the bundled Nasalization font. Measurement readouts and quick graphs use a
  300 ms moving average. For an
  active MISSING ESTIMATE error or a reported MISSING ESTIMATE disarm, a yellow
  detail line displays the historical last-disarm detail when available; hover for
  the full description. It may not explain the current error.
  Fault rows use a left-aligned, tightly stacked ECAM-like style without ERROR or
  SUBERROR prefixes. Non-disarm faults clear automatically when no longer present.
  Reported last disarms are labeled separately and acknowledged by clearing; identical repeated
  reasons cannot always be distinguished. The panel cannot capture errors that never
  reach its topic. Index status updates live and clears automatically when found or
  disabled; stale or failed reads show INDEX STATUS UNAVAILABLE.
  Red warnings are listed above neutral rows and yellow cautions. The drive title
  block takes the software red or yellow of its highest-severity displayed fault.
  Live status pages revert to NO DATA after three seconds without a message on
  their configured topic.
  Developer > Simulated Connection Loss groups the per-drive simulators; live mode
  follows the same three-second NO DATA timeout, while manual mode shows NO DATA
  immediately.
  Developer animation varies signed telemetry without automatically cycling faults;
  the manual fault-test settings remain available.
  Index monitoring is off by default, preserves saved choices, and can be enabled
  per drive. When enabled, it automatically checks the
  commutation and load-position mappers whose `config.use_index_gpio` is enabled.
  A zero index-event counter on any configured mapper displays MISSING INDEX as an
  amber caution; an unused mapper does not block clearing. If neither mapper has
  an index GPIO configured, no missing-index warning is shown. Configuration and
  counters are rechecked at least one second after each completed polling cycle.
  Apply index GPIO configuration changes with a reboot before relying on this
  indication; the reported configuration may not yet reflect active behavior.
  Counters also increment on `set_abs_pos()`, so they remain a proxy rather than
  proof of a physical pulse; verify that behavior against the robot configuration.
  Each drive's last reported base firmware version appears beside the
  page title; configuration maps remain manually selected. Controls request named
  axis states, search and edit firmware-specific ODrive Pro configuration endpoints,
  and request a configuration save. Reads and writes can target one drive, both
  drives on an axis, or all four; selected cards are outlined in cyan until the
  operation completes. Selecting read targets switches their cards to Controls, where
  each result is displayed. Developer mode simulates reads and writes in memory
  without sending robot messages. Save & Reboot remains per-drive and requires the
  drive to be idle. Verify firmware,
  hardware, ROS-node revision, and robot conditions before using controls; see the
  handoff for limitations.

The extension bundles Nasalization for panel text and Nasalization MonoNumeric for
ODRIVE and BATTERY measurement values, MFD gauge numbers, and BMS event times. No font installation or
font selection is needed. Panels fall back to a monospace font if loading fails;
font size remains configurable.

Each panel has manual developer settings, indicated by a yellow DEV ribbon. See
[HANDOFF.md](./HANDOFF.md) for configuration, topic and hardware assumptions,
validation status, version history, and machine transfer instructions.

## Develop

Install locked dependencies from the project root:

```powershell
npm ci
```

The bundled font source files are in [assets/fonts](./assets/fonts); the local
BMS protocol reference is in [docs/reference](./docs/reference).

Validate changes with:

```powershell
npm run lint
npx tsc --noEmit
node --test tests\odriveErrors.test.cjs tests\odriveIndex.test.cjs tests\odriveTopics.test.cjs tests\odriveService.test.cjs tests\odriveFirmware.test.cjs tests\odriveNumber.test.cjs tests\odriveGraph.test.cjs tests\odriveMeasurements.test.cjs tests\odriveSimulation.test.cjs
```

The focused tests require Node with built-in TypeScript stripping, such as Node 24.
After validation, package and install changes using the workflow below.

## Package

Extensions are packaged into `.foxe` files. These files contain the metadata (package.json) and the build code for the extension.

Before packaging, make sure to set `name`, `publisher`, `version`, and `description` fields in _package.json_. When ready to distribute the extension, run:

```powershell
npm run package
```

This command increments the patch version, packages and installs the extension,
removes older matching local packages and installs, and attempts to refresh Foxglove
on Windows. `npm run build` also increments the patch version. See
[HANDOFF.md](./HANDOFF.md) for details.

## Publish

You can publish the extension to the public registry or privately for your organization.

See documentation here: https://docs.foxglove.dev/docs/visualization/extensions/publish/#packaging-your-extension
