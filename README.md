# RAD RoboBall Extension

[Foxglove](https://foxglove.dev) allows developers to create [extensions](https://docs.foxglove.dev/docs/visualization/extensions/introduction), or custom code that is loaded and executed inside the Foxglove application. This can be used to add custom panels. Extensions are authored in TypeScript using the `@foxglove/extension` SDK.

## Live numeric displays

Continuous measurements across MFD gauges/graphs, ODrive readouts/graphs, and
battery telemetry/statistics use the same rolling format after unit conversion:
`0.XX`, `X.XX`, `XX.X`, or `XXX`, with a minus sign for negative readings.
Precision changes at rounded boundaries (for example, 9.999 becomes `10.0`
and 99.96 becomes `100`). Zero, including negative zero, is `0.00`.
Nonzero magnitudes below 0.01 show `UND`; magnitudes that would round to 1000
(999.5 or greater) show `OVR`. These flags apply to either sign.
Existing missing/invalid-data indications are preserved.

Discrete gear/count readouts, identifiers, configuration values, configured gauge
endpoints, and timestamps retain their existing formats. Graph Y bounds use the
rolling format; cursor ages remain two-decimal timestamps. Formatting does not
change telemetry, plotted samples, conversions, gauge needles, or warning thresholds.

## Panels

- **ESTOP**: enable and ODrive axis state indicators.
- **CONTROLLER**: controller, autonomy, and control-platform indicators. The Control
  Platform arrows send configured nonblank names as ROS requests; verify that those
  names are supported by the robot. When publishing is unavailable, the platform
  value is yellow and its accessible label and tooltip explain why.
- **BATTERY**: live cell-voltage bars and optional status and imbalance ribbons.
- **MFD**: a multifunction display with a navigation placeholder or up to three
  vertically tiled numeric graphs on the left two-thirds and eight live gauges on the right
  third. Navigation includes a satellite icon preview, not connected-satellite data.
  New panels open on the graphing page with the three named standard graphs listed
  below. Existing saved page choices are preserved. Existing
  saved graph choices are preserved; use **Robot State Graphs > Restore standard
  graphs** to replace their graph configuration and simulation selections with
  the presets. Graph titles remain editable in settings but are not shown above
  the plots. Each graph accepts four numeric message paths with selectable colors and a shared
  automatic Y scale that transitions smoothly, adds about 10% padding on each side,
  and shows rounded approximate bounds at the left of the graph bars. Each trace has
  a configurable title and unit label; these do not convert the plotted values.
  A lock control holds
  the current Y scale independently of pause; out-of-range values are clipped
  until unlocked. The lock is transient and requires data to engage.
  Graphs use the panel's existing 8 px outer spacing without an additional graph
  wrapper inset, and 8 px vertical gaps, with only a white zero line across the plot.
  Two or three graphs appear as distinct dark-grey tiles, separated vertically
  by 8 px gaps. Each graph has 4 px internal top/bottom padding; its top and
  bottom bars also have 4 px left/right padding while the plot stays edge-to-edge.
  Displayed trace titles abbreviate Angle, Torque, and Velocity to A, T, and V;
  saved editable titles and message paths are unchanged.
  The plots retain fifteen seconds of transient history, defaulting to a ten-second
  view and allowing zoom-out to fifteen seconds; reset restores ten seconds. Each graph
  can be paused with the playback control, zoomed with the mouse wheel or +/−,
  panned by dragging, and reset. Wheel zoom centers on the pointer where history
  limits allow. Colored trace titles stay aligned with their live values in fixed
  top and bottom bar columns. All four reserved trace columns have equal widths,
  even when unused. Their contents are centered, while corner contents align
  left or right. Controls and LIVE/history status occupy matching right-corner
  boxes. All bar text uses one font size at 75% of the available bar height; overflow is clipped
  instead of shrinking individual labels. Full text remains available in tooltips.
  Hovering over the plot confines the cursor to that
  area and replaces the live values with nearby historical values and units;
  click the plot to toggle aligned cursors and historical readouts across all
  graphs, then click again to return to the hovered graph only. Shared cursors
  follow the same horizontal position within each graph's independent time
  window. Leaving the plots restores live readouts. Dragging pans without
  toggling cursor mode; cursor lines never extend into the bars or tile gaps.
  The bottom-right corner shows green LIVE normally, muted LIVE while paused,
  or a cursor age such as `-7.50 s ago`. Cursor ages use the current frame's end,
  frozen at pause, rather than a continuously advancing wall clock.
  Unavailable values show `--`. Graph values use the bundled MonoNumeric font with
  five fixed character slots for every unit, including a reserved sign position.
  Positive values and unused leading digits occupy blank slots. Text wider than
  its fixed cell is clipped. Readings and bounds use the shared rolling format above. Rounding affects only
  the displayed text, not the plotted samples. Pause freezes that graph's view and readouts while
  live history continues recording; resume returns to the current history. This is not the native Plot panel:
  use Foxglove's Plot panel for longer histories or additional plot capabilities.
  In Developer settings, enable Use Manual Values and Animate Graphs to stream
  selected simulated signals on each trace without configuring topics. The
  standard selections simulate commanded and measured robot states with smooth
  tracking lag, plus drive and steer torques; unused torque traces stay off.
  These are synthetic test signals, not a validated robot dynamics model.
  Simulated graphs target a 25 ms update interval; manual graph values require
  configured message paths.
  **Developer > Show Graph Alignment Bounds** adds magenta inset boxes around
  both bars, their corner cells, and all four reserved trace title/value slots, including unused
  slots. It works with live or manual data, does not change spacing or reset
  paused views, and is saved with the panel (off by default). A non-interactive
  border overlay keeps the top-right guide visible above the control backgrounds
  in both MFD and ODrive graphs.
  Animate Gauges can be enabled separately; when both are enabled, they share
  the same simulation clock. Graph simulation uses and displays each signal's
  base units (including rad, rad/s, and Nm), regardless of configured trace unit labels or
  the gauges' display units.
  A carousel changes the left page and shows the saved RoboBall number (2, 3, or 4;
  default 4). CPU temperature and gear use centered vertical gauges with typography
  matched to the circular gauges where space permits. Click a gauge to enlarge it
  within the gauge section; click it again or press Escape to restore all gauges.
  Click the Navigation, Robot State Graph, or Gauges title to expand that section;
  click it again to restore the split view. The +/−/reset controls at the
  upper-right inside the gray gauge area adjust the whole gauge cluster, including
  circles, bars, labels, and spacing, in five-percentage-point steps from 75% to
  125%; reset restores 100%. The choice is saved, and oversize artwork remains
  clipped to the gauge section. Automatic sizing still determines the baseline;
  the controls themselves do not scale. They sit 4 px from the top/right edges
  and match graph-button sizing and the 75%-of-height control font.
  Click either temperature unit to switch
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
  saved base-unit ranges are unchanged. Continuous numeric readouts use rolling
  precision with rounding hysteresis; UND/OVR transitions are not hidden by it.
  Needles and warnings track live values.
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
  Clicking a measurement name opens a single-signal graph using the MFD's shared
  renderer: dark-grey plot, white zero line, smoothly rounded/padded Y scale,
  fixed corner bounds, and aligned top/bottom bars with MonoNumeric readouts.
  Playback and Y-lock icons, +/−, reset, pointer-centered mouse-wheel zoom, and
  drag-to-pan match the MFD. History retains fifteen seconds; default/reset
  show ten seconds, with a 250 ms minimum and fifteen-second maximum view.
  Hovering shows nearby historical values in the bottom bar, with a cursor
  confined to the plot; leaving restores the green live value, including while
  recording is paused. The measurement title occupies the top bar (there is no
  separate graph heading); clicking it still synchronizes all four quadrants.
  The bottom-right status matches MFD: green LIVE, muted LIVE when paused, and
  `-xx.xx s ago` while hovering. Cursor age is relative to the live or frozen
  frame end, not the wall clock.
  Bar text uses the same 75%-of-height, clipped font sizing and centered trace/
  side-aligned corner layout as MFD. Matching right-corner boxes reserve the
  controls and status space. **Developer > Show Graph Alignment Bounds** is a
  saved, off-by-default option outlining both bars and every cell in magenta
  without altering layout. In either panel, invalid-data warnings take precedence
  over LIVE/history text in the status cell; their full text remains in its tooltip.
  Click the bottom readout to cycle supported units across all drives.
  Changing units resets that graph's transient zoom and Y lock so old-unit bounds
  cannot clip the new units. Recorded samples are not converted or rewritten.
  Numeric telemetry remains accessible without continuously announcing each value
  update; discrete status and operation feedback retain their live announcements.
  Click the focused measurement title to sync that page and graph or zoom across all
  four quadrants; click the plot (without dragging) to return to the normal readout.
  The playback icon freezes and stops recording all graphs in the panel until
  resumed; live status continues updating, and resuming breaks the lines across
  the recording gap. Y locks remain independent per graph and clip out-of-range data.
  Graph history is transient, limited to one sample per 25 ms bucket, and starts
  over on a seek or topic change;
  playback pauses can still trigger the three-second NO DATA timeout. Use Foxglove's
  plot panel for longer histories. NO DATA grays the drive title block.
  Continuous numeric values use the common rolling precision and UND/OVR rules,
  independent of their units.
  Monospace numbers and separate unit columns reduce shifting as values change.
  All normal measurement names, values, and units use one shared fitted font size
  across all four drives, reserving room for the longest names and numeric formats.
  Font fitting responds to layout changes, not changing measurement values.
  Unit labels are limited to three characters. Click any velocity unit to toggle
  all drives between rps and rpm (1 rps = 60 rpm). Position units cycle through
  rev, rad, and deg (1 rev = 2*pi rad = 360 deg).
  Temperature units toggle between Celsius and Fahrenheit for both FET and motor
  temperatures on all drives.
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
  Developer animation samples, smooths, and records signed telemetry together
  every 25 ms, without automatically cycling faults; the manual fault-test settings
  remain available. Static manual scenarios remain available without animation.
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

## MFD standard graphs

| Graph | Trace | Unit | Message path |
| --- | --- | --- | --- |
| DRIVE STATES | Pitch Angle CMD | rad | `/cmd/robot_states.position[3]` |
| DRIVE STATES | Pitch Angle | rad | `/meas/robot_states.position[3]` |
| DRIVE STATES | Drive Velocity CMD | rad/s | `/cmd/robot_states.velocity[1]` |
| DRIVE STATES | Drive Velocity | rad/s | `/meas/robot_states.velocity[1]` |
| STEERING STATES | Pipe Angle CMD | rad | `/cmd/robot_states.position[0]` |
| STEERING STATES | Pipe Angle | rad | `/meas/robot_states.position[0]` |
| STEERING STATES | Pend Angle CMD | rad | `/cmd/robot_states.position[4]` |
| STEERING STATES | Pend Angle | rad | `/meas/robot_states.position[4]` |
| ACTUATOR TORQUES | Drive Torque | Nm | `/cmd/drive_torque.data` |
| ACTUATOR TORQUES | Steer Torque | Nm | `/cmd/steer_torque.data` |

The remaining two actuator-torque trace slots are unconfigured and simulated off.
Units label the source data; no conversion is applied.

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
