# RAD RoboBall Extension: project handoff

Last updated: 2026-12-01. This document is a handoff, not a substitute for checking
the current source, `package.json`, and Foxglove layout. Update it when behavior,
assumptions, the build process, or project status changes.

## End-of-session status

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

## Starting on another computer

1. Transfer or clone the entire source project, including this document, the lockfile,
   and `.github/copilot-instructions.md`. This folder was not a Git repository when
   the handoff was created. A private Git repository is recommended; it has not yet
   been initialized or pushed.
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

| Indicator | Default path |
| --- | --- |
| ESTOP/master enable | `/enabled.enabled` |
| Drive enable | `/enabled.drive_enabled` |
| Steer enable | `/enabled.steer_enabled` |
| Pitch 1 | `/pitch/odrv1/controller_status.axis_state` |
| Pitch 2 | `/pitch/odrv2/controller_status.axis_state` |
| Roll 1 | `/roll/odrv1/controller_status.axis_state` |
| Roll 2 | `/roll/odrv2/controller_status.axis_state` |

### CONTROLLER

Five indicators in one row. Defaults are:

| Indicator | Default path | Built-in states |
| --- | --- | --- |
| Controller | `/joy/controller/current.data` | STANDARD, INVERTED, WATER, AIRBORNE, MPC, NONE |
| Controller Cue | `/joy/controller/choice.data` | STANDARD, INVERTED, WATER, AIRBORNE, MPC, NONE |
| Autonomy Cue | `/joy/auton/mode.data` | MANUAL, CRUISE, SPEEDTEST, FINGERPRINT, EIGHTS, JUMP, L1, NONE |
| Autonomy Execute | `/joy/auton/execute.data` | TRUE, FALSE, NONE |
| Control Platform | `/platform/control.data` | BALL, DRIVESTAND, FLATSAT, FINGERPRINT, NONE |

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

| Default topic | Fields used | Previously reported rate |
| --- | --- | --- |
| `/tiny_bms/battery_diagnostics` | `cell_voltages` | 5 seconds |
| `/tiny_bms/battery_telemetry` | `status`, `soc`, `pack_voltage`, `pack_current`; `bms_temp` is parsed but not displayed | 1 second |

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
represent operating limits.

Settings configure the topic prefixes `/pitch/odrv1`, `/pitch/odrv2`, `/roll/odrv1`,
and `/roll/odrv2` by default. The default status source is `/odrive_status_advanced`
under each prefix, including when a status page is hidden. Settings can instead select
the previous separate `/controller_status` and `/odrive_status` topics. Existing saved
controller paths ending in `/controller_status` migrate to prefixes. An older
nonstandard controller path is retained for the separate-topic mode and identified in
the setting's help text; enter a prefix to replace it. If its prefix cannot be
determined, advanced status, ODrive status, and controls need a prefix.

The advanced message combines controller and ODrive status and adds electrical and
mechanical power, shown in watts on the ODrive page. The fork at
[`819fee6a`](https://github.com/tamu-edu/ros_odrive/tree/819fee6a49dea7b46e0bdec4fe9e3c46a8830143)
publishes it only after heartbeat, encoder, IQ, torque, error, temperature, bus, and
power CAN messages have arrived. `powers_msg_rate_ms` defaults to zero on ODrive:
enable it on the robot if advanced messages are needed. Otherwise select separate
topics; the panel does not automatically fall back. The fork README mentions
`detailed_disarm_reason`, but the checked message definition does not contain it.

The controller page shows position and velocity estimates, target and estimated
torque, and IQ setpoint and measured current from
[`ControllerStatus.msg` at `1d0bcbd8dc7e7f1cee13dc83ad2205255f6dfb82`](https://github.com/tamu-edu/ros_odrive/blob/1d0bcbd8dc7e7f1cee13dc83ad2205255f6dfb82/msg/ControllerStatus.msg):
axis state controls the banner color but is not displayed as a separate line;
procedure result and trajectory-done are not displayed. The ODrive page shows bus
voltage and current and FET and motor temperatures from
[`ODriveStatus.msg` at the same revision](https://github.com/tamu-edu/ros_odrive/blob/1d0bcbd8dc7e7f1cee13dc83ad2205255f6dfb82/msg/ODriveStatus.msg).

Both pages show nonzero `odrive_status.active_errors` in red and omit the error line
when it is zero. If controller data is available but ODrive error status is not, the
controller page reports the error status as unavailable; malformed or missing error
fields are also reported rather than treated as clear. The title is gray when error
status is unknown, except that a known active error takes priority. The historical
`disarm_reason` mask is not displayed.
Errors are decoded as a bitmask using the
[ODrive error reference](https://docs.odriverobotics.com/v/latest/fibre_types/com_odriverobotics_ODrive.html#ODrive.Error):
multiple known flags are shown separately and unknown bits are shown
in hexadecimal. `INITIALIZING` is normally a transient state, not necessarily a
fault. The controller status's heartbeat `Axis_Error` combines active errors and the
last disarm reason, so it is not used as the current active-error source. The mapping
follows current ODrive documentation; the `REQUESTED_CURRENT_TOO_HIGH` flag is absent
from the 0.6.9 reference. Check the robot's actual firmware and its error definitions.
Floating-point values use three significant figures (including trailing zeroes), with
position in rev, velocity in rev/s, torque in Nm, current in A, bus voltage in V,
and temperatures in degrees C, as specified by
the [ODrive CAN protocol](https://docs.odriverobotics.com/v/latest/manual/can-protocol.html#messages).
Missing fields show `--`, invalid fields show `INVALID`, and malformed messages show
`INVALID DATA`.

When MISSING ESTIMATE is active, both status pages display a yellow **SUBERROR**
line immediately after that error. The panel automatically reads
`axis0.detailed_disarm_reason` through the drive's `access_value` service and decodes
the supplied DetailedError enum, including unknown values. This endpoint describes
the **last disarm**, not necessarily the current active error; the line's tooltip
shows the full description and identifies it as historical. The line uses shorthand
such as VEL (velocity), EST (estimate), POS (position), CTRL (control), and CAL
(calibration); screen readers receive the full description. The detail must not be
interpreted as a confirmed current cause. If the reported last-disarm mask is missing,
invalid, or does not include
MISSING ESTIMATE, the line reports that the detail is unavailable rather than
attributing an unrelated disarm. The pinned ROS status messages do not provide the
detail itself. The read uses the manually selected Pro firmware map (endpoint 219
for the bundled 0.6.11 maps and 242 for 0.6.12); verify firmware and hardware
independently. Duplicate prefixes, unavailable services, and unsupported hardware
are reported. A busy per-drive control lock is retried while the error remains
active; a failed service read is not retried until the error or relevant settings
change. The node may wait indefinitely and the panel cannot cancel a sent call.
Results are discarded if the error clears or the drive's relevant settings or
disarm reason change. Developer settings select a simulated detail per drive;
manual mode never sends robot messages.

Values remain displayed until replaced, topics change, or playback seeks; there is
no stale-data timeout or connection-health indicator. Verify topics, schemas, units,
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

The Developer settings offer independent running, idle, error, and no-data samples
for each drive and synthesize values on both pages. Manual mode unsubscribes from the
ROS topics and shows the DEV ribbon.
Optional animation cycles idle, closed loop, and error samples every four seconds,
offset between drives, without publishing. No Data stays unchanged. During the error
phase it uses that drive's selected error, or 1 if zero is selected. Turning animation
off restores the configured scenarios and error selections; animation resets to off on
reload. Under Developer > Simulated Error Codes, each drive has a numeric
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
ODrive tests can be run with `node --test tests\odriveErrors.test.cjs tests\odriveTopics.test.cjs tests\odriveService.test.cjs tests\odriveFirmware.test.cjs`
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

| Version | Recorded change or status |
| --- | --- |
| 0.0.0 | Initial changelog describes alpha testing. |
| 0.0.1-0.0.38 | Earlier ESTOP development; see the individual snapshot inventory below. |
| 0.0.39 | Test package and install on the transferred Windows machine. |
| 0.0.40 | Added default ESTOP enable and ODrive axis topic paths. |
| 0.0.41 | Added the five-indicator CONTROLLER panel and shared helpers. |
| 0.0.42 | No reliable standalone change/install attribution in the current handoff evidence. |
| 0.0.43 | CONTROLLER editable option names/colors and spare slots; Windows post-install refresh added. |
| 0.0.44 | No reliable standalone change/install attribution in the current handoff evidence. |
| 0.0.45 | Simplified CONTROLLER options into collapsed indicator groups; spares use the same topic. |
| 0.0.46 | Flattened options into numbered name/color fields with blank spare names. |
| 0.0.47 | Added the draft BATTERY panel, 10 bars, and developer scenarios/simulation. |
| 0.0.48 | Refined battery defaults and imbalance indication from the supplied BMS configuration. |
| 0.0.49 | Added `/tiny_bms/` diagnostics and telemetry integration, balancing data, and status line. |
| 0.0.50 | Balancing cell numbers turned blue; simplified battery status and imbalance ribbons. |
| 0.0.51 | Added Control Platform arrows and ROS command publishing; packaged, installed, and reported a Foxglove refresh. |
| 0.0.52 | Carousel uses configured nonblank names for ROS requests; packaged, installed, and reported a Foxglove refresh. |
| 0.0.53 | Added yellow developer-mode borders to panel boxes; packaged, installed, and reported a Foxglove refresh. |
| 0.0.54 | Replaced developer-mode borders with a DEV corner ribbon; packaged, installed, and reported a Foxglove refresh. |
| 0.0.55 | Darkened the DEV ribbon and angled its white text in the selected font; packaged, installed, and reported a Foxglove refresh. |
| 0.0.56 | Matched the DEV ribbon color to the battery imbalance warning; packaged, installed, and reported a Foxglove refresh. |
| 0.0.57 | Removed battery cell-number balancing highlights; packaged, installed, and reported a Foxglove refresh. |
| 0.0.58 | Added the four-quadrant ODRIVE status panel and developer simulation; packaged, installed, and reported a Foxglove refresh. |
| 0.0.59 | Refined ODRIVE banners and color-grouped status lines; packaged, installed, and reported a Foxglove refresh. |
| 0.0.60 | Simplified ODRIVE data lines, added units and three-significant-figure formatting; packaged, installed, and reported a Foxglove refresh. |
| 0.0.61 | Decoded ODRIVE error flags and added developer error selectors; packaged, installed, and reported a Foxglove refresh. |
| 0.0.62 | Added ODRIVE banner state colors and simulated state cycling; packaged, installed, and reported a Foxglove refresh. |
| 0.0.63 | Changed ODRIVE data boxes to dark gray and highlighted nonzero errors in red; packaged, installed, and reported a Foxglove refresh. |
| 0.0.64 | Added an ECAM-inspired grouped ODRIVE readout; packaged, installed, and reported a Foxglove refresh. |
| 0.0.65 | Added per-drive ODRIVE status pages, topic prefixes, and current active-error reporting; packaged, installed, and reported a Foxglove refresh. |
| 0.0.66 | Named the ODRIVE status pages and removed the controller result row; packaged, installed, and reported a Foxglove refresh. |
| 0.0.67 | Added ODRIVE advanced status and per-drive state/configuration controls; packaged, installed, and reported a Foxglove refresh. |
| 0.0.68 | Refined ODRIVE Pro controls, state selection, endpoint search, and save-and-reboot; packaged, installed, and reported a Foxglove refresh. |
| 0.0.69 | Simplified ODRIVE controls and added per-axis and four-drive configuration writes; packaged, installed, and reported a Foxglove refresh. |
| 0.0.70 | Refined configuration controls and added automatic reported firmware display; packaged, installed, and reported a Foxglove refresh. |
| 0.0.71 | Refined state and endpoint selectors and added cyan write-target outlines; packaged, installed, and reported a Foxglove refresh. |
| 0.0.72 | Added bulk configuration reads and developer-mode read/write simulation; packaged, installed, and reported a Foxglove refresh. |
| 0.0.73 | Added page synchronization and on-demand historical disarm details; packaged, installed, and reported a Foxglove refresh. |
| 0.0.74 | Replaced the disarm-detail button with an automatic yellow SUBERROR line; packaged, installed, and reported a Foxglove refresh. |
| 0.0.75 | Abbreviated SUBERROR text while retaining full descriptions; packaged, installed, and reported a Foxglove refresh. |

### Early version inventory

The transferred VS Code chat-editing storage contains archived `package.json`
snapshots. They establish that these version numbers appeared in a manifest, but do
not reliably identify the feature changes or whether a particular version was
successfully packaged and installed. Automated patch versioning makes that distinction
especially important. The transferred chat describes the evolution of ESTOP,
including layouts, labels, colors, installation automation, and version bumping, but
the available evidence does not tie those changes reliably to individual versions.

| Version | Recoverable note |
| --- | --- |
| 0.0.1 | Manifest snapshot; display name was RAD ESTOP Extension. |
| 0.0.2 | No manifest snapshot found; changes and install status unknown. |
| 0.0.3 | Manifest snapshot; version-specific changes unknown. |
| 0.0.4 | Manifest snapshot; automatic patch increment on `build` was present. |
| 0.0.5 | Manifest snapshot; version-specific changes unknown. |
| 0.0.6 | Manifest snapshot; version-specific changes unknown. |
| 0.0.7 | Manifest snapshots; version-specific changes unknown. |
| 0.0.8 | Manifest snapshot; version-specific changes unknown. |
| 0.0.9 | Manifest snapshot; version-specific changes unknown. |
| 0.0.10 | Manifest snapshots; version-specific changes unknown. |
| 0.0.11 | Manifest snapshot; version-specific changes unknown. |
| 0.0.12 | Manifest snapshot; version-specific changes unknown. |
| 0.0.13 | Manifest snapshot; version-specific changes unknown. |
| 0.0.14 | Manifest snapshot; version-specific changes unknown. |
| 0.0.15 | Manifest snapshot; version-specific changes unknown. |
| 0.0.16 | Manifest snapshot; version-specific changes unknown. |
| 0.0.17 | No manifest snapshot found; changes and install status unknown. |
| 0.0.18 | Manifest snapshot; version-specific changes unknown. |
| 0.0.19 | Manifest snapshot; version-specific changes unknown. |
| 0.0.20 | Manifest snapshot; version-specific changes unknown. |
| 0.0.21 | Manifest snapshot; version-specific changes unknown. |
| 0.0.22 | Manifest snapshot; version-specific changes unknown. |
| 0.0.23 | Manifest snapshot; version-specific changes unknown. |
| 0.0.24 | Manifest snapshot; version-specific changes unknown. |
| 0.0.25 | Manifest snapshot; version-specific changes unknown. |
| 0.0.26 | Manifest snapshot; version-specific changes unknown. |
| 0.0.27 | Manifest snapshot; version-specific changes unknown. |
| 0.0.28 | Manifest snapshot; version-specific changes unknown. |
| 0.0.29 | Manifest snapshot; version-specific changes unknown. |
| 0.0.30 | Manifest snapshot; version-specific changes unknown. |
| 0.0.31 | Manifest snapshot; version-specific changes unknown. |
| 0.0.32 | Manifest snapshot; version-specific changes unknown. |
| 0.0.33 | Manifest snapshot; version-specific changes unknown. |
| 0.0.34 | Manifest snapshot; version-specific changes unknown. |
| 0.0.35 | Manifest snapshot; version-specific changes unknown. |
| 0.0.36 | Manifest snapshot; version-specific changes unknown. |
| 0.0.37 | Manifest snapshot; version-specific changes unknown. |
| 0.0.38 | Manifest snapshot; display name was RAD RoboBall Extension. |
