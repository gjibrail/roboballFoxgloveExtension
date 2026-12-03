# RAD RoboBall Extension: project handoff

Last updated: 2026-12-03. This document is a handoff, not a substitute for checking
the current source, `package.json`, and Foxglove layout. Update it when behavior,
assumptions, the build process, or project status changes.

## End-of-session status

Version 0.0.100 aligns graph unit labels with the panel's #78d1d6 cyan-blue and
adds saved panel-wide position (rev/rad/deg) and temperature (Celsius/Fahrenheit)
choices. Rev/rad use two decimals, deg uses rounded integers, and both temperature
units share one-decimal/four-digit formatting. Unit buttons work in normal,
focused, and paused graph views; defaults and existing velocity choices are
preserved. Fahrenheit graph conversion applies both scale and offset to raw
Celsius history before geometry calculations.
Lint, TypeScript, and 27 relevant tests passed. Mocked-browser checks verified
conversion/rounding, both temperature sensors across all drives, keyboard
cycling, selected settings, matching graph-unit/header colors, the plotted
32 F point for 0 C, and shared font sizing without clipping at 1000x720 and
504x520. Packaging installed the extension and reported refreshing Foxglove.
No visual Foxglove, installed Nasalization-font, or live-hardware check was made.
The complete ODRIVE regression suite (68 tests) also passed before publishing
these changes to GitHub.

Version 0.0.99 unifies normal measurement font fitting across all four drives,
limits unit labels to three characters, and adds a saved panel-wide rps/rpm
selection by clicking velocity units or using Measurements settings. RPS uses
two decimals, including 0.00 for tiny readings; RPM uses rounded integers through
four digits, with scientific notation only for overflow. Graphs and focused
views follow the selected units while smoothing and recording stay in raw rps.
Lint, TypeScript, and 23 relevant tests passed. Mocked-browser checks verified
one font size across all 24 normal rows (20 px at 1000x720 and 15 px at 504x520
with the default setting and no faults), stable sizing across value changes,
mixed status pages/fault rows, unit conversion/rounding, keyboard toggles,
saved selection, and switching units in focused and paused graph views.
Packaging installed the extension and reported refreshing Foxglove; no visual
Foxglove, installed Nasalization-font, or live-hardware check was made.

Version 0.0.98 rebalances normal measurement names, values, and units to a shared
75% base font size (20 px at the default setting), with more width for names.
Each row shrinks all three elements together on constrained layouts. Lint,
TypeScript, and 11 relevant tests passed. Mocked-browser checks of controller and
ODrive measurements at 1000x720 and 504x520 confirmed matching font sizes within
each row, no clipped text, and no horizontal page overflow. Packaging installed
the extension and reported refreshing Foxglove; no visual Foxglove or live-hardware
check was made.

Version 0.0.97 increases normal measurement numbers from 55% to 85% of the saved
font size, without changing labels, units, or saved settings. Lint, TypeScript,
and 11 relevant tests passed. Mocked-browser checks at 1000x720 and 504x520 found
22 px and 17 px numbers respectively, no clipping across sampled sign/scientific
notation changes, and stationary units. Packaging installed the extension and
reported refreshing Foxglove; no visual Foxglove or live-hardware check was made.

Version 0.0.96 stabilizes numeric readability with fixed decimal precision,
monospace measurement digits independent of label font, and separate stationary
unit columns. Lint, TypeScript, and 19 relevant tests passed. Mocked-browser checks
at 1000x720 and 504x520 verified fixed unit positions and unchanged numeric font
sizes across sampled values/sign changes, plus enlarged readouts and graph live
values. Packaging installed the extension and reported refreshing Foxglove; no
visual Foxglove or live-hardware check was performed.

Version 0.0.95 defaults all four index-monitoring settings to off for new layouts
and missing saved fields; saved true/false choices remain unchanged. Lint,
TypeScript, 15 targeted tests, and fresh/saved configuration checks passed.
Packaging installed the extension and reported refreshing Foxglove; no visual
Foxglove or live-hardware verification was performed.

Version 0.0.94 applies the independent implementation, performance, and UX review
improvements: post-commit Foxglove render completion, queue-based moving averages,
memoized endpoint options, quieter numeric live regions, and obsolete fault-latching
API cleanup. Lint, TypeScript, and all 58 focused ODRIVE tests passed, including
mocked render completion/cleanup ordering. A local four-drive 1 kHz smoothing
benchmark over three seconds improved from 272.6 ms to 12.7 ms; this is not an
end-to-end Foxglove performance measurement. Packaging installed the extension and
reported refreshing Foxglove. No visual Foxglove, live-hardware, or screen-reader
verification was performed. Existing resizing and index stale-timeout behavior
were intentionally retained.

Version 0.0.93 fixes the single-mapper index-counter assumption by checking each
mapper's index-GPIO configuration, then only its configured index counters. This
addresses passive commutation index search being obscured by an unused
load-position mapper. Lint, TypeScript, and all 55 focused ODRIVE tests passed.
The package was installed and the script reported refreshing Foxglove; no visual
Foxglove or live-hardware verification was performed.

On 2026-12-03, version 0.0.92 changed non-disarm faults to live rows and added a
300 ms moving average to numeric ODRIVE measurements. Lint, TypeScript, and all 48
focused ODRIVE tests passed. `npm run package` created the archive, installed the
extension, and reported refreshing Foxglove. The panel was not visually checked in
Foxglove or tested on live hardware.

On 2026-11-30, version 0.0.66 was packaged and installed locally, and the packaging
script reported refreshing Foxglove. The matching `.foxe` archive and installed
manifest were confirmed. Lint, TypeScript, focused tests, and mocked browser checks
passed during the last code change; no visual Foxglove or live-robot check was made.
The next session should start by reading this handoff and verifying current source
and settings. In particular, verify live ODrive topic availability, current firmware
error definitions, and the display in Foxglove before relying on its indications.
On 2026-12-01 the ODrive panel was changed to add advanced status and controls.
Version 0.0.67 passed lint, TypeScript and the focused ODrive tests, was packaged
and installed locally, and the script reported refreshing Foxglove. The archive
and installed manifest were confirmed and the installed bundle matched the build.
Mocked browser checks passed, but the changes have not been visually checked in
Foxglove or tested on live hardware. See the ODRIVE section for integration requirements.
Subsequent source changes refine the controls for ODrive Pro, add named state
selection, endpoint search, and save-and-reboot. Version 0.0.68 passed lint,
TypeScript, focused tests, and mocked browser checks, then was packaged and installed.
The archive and installed manifest were confirmed, the installed bundle matched the
build, and the script reported refreshing Foxglove. No visual Foxglove or live
hardware check was made.
Version 0.0.69 simplified the controls layout and added bulk configuration writes.
Lint, TypeScript, focused tests, and mocked browser checks passed. It was packaged
and installed, the archive and installed manifest were confirmed, the installed bundle
matched the build, and the script reported refreshing Foxglove. It was not visually
checked in Foxglove or tested on live hardware.
Version 0.0.70 refined configuration editing and added automatic firmware reads.
Lint, TypeScript, focused tests, and mocked browser checks passed. It was packaged
and installed, the archive and installed manifest were confirmed, the installed bundle
matched the build, and the script reported refreshing Foxglove. It was not visually
checked in Foxglove or tested on live hardware.
Version 0.0.71 refined the state dropdown and endpoint filtering and added cyan target
outlines. Lint, TypeScript, focused tests, and mocked browser checks passed. It was
packaged and installed, the archive and installed manifest were confirmed, the installed
bundle matched the build, and the script reported refreshing Foxglove. It was not
visually checked in Foxglove or tested on live hardware.
Version 0.0.72 added bulk configuration reads and developer-mode read/write simulation.
Lint, TypeScript, 19 focused tests, and mocked browser checks passed. It was packaged
and installed, the archive and installed manifest were confirmed, the installed bundle
matched the build, and the script reported refreshing Foxglove. It was not visually
checked in Foxglove or tested on live hardware.
Version 0.0.73 added page-title synchronization and on-demand historical disarm
details. Lint, TypeScript, 21 focused tests, and mocked browser checks passed. It was
packaged and installed, the archive and installed manifest were confirmed, the
installed bundle matched the build, and the script reported refreshing Foxglove.
It was not visually checked in Foxglove or tested on live hardware.
Version 0.0.74 replaced the detail button with an automatic yellow SUBERROR line.
Lint, TypeScript, 21 focused tests, and mocked browser checks passed. It was packaged
and installed, the archive and installed manifest were confirmed, the installed bundle
matched the build, and the script reported refreshing Foxglove. It was not visually
checked in Foxglove or tested on live hardware.
Version 0.0.75 abbreviated the SUBERROR text while retaining full tooltip and
accessible descriptions. Lint, TypeScript, 22 focused tests, and mocked browser
checks passed; all 20 known details fit at 10 px or larger in the 488 px-wide mocked
layout. It was packaged and installed, the archive and installed manifest were
confirmed, the installed bundle matched the build, and the script reported
refreshing Foxglove. It was not visually checked in Foxglove or tested on live hardware.
Version 0.0.76 added per-drive index monitoring through the ODrive Pro index-event
counter, with a manual-mode selector and a disable option for drives without an
index. Lint, TypeScript, and 23 focused tests passed. It was packaged and installed;
the archive and installed manifest were confirmed and the installed bundle matched
the build. The script reported refreshing Foxglove. It was not visually checked in
Foxglove or tested on live hardware; see the ODRIVE section for the counter caveat.
Version 0.0.77 moved the index warning into the shared error list, removed ERROR
and SUBERROR text prefixes, and compacted the fault rows. Lint, TypeScript, and 23
focused tests passed. It was packaged and installed; the archive and installed
manifest were confirmed and the installed bundle matched the build. The script
reported refreshing Foxglove. It was not visually checked in Foxglove or tested on
live hardware.
Version 0.0.78 made fault rows left-aligned and content-sized, with font-scaled,
tightly stacked line heights. Lint, TypeScript, and 23 focused tests passed. It was
packaged and installed; the script reported refreshing Foxglove. It was not visually
checked in Foxglove or tested on live hardware.
Version 0.0.79 uses aviation-convention-inspired red warning and amber caution
colors in the ODRIVE panel and records the reference palette below. Lint, TypeScript,
and 23 focused tests passed. It was packaged and installed; the script reported
refreshing Foxglove. It was not visually checked in Foxglove or tested on live hardware.
Version 0.0.80 restored the drive title banner's shared warning-yellow color, changed
MISSING INDEX to amber caution, and added per-drive fault latching with click/keyboard
clear behavior. Lint, TypeScript, and 24 focused tests passed. It was packaged and
installed; the script reported refreshing Foxglove. It was not visually checked in
Foxglove or tested on live hardware.
Version 0.0.81 orders red warnings above neutral rows and yellow cautions and colors
the drive title banner by the highest-severity displayed fault, using the software red
and yellow values. Lint, TypeScript, and 25 focused tests passed. It was packaged and
installed; the script reported refreshing Foxglove. It was not visually checked in
Foxglove or tested on live hardware.
Version 0.0.82 excludes live index status from fault latching and returns status topics
to NO DATA after three seconds without messages. Lint, TypeScript, and 26 focused tests
passed. It was packaged and installed; the script reported refreshing Foxglove. It was
not visually checked in Foxglove or tested on live hardware.
Version 0.0.83 makes advanced status the only ODRIVE source, adds a developer connection-
loss simulation, click-to-focus numeric readouts, and a four-digit display limit. Lint,
TypeScript, and 29 focused tests passed. It was packaged and installed; the archive and
installed manifest both report 0.0.83, and the installed bundle matches the build. The
script reported refreshing Foxglove. It was not visually checked in Foxglove or tested
on live hardware.
Version 0.0.84 groups connection-loss controls under Developer, grays the drive title
banner for NO DATA, and lets a focused measurement title sync that metric and page
across all quadrants. Clicking a page title still syncs pages and now clears all zoom.
Lint, TypeScript, formatting, and 29 focused tests passed. It was packaged and
installed; the archive and installed manifest both report 0.0.84, and the installed
bundle matches the build. The script reported refreshing Foxglove. It was not visually
checked in Foxglove or tested on live hardware.
Version 0.0.85 uses the link-hand cursor for both group synchronization controls and
clarifies their tooltips. Lint, TypeScript, and 29 focused tests passed. It was packaged
and installed, the installed bundle matches the build, and the script reported a
Foxglove refresh. The cursor was not visually checked in Foxglove.
Version 0.0.86 adds per-measurement quick graphs with group linking and a ten-second
auto-ranging history. Lint, TypeScript, and 34 focused tests passed. A mocked browser
check covered graph linking, closing, connection-loss recovery, and resizing. It was
packaged and installed; the archive exists, the installed bundle matches the build,
and the script reported refreshing Foxglove. It was not visually checked in Foxglove
or tested on live hardware.
Version 0.0.87 makes the graph clickable to exit, compacts the title and unit,
removes the time labels, and adds per-measurement pause/resume. Lint, TypeScript,
and 36 focused tests passed. Mocked browser checks covered pause gaps, continued
recording elsewhere, linking, resizing, connection loss, and playback seek. It was
packaged and installed; the archive exists, the installed bundle matches the build,
and the script reported refreshing Foxglove. It was not visually checked in Foxglove
or tested on live hardware.
Version 0.0.88 expands the graph to the available width, rounds axis bounds, and
makes pause/resume apply to all graph recording in the panel. Lint, TypeScript, and
36 focused tests passed. Mocked browser checks covered plot width, global pause,
background measurements, pause gaps, playback seek, and zero-time pause. It was
packaged and installed; the archive exists, the installed bundle matches the build,
and the script reported refreshing Foxglove. It was not visually checked in Foxglove
or tested on live hardware.
Version 0.0.89 centers graph titles, right-aligns pause/resume, includes zero on
the linear y-axis, and shows the latest live value. Lint, TypeScript, and 37 focused
tests passed. Mocked browser checks covered alignment, zero positioning, resize,
and live updates while paused. It was packaged and installed; the archive exists,
the installed bundle matches the build, and the script reported refreshing Foxglove.
It was not visually checked in Foxglove or tested on live hardware.
Version 0.0.90 moves the green live value to the graph's bottom right, places blue
units at the bottom center, makes pause/resume white, and animates signed telemetry
without cycling faults. Manual fault controls remain available. Lint, TypeScript,
and 40 focused tests passed. Mocked browser checks covered layout, global pause,
live updates, and manual faults. It was packaged and installed; the archive exists,
the installed bundle matches the build, and the script reported refreshing Foxglove.
It was not visually checked in Foxglove or tested on live hardware.
Version 0.0.91 holds index status between polls and latches observed transient faults
and reported historical disarms. Lint, TypeScript, and 45 focused tests passed.
Mocked browser checks covered polling, batched faults, delayed detail, timeout,
acknowledgment, and manual fault controls. It was packaged and installed; the archive
exists, the installed bundle matches the build, and the script reported refreshing
Foxglove. The changes still need a live-robot and Foxglove visual check.

## Starting on another computer

1. Clone [gjibrail/roboballFoxgloveExtension](https://github.com/gjibrail/roboballFoxgloveExtension)
   or transfer the entire source project, including this document, the lockfile,
   and `.github/copilot-instructions.md`. The project is tracked in Git on `main`.
2. Install Node.js/npm and Foxglove Studio. From the project root, run `npm ci` to
   install the locked dependencies. Nasalization is optional and must be installed
   on the machine to use that font; otherwise the panels fall back to monospace.
3. Open the project in VS Code. In a new Copilot chat, ask it to read this file and
   inspect the current code. The repository instructions file supplies stable project
   guidance; it does not restore the full chat transcript.
4. Validate, package, and install using the workflow below. Foxglove
   extensions and saved layouts/settings are local to the Foxglove environment;
   transferring the source alone does not guarantee their transfer.

The original chats came from a transferred VS Code workspace storage directory outside
the project. This document summarizes useful project history but is not a complete
transcript. Avoid committing private conversation logs, credentials, or unrelated files.
The existing `.gitignore` excludes dependencies, build output, and `.foxe` archives.

## Project and design

- Package `rad_ball`, display name **RAD RoboBall Extension**, publisher
  **Robotics Automation and Design Lab**. At this handoff, `package.json` is 0.0.75;
  the last confirmed local install was 0.0.75. Verify both on each machine.
- `src/index.ts` registers `ESTOP`, `CONTROLLER`, `BATTERY`, and `ODRIVE`.
- Panels use React, TypeScript, and the Foxglove extension SDK. The visual language
  uses a dark background, 8 px outer padding and gaps, 4 px card padding, text that
  shrinks to fit, configurable font size, and optional Nasalization. Manual developer
  settings let users test panel states without live ROS messages. In manual mode,
  a yellow triangular ribbon overlays the panel's upper-left corner without changing
  box dimensions. It uses the battery imbalance warning color; its white DEV text
  uses the panel font and follows the triangle's diagonal edge.
- `DevModeRibbon`, `FitText`, and `parseMessagePath` are shared from `src/ESTOPPanel.tsx`.
  The shared text helper defaults to white and supports an optional color.
- Settings are saved through Foxglove's panel state. Existing saved values can
  override new defaults; test fresh and existing layouts when defaults change.

## Panels

### ESTOP

Three enable indicators and four ODrive axis indicators, with configurable labels,
topic paths, font, and developer values. Default message paths:

| Indicator           | Default path                                |
| ------------------- | ------------------------------------------- |
| ESTOP/master enable | `/enabled.enabled`                          |
| Drive enable        | `/enabled.drive_enabled`                    |
| Steer enable        | `/enabled.steer_enabled`                    |
| Pitch 1             | `/pitch/odrv1/controller_status.axis_state` |
| Pitch 2             | `/pitch/odrv2/controller_status.axis_state` |
| Roll 1              | `/roll/odrv1/controller_status.axis_state`  |
| Roll 2              | `/roll/odrv2/controller_status.axis_state`  |

### CONTROLLER

Five indicators in one row. Defaults are:

| Indicator        | Default path                   | Built-in states                                                |
| ---------------- | ------------------------------ | -------------------------------------------------------------- |
| Controller       | `/joy/controller/current.data` | STANDARD, INVERTED, WATER, AIRBORNE, MPC, NONE                 |
| Controller Cue   | `/joy/controller/choice.data`  | STANDARD, INVERTED, WATER, AIRBORNE, MPC, NONE                 |
| Autonomy Cue     | `/joy/auton/mode.data`         | MANUAL, CRUISE, SPEEDTEST, FINGERPRINT, EIGHTS, JUMP, L1, NONE |
| Autonomy Execute | `/joy/auton/execute.data`      | TRUE, FALSE, NONE                                              |
| Control Platform | `/platform/control.data`       | BALL, DRIVESTAND, FLATSAT, FINGERPRINT, NONE                   |

Each indicator has a collapsed options group with flat numbered name/color fields,
including three spare slots. Spare names start blank and become their matching topic
values; spare colors have defaults. Built-in states retain their original match
values when renamed. Control Platform feedback also matches configured names, with
names taking precedence. There are no separate topics for spare states. The Developer
tab provides manual selections.

The Control Platform carousel cycles every nonblank name in its settings, in order,
including named spare slots, and wraps at either end. Settings edits take effect
without rebuilding. On a publish-capable live connection it publishes the name
exactly as entered (including case and spaces) in a `std_msgs/String` `data` field
to the configurable command topic (default `/set_control_platform`). The displayed
value remains based on the configured platform feedback topic. Arrows are disabled
without valid feedback, while awaiting fresh matching feedback, or when all names
are blank. If the received platform is not configured, the arrows select the first
or last configured name. Lack of matching feedback after three seconds is reported;
this feedback is not a formal acknowledgement of delivery. In manual mode the
arrows change only the manual value and never publish. Publishing errors and
unsupported connections are displayed in the card.

The command topic and the three known platform values were checked against
[`control_agent.cpp`](https://github.com/tamu-edu/rad_lab_roboball/blob/3859e5758e6ab0e923bce9869a914985176e2155/src/roboball/src/control_agent.cpp)
and [`constants.hpp`](https://github.com/tamu-edu/rad_lab_roboball/blob/3859e5758e6ab0e923bce9869a914985176e2155/src/roboball/include/constants.hpp).
The checked ROS source recognizes BALL, DRIVESTAND, and FLATSAT; it does not list
FINGERPRINT or NONE as valid platforms. The carousel does not validate names against
the robot, and by default it also includes FINGERPRINT and NONE. Remove or rename
unsupported entries in panel settings, and verify platform names and Foxglove bridge
publishing permissions on the actual robot before use.

### BATTERY

The battery panel is a dependency-free row of 10 live vertical cell-voltage bars,
without history. The BMS integration was based on
[`ros_tinybms` at `cac3076077a3079ad4fe20db13b2e30212420a81`](https://github.com/tamu-edu/ros_tinybms/tree/cac3076077a3079ad4fe20db13b2e30212420a81),
launched under `/tiny_bms/`. The repository may require access permissions.

| Default topic                   | Fields used                                                                             | Previously reported rate |
| ------------------------------- | --------------------------------------------------------------------------------------- | ------------------------ |
| `/tiny_bms/battery_diagnostics` | `cell_voltages`                                                                         | 5 seconds                |
| `/tiny_bms/battery_telemetry`   | `status`, `soc`, `pack_voltage`, `pack_current`; `bms_temp` is parsed but not displayed | 1 second                 |

Diagnostics contains up to 16 cell entries; the panel currently shows the first 10.
Nonpositive or unreadable voltages display as missing. Cell numbers do not indicate
balancing status.

The top ribbon shows status, state of charge, pack voltage, and current. The bottom
ribbon shows voltage spread in mV and flags imbalance in amber when it exceeds the
configured threshold. Both are optional. Manual mode provides cell inputs, scenarios,
status and current; the discharge simulation always starts disabled on reload.

Default LFP voltage settings are 3.00 V empty/bar bottom, 3.60 V full/bar top,
2.50 V critical low, 3.00 V warning low, 3.62 V warning high, and 3.65 V critical
high. The BMS configuration supplied during development (`BMS_SP.ecf`, outside the
project) listed 3.00/3.60 V full-discharge/full-charge points and 2.50/3.65 V
cutoffs. The 3.62 V warning is a UI choice. The allowed imbalance defaults to 15 mV,
but the original BMS setting's units were not confirmed. These values are display
defaults, not verified safety or control limits. Confirm them against the BMS and pack
documentation before using the panel for operational decisions.

Potential follow-ups, not approved requirements: verify imbalance units and actual
topic schemas/rates against live data; consider whether cell count should use
`detected_cells` and whether temperature or other diagnostics should be displayed.
The telemetry settings help still mentions temperature on the status line even though
the ribbon no longer displays it.

### ODRIVE

The ODRIVE panel has four quadrants: DRIVE 1 and 2 (pitch) across the top, and
STEER 1 and 2 (roll) across the bottom. The title banner is blue for idle and green
for closed loop when `odrive_status.active_errors` is zero. Any nonzero active error
mask takes priority and turns it yellow, even if controller data is missing. Otherwise
it remains gray for other or missing axis states and missing or invalid error data.
Title arrows independently cycle each card through CONTROLLER STATUS, ODRIVE
STATUS, and CONTROLS pages. Clicking a card's page title switches all four cards to
that page; page selections are saved. The ECAM-inspired readout uses dark gray data
boxes, thin labeled dividers, and aligned labels and values. These dividers do not
represent operating limits. Clicking a numeric readout expands it to fill the
available data area in its quadrant; clicking the enlarged value restores the normal
readout. Each quadrant can focus one value independently, while its title and fault
rows remain visible. Clicking a measurement name opens a lightweight graph in that
quadrant with an auto-ranging vertical axis and a ten-second window. The measurement
name is centered in the compact graph header, with units in blue at the bottom center.
Clicking the graph restores
the normal readout. PAUSE freezes all graphs in the panel and stops recording every
drive's measurements; RESUME restarts recording with a visible gap. Live status and
faults continue updating while graphing is paused. The graph fills the available width,
with rounded axis bounds, a zero baseline at its true position on a linear scale,
and a green bottom-right LIVE value from the latest status (which keeps updating during pause).
Clicking the focused measurement title synchronizes the same
page and value or graph across all quadrants. Clicking any page title still synchronizes pages
and clears focus on every quadrant. Both synchronization controls use the link-hand
cursor; individual readout zoom controls retain zoom cursors. A NO DATA status makes
the drive title banner gray.

Graph history is collected even while a graph is closed, is transient, and is sampled
at most once per 25 ms time bucket per drive. It uses message receive times and the
Foxglove playback clock, and resets history and graph pauses on seek, topic changes,
or manual-mode changes. Numeric measurement readouts and graph samples use a 300 ms
moving average to reduce real-time jitter; error masks and axis states remain raw.
The average uses per-field queues and running sums to avoid rescanning the window
on every incoming sample; duplicate timestamps, expiry, and resets are preserved.
Rapidly changing numeric readouts and chart values retain accessible labels but do
not issue live-region announcements for every update. Discrete status and control
feedback retain their existing announcements; other panels keep their defaults.
Closing a graph or changing pages does not resume recording; open a graph and press
RESUME to restart it.
Missing or non-finite fields and gaps longer than three seconds break graph lines.
Manual mode samples its simulated data every 200 ms. As with normal status, paused
playback can trigger the wall-clock NO DATA timeout. A linked graph remains selected
through NO DATA and reappears when data returns. Use Foxglove's plot panel for longer
or more detailed history.

Settings configure the topic prefixes `/pitch/odrv1`, `/pitch/odrv2`, `/roll/odrv1`,
and `/roll/odrv2` by default. The panel always reads `/odrive_status_advanced` under
each prefix, including when a status page is hidden. Saved status-source selections
and custom separate-topic paths are ignored; legacy controller-topic settings are
migrated to a prefix when the path provides one. The advanced message is required for
both status pages and controls continue to use the configured prefix.

The advanced message combines controller and ODrive status and adds electrical and
mechanical power, shown in watts on the ODrive page. The fork at
[`819fee6a`](https://github.com/tamu-edu/ros_odrive/tree/819fee6a49dea7b46e0bdec4fe9e3c46a8830143)
publishes it only after heartbeat, encoder, IQ, torque, error, temperature, bus, and
power CAN messages have arrived. `powers_msg_rate_ms` defaults to zero on ODrive;
enable it on the robot if advanced messages are needed. The panel does not
automatically fall back to separate topics. The fork README mentions
`detailed_disarm_reason`, but the checked message definition does not contain it.

The controller page shows position and velocity estimates, target and estimated
torque, and IQ setpoint and measured current from
[`ControllerStatus.msg` at `1d0bcbd8dc7e7f1cee13dc83ad2205255f6dfb82`](https://github.com/tamu-edu/ros_odrive/blob/1d0bcbd8dc7e7f1cee13dc83ad2205255f6dfb82/msg/ControllerStatus.msg):
axis state controls the banner color but is not displayed as a separate line;
procedure result and trajectory-done are not displayed. The ODrive page shows bus
voltage and current and FET and motor temperatures from
[`ODriveStatus.msg` at the same revision](https://github.com/tamu-edu/ros_odrive/blob/1d0bcbd8dc7e7f1cee13dc83ad2205255f6dfb82/msg/ODriveStatus.msg).

Both pages show nonzero `odrive_status.active_errors` in red only while those bits
remain active; cleared active errors disappear automatically. If controller data is
available but ODrive error status is not, the
controller page reports the error status as unavailable; malformed or missing error
fields are also reported rather than treated as clear. The title is gray when error
status is unknown, except that a known active error takes priority. Nonzero
`disarm_reason` bits are also captured and labeled LAST DISARM; they are historical,
not necessarily current faults.
Errors are decoded as a bitmask using the
[ODrive error reference](https://docs.odriverobotics.com/v/latest/fibre_types/com_odriverobotics_ODrive.html#ODrive.Error):
multiple known flags are shown separately and unknown bits are shown
in hexadecimal. `INITIALIZING` is normally a transient state, not necessarily a
fault. The controller status's heartbeat `Axis_Error` combines active errors and the
last disarm reason, so it is not used as the current active-error source. The mapping
follows current ODrive documentation; the `REQUESTED_CURRENT_TOO_HIGH` flag is absent
from the 0.6.9 reference. Check the robot's actual firmware and its error definitions.
Measurement readouts retain two decimal places for rev/rad position, rps velocity,
torque, current, and voltage, and one for temperatures and power. RPM velocity and
degree position use rounded integers, with scientific notation only when rounding
exceeds four digits.
RPS velocity rounds tiny readings to 0.00 at two decimals, suppressing negative
zero; RPM and degree position similarly round sub-integer readings to zero.
This rounding is display-only.
Numbers use the existing
monospace fallback font independently of the saved label font, and normal readouts
place right-aligned numbers and units in separate columns so units stay stationary.
Normal measurement names, numbers, and units share a base size of 75% of the
configured font size (20 px at the 26 px default). All normal rows across all four
drives use one fitted size, constrained by the smallest visible measurement row.
The three-column layout reserves space for the longest measurement names, signed
scientific numeric formats and INVALID, and up to three unit characters. Sizing
uses the definitions for both status pages and all selectable units, so changing values or units
does not independently resize rows. Enlarged values and chart annotations retain
their intentionally different sizing. Saved font settings are unchanged.

Unit labels are limited to three characters; velocity defaults to rps, replacing
rev/s. Clicking a velocity unit switches all four drives between rps and rpm
(1 rps = 60 rpm), including focused views and graphs, without closing those views.
The panel-wide selection is saved as `velocityUnit`, defaults to rps for layouts
without a saved choice, and is also editable in Measurements settings.
Position units cycle rev -> rad -> deg -> rev with 1 rev = 2*pi rad = 360 deg.
Angles retain accumulated turns rather than wrapping. The saved `positionUnit`
defaults to rev. Temperature units toggle Celsius/Fahrenheit for both FET and motor
on all four drives; Fahrenheit is Celsius*1.8 + 32, with the same one-decimal,
four-digit formatting as Celsius. Saved `temperatureUnit` defaults to Celsius.
Position and temperature choices are also editable in Measurements settings and
clickable in normal, focused, and graph views without closing those views.
Graph units use the same #78d1d6 cyan-blue as panel section labels.
Conversion is display-only: smoothing and graph recording retain raw rev, rps,
and Celsius, while readouts, graph samples and bounds are converted at render time.
Graph geometry applies the Fahrenheit offset before calculating ranges and paths.
Missing/invalid telemetry
remains missing/invalid; conversion overflow is INVALID and is not plotted.
Graph live values and enlarged values use the same precision and numeric font;
velocity, position, and temperature graph bounds follow their selected precision while other graph
axis bounds retain compact formatting. Values retain at most four numeric
digits, excluding decimal points and units. Scientific notation is used when
fixed-point display would exceed that limit or round a nonzero fixed-decimal
measurement (other than velocity) to zero.
Position is in rev, raw velocity in rev/s (displayed as rps or rpm), torque in Nm, current in A, bus
voltage in V, and temperatures in degrees C, as specified by
the [ODrive CAN protocol](https://docs.odriverobotics.com/v/latest/manual/can-protocol.html#messages).
Missing fields show `--`, invalid fields show `INVALID`, and malformed messages show
`INVALID DATA`.

When MISSING ESTIMATE is active or appears in the reported last disarm, both status
pages display a yellow historical-detail line. Fault lines use left-aligned color instead of ERROR or
SUBERROR prefixes and are stacked tightly without gaps for an ECAM-like readout. The
panel automatically reads
`axis0.detailed_disarm_reason` through the drive's `access_value` service and decodes
the supplied DetailedError enum, including unknown values. This endpoint describes
the **last disarm**, not necessarily the current active error; the line's tooltip
shows the full description and identifies it as historical. The line uses shorthand
such as VEL (velocity), EST (estimate), POS (position), CTRL (control), and CAL
(calibration); screen readers receive the full description. The detail must not be
interpreted as a confirmed current cause.

The [14 CFR 25.1322 flightcrew-alerting color convention](https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-25/subpart-F/section-25.1322)
specifies red for warnings and amber/yellow for cautions, but does not define universal
RGB values or guarantee an exact Airbus/Boeing color match. ODRIVE uses `#ff0000` for
warning red and `#ffbf00` for caution amber as visual approximations. MISSING INDEX
uses caution amber; INDEX STATUS UNAVAILABLE remains warning red. The drive title
banner uses the softer software red (`#c62828`) for a displayed warning and the
shared software yellow (`#b58900`) for cautions, with red taking precedence; with no
displayed fault, it retains the axis-state color. Fault rows are ordered with red
warnings first, neutral rows next, and yellow cautions last. The graph's LIVE value
uses the saved `#00ff00` green swatch. Keep `#ff00ff` (magenta) and `#00ffff` (cyan)
as future reference swatches; these colors are not assigned to ODRIVE faults.

Reported last-disarm reasons and their historical detail are retained per drive in
the panel session. Other fault rows, including active ODrive errors, status errors,
and index errors, are live and disappear when no longer reported. Click the error
box (or focus it and press Enter or Space) to clear historical disarm records; any
currently reported errors remain visible. An unchanged disarm mask stays
acknowledged; a later changed mask is captured. Identical repeated disarms without
an intervening mask change cannot be distinguished. This does not infer a disarm
from an idle transition, and cannot capture transient faults omitted by the robot's
ROS/CAN publishing. NO DATA status rows are live as well.
Error history resets when that drive's topic/source or manual-mode configuration
changes. This is panel-session state, not saved in the panel layout.

If the reported last-disarm mask is missing,
invalid, or does not include
MISSING ESTIMATE, the line reports that the detail is unavailable rather than
attributing an unrelated disarm. The pinned ROS status messages do not provide the
detail itself. The read uses the manually selected Pro firmware map (endpoint 219
for the bundled 0.6.11 maps and 242 for 0.6.12); verify firmware and hardware
independently. Duplicate prefixes, unavailable services, and unsupported hardware
are reported. A busy per-drive control lock is retried while detail is needed. A
detail query times out after ten seconds and a failed read is not retried until the
error, disarm, or relevant settings change. The panel cannot cancel a sent call;
its lock remains held until that call settles. A historical detail read can complete
after the active error clears, but results are discarded if acknowledged or superseded.
Developer settings select a simulated detail per drive;
manual mode never sends robot messages.

The advanced status topic has a wall-clock 3-second stale timeout. When no matching
message arrives before it expires, both status pages return to waiting/NO DATA. A
developer setting can simulate connection loss by ignoring one drive's status
messages; live mode then exercises the same timeout, while manual mode shows NO DATA
immediately. A seek clears status values and restarts the timeout for simulated lost
connections. The timeout also expires during paused playback because the extension
API does not expose a direct connection-state event. Verify topics, schemas, units,
and behavior with the live robot. The ODrive driver's README states that the
controller status is published after heartbeat, encoder, IQ, and torque CAN messages
have arrived; ODrive status requires error, temperature, and bus-voltage CAN messages.
Their rates depend on the configured periods, and disabling any required message can
prevent the corresponding ROS status from being published.
The [upstream ODrive ROS node documentation](https://github.com/odriverobotics/ros_odrive/tree/main/odrive_node)
describes the same ten status fields; the robot's pinned fork remains the source
used for this panel's schema.

The CONTROLS page calls `<prefix>/request_axis_state` with a selected named state.
The state number is secondary text in the dropdown; the response shows the returned
state, procedure result, and active errors without asserting success. It offers the
documented 0.6.11/0.6.12 state values,
including UNDEFINED (which falls through to idle) and experimental calibration states.
State requests can move the robot and require confirmation. Configuration access uses
`<prefix>/access_value`; choose a firmware, use Endpoint Filter to narrow the
Endpoint Group and Endpoint dropdowns by text or ID, then select the desired endpoint.
An incompatible group selection is cleared when the filter changes. Select Read or Write;
the typed value entry is enabled only in Write mode, while both operations use a target.
Firmware map selection defaults to 0.6.12-1 and is saved per drive. Only the
ODrive Pro 4.4.58 maps are used. Previously saved non-Pro hardware choices are
retained and block configuration access and saving until the user explicitly confirms
the drive is a Pro. Empty or absent hardware choices use Pro by default.
The `flat_endpoints.json` files were downloaded
2026-12-01 from the [ODrive firmware releases](https://docs.odriverobotics.com/releases/firmware)
for the four latest stable releases, 0.6.12-1, 0.6.12, 0.6.11-1 and 0.6.11,
for their public 4.4.58 Pro images; the previously downloaded non-Pro files remain
in the source tree but are no longer used. These are snapshots, not automatically
updated. Endpoint IDs can differ by hardware, firmware, or custom builds: verify the
firmware and hardware against the actual drive before
using the controls. Unsupported endpoint types such as uint64 are not callable;
bool, float32, int32, uint32, uint16, and uint8 are supported. Numeric writes require
finite values and the correct range. Read-only endpoints cannot be written.

The panel automatically reads each drive's firmware major, minor, revision, and
unreleased flag using `<prefix>/access_value`. The page title shows the last observed
base version; `*` means the unreleased flag was nonzero. Its tooltip includes the
reading time and status. These fields do not reliably distinguish release suffixes
such as `-1` or identify custom builds, and are not continuously refreshed. They do
not select or verify the configuration map. Endpoint IDs 10, 11, 12, and 14 for
these fields match the four bundled Pro catalogs, but can differ on custom firmware;
verify them and the actual drive independently. Failed calls retry after 30 seconds.
The ROS node can wait indefinitely for an offline drive, leaving `FW WAIT` and
blocking further controls for that drive in this panel; the panel cannot cancel a
sent call. Changing the prefix or enabling developer mode stops subsequent firmware
reads but cannot cancel one already in flight.

Configuration reads and writes can target the current drive, both drives on its pitch
or roll axis, or all four. Target starts at None; choosing a target outlines those
drive cards in cyan. Selecting read targets immediately switches their cards to
Controls. Each card displays its latest live or simulated read and any per-drive
error. Results are hidden if the drive's prefix, firmware, hardware, or developer
mode no longer matches. Reads use each target's selected firmware map and run
concurrently, so one waiting or invalid target does not prevent other results.
Duplicate selected live prefixes produce errors on the affected cards. Target and
outlines remain until every read settles; an indefinitely waiting ROS call may keep
them active.

Only one card can have a target selection, and other selections are blocked while
its operation is in flight. Once the operation completes or fails, Target resets to
None and the outlines clear. Cancelling write confirmation or failing validation
before sending leaves the selection available for correction. State requests and
Save & Reboot remain per-drive. Before a write, the panel validates each selected
drive's prefix, Pro hardware, writable
endpoint, and type, and resolves its endpoint ID from its individually selected
firmware. Confirmation lists the targets and IDs; verify the physical hardware and
firmware for every target. Duplicate target prefixes are rejected. Writes are sent
sequentially and stop on the first failure or readback mismatch; the panel reports
completed drives and an uncertain failed drive, with no automatic rollback. Settings
changes, developer mode, or leaving the initiating controls page stop subsequent
writes, but cannot cancel a request already sent. In this panel, overlapping control
operations on selected drives are blocked while a bulk write is active; other panels
or clients are not coordinated. Saving must be requested separately for each drive.

Writes require confirmation and display the service readback or a mismatch. Deploy
the fork at 819fee6a or a compatible later revision: the originally referenced
7f2c7276 revision has unsafe integer decoding and unreliable write readback. The newer
node waits indefinitely for CAN responses and matches SDOs by endpoint and transaction
stage, not an independent request identifier. A missing or unrelated response may
leave requests waiting or make readback unreliable. The panel reports a long wait
without retrying or claiming cancellation; an in-flight call may continue even if the
page changes, the panel closes, or the connection drops. Verify changes independently
on the robot before retrying. Manual developer mode never calls services or publishes.
It supplies typed simulated read values and retains simulated writes per drive and
endpoint in memory for the panel session; these values are not saved to the layout
or sent to hardware. Unsupported live connections report that service calls are
unavailable.

Save & Reboot publishes `odrive_can/RebootMessage` with `action: 1` to
`<prefix>/reboot_message`. It requires publishing support, and asks for explicit
confirmation that the drive is idle and that saving will reboot it and interrupt
operation. The panel cannot verify idleness or delivery, and reports only that the
request was published, not that saving succeeded. Verify the drive independently.
Manual developer mode disables publishing as well as service calls. The CAN behavior
is documented in the [ODrive protocol](https://docs.odriverobotics.com/v/0.6.12/manual/can-protocol.html#reboot).

Index monitoring is disabled by default for each drive and can be enabled per drive
under Index Monitoring. Each polling cycle reads `config.use_index_gpio` for both
`axis0.commutation_mapper` and `axis0.pos_vel_mapper` through
`<prefix>/access_value`, then reads `n_index_events` only for configured index
mappers. Any configured mapper with a zero count displays **MISSING INDEX** until
all configured mappers have positive counts. An unused load-position mapper does
not hold the warning after passive commutation index search succeeds.
If neither mapper has an index GPIO configured, no missing-index warning is shown;
the status tooltip explicitly reports that configuration rather than claiming a
physical index was found. Fault rows remain left-aligned and content-sized.
Polling waits until the preceding cycle settles and then waits at least one second
before the next cycle. The last result stays visible while polling; a failed read or
ten seconds without a successful response shows INDEX STATUS UNAVAILABLE until a
successful read. The four bundled Pro 4.4.58 maps (0.6.11 through 0.6.12-1)
do not expose `axis0.encoder.index_found`; the event counter is the available proxy.
[`use_index_gpio`](https://docs.odriverobotics.com/v/0.6.12/fibre_types/com_odriverobotics_ODrive.html#ODrive.Mapper.Config.use_index_gpio)
takes effect on reboot; reported configuration can differ from applied behavior
until rebooted. Verify the configured GPIOs and firmware map against each drive.
ODrive documents that this counter also increments on `set_abs_pos()` calls, so a
positive count is not proof that the physical index was detected if the robot uses
that operation. The user accepted this caveat. Manual mode simulates index-found
status per drive without service calls. Unsupported maps and failed calls are shown
as index-check errors rather than treated as a missing or found index.

The Developer settings offer independent running, idle, error, and no-data samples
for each drive and synthesize values on both pages. Manual mode unsubscribes from the
ROS topics and shows the DEV ribbon.
Developer > Simulated Connection Loss groups the per-drive status-loss toggles; live
mode ignores a drive's status messages until the three-second stale timeout, while
manual mode immediately shows NO DATA for the selected drive.
Optional animation varies sample telemetry without cycling axis states or faults.
In the running scenario, position, velocity, torque, IQ, bus current, and power
vary through positive and negative values; voltage and temperatures remain positive.
Animation respects the selected scenario and fault code, sends no robot messages,
and resets to off on reload. Under Developer > Simulated Error Codes, each drive has a numeric
selector and previous/next actions for the documented single flags and zero. Choosing
a running or idle scenario resets that drive's error to zero; Error sets it to 1;
No Data retains it. Multiple live error flags are decoded, but the developer selector
simulates one flag at a time. Appearance settings control the font and font size. The
grid scrolls when the panel is too small to fit all quadrants or multiple errors.

## Validate, package, and install

Run from the project root:

```powershell
npm run lint
npx tsc --noEmit
```

`npm run lint:fix` applies automatic edits; use it only when intended. The focused
ODrive tests can be run with `node --test tests\odriveErrors.test.cjs tests\odriveIndex.test.cjs tests\odriveTopics.test.cjs tests\odriveService.test.cjs tests\odriveFirmware.test.cjs tests\odriveNumber.test.cjs tests\odriveGraph.test.cjs tests\odriveMeasurements.test.cjs tests\odriveSimulation.test.cjs`
(Node 24, or another version with built-in TypeScript stripping). No automated panel
test suite is configured in `package.json`. For meaningful UI changes, also
open Foxglove and test the affected panels, resizing, settings, and developer modes;
check live messages when available.

On the transferred Windows machine, a shell may not inherit the newly installed Node
PATH. If `node` or `npm` is not found but Node is installed, refresh the current
PowerShell process before running commands:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
```

In this development environment, package and install changes after validation:

```powershell
npm run package
```

**Side effects:** `prepackage` increments the patch version in the package files;
packaging creates a `.foxe` archive; `postpackage` deletes older matching local
archives, installs the extension, deletes older matching Foxglove installs, and
attempts to focus and refresh a Foxglove window with Ctrl+R on Windows. The refresh
is best-effort and does not fail packaging; check its output and refresh manually if
needed. Backup older artifacts separately if they must be retained. `npm run build`
also increments the patch version. `npm run local-install` installs and cleans older
matching installs but does not run the package refresh script.

The 0.0.66 run passed lint, typecheck, and focused error and topic-migration tests,
packaged and installed, and reported a Foxglove refresh. Mocked browser checks covered
the page labels, removal of the result row, carousel navigation, and error display.
Earlier checks covered both subscriptions, active-error clearing and invalid values,
historical disarm suppression, saved and legacy settings, playback seek, animation,
No Data, units, multiple errors, and resizing.
The panel was not visually checked in Foxglove or against a live robot.
The battery panel was not visually checked in Foxglove or against a live BMS. Builds
should not be treated as proof of live robot or BMS behavior.

## Version history

Version increments occur on build as well as package, so a version number alone does
not prove a completed install or a distinct feature. The initial `CHANGELOG.md` only
records 0.0.0 as alpha testing. The entries below use the recovered conversation and
handoff evidence; gaps are intentionally not invented.

| Version      | Recorded change or status                                                                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.0.0        | Initial changelog describes alpha testing.                                                                                                                                               |
| 0.0.1-0.0.38 | Earlier ESTOP development; see the individual snapshot inventory below.                                                                                                                  |
| 0.0.39       | Test package and install on the transferred Windows machine.                                                                                                                             |
| 0.0.40       | Added default ESTOP enable and ODrive axis topic paths.                                                                                                                                  |
| 0.0.41       | Added the five-indicator CONTROLLER panel and shared helpers.                                                                                                                            |
| 0.0.42       | No reliable standalone change/install attribution in the current handoff evidence.                                                                                                       |
| 0.0.43       | CONTROLLER editable option names/colors and spare slots; Windows post-install refresh added.                                                                                             |
| 0.0.44       | No reliable standalone change/install attribution in the current handoff evidence.                                                                                                       |
| 0.0.45       | Simplified CONTROLLER options into collapsed indicator groups; spares use the same topic.                                                                                                |
| 0.0.46       | Flattened options into numbered name/color fields with blank spare names.                                                                                                                |
| 0.0.47       | Added the draft BATTERY panel, 10 bars, and developer scenarios/simulation.                                                                                                              |
| 0.0.48       | Refined battery defaults and imbalance indication from the supplied BMS configuration.                                                                                                   |
| 0.0.49       | Added `/tiny_bms/` diagnostics and telemetry integration, balancing data, and status line.                                                                                               |
| 0.0.50       | Balancing cell numbers turned blue; simplified battery status and imbalance ribbons.                                                                                                     |
| 0.0.51       | Added Control Platform arrows and ROS command publishing; packaged, installed, and reported a Foxglove refresh.                                                                          |
| 0.0.52       | Carousel uses configured nonblank names for ROS requests; packaged, installed, and reported a Foxglove refresh.                                                                          |
| 0.0.53       | Added yellow developer-mode borders to panel boxes; packaged, installed, and reported a Foxglove refresh.                                                                                |
| 0.0.54       | Replaced developer-mode borders with a DEV corner ribbon; packaged, installed, and reported a Foxglove refresh.                                                                          |
| 0.0.55       | Darkened the DEV ribbon and angled its white text in the selected font; packaged, installed, and reported a Foxglove refresh.                                                            |
| 0.0.56       | Matched the DEV ribbon color to the battery imbalance warning; packaged, installed, and reported a Foxglove refresh.                                                                     |
| 0.0.57       | Removed battery cell-number balancing highlights; packaged, installed, and reported a Foxglove refresh.                                                                                  |
| 0.0.58       | Added the four-quadrant ODRIVE status panel and developer simulation; packaged, installed, and reported a Foxglove refresh.                                                              |
| 0.0.59       | Refined ODRIVE banners and color-grouped status lines; packaged, installed, and reported a Foxglove refresh.                                                                             |
| 0.0.60       | Simplified ODRIVE data lines, added units and three-significant-figure formatting; packaged, installed, and reported a Foxglove refresh.                                                 |
| 0.0.61       | Decoded ODRIVE error flags and added developer error selectors; packaged, installed, and reported a Foxglove refresh.                                                                    |
| 0.0.62       | Added ODRIVE banner state colors and simulated state cycling; packaged, installed, and reported a Foxglove refresh.                                                                      |
| 0.0.63       | Changed ODRIVE data boxes to dark gray and highlighted nonzero errors in red; packaged, installed, and reported a Foxglove refresh.                                                      |
| 0.0.64       | Added an ECAM-inspired grouped ODRIVE readout; packaged, installed, and reported a Foxglove refresh.                                                                                     |
| 0.0.65       | Added per-drive ODRIVE status pages, topic prefixes, and current active-error reporting; packaged, installed, and reported a Foxglove refresh.                                           |
| 0.0.66       | Named the ODRIVE status pages and removed the controller result row; packaged, installed, and reported a Foxglove refresh.                                                               |
| 0.0.67       | Added ODRIVE advanced status and per-drive state/configuration controls; packaged, installed, and reported a Foxglove refresh.                                                           |
| 0.0.68       | Refined ODRIVE Pro controls, state selection, endpoint search, and save-and-reboot; packaged, installed, and reported a Foxglove refresh.                                                |
| 0.0.69       | Simplified ODRIVE controls and added per-axis and four-drive configuration writes; packaged, installed, and reported a Foxglove refresh.                                                 |
| 0.0.70       | Refined configuration controls and added automatic reported firmware display; packaged, installed, and reported a Foxglove refresh.                                                      |
| 0.0.71       | Refined state and endpoint selectors and added cyan write-target outlines; packaged, installed, and reported a Foxglove refresh.                                                         |
| 0.0.72       | Added bulk configuration reads and developer-mode read/write simulation; packaged, installed, and reported a Foxglove refresh.                                                           |
| 0.0.73       | Added page synchronization and on-demand historical disarm details; packaged, installed, and reported a Foxglove refresh.                                                                |
| 0.0.74       | Replaced the disarm-detail button with an automatic yellow SUBERROR line; packaged, installed, and reported a Foxglove refresh.                                                          |
| 0.0.75       | Abbreviated SUBERROR text while retaining full descriptions; packaged, installed, and reported a Foxglove refresh.                                                                       |
| 0.0.76       | Added per-drive index monitoring using the ODrive Pro index-event counter and a manual-mode simulator; packaged, installed, and reported a Foxglove refresh.                             |
| 0.0.92       | Made non-disarm faults transient and smoothed ODRIVE telemetry with a 300 ms moving average; packaged, installed, and reported a Foxglove refresh. |
| 0.0.93       | Automatically selected configured index mappers to track passive commutation index search; packaged, installed, and reported a Foxglove refresh. |
| 0.0.94       | Reviewed ODRIVE render completion, smoothing performance, endpoint rendering, numeric accessibility, and fault API cleanup; packaged, installed, and reported a Foxglove refresh. |
| 0.0.95       | Defaulted per-drive index monitoring to off while preserving saved settings; packaged, installed, and reported a Foxglove refresh. |
| 0.0.96       | Stabilized measurement precision, numeric font, and unit positions; packaged, installed, and reported a Foxglove refresh. |
| 0.0.97       | Increased normal measurement numeric font size while retaining shrink-to-fit and compact labels/units; packaged, installed, and reported a Foxglove refresh. |
| 0.0.99       | Unified measurement sizing, limited units to three characters, and added saved rps/rpm switching with velocity-specific rounding; packaged, installed, and reported a Foxglove refresh. |
| 0.0.100      | Matched graph-unit label blue and added saved Celsius/Fahrenheit and rev/rad/deg selections with converted graphs; packaged, installed, and reported a Foxglove refresh. |
| 0.0.91       | Stabilized index polling and captured observed transient faults and historical disarms; packaged, installed, and reported a Foxglove refresh. |
| 0.0.90       | Refined graph live value, units and pause colors; animated signed telemetry without automatic fault cycling; packaged, installed, and reported a Foxglove refresh. |
| 0.0.89       | Centered graph titles, right-aligned pause, added a linear zero baseline and a live value; packaged, installed, and reported a Foxglove refresh. |
| 0.0.88       | Expanded graph width, rounded axis bounds, and made graph pause/resume panel-wide; packaged, installed, and reported a Foxglove refresh. |
| 0.0.87       | Compacted quick graphs, made them clickable to exit, and added per-measurement pause/resume; packaged, installed, and reported a Foxglove refresh. |
| 0.0.86       | Added ten-second auto-ranging ODRIVE quick graphs with per-drive and linked controls; packaged, installed, and reported a Foxglove refresh. |
| 0.0.85       | Matched group synchronization cursors and clarified their tooltips; packaged, installed, and reported a Foxglove refresh. |
| 0.0.84       | Grouped connection-loss controls, grayed the title banner for NO DATA, and synchronized metric zoom across quadrants; page-title sync clears zoom; packaged, installed, and reported a Foxglove refresh. |
| 0.0.83       | Made advanced status the only ODRIVE source; added connection-loss simulation, click-to-focus readouts, and a four-digit display limit; packaged, installed, and reported a Foxglove refresh. |
| 0.0.82       | Excluded live index status from fault latching and added three-second status-topic stale detection; packaged, installed, and reported a Foxglove refresh.                                |
| 0.0.81       | Ordered red warnings above cautions and colored drive banners by the highest-severity fault using software colors; packaged, installed, and reported a Foxglove refresh.                 |
| 0.0.80       | Restored drive-banner warning yellow, made MISSING INDEX a caution, and added clearable per-drive fault latching; packaged, installed, and reported a Foxglove refresh.                  |
| 0.0.79       | Applied aviation-convention-inspired red and amber fault colors and documented future green, magenta, and cyan reference swatches; packaged, installed, and reported a Foxglove refresh. |
| 0.0.78       | Made fault rows left-aligned and content-sized, with tightly stacked line heights; packaged, installed, and reported a Foxglove refresh.                                                 |
| 0.0.77       | Moved the index warning into the error list, removed ERROR/SUBERROR prefixes, and compacted fault rows; packaged, installed, and reported a Foxglove refresh.                            |

### Early version inventory

The transferred VS Code chat-editing storage contains archived `package.json`
snapshots. They establish that these version numbers appeared in a manifest, but do
not reliably identify the feature changes or whether a particular version was
successfully packaged and installed. Automated patch versioning makes that distinction
especially important. The transferred chat describes the evolution of ESTOP,
including layouts, labels, colors, installation automation, and version bumping, but
the available evidence does not tie those changes reliably to individual versions.

| Version | Recoverable note                                                     |
| ------- | -------------------------------------------------------------------- |
| 0.0.1   | Manifest snapshot; display name was RAD ESTOP Extension.             |
| 0.0.2   | No manifest snapshot found; changes and install status unknown.      |
| 0.0.3   | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.4   | Manifest snapshot; automatic patch increment on `build` was present. |
| 0.0.5   | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.6   | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.7   | Manifest snapshots; version-specific changes unknown.                |
| 0.0.8   | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.9   | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.10  | Manifest snapshots; version-specific changes unknown.                |
| 0.0.11  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.12  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.13  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.14  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.15  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.16  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.17  | No manifest snapshot found; changes and install status unknown.      |
| 0.0.18  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.19  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.20  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.21  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.22  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.23  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.24  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.25  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.26  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.27  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.28  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.29  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.30  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.31  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.32  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.33  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.34  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.35  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.36  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.37  | Manifest snapshot; version-specific changes unknown.                 |
| 0.0.38  | Manifest snapshot; display name was RAD RoboBall Extension.          |
