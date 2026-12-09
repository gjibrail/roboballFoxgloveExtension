# RAD RoboBall Extension: project handoff

Last updated: 2026-12-09. This document is a handoff, not a substitute for checking
the current source, `package.json`, and Foxglove layout. Update it when behavior,
assumptions, the build process, or project status changes.

## End-of-session status

Version 0.0.166 unifies continuous measurements across MFD gauges/graphs,
ODrive live/focused/graph views, and Battery telemetry/statistics. Precision
rolls by magnitude through `0.XX`, `X.XX`, `XX.X`, and `XXX`, including carries
such as 9.999 -> 10.0 and 99.96 -> 100. Formatting follows unit conversion.
Zero (including negative zero) is 0.00; nonzero magnitude below 0.01 is UND;
magnitude at least 999.5 is OVR. Flags apply to either sign; ordinary negative
readings retain their minus sign. Missing/invalid states remain unchanged.
Gear and event/statistic counts remain discrete integers; identifiers,
configuration inputs, static gauge endpoints, and timestamps are unchanged.
Raw graph history and smoothing are preserved; gauge hysteresis resets its
comparison when precision or range-flag state changes. Graph values reserve
five fixed MonoNumeric glyph cells, accommodating signs and decimal points.

Magenta top-right graph guides now include a pointer-transparent border overlay
above opaque button backgrounds, shared by MFD and ODrive. Guide toggles do not
change geometry or paused state. Lint, TypeScript, and 72 focused tests passed.
A mocked browser checked rolling/carry/UND/OVR transitions without trace-cell
movement, MFD gauge and Battery telemetry formatting, integer gear, and ODrive
graph values. A screenshot confirmed the guide above the icons; real pointer
clicks exercised pause, Y lock, zoom, and reset. Guide dimensions and visible
button hit targets passed at 960x720, 640x480, and 320x240 in both graph panels.
At 320x240 ODrive retains its existing minimum-content clipping, so only visible
controls were hit-tested there. Preview roots were unmounted.
Packaging installed 0.0.166 and reported refreshing Foxglove; native rendering
has not been visually verified. Archive, installed, and workspace bundle SHA-256:
`8433f210a16d70aa7775a9240bd71f6f6b1f47633bf3c1abbe481f7ee3594bfc`.

Version 0.0.165 moves the MFD gauge sizing controls out of the heading and
into the gray gauge section, inset 4 px from its top/right edges. The group is
an unscaled overlay outside the transformed artwork, with the same cyan glyphs,
button sizing, and 75%-of-height font as the graph controls. When graphs are
visible, it measures their bar height and control width, including compact
layouts; otherwise it uses the shared configured graph-bar sizing helper.
The containing layout is observed for resizing. Gauge auto-fit geometry,
saved 75%-125% sizing in five-point steps, reset, and heading expansion remain
unchanged. Controls remain available in navigation and focused gauge views.
Lint, TypeScript, and 51 focused panel/gauge/shared-graph tests passed.
A mocked browser checked top/right placement, unobstructed hit targets, and
matching button dimensions/fonts at font sizes 12, 26, and 36 across 960x720,
640x480, 480x360, and 320x240. Real pointer clicks changed scale and reset it;
the controls stayed unscaled while artwork grew 5%, including expanded/focused
and navigation checks. Preview roots were unmounted and temporary files removed.
Packaging installed 0.0.165 and reported refreshing Foxglove; native rendering
has not been visually verified. Archive, installed, and workspace bundle SHA-256:
`28478e9c9106c436d381ed52fc6571d69255d924ab37668d66659e00d6f4848b`.

Version 0.0.164 sets the shared MFD/ODrive graph-bar font size to 75% of
the available bar height, including control glyphs/icons. It applies both
initially and after bar resizing. Bar dimensions, equal columns, alignment,
clipping, and saved settings are unchanged.
Lint, TypeScript, and 24 focused shared-graph/ODrive adapter tests passed.
Packaging installed 0.0.164 and reported refreshing Foxglove; native rendering
has not been visually verified. Archive, installed, and workspace bundle SHA-256:
`ef1e6fe8d684ccc45ebba0d18ddb6d0b738ac97ec3dd81f7f34b60ade0fb342e`.

Version 0.0.163 gives the shared MFD/ODrive graph bars equal-width reserved
trace columns, independent of title length. MFD always reserves four; ODrive
still uses one. Top/bottom bars share the same column definition, including
matching controls/status corner boxes. Left/right corner contents align to their
respective side; trace titles and values are centered. One font size, derived
from the measured bar height, applies to all bar text and control glyphs.
Overflow clips instead of reducing individual text sizes; full text remains in
tooltips. Navigation's existing width/height fitting is unchanged.
Invalid-data warnings take precedence over LIVE/history in the single-height
status cell rather than splitting it into differently sized text rows.
Both panels now have saved Developer > Show Graph Alignment Bounds settings,
off by default. Guides cover both bars and every corner/trace cell: 14 boxes
per MFD graph (42 across three), eight per ODrive graph (32 across four).
Toggling guides does not change geometry or reset paused views.

The upper-right of the MFD Gauges heading now has +/minus/reset controls.
Saved `gaugeScalePercent` defaults to 100 and accepts 75 through 125 in
five-percentage-point steps; reset restores 100 and end-limit buttons disable.
The entire circular/vertical gauge cluster, labels, spacing, and hit targets
scale together around the section center, outside the existing automatic-fit
transforms. Oversize artwork remains clipped to the gauge section, and the
heading controls stay unscaled. Graph stroke width remeasures after scaling.
Split, expanded/wide, and focused circular/vertical layouts remain supported.

Lint, TypeScript, and 85 focused tests passed, including saved/invalid scale
restoration and ODrive guide persistence. A mocked full-panel browser checked
equal trace widths (within CSS pixel rounding), matching corner dimensions,
height-limited uniform fonts, clipping, and unchanged geometry when guides
toggle at 960x720, 640x480, 480x360, and 320x240 for both panels.
Measured gauge circles, bars, labels, and spacing grew exactly 5% (within
measurement precision); reset matched baseline, 75/125 limits worked, focused
circles/bars and wide layouts scaled correctly, and a real pointer unit-switch
click succeeded at 105%. Graph strokes tracked gauge scaling.
Packaging installed 0.0.163 and reported refreshing Foxglove. Native rendering
has not been visually verified. Archive, installed, and workspace bundle SHA-256:
`cef614c736d2cfc79b29ab1e9d38248afec7d7527376c24b5b371e648ed9dd1f`.

Version 0.0.162 moves the ODrive measurement title into the top
bar and remove the separate heading row. The title still links all drive
quadrants to that measurement/page; enlarged numeric readout headings are unchanged.
Both ODrive and MFD now show green LIVE in the bottom-right corner, muted LIVE
while paused without a cursor, or a two-decimal cursor age such as `-7.50 s ago`.
Age uses the current graph frame's end (`data.now`), including its frozen end
when paused; there is no wall-clock age timer. Pan/zoom affects the cursor's
historical timestamp, not that reference. Fixed-width numeric cells and the
bundled MonoNumeric font keep ages aligned with the reserved controls column.
Invalid-data warnings remain visible alongside the status.
MFD Developer > Show Graph Alignment Bounds is a saved boolean, off by default.
It outlines both bars and all four title/value slots, including unused slots,
with magenta inset boxes. It works outside manual mode, changes no layout,
and does not remount paused graphs.
Lint, TypeScript, and 58 focused tests passed. A mocked full-panel browser
checked ODrive title linking/removal of its extra row, live/paused colors,
frozen cursor ages with all MFD graphs paused, 30 guide boxes across three
graphs (including unused slots), unchanged geometry when toggled, and aligned
bars/right-corner status at three panel sizes for both panel types.
Packaging installed 0.0.162 and reported refreshing Foxglove. Native rendering
has not been visually verified. Archive, installed, and workspace bundle SHA-256:
`b3a4585b7e952fe201100ce5113c38bbbc8cfb373c64c22932f7de66a2d0cc22`.

Version 0.0.161 rebuilds ODrive graphs using the MFD renderer in single-trace mode, with
matching playback/Y-lock icons, white zero line, smooth padded/rounded bounds,
fixed bars, plot-only historical cursor, wheel/button zoom, reset, and drag pan.
ODrive now retains fifteen seconds of history, defaults/resets to ten seconds,
and supports the same 250 ms minimum view. Plotting is edge-to-edge within its
dark-grey card; bars retain 4 px side padding and the graph 4 px top/bottom padding.
Existing synchronized recording pause, live readouts during pause, unit changes
across drives, measurement-title synchronization, and click-to-close are retained.
Only a click, not a drag, closes the plot. LIVE/CURSOR identifies the bottom-bar
readout; supported units can be changed by clicking that readout. Unit changes
reset transient zoom/Y lock to avoid old-unit bounds; seeks and source changes
also remount graph interaction state. Raw history stays in base units.
Developer animation now uses one 25 ms clock to generate, smooth, and record
each sample, rather than independent 200 ms display/recording timers. The
300 ms measurement average, signed signal formulas, saved scenarios/faults,
static manual values, and no-data controls are preserved.
A mocked full-panel browser measured 40 plot updates in one second (24.99 ms
mean), 401 visible points at ten seconds, about 202 at five seconds, and 601
at the fifteen-second cap. It checked pause-all with continuing live values,
wheel zoom, drag preservation, cursor bounds, independent Y lock, unit reset,
click-to-close, and bar alignment/edge-to-edge plots at three panel sizes.
Lint, TypeScript, and 56 focused tests passed. Packaging installed 0.0.161
and reported refreshing Foxglove. Native rendering has not been visually verified.
Archive, installed, and workspace bundle SHA-256:
`192e6b2a8df4a4896c334c078437988e8d9563a03c388ea10f03012b3311df14`.

Version 0.0.160 makes clicking an MFD plot toggle aligned cursors across all visible graphs; a second
click restores hovered-only mode. Shared cursor positions follow the pointer
and each graph's own time window, preserving independent pause/zoom/pan. Values
in the affected bottom bars use historical samples while hovering; leaving the
plots restores live values. Cursor lines stay inside plots. Movement of at least
4 px is treated as a drag and pans without toggling. Cursor mode is transient
and resets on page, graph-source, or graph-count changes.
Lint, TypeScript, and 36 focused tests passed. A mocked browser checked
hover/shared/single transitions, historical readouts, cursor bounds, drag panning
without toggles, moving between graphs, and control isolation. Packaging installed
0.0.160 and reported refreshing Foxglove; native rendering remains unverified.
Archive, installed, and workspace bundle SHA-256:
`acae2d9f2a5c2b3605b139a24c02cc267f45bd7cddff09f3c446099912b46869`.

Version 0.0.159 gives MFD graph top/bottom bars 4 px left/right padding; the plot remains
edge-to-edge. Existing 4 px internal top/bottom padding, exterior margins, and
8 px inter-graph gaps are unchanged. New panels default to the graph page;
valid saved graph/navigation choices remain respected.
Lint, TypeScript, and 35 focused tests passed, including bar-only padding and
fresh/saved page behavior. Packaging installed 0.0.159 and reported refreshing
Foxglove; native rendering remains unverified. Archive, installed, and workspace
bundle SHA-256:
`1e69e5d2ef27804fe58969aa4f4571d76dc2b57fafabc46b1801b0f3853c8dce`.

Version 0.0.158 gives MFD graphs 4 px internal top/bottom padding and no internal left/right
padding. The corrected exterior margins, 8 px inter-graph gaps, and hidden graph
headings are unchanged.
Lint, TypeScript, and 35 focused tests passed. Packaging installed 0.0.158 and
reported refreshing Foxglove; native rendering remains unverified.
Archive, installed, and workspace bundle SHA-256:
`54fb18b5e9c80b2805ad642e5fa07f495577801f1d0ed3b0554fd83fd9f7fb75`.

Version 0.0.157 removes MFD graph mode's 8 px wrapper inset on top of the panel's
existing 8 px outer padding. Vertical graph gaps remain 8 px; navigation padding
is unchanged. Per-graph headings are hidden and their former space returns to
the plot. Saved graph titles and their settings remain available, and trace
names still appear in the top bars.
Lint, TypeScript, and 35 focused tests passed. A mocked full-panel browser
measured a single 8 px left outer margin, zero additional stack edge insets,
8 px inter-graph gaps, and hidden graph headings at three sizes.
Packaging installed 0.0.157 and reported refreshing Foxglove; native rendering
remains unverified. Archive, installed, and workspace bundle SHA-256:
`dd0d7c803e5eff8d4d919762639f25cb9558235a6fcfe9a7e8050a6058069171`.

Version 0.0.156 removes the extra 4 px padding inside each stacked MFD graph tile.
The existing 8 px outer spacing and vertical gaps remain. Displayed trace titles
abbreviate whole words Angle/Torque/Velocity to A/T/V, including previously saved
titles; stored titles, graph headings, units, and message paths are unchanged.
Lint, TypeScript, and 34 focused tests passed. Packaging installed 0.0.156 and
reported refreshing Foxglove; native rendering remains unverified.
Archive, installed, and workspace bundle SHA-256:
`dd70a2019ce84d92aba2148478f58218d40a5521fcc26e8f9cfbb37eab9429cd`.

Version 0.0.155 makes new MFD graph configurations default to three titled presets: DRIVE STATES
(pitch command/measurement and drive velocity command/measurement), STEERING
STATES (pipe and pendulum command/measurement), and ACTUATOR TORQUES (drive/steer
torque, with two trace slots off). Exact numeric paths and units are listed in
README.md and verified by focused live-message parsing tests. Graph titles are
editable and displayed above the trace bars. `rad/s` readouts use two decimals.
Developer graph simulation now defaults to corresponding smooth robot-state and
torque signals in rad/rad/s/Nm, rather than gauge signals. Legacy gauge simulation
choices remain available; the new signals are synthetic, not a dynamics model.
Saved graph choices (including intentional blanks), legacy graph paths/counts,
and valid simulation choices are preserved. For an existing panel, use Robot
State Graphs > Restore standard graphs to replace graph settings and simulation
selections; manual/animation enable flags and unrelated panel settings stay intact.
Lint, TypeScript, and 33 focused tests passed. A mocked full-panel browser preview
loaded the actual fonts, streamed four/four/two traces, checked units, titles,
restore, pause, and alignment/cursor boundaries at three sizes. Packaging installed
0.0.155 and reported refreshing Foxglove; native rendering remains unverified.
Archive, installed, and workspace bundle SHA-256:
`75674e76484be0aed59a8d016d628bacdebf3dadd8545b12820094fa6dcfb0e9`.

Version 0.0.154 makes MFD graphs retain and zoom out to fifteen seconds (50% beyond the old maximum);
the default and reset view remain ten seconds. ODrive history stays at ten seconds.
Fixed readout formats are `-xx.x` mph/Nm, `-xx.xx` m/s/A/V, `-x.xx` rad/psi,
and `-xxx.x` deg/C/F/°C/°F. Two or three graphs use separate dark-grey tiles
with 4 px card padding and 8 px gaps over the panel background; one graph retains
its prior layout.
Lint, TypeScript, and 31 focused tests passed. A mocked browser using the bundled
fonts measured tile padding and gaps for two and three graphs at multiple sizes,
and checked button/wheel zoom-out, the cap, reset, and formatted readouts.
Packaging installed 0.0.154 and reported refreshing Foxglove; native rendering
remains unverified. Archive, installed, and workspace bundle SHA-256:
`e6904fbc0d7c709a905309dfc7b8b9dbf7ae29f79d74b6254b315800683e1829`.

Version 0.0.153 makes MFD graph trace readouts reserve fixed character slots, including the sign:
`-xx.xx` for mph/m/s, `-xxx.x` for deg/C/F/°C/°F, and `-x.xx` for psi.
Unused leading positions are blank, and each glyph occupies a fixed-width cell
to prevent decimal and unit jitter. Missing values retain the same reserved
width; larger values expand without truncation. Other units retain three
significant digits with a minimum eight-character field. Data and Y scales are
unchanged.
Lint, TypeScript, and 29 focused tests passed. Browser measurements using the
actual bundled font confirmed stable decimal and unit positions across positive,
negative, and missing values at 700, 310, and 240 px widths. Packaging installed
0.0.153 and reported refreshing Foxglove; native rendering remains unverified.
Archive, installed, and workspace bundle SHA-256:
`37abc4b799fe59aadfcd1b13977da8299c487f3bc99dd4f55553bf590621bd46`.

Version 0.0.152 uses the bundled Nasalization MonoNumeric font for MFD graph
values and Y bounds, and rounds displayed trace values to three significant
digits and Y bounds to two without modifying plotted data. Lint, TypeScript, and
28 focused graph tests passed. Packaging installed 0.0.152 and reported
refreshing Foxglove; native rendering remains unverified. Archive, installed,
and workspace bundle SHA-256:
`83b9599e945a121d924402ad105e2c54313b236ad4c77591dcdb15b474666660`.

Version 0.0.151 gives MFD graphs fixed aligned title and value columns in separate
top and bottom bars. Values show the latest retained sample or a nearby historical
sample while hovering; the cursor stays between the bars. Pause also freezes
snapshot values. Unavailable or invalid values show `--`. Lint, TypeScript, and
27 focused graph tests passed. A mocked browser checked alignment at multiple
sizes, cursor confinement, pause, lock, and wheel zoom. Packaging installed
0.0.151 and reported refreshing Foxglove; native rendering remains unverified.
Archive, installed, and workspace bundle SHA-256:
`6009e7f9b0cc17145a5893934efcd2e82d6659cd3b7ef450d2f2fda80f447a07`.

Version 0.0.150 restores rounded corner Y bounds, removes Y ticks, makes the zero
line white, and adds configurable colored trace titles and display-only units.
Cursor readouts contain only values and units; simulated traces show their base
units. Lint, TypeScript, and 26 focused graph tests passed. A mocked browser
checked corner positions, colored titles, four cursor values, locking, and
multiple sizes. Packaging installed 0.0.150 and reported refreshing Foxglove;
native rendering remains unverified. Archive, installed, and workspace bundle
SHA-256:
`bfe45d697c6a0bf3c6fea5da66828b3f236f8838bb110c4ada4a485c9ad36bb4`.

Version 0.0.149 moves MFD Y-axis labels and ticks outside the plot, adds a
per-graph Y-axis lock, and removes horizontal grid lines other than zero. Lint,
TypeScript, and 23 focused graph tests passed. A mocked browser checked axis
placement at two sizes, independent locking and clipping, data loss, pause,
wheel zoom, and panning. Packaging installed 0.0.149 and reported refreshing
Foxglove; native rendering remains unverified. Archive, installed, and workspace
bundle SHA-256:
`abeb2ee4f71ea22dd0c4b885a446f58ae8ad73c0c21a718e5b84464de946b7e1`.

Version 0.0.148 uses pause/play icons and the dark grey panel background for MFD
graphs, adds pointer-centered mouse-wheel zoom, and adds roughly 10% Y-axis
padding with rounded, positioned tick labels. Lint, TypeScript, and 22 focused
graph tests passed. A mocked browser checked wheel zoom, pause/resume, backgrounds,
tick positions, and tile sizes. Packaging installed 0.0.148 and reported refreshing
Foxglove; native rendering remains unverified. Archive, installed, and workspace
bundle SHA-256:
`ad3b23c1d274202a2be28ab422365327213ccd36ed942cf62cec37a77b15de2d`.

Version 0.0.147 smooths MFD graph Y-axis transitions, maintains 8 px outer
padding and tile gaps, and removes top and bottom grid lines. Lint, TypeScript,
and 20 focused graph tests passed. A mocked browser measured spacing for one to
three graphs at three sizes and checked scale transitions, outlier containment,
pause, zoom, and stroke widths. Packaging installed 0.0.147 and reported refreshing
Foxglove; native rendering remains unverified. Archive, installed, and workspace
bundle SHA-256:
`e1d6733c02d93c2d5086abe13084666b28e80905918a517108222d40199ab800`.

Version 0.0.146 targets 25 ms simulated graph updates instead of 250 ms and
removes the unconfigured Graph 1 manual-value fallback. Lint, TypeScript, and
22 focused graph tests passed. A mocked browser showed no unconfigured traces
and 81 points per trace over two seconds across three simulated graphs. Packaging
installed 0.0.146 and reported refreshing Foxglove; native rendering remains
unverified. Archive, installed, and workspace bundle SHA-256:
`bbdb99bed85beeb762eeedb6f331dacf02b0e5d1931b858ec75f0b1fe55f3b1b`.

Version 0.0.145 adds independently selectable simulated gauge signals to each
MFD graph trace in developer mode. Graph and gauge animation can run separately
or share a simulation clock. Lint, TypeScript, and 48 focused MFD tests passed.
A mocked browser checked three four-trace streams, signal selection, pause, and
gauge synchronization. Packaging installed 0.0.145 and reported refreshing
Foxglove; native rendering and live-robot values remain unverified. Archive,
installed, and workspace bundle SHA-256:
`a5423e58968625c01831efea38683c1f7a17bf728d792d4e4ddf812b9b025697`.

Version 0.0.144 adds up to three MFD graph tiles with four independently colored
numeric traces each, shared scales, pause, zoom, pan, and cursor values. The saved
single graph path migrates to the first trace. Graph strokes follow rendered gauge
width. Lint, TypeScript, and 47 focused MFD tests passed. Mocked browser checks
covered pause/resume, zoom, pan, cursor, sizing, and gauge-stroke matching at
three panel sizes; the full-panel preview used a fallback font. Packaging installed
0.0.144 and reported refreshing Foxglove; native rendering and live-robot values
remain unverified. Archive, installed, and workspace bundle SHA-256:
`8b1edf315bb577927cfd17c18904b6cb5500af844cf346c48eb69d7790e7c3b0`.

Version 0.0.143 removes the normal-view command tick and matches both circular
needle widths and the pivot diameter to the number-box stroke, keeping rounded
needle tips aligned with the ring's inner edge. CMD mode and tracking shading
remain available. Lint, TypeScript, and 27 focused MFD tests passed. Packaging
installed 0.0.143 and reported refreshing Foxglove; native rendering and live-robot
values remain unverified. Archive, installed, and workspace bundle SHA-256:
`b6abee96d9ab09c90f054911f9b800595acb9f845d999f057613643bf1776f10`.

Version 0.0.142 bottom-aligns CMD and TRUE labels above the box, increases bar
label clearance, and centers the command marker at both clamped endpoints.
The existing circular-box stroke center was verified at the needle pivot.
Lint, TypeScript, and 27 focused MFD tests passed. Mocked browser checks measured
these alignments and clearances across split, wide, and focused views. Packaging
installed 0.0.142 and reported refreshing Foxglove; native Foxglove and live-robot
values remain unverified. Archive, installed, and workspace bundle SHA-256:
`5d121ce7e562ee39ecd534160d55c98a883bd1e41e3721e683fc7f1f40dbbf08`.

Version 0.0.141 restores a white pivot, draws the tick-width magenta command
marker above the ring and other artwork, aligns rounded needle tips to the
ring's inner edge, brightens TRUE, matches the wide-layout column gaps, and
centers focused circular gauges vertically. Lint, TypeScript, and 27 focused
MFD tests passed. Mocked browser checks measured gaps, centering, unit stability,
and bar interactions across multiple sizes. Packaging installed 0.0.141 and
reported refreshing Foxglove; native Foxglove and live-robot values remain
unverified. Archive, installed, and workspace bundle SHA-256:
`5108b01aaab60d6c4e597cfb049b27fc7903c297f028154188eb20c73ec56735`.

Version 0.0.140 puts the magenta pivot under the measured needle, makes the
command marker follow the ring thickness, changes TRUE to cyan, reserves fixed
endpoint space for split-view focused dials, and centers focused bars by title
and number box. Lint, TypeScript, and 27 focused MFD tests passed. Mocked browser
checks covered focused layouts at five sizes, signed three-digit endpoints,
unit stability, and marker layering; a very narrow full-section focused dial
can still clip an endpoint, since its sizing was left unchanged. Packaging
installed 0.0.140 and reported refreshing Foxglove; native Foxglove and live-robot
values remain unverified. Archive, installed, and workspace bundle SHA-256:
`74c3cec384dd322ce48a9ca962aea0e87e8fb185e205994a6072ae49ee743948`.

Version 0.0.139 keeps the magenta command needle below the white measured needle
and centers gauge geometry independently of unit and endpoint text. Lint,
TypeScript, and 26 focused MFD tests passed. Mocked full-panel browser checks
confirmed unit changes leave geometry unchanged across split, wide, and focused
views at three sizes; wide-layout alignment and normal click targets were checked.
Packaging installed 0.0.139 and reported refreshing Foxglove; native Foxglove
and live-robot values remain unverified. Archive, installed, and workspace
bundle SHA-256:
`f1260977255a9082ac1d639aec156ade69e987409e8b3309164db23725a1b831`.

Version 0.0.138 restores gauge size by fitting actual endpoint labels, draws
needles above readouts, brightens CMD shading, and moves true pressure to a
per-slot number-box mode while preserving saved true-pressure slots. Lint,
TypeScript, and 39 focused MFD tests passed. Mocked full-panel browser checks
measured sizing, alignment, centering, long endpoints and mode interactions.
Packaging installed 0.0.138 and reported refreshing Foxglove; native Foxglove
and live-robot values remain unverified. Archive, installed, and workspace
bundle SHA-256:
`62b7970461cbb3c89643a0fbdfa477bd0858b815346b9d9b7c0dc3241dc6ded7`.

Version 0.0.137 aligns bar titles, centers the expanded gauge artwork, reserves
unstretched endpoint-label space, rounds alternative-unit scales outward, and
uses an opaque darker CMD sector and magenta pivot. Lint, TypeScript, and 37
focused MFD tests passed. Mocked browser checks measured alignment, centering,
and endpoint containment at multiple sizes with the bundled numeric font.
Packaging installed 0.0.137 and reported refreshing Foxglove; native Foxglove
and live-robot values remain unverified. Archive, installed, and workspace
bundle SHA-256:
`b03623645dfe6f51c1b19dcfa5f98a9f4be25bfd69dc63bd9d319aece15d2b83`.

Version 0.0.136 aligns the bar outlines and maximum labels with the circular
gauges in the wide expanded layout, displays a magenta command needle and
tracking difference in CMD mode, and omits decimals for three-digit angles.
Lint, TypeScript, and 33 focused MFD tests passed. Mocked browser checks measured
alignment and containment at six sizes, including resizing and CMD toggling.
Packaging installed 0.0.136 and reported refreshing Foxglove; native Foxglove
and live-robot values remain unverified. Archive, installed, and workspace
bundle SHA-256:
`f2e555f7be6aea4c35b0ab9f88e935ad11966321050bdc0cc73f868ac7ba3ef0`.

Version 0.0.135 aligns wide-layout bar bottoms with circular rings, adds animated
leading angle commands, saved degree/radian switching, and a magenta CMD label.
Lint, TypeScript, and 32 focused MFD tests passed. Mocked browser checks measured
top and bottom alignment at five wide sizes and exercised units, command labels,
simulation and individual focus. Packaging installed 0.0.135 and reported
refreshing Foxglove; native Foxglove and live-robot values remain unverified.
Archive, installed, and workspace bundle SHA-256:
`4e704ce9705dc5c3dbab866c72b22a62a63eb8da24ee62fc9ec450f6a31cd2c9`.

Version 0.0.134 adds six independently saved circular-gauge positions, per-slot
mode switching and focus, and selectable magenta command readouts with hysteresis.
Wide expanded gauge titles align by row; unsupported Control Platform publishing
colors its value yellow. Lint, TypeScript, and 29 focused MFD tests passed. Mocked
browser checks measured title alignment, font matching and bar containment at five
wide sizes and exercised slots, command selection, focus and Controller feedback.
Packaging installed 0.0.134 and reported refreshing Foxglove; native Foxglove and
live-robot values remain unverified. Archive, installed, and workspace bundle SHA-256:
`2a5e01a8d0edf0598733005a579c0e4e31929f5588d5ccde5dc8fae95ffac764`.

Version 0.0.133 adds numeric readout hysteresis, measured and commanded robot-state
angles, a magenta command tick, linear-speed conversion, and a larger wide expanded
gauge layout. Legacy ODrive angle paths and the direct degree override are retired.
Lint, TypeScript, and 28 focused MFD tests passed. Mocked browser checks measured
all gauge sizes and title matching at five layouts and exercised smoothing,
controls, and the command tick. Packaging installed 0.0.133 and reported refreshing
Foxglove; native Foxglove and live-robot values remain unverified. Archive,
installed, and workspace bundle SHA-256:
`7927fa0e8fbd4aec5da85a27a203d4c8bb811fa6e9ca4e35c47940da3a56d16d`.

Version 0.0.132 removes below-range indications and the redundant page, unit,
and gauge-mode settings; panel controls and saved choices remain available.
Lint, TypeScript, and 16 focused tests passed. Packaging installed 0.0.132 and
reported refreshing Foxglove; native Foxglove and live-robot rendering remain
unverified. Archive, installed, and workspace bundle SHA-256:
`b09b9298c39499e08669b2ec7687ef5117581677d61361d47bf2788a89251277`.

Version 0.0.131 fixes pressure-title stretching and matches measured gauge-title
sizes. It adds saved tick counts for the circular and CPU gauges, while keeping
gear's integer ticks. Lint, TypeScript, and 30 focused MFD tests passed. A mocked
browser checked title sizes and controls, custom ticks, and enlarged gauges at five
sizes. Packaging installed 0.0.131 and reported refreshing Foxglove; native
Foxglove and live-robot rendering remain unverified. Archive bundle SHA-256:
`9c2e8d8f5cb95321da8e311aa9d2a361af73c7724ba94d7a54d91622e0540271`.

Version 0.0.130 adds selectable DRIVE θ / STEER φ and pressure / TRUE PRES modes,
mph / m/s switching, integer gear ticks, and bar-pointer overlap handling. TRUE PRES
uses the user-confirmed psi-gauge and VectorNav-temperature assumptions below.
Lint, TypeScript, and 40 focused tests passed. Mocked browser checks exercised the
controls, normal and enlarged views, pointer visibility, and five panel sizes.
Packaging installed 0.0.130 and reported refreshing Foxglove; native Foxglove and
live-robot rendering remain unverified. Archive, installed, and workspace bundle
SHA-256: `58491a8102989c2de8532c3422ef9552c2b9aeaf51257ec2eceb58dea8dddafd`.

Version 0.0.129 centers enlarged gauges and refines circular arcs and readout
corners, bar ticks and labels, and spacing between gauge rows. Lint, TypeScript,
and 36 focused tests passed. Mocked browser checks measured gaps, tick sizing,
and all eight enlarged gauges at five panel sizes, including section expansion.
Packaging installed 0.0.129 and reported refreshing Foxglove; native Foxglove and
live-robot rendering remain unverified. Archive, installed, and workspace bundle
SHA-256: `5a50d5ebf8d340d8cfd01dc1aa9722fb84c9abca7da234aedaf974553d052247`.

Version 0.0.128 adds reversible MFD section expansion, clickable shared temperature
units, the VectorNav temperature default, and gauge spacing and tick refinements.
Existing saved temperature paths remain unchanged. Lint, TypeScript, and 36 focused
tests passed. A mocked browser checked layout at five sizes, section and individual
gauge expansion, keyboard control, unit switching, and missing values. Packaging
installed 0.0.128 and reported refreshing Foxglove; native Foxglove and live-robot
rendering remain unverified. Archive, installed, and workspace bundle SHA-256:
`5e0ceb74dcf33240b88048a03e5aeb94886f253e10e2b70aca4392f2fe3c79d2`.

Version 0.0.127 enlarges the circular gauges, adds needle pivots and temporary
magenta alignment guides, refines bar borders, fills, units and value boxes, and
allows each gauge to expand within the gauge section. Lint, TypeScript, and 34
focused tests passed. Mocked browser checks covered all eight expand/restore
controls, keyboard restoration, changing values, typography, and alignment at
five panel sizes. Packaging installed 0.0.127 and reported refreshing Foxglove;
native Foxglove and live-robot rendering remain unverified. Archive, installed,
and workspace bundle SHA-256:
`fc91188f86e54cb0001dec9ceae2c48783ebe0b8b14be848ef1f2e946714842e`.

Version 0.0.126 enlarges the vertical gauges by approximately 16%, aligns their
bar centers with their titles and circular gauges, and matches their value-box
dimensions to the circular gauges. The angle defaults to the two steer ODrive
positions; a saved direct-angle path remains an override. Lint, TypeScript, and
34 focused tests passed, including independent input staleness and seek resets.
Mocked browser checks measured alignment, box dimensions, and containment at
five panel sizes. Packaging installed 0.0.126 and reported refreshing Foxglove;
native Foxglove and live-robot rendering remain unverified. Archive, installed,
and workspace bundle SHA-256:
`c2abe745922a5ca826ad6b1b61a79254abbf1142c2903105c526922a529c8260`.

Version 0.0.125 centers and resizes the CPU and gear bars and matches their
typography to the circular gauges, shrinking unusually long text to fit. Lint,
TypeScript, and 33 focused tests passed. Mocked browser checks measured text
sizes, alignment, and containment at five panel sizes and checked changing,
invalid, zero, and long readings. Packaging installed 0.0.125 and reported
refreshing Foxglove; native Foxglove and live-robot rendering remain unverified.
Archive, installed, and workspace bundle SHA-256:
`64a992e94d73b4f8f53349a730488b3d3f60cef11976ad776ad719d9c5bd2f73`.

Version 0.0.124 swaps the speed and temperature gauge positions, centers and
shrinks the vertical gauges and their value boxes, and changes angle to signed
−90–135° with zero down and yellow warnings at ±75°. Lint, TypeScript, and 33
focused tests passed. Mocked browser checks covered both warning boundaries,
signed needle positions, value-box containment, and five panel sizes.
Packaging installed 0.0.124 and reported refreshing Foxglove; native Foxglove
and live-robot rendering remain unverified. Archive, installed, and workspace
bundle SHA-256:
`15c0847f0ed683408288259fe6976837f67ec77a024e4c352bca48a30c2a33e3`.

Version 0.0.123 moves CPU temperature and gear into vertical gauges, adds
unconfigured outdoor-temperature and angle inputs, and displays the saved robot
number in the carousel. Temperature defaults to −20–50 °C; angle uses absolute
degrees on a fixed 0–90° physical scale with a yellow warning from 80°.
ODRIVE's page-title bar is taller and MFD satellite previews sit slightly higher.
Lint, TypeScript, and 39 focused tests passed. Mocked browser checks covered the
angle warning boundary, readout containment and resized layouts at 1000x720,
504x520, 300x300, 1000x300, and 300x720. Packaging installed 0.0.123 and
reported refreshing Foxglove; native Foxglove and live-robot rendering remain
unverified. Archive, installed, and workspace bundle SHA-256:
`28d4c58ea033a8ad8b5c59dd6aa85a61509409d5c1eb5e6c5b0786f672bb978c`.

Version 0.0.122 enlarges the ODRIVE page-title bar and changes BATTERY's
discharging banner and negative-current bar to the MFD's bright yellow. MFD
satellite previews, gauge units, endpoint labels, and gauges are larger; the
RoboBall is simplified and displays its saved number as a Roman numeral.
Lint, TypeScript, and 38 focused tests passed. Mocked browser checks covered
gauge label placement and resizing at 1000x720, 504x520, 300x300, 1000x300,
and 300x720. Packaging installed 0.0.122 and reported refreshing Foxglove;
native Foxglove and live-robot rendering remain unverified. Archive, installed,
and workspace bundle SHA-256:
`8c0e53b9f51fe5ad0812fd236f75bf11c9621687318da112925a257516616a01`.

Version 0.0.121 adds a selectable RoboBall illustration below the MFD gauges,
places units above their boxes, and centers larger numeric readouts. The carousel
has a fixed MULTI-FUNCTION DISPLAY title; navigation retains its illustrative
graphic and labels its satellite previews. ODRIVE carousel titles are uppercase
and its page and measurement headings are larger. Battery labels are shortened.
Lint, TypeScript, and 38 focused tests passed. A mocked browser checked gauge
readout containment at 1000x720, 504x520, 300x300, 1000x300, and 300x720,
carousel switching, and the RoboBall layout. Packaging installed 0.0.121 and
reported refreshing Foxglove; native Foxglove and live-robot rendering remain
unverified. Archive, installed, and workspace bundle SHA-256:
`4d07feb1fb0fb2b5b075ff3b51665c7825fc073457e4f88b9a09ef9bec2c18a7`.

Version 0.0.120 adds editable saved MFD gauge ranges, fixed numeric precision,
absolute speed, a 0–9 default gear scale, smoother developer animation, compact
gauge spacing, section cards, and two green satellite-preview icons. The battery
and MFD carousels align with ODRIVE's default banner; battery shows BMS Temp and
ODRIVE measurement cards use lighter backgrounds and mixed-case labels. Lint,
TypeScript, and 38 focused tests passed. Mocked browser checks covered settings,
restoration, negative live/manual speed, animation, and three-panel alignment
at 1000x720, 504x520, and 300x300. Packaging installed 0.0.120 and reported
refreshing Foxglove; native Foxglove and live-robot rendering remain unverified.
Archive, installed, and workspace bundle SHA-256:
`457b96b3369aaf221e267b171af1e1d6989c378fc4aa3e41383a3ca5658b5cae`.

Version 0.0.119 gives the MFD a two-thirds/one-third split, aligns its carousel
arrows with the banner edges and matches the default ODRIVE banner height.
Gauge readouts start at the dial center on the zero line, with endpoint labels
outside the ring. Navigation includes a satellite icon preview, not telemetry.
Lint, TypeScript, and 26 focused tests passed. A mocked browser checked
carousel navigation in developer mode and banner height, split, label and
readout containment at 1000x720, 504x520, and 300x300. Packaging installed
0.0.119 and reported refreshing Foxglove; native Foxglove and live-robot
rendering remain unverified. Archive, installed, and workspace bundle SHA-256:
`56b7d9c88b11094f10f2931ed1d1e7b60e0e6b688c1cfd8de5ca1caa2457980b`.

Version 0.0.118 aligns the MFD background with the other panels, centers the
carousel, moves gauge titles above their dials and units into the value boxes,
and adds scale ticks and optional gauge animation. Above-range values color the
sector and value yellow without visible warning text. Lint, TypeScript, and 25
focused tests passed. Mocked browser checks covered matching readout font sizes,
text containment and carousel centering at 1000x720, 504x520, and 300x300,
above-range colors, animation, and manual-value restoration. Native Foxglove
and live-robot rendering remain unverified. Packaging installed 0.0.118 and
reported refreshing Foxglove. The archive, installed, and workspace bundle
SHA-256 values match:
`58e4175d19318491a94ca40783aaf4ed97573d0b136fcd03180e00607f66bea8`.

Version 0.0.117 adds live MFD gauge topics, the user-supplied display scales,
units and CPU temperature switching, reference-inspired filled-sector gauges,
and an arrow carousel. Lint, TypeScript, and 24 focused tests passed. Mocked
browser checks covered all six paths, shared battery subscription, gear
validation, Fahrenheit, stale data, seek, settings persistence, developer mode,
and carousel navigation. The gauge design was inspected in the mock, not in
native Foxglove or against the live robot. Packaging installed 0.0.117 and
reported refreshing Foxglove. The archive, installed, and workspace bundle
SHA-256 values match:
`960f00d07f5527c2f019fafb7dedf89b0f388b064c02fef19c66bb951589b77a`.

Version 0.0.116 adds the MFD foundation described below. Lint, TypeScript, and
24 focused MFD/shared-graph tests passed. A mocked browser exercised graph
subscription, valid/invalid data, seek, manual mode, and both display modes;
the gauge design was visually inspected in the mock, not in native Foxglove.
The standard package/install command removed the previous matching archive and
install, installed 0.0.116, and reported refreshing the Foxglove window. The
archive, installed, and workspace bundle SHA-256 values match:
`7553dc815870564eb773dd446e4c0dbcf47b5751f13ac47bbad739c380c72fc2`.
Live robot and native Foxglove behavior remain unverified.

Both user-authorized Nasalization fonts are bundled and loaded automatically:
Nasalization for panel text, MonoNumeric for ODRIVE and BATTERY numeric values
and BMS event times. Font-selection options have been removed from all panels;
old saved font choices are ignored while other saved settings, including font size,
remain in effect. Font loading failures are logged and fall back to monospace.
Both OTF files in `assets/fonts` are inlined by the webpack configuration. The
local BMS protocol reference is in `docs/reference`.

Version 0.0.115 organizes the font assets and local BMS reference into those
folders without changing panel behavior. Lint, TypeScript, and nine focused
font and measurement tests passed. The archive, installed, and workspace bundles
match and contain both exact relocated font assets; their SHA-256 is
`4368564bea4fbd12ae9ea492c9385aad722bb8e47ed630eb959abe9bc3363d86`.
The previous workspace archive was retained. Packaging and installation skipped
the automatic Foxglove refresh to protect the potentially unsaved layout; save
and refresh to load the new version. Native Foxglove rendering was not checked.

Version 0.0.114 passed lint, TypeScript, and 38 focused tests. Local Chromium
checks covered all four panels, both BMS time locations, saved font size, and
long timestamps at three panel sizes. The archive, installed, and workspace
bundles match and contain both exact source font byte sequences. Their SHA-256 is
`e6293aee12ed025d08916a0f74bd76a2ea501a7ce2ae7a7fe349037eeefbc128`.
Packaging and installation skipped the automatic Foxglove refresh because the
layout had unsaved changes; save and refresh to load the new version. Native
Foxglove rendering has not been verified. Older local archives were retained.

Version 0.0.113 bundled the user-authorized Nasalization MonoNumeric font, loaded
into each panel document when its saved numeric-font option is enabled. It uses
an extension-specific font family, independent of OS font installation, and
switches to the bundled font only after loading so fitted values are remeasured.
Loading errors are logged and retain the prior fallback. The original Nasalization
label font is not bundled. The font asset is `Nasalization MonoNumeric.otf` at the
repository root; the webpack configuration inlines it into the extension bundle.
Version 0.0.113 passed lint, TypeScript, and 38 focused tests. A local Chromium
test loaded the actual bundled font and rendered both panels with the private font
family; its digits measured equally and differed from the system fallback.
The installed/archive/workspace bundle hashes match:
`07920BB09C93C24FF6FBDC175844E923FEEE91F4BA4A8BB8D18DD68FFAC6CA39`.
Packaging and installation were run without the automatic window-focus refresh;
Foxglove had unsaved layout changes, so the user must refresh after saving them.
The older local 0.0.112 archive was retained. Native Foxglove rendering of the
bundled font remains unverified.

Version 0.0.112 added the opt-in Appearance setting, Use Nasalization MonoNumeric
for Values, independent of the existing label-font choice and off for saved layouts
without the setting. The locally installed font has monospaced digits and retains
the original proportional letters. It is selected for ODRIVE normal/enlarged
readouts and graph numbers, and BATTERY cell voltages, live/enlarged values, and
statistics. The original numeric or cell-voltage font remains the CSS fallback
when the font is unavailable; labels, units, and writable settings are unchanged.
The font is installed separately rather than embedded in the extension.
Version 0.0.112 passed lint, TypeScript, and 36 focused battery/ODRIVE tests;
Windows registers the installed font and its file hash matches the workspace font.
Packaging installed 0.0.112 and reported refreshing Foxglove. Archive, installed,
and workspace bundle SHA256 match:
`A9FCDF4B120E3F603659FEDAD49CA01F08E6E94960580D3016E615DD5CD0D4BC`.
The user confirmed the font works after fully quitting and restarting Foxglove;
refreshing the window after installing the font was insufficient. Native panel
layout verification beyond that confirmation remains outstanding.

Version 0.0.111 restores the all-caps BATTERY MANAGEMENT banner, abbreviates
long Cell/System setting labels without changing register metadata, and aligns
service feedback to the page title's 4 px inner inset. Full setting names remain
available on hover, in accessible input names, and in upload review.
Lint, TypeScript, 35 BMS regressions, and 50 mocked browser checks passed across
18 page/size/font profiles. All 15 setting labels retained the default 15.6 px
font without clipping at tested widths 300/504/1000, with either font choice;
feedback and page titles both began at x=12 px. `npm run package` installed
0.0.111 and reported refreshing the Foxglove window. Installed/archive versions
and archive/installed/workspace bundle hashes match:
`9AB86606EBFFCB971536FDB5501A46B97AA70251758A5C32ECC2E6907FA5726C`.
Native Foxglove/live-hardware verification remains outstanding. No subagents
were used.

Version 0.0.110 renames the live page to BMS Telemetry without changing saved
page IDs. BATTERY titles/actions and short displayed state/event labels use
Title Case; service progress/result feedback stays ALL CAPS. READ FAILED is
#ffbf00, matching ODRIVE's missing-index caution text. Raw protocol values,
saved choices, measurement units, and detailed error text are unchanged.
Lint, TypeScript, 35 BMS regressions, and 66 mocked browser assertions passed,
including 18 page/size/font profiles and explicit feedback-color/casing checks.
`npm run package` installed 0.0.110 and reported refreshing the Foxglove window.
Installed/archive versions match, and archive/installed/workspace bundle SHA256 is
`9BFF1DCA9C29A80CD155D6399419F1972085AF3FC3CA2C6707DF47F63B04D4ED`.
Native Foxglove/live-hardware verification remains outstanding. No subagents
were used.

Version 0.0.109 fixes the remaining ODRIVE measurement-size discrepancy by
fitting each normal field independently, as selected by the user. Long labels
no longer reduce every numeric value. At default settings, all 24 ODRIVE numbers
and BATTERY status numbers measured 15.6 px at 504x520. Constrained fields can
still shrink. BATTERY now has a permanent BATTERY MANAGEMENT carousel, a matching
page/firmware title bar, and service feedback directly above page content.
Firmware reads use protocol registers 501 (public low byte) and 502 (internal);
failure, pending, and developer states are explicit. Startup has 233 reads.
The developer simulator includes both words and makes no external ROS calls.
Lint, TypeScript, and 50 targeted regressions passed. Mocked browser validation
covered 18 fitting profiles, nine page/size layouts, and initial firmware,
error/recovery, retarget, restart, navigation, and developer-mode behavior.
Both mocked panel layouts were visually inspected. `npm run package` created
and installed 0.0.109 and reported refreshing the Foxglove window. Installed and
archived manifests match; archive/installed/workspace bundle SHA256 is
`4D44D0B8EC6A3848F6E0D7F25F4C16B9F914D0CEEBADEEE115A78B74E660F929`.
Native Foxglove and live-hardware verification remain outstanding. No subagents
were used.

Version 0.0.108 harmonizes normal ODRIVE/BATTERY measurement rows as requested:
BATTERY's existing 60% base size with a 12 px base minimum, and ODRIVE's muted
gray-cyan labels/units with white numbers. The shared target is 15.6 px at the
26 px default before fitting. BATTERY statistics use the same palette; ODRIVE
retains its uniform fitting across all four drives. Saved choices, semantic
state/fault colors, cyan headings, enlarged sizing, and graph sizing are preserved.
Lint, TypeScript, and 48 focused regression tests passed, including a rendered
ODRIVE default-size assertion. Mocked browser validation covered 48 sizing/palette
profiles across three panel sizes, both font choices, multiple configured sizes,
both ODRIVE status pages, and BATTERY live/statistics rows. Interaction checks
confirmed fault colors, expansion/restoration, graph opening/closing and unit
switching, and zero ROS calls in developer mode. Both mocked panels were visually
inspected. `npm run package` created/installed 0.0.108 and reported refreshing
Foxglove. The installed manifest and archive/installed/workspace bundle hashes match:
`6FC78697B5BEBC877CFE9FB749C7F3105EDB199B27B0A66415FDEB6D44253812`.
Native Foxglove and live-hardware verification remain outstanding. No subagents were used.

Version 0.0.107 refines BATTERY state colors: idle blue, charging lighter
cyan-blue, regeneration magenta, and white title/arrow text while discharging.
Fully charged stays green and faults stay red. Current-scale labels round to
whole amperes without changing the scale or detailed two-decimal current.
Service indicators show only a few words, with full details retained on hover;
read requests have no cancel x, while upload/command cancellation is retained.
Disconnected external temperature sensors show N/A, including enlarged readouts.
Lint, TypeScript, all 33 battery regression tests, and 48 mocked browser checks
passed. Checks included all six state palettes, integer rounding edge cases,
normal/enlarged sensor disconnection, section-read and upload progress, explicit
errors with hover details, and all nine page/size layouts. A mocked screenshot
was inspected. `npm run package` created/installed 0.0.107 and reported refreshing
Foxglove. The installed manifest and archive/installed/workspace bundle hashes match:
`3DCC5E24F03470C85EDA2D755FEB079178A82CC1A34F9442B159E14FC892E3E7`.
Native Foxglove and live-BMS verification remain outstanding. No subagents were used.

Version 0.0.106 adds independent click-to-enlarge numeric readouts within the
two live-data cards, with click/Escape restoration, keyboard support, live
updates, and temperature-unit switching. Voltage/current use two decimals,
temperatures one, and SOC remains integer percent. Word outputs align with the
numeric column, the current-zero marker is centered and 3 px wide, and empty
footer space is removed from all pages without hiding operation errors.
Lint, TypeScript, and all 33 battery regression tests passed. Mocked browser
checks covered all eight expandable metrics at three sizes, focus restoration,
live updates, invalid/disconnected values, zero display-triggered ROS calls,
numeric-column alignment, and normal bottom padding on all nine page/size
combinations (1000x720, 504x520, 300x300). Extreme statistics remained uniform
and unclipped across 18 size/font profiles. Mocked screenshots were inspected.
`npm run package` created/installed 0.0.106 and reported refreshing Foxglove.
The installed manifest and archive/installed/workspace bundle hashes match:
`E53ACD403844799071305A3559B47208FCA4922CEBD38A03B6A2A36578A1F2D3`.
Native Foxglove and live-BMS verification remain outstanding. No subagents were
used for this refinement.

Version 0.0.105 rounds live SOC to integer percent, colors the banner/current-state
text from the current BMS state, adds Celsius degree symbols to writable
temperature settings, and adds bottom padding to both settings headings.
Statistics use abbreviated labels/reset causes and one measured font size for
all labels, values, and units; full field names and reset causes remain available
in accessible labels/tooltips. Pack voltage keeps its anchored two-decimal format.
Lint, TypeScript, 33 focused regression tests, and 66 mocked browser checks passed.
The browser checks include 36 uniform/unclipped statistics typography profiles:
three panel sizes, two font choices, three configured font sizes, and normal/
extreme register values, including Fahrenheit. All three pages were contained
at 1000x720, 504x520, and 300x300. Mocked screenshots were inspected.
`npm run package` created/installed 0.0.105 and reported refreshing Foxglove.
The installed manifest and archive/installed/workspace bundle hashes match:
`666EE37A74712D570F080E8BC514EB5AC090F92A7490718AA82B33F3DF9D81D4`.
Native Foxglove and live-BMS verification remain outstanding. No subagents were
used for this refinement.

Version 0.0.104 applies BATTERY testing feedback: yellow discharge/blue charge,
right-aligned text states in the selected panel font, anchored two-decimal SOC
and pack voltage, saved clickable Celsius/Fahrenheit indications with degree
symbols, full-width upload/restart actions, independent refresh icons for all
four groups, and equal stable events/statistics cards with fitted clear buttons.
All pages load on initialization; a failed initial load can reload once on the
first observed BMS connection. Transient safe reads retry once; writes and
commands never retry. No driver timeout was changed.
Lint, TypeScript, 33 focused tests, and 46 mocked browser checks passed, including
all three pages at 1000x720, 504x520, and 300x300. Checks measured decimal positions,
section-only service addresses, complete startup loading through navigation,
and unchanged card/button dimensions when populated events become empty.
`npm run package` created/installed 0.0.104 and reported refreshing Foxglove.
The installed manifest and archive/installed/workspace bundle hashes match:
`42B8EB967E9848860A1C40A556B767C61D8B128C5B955175AF9EC49068897B1D`.
Mocked screenshots were inspected; native Foxglove and live-CAN/BMS behavior
remain unverified.

Delegation/cost breakdown for 0.0.104: the parent handled UI, integration,
documentation, browser validation, and packaging; one bounded worker handled
transport/runtime changes and focused tests concurrently. This overlapped two
substantial implementation tracks instead of serializing them. Only one extra
agent context was used (not the allowed maximum of three), with retained-context
follow-ups instead of additional agents or a duplicate implementation review.
No new dependencies were installed. Actual token, credit, and billing figures
are not exposed by this runtime, so exact added cost or net token savings cannot
be quantified; the justification is parallel implementation with bounded
context overhead, not a claimed monetary saving.

Version 0.0.103 follows the user's `bms.txt`: three arrow-only BATTERY pages,
LIVE DATA, SETTINGS, and EVENTS & STATISTICS. Raw access, the page dropdown,
profile/unlock/review controls, extra ribbons, and recency labels are removed.
Upload and clear operations have one popup; restart sends directly without a
warning, as explicitly requested for this robot. Current-bar scale defaults to
the actual charge/discharge cutoffs, with optional display overrides.
All 15 requested settings are editable, including current settings, Manual SOC,
and reserved-byte-preserving Automatic Recovery. Events are stored-register
snapshots with BMS-time timestamps, not the cached ROS latest-event message.
Lint, TypeScript, 27 focused tests, 32 mocked browser checks, and nine contained
page/size checks passed at 1000x720, 504x520, and 300x300. Mocked screenshots were
inspected; native Foxglove/font and live-BMS checks remain unverified.
`npm run package` created/installed 0.0.103, removed the older matching
archive/install, and reported refreshing Foxglove. The installed manifest is
0.0.103; archive/installed/workspace bundle SHA256 hashes match:
`73382BDE520FD118E825B8017E72A4190A8598249FB4465ACFA4BC87F32CF360`.
No subagents were used.

Version 0.0.102 added five Battery Insider-style BATTERY workflow pages:
CELL STATUS, OVERVIEW, SETTINGS, EVENTS & STATS, and TOOLS. Named configuration,
staged multi-setting review/apply, independent readback, balancing/temperatures,
historical statistics/events, and guarded clear/reset use existing ROS interfaces
only. Live write permission required fresh identity reads, explicit operator
confirmation of physical model/firmware compatibility, and a transient unlock.
This is not automatic device certification or complete Battery Insider parity.
Lint, TypeScript, 22 focused tests, 34 isolated headless Edge workflow checks, and
15 contained page/size checks passed. The tested sizes were 1000x720, 504x520, and
300x300. `npm run package` created/installed 0.0.102, removed the older matching
archive/install, and reported refreshing Foxglove. Installed manifest and
archive/installed/workspace bundle SHA256 hashes match.
No native Foxglove visual, installed Nasalization-font, or live-BMS verification
has been performed. No subagents were used.

Version 0.0.101 added BATTERY page navigation and a BMS CONTROLS foundation with
strict raw register reads and a guarded developer-only write/readback workflow.
Live named settings and writes remained disabled pending verified device/firmware
register metadata and deployed-driver/live bridge checks. The robot interface is
user-confirmed `can1`; the deprecated testing interface was `can0`. Relevant
TinyBMS operations guidance and the RoboBall garrett source are consolidated
below; the standalone operations file was removed after transfer.
Lint, TypeScript, and nine focused battery-service tests passed. Isolated headless
Edge checks verified saved settings, navigation with hidden ribbons, exact raw
read requests, simulated write confirmation/readback and zero live calls,
in-flight locking across page switches, stale completion, unsupported-service
feedback, and contained controls at 1000x720, 504x520, and 300x300.
Packaging installed 0.0.101 and reported refreshing Foxglove; the installed bundle
matches the workspace build. No visual Foxglove, installed Nasalization-font, or
live-BMS check was made. No subagents were used.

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
   install the locked dependencies. Both Nasalization font files must be present
   in `assets/fonts` for the build; the extension bundles them.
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
  **Robotics Automation and Design Lab**. The latest confirmed local install is
  listed in the end-of-session status; verify it and `package.json` on each machine.
- `src/index.ts` registers `ESTOP`, `CONTROLLER`, `BATTERY`, `ODRIVE`, and `MFD`.
- Panels use React, TypeScript, and the Foxglove extension SDK. The visual language
  uses a dark background, 8 px outer padding and gaps, 4 px card padding, text that
  shrinks to fit, configurable font size, and bundled Nasalization. Manual developer
  settings let users test panel states without live ROS messages. In manual mode,
  a yellow triangular ribbon overlays the panel's upper-left corner without changing
  box dimensions. It uses the battery imbalance warning color; its white DEV text
  uses the panel font and follows the triangle's diagonal edge.
- `DevModeRibbon`, `FitText`, and `parseMessagePath` are shared from `src/ESTOPPanel.tsx`.
  The shared text helper defaults to white and supports an optional color.
- Settings are saved through Foxglove's panel state. Existing saved values can
  override new defaults; test fresh and existing layouts when defaults change.

## Panels

### MFD

The multifunction display allocates two-thirds of its content width to the left
page and one-third to the gauges. Its top carousel matches the default ODRIVE card
banner height, includes the saved RoboBall number, and switches the left page while
retaining the gauges. Navigation is an explicitly marked visual placeholder,
not a live navigation solution. Its SATELLITES row contains two green previews,
not connected-satellite data. The carousel shows RB2, RB3, or RB4 according to
the saved number selection (default 4). CPU temperature and gear use vertical
gauges centered beneath the six circular gauges. Their titles, units, endpoints,
and normal readouts match the rendered circular-gauge font sizes when space permits;
their value boxes match the circular boxes, and long readings and statuses shrink
to fit. The bar fill reaches the gauge walls, its unit sits at the lower right,
its minimum label aligns with the unit, and its value box starts at the bar bottom.
Bar endpoint labels and units have a small clearance from the bar outline.
Interior bar ticks match the circular ticks, and bar titles follow the same vertical
gap as the next circular title. Expanded individual gauges are vertically centered.
Clicking a gauge enlarges it within the gauge section; clicking it again or pressing
Escape restores the normal view. Clicking the Navigation, Robot State Graph, or
Gauges title expands that section within the panel; clicking the title again restores
the split. In a wide expanded gauge section, the circular gauges use three columns
and two rows, with the two bar gauges stacked in a separate column; narrow sections
retain the original layout. In the wide layout, bar titles and maximum labels
align with their round counterparts, while the bottoms of the bar outlines align
with the ring bottoms. Horizontal gaps between circular and bar columns match.
Horizontal centering uses the circular diameters and bar outlines with
their number boxes, not labels or units, so changing units does not move gauges.
Endpoint labels are not squeezed; exceptionally long labels may extend beyond the
gauge area. Split-view focused circular gauges reserve fixed extra endpoint space;
focused bars center their title and number box vertically in both section layouts.
Both kinds of focus are transient, and the carousel stays available.
The graph page supports one to three vertically tiled graphs, configured in Robot
State Graphs settings. Each graph has up to four numeric message paths with
independently selected colors, titles, display-only unit labels, and a shared,
automatic Y scale including zero. Blank titles fall back to Trace 1 through Trace 4.
The former saved graph path migrates to Graph 1 Trace 1; the old graph label is
retained in saved state but is no longer displayed. Rounded approximate Y bounds
are fixed at the plot's top-left and bottom-left corners; no Y tick marks are
shown. Colored trace titles sit along the top; there is no overall graph title,
latest readout, or time labels. Tiles use the panel's dark grey background, with 8 px outer padding and
gaps between tiles. The automatic Y scale eases toward rounded bounds with about
10% of the zero-inclusive data span added on each side before rounding outward;
it expands immediately when necessary to keep visible data in range. Only the white zero line is
drawn across a plot; it is omitted when on a plot edge.
Trace, zero and cursor strokes match the rendered circular gauge
stroke; when the gauge section is hidden the last measured width is retained.
Each graph has independent pause/play and Y-axis lock icons, zoom in/out, and
reset controls. The transient lock freezes the current displayed Y range without
pausing samples; values outside it are clipped. It can be engaged when a range is
available, persists through data loss, and unlock restores automatic scaling. A
graph remount (such as a path or simulation change, seek, manual mode change, or
leaving the graph page) resets the lock.
Mouse-wheel zoom is centered on the pointer where history limits permit. Drag
inside a zoomed graph to pan; hover for each trace's nearest sample value and unit
within three seconds of the cursor (not interpolation). Pause freezes a snapshot of that graph
while the background history continues recording; resume returns to current
history. Zoom and pan are bounded to the snapshot's or live view's ten-second
window. This is not the native Foxglove Plot panel and does not provide longer
history or all its features. History is transient, limited to one sample per
25 ms bucket per trace, and resets on a seek, graph path change, or manual-mode
change. Invalid samples break their own trace and are indicated; gaps over three
seconds are not joined. Missing or invalid data are not shown as zero. Developer
mode offers four manual trace values shared by the same trace positions across
graphs; a manual trace is shown only when its message path is configured.
Developer > Animate Graphs independently streams the existing animated gauge
simulation in manual mode at a 25 ms target interval, even when the trace has no topic path. Each graph's
four simulated signals are selectable in the Developer settings, including Off,
speed, measured angle, angle command, temperature, CPU temperature, gear,
pressure, voltage, and current. Defaults are speed, angle, temperature, and
pressure; each trace can be independently changed or disabled. Simulated
traces use the selected signal's base unit in the cursor readout instead of the
configured trace unit label. Simulation uses mph, degrees, Celsius, psi, V, and A, regardless of gauge
display units; it is not live telemetry. The graph and gauge simulations share
a clock when both are enabled, but can be enabled independently. Switching
graph simulation or changing its selections clears transient graph history;
live topic paths, colors, and manual values are preserved. When manual mode is
off, the graph simulation settings have no effect on subscriptions or data.
Graph count, paths, colors, page mode, gauge settings and font size are saved.

The following are the default gauge paths and display scales:

| Gauge | Default message path | Display scale |
| --- | --- | --- |
| CPU temperature | `/cpu_temp.temperature` | 20–110 °C |
| Gear | `/joy/drive_gear.data` | 0–9, integer |
| VectorNav sensor temperature | `/vectornav/temperature.temperature` | −20–50 °C |
| Drive θ | `/meas/robot_states.position[3]` | −90–135 degrees |
| Steer φ | `/meas/robot_states.position[4]` | −90–135 degrees |
| Speed | `/meas/ball_speed.x` | 0–30 mph |
| Pressure | `/meas/ball_pressure.fluid_pressure` | 0–7 psi |
| Voltage | `/battery.voltage` | 0–72 V |
| Current | `/battery.current` | 0–50 A |

Six circular positions can be assigned independently in Gauge Positions, including
separate DRIVE and STEER choices and a single PRESSURE choice; repeated choices are
allowed. The angle title and pressure readout toggles change only their own slots.
Existing saved true-pressure slots retain true mode, while the settings dropdown
shows PRESSURE. Earlier saved angle and pressure modes are migrated into the default
positions when no slot selections have been saved.
Gauge focus is per position, so duplicate gauges can be enlarged independently.
Gauge paths and minimum/maximum display ranges can be changed in settings, except
the degree angle scale is fixed so one displayed degree corresponds to one
physical degree of needle movement. Clicking its title switches between DRIVE θ and STEER φ.
New layouts default to DRIVE; existing saved layouts retain STEER unless a mode has
been saved. The measured positions are radians converted to degrees. Commanded
positions come from independently configurable `/cmd/robot_states.position[3]`
or `[4]`, also in radians. Normal measured mode has no command marker.
Clicking the angle value box toggles between measured and magenta command numbers
with a magenta CMD label above the left of the box for that slot; missing, invalid
or stale commands show a status instead of a measured value. In command mode the
command is shown as a magenta needle with a white pivot, and the difference between
measured and commanded needles is shaded opaque darker magenta when both are
available. CMD and TRUE labels sit just above the number-box outline. The outline's
bottom-left stroke is centered on the pivot, and needles render over the box and
its text; both needles match the number-box stroke width. Both measured and
command readouts use rounding hysteresis and omit decimals at three-digit angles;
the white measured needle renders over the magenta command needle,
while needles, ticks, and warning shading track the live values.
The old
paired-ODrive paths and direct degree override are retired, including saved
custom values; set custom measured and command radian paths if needed. Other
saved topic settings are preserved. Verify measured and commanded signs on the
robot. Angle uses signed input, with zero pointing down. Click either angle unit
to switch both angles between degrees (one decimal) and radians (two decimals);
the selection is saved. Command values convert too. Alternate-unit scales round
outward to convenient increments (up to 5 °F, 5 m/s, or 0.1 rad, with smaller
increments for narrow ranges); the saved base-unit ranges are unchanged. The
default radian angle scale is −1.6 to 2.4 rad, so its physical needle geometry
differs slightly from the exact degree scale.
The value and sector turn yellow at −75 degrees and below or 75 degrees and above,
including the equivalent radian thresholds.
Ranges are saved independently, with both temperature bounds entered in Celsius
and converted for Fahrenheit display. An invalid or overflowing range is reported
in settings and on its gauge. Per the user's current assumption, source
values use these source units: temperature inputs are Celsius, angle inputs radians,
linear speed m/s, pressure psi, voltage V, and current A. Speed uses the absolute
source value, converted to mph; its saved mph scale can instead be displayed in
m/s by clicking the speed unit. The robot's
[`kine_transform.cpp`](https://github.com/tamu-edu/rad_lab_roboball/blob/72d3811193ec095f27ea6b9ab6047b67c6433110/src/roboball/src/kine_transform.cpp)
publishes ball speed as linear velocity and already multiplies angular velocity
by its calculated effective radius in meters. Do not apply a second ball-diameter
conversion in the extension. Confirm the robot software and live values before use.
At the cited robot revision, `roboball2_config.yaml` and `roboball3_config.yaml`
have the same `effectiveRadiusSlope` and `effectiveRadiusIntercept`, while
`roboball4_config.yaml` has different coefficients. RB4's nominal `R` is 0.9144 m
(6 ft diameter), inconsistent with the user's stated 4 ft diameter. RB3's
effective-radius intercept is approximately 1 ft despite its nominal 3 ft radius.
These settings and their loading/calibration must be verified on each robot; no
robot-side changes or nominal-diameter correction were made.
Clicking the PRESSURE number box switches to TRUE mode, displaying a cyan TRUE
label and using the existing needle and readout for normalized pressure; it does
not add another needle or change their normal colors. Click again for measured
pressure. TRUE mode assumes the input is psi gauge and normalizes it to 20 °C as
`(gaugePsi + 14.6959487755134) * 293.15 / (tempC + 273.15) - 14.6959487755134`.
The result is again psi gauge, using standard atmospheric pressure. The existing TEMP
input supplies temperature in Celsius, even when displayed in Fahrenheit; it is only
a proxy for the gas temperature. TRUE mode reports missing/stale/invalid inputs and
rejects negative absolute pressure or temperature at or below absolute zero. Confirm
the pressure reference, temperature proxy, and speed units on the robot before use.
Both temperatures can be
displayed in Fahrenheit, converting values and rounding the converted scale outward.
Clicking either temperature unit switches both gauges and saves the shared choice.
The VectorNav driver publishes this temperature from its MAGPRES data; it is a
sensor temperature, not necessarily ambient. The topic was verified against the
RoboBall launch and pinned VectorNav driver, not against a live robot. Existing
saved temperature paths, including an empty path, are preserved; select the new
path in settings for existing layouts that need it.
These ranges are display scales, not verified safety limits or warning thresholds.
Circular gauges display endpoint labels outside their rings and tick marks. Their
saved tick counts include both endpoints and accept integers from 2 to 40 (default
6). CPU temperature accepts 0 to 40 interior ticks (default 4). Gear does not
have a tick-count setting and retains the integer marks described below. Invalid
settings are reported and do not replace the previous value. Gauge titles use a
shared measured font size and shrink uniformly if needed; changing pressure modes
does not stretch the title.
Circular value boxes start at the dial center and end on the horizontal line, with
right-aligned units above and centered numbers in the bundled MonoNumeric font.
The angle gauge's zero line points down rather than along that horizontal edge.
Temperature, speed, voltage and current use one
decimal place, pressure uses two, and gear is an integer. Above-range values retain their
actual number and color the number and filled sector yellow, without a visible
warning text. Below-range values retain their actual readings without a below-range
indication; needles and bars remain clamped to the scale. Angle warnings still
apply at −75 degrees and below. Page, unit, and gauge-mode choices are made from
the panel itself and remain saved.
Numeric readouts use a hysteresis threshold of 0.75 of their least displayed
digit; larger changes update immediately. Gauge geometry, warning colors, and
pressure normalization use the unsmoothed values. Smoothing resets on missing data,
seeks, unit or mode changes, and topic changes; gear remains discrete.
The gear bar marks gears 1–8 within its configured range. The bar pointer disappears
at or below the minimum and whenever it would overlap its unit.
Each live gauge becomes NO DATA after three seconds without an update; invalid
values are identified separately. Developer mode supplies adjustable simulated
values, shows the DEV ribbon, and subscribes to no topics. Its optional Animate
Gauges setting cycles all gauges, including above-range examples and angle commands
one second ahead of the simulated measured angle, without changing the saved
manual values. Above-range examples assume the default scales;
the option defaults off for existing layouts.
No new dependencies are required.

### ESTOP

Three enable indicators and four ODrive axis indicators, with configurable labels,
topic paths, font size, and developer values. Default message paths:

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
arrows change only the manual value and never publish. Publishing errors are
displayed in the card. When publishing is unsupported, the platform value is yellow
and its tooltip and accessible label report the unavailable publishing capability.

The command topic and the three known platform values were checked against
[`control_agent.cpp`](https://github.com/tamu-edu/rad_lab_roboball/blob/3859e5758e6ab0e923bce9869a914985176e2155/src/roboball/src/control_agent.cpp)
and [`constants.hpp`](https://github.com/tamu-edu/rad_lab_roboball/blob/3859e5758e6ab0e923bce9869a914985176e2155/src/roboball/include/constants.hpp).
The checked ROS source recognizes BALL, DRIVESTAND, and FLATSAT; it does not list
FINGERPRINT or NONE as valid platforms. The carousel does not validate names against
the robot, and by default it also includes FINGERPRINT and NONE. Remove or rename
unsupported entries in panel settings, and verify platform names and Foxglove bridge
publishing permissions on the actual robot before use.

### BATTERY

Three pages follow the supplied `bms.txt`, using the same transparent chevron
arrows as ODRIVE; there is no page dropdown or advanced/raw access.
The carousel always says BATTERY MANAGEMENT. An ODRIVE-style 14 px title bar
under it shows the selected page at left and BMS firmware at right. The default
ODRIVE, BATTERY, and MFD carousel bottoms align at equal panel heights. Both panels
use the configured font-size cap for carousel titles, and 45% (rounded) for
page/firmware titles. Service feedback follows the title bar, above page content;
its font matches ODRIVE controls (55%, clamped to 11-16 px).
Feedback uses the same 4 px horizontal inset as the page/firmware title bar.
The live page is BMS Telemetry. Apart from the all-caps carousel, BATTERY headings, actions, and short
state/empty labels use Title Case, preserving acronyms. Service progress/result
feedback is ALL CAPS; READ FAILED uses #ffbf00, matching
ODRIVE's missing-index caution text rather than its darker warning background.
Detailed hover text and stored/protocol values remain unchanged; short displayed
event/state labels are title-cased without changing parsing or saved selections.
Long setting labels use display-only abbreviations (Chg/Dchg, OC, Bal, Imbal,
Auto, and T). Full setting names remain in accessible input names, hover
details, validation, and upload review; register metadata and payloads are unchanged.

- **BMS Telemetry:** ten vertical cell bars, a signed horizontal pack-current bar,
  Status (current state, last event, SOC, voltage/current), and Temperature &
  Voltage (cell min/max, BMS Temp and two external temperatures).
  Click a numeric readout to enlarge it within its own Status or Temperature &
  Voltage card. The two cards focus independently without resizing; readings
  continue updating live. Click the enlarged value or press Escape to restore.
  Native buttons also support Enter/Space, and focus returns to the source value.
  Temperature units remain switchable while enlarged. Unavailable readings
  cannot be newly enlarged; an already enlarged reading shows explicit missing,
  invalid, or disconnected text if its source changes. Navigation resets focus.
- **Settings:** eight Cell Settings and seven System Settings in compact rows.
  Edits survive navigation. Each group has its own refresh control.
  Both group headings have 8 px extra bottom padding before their listings.
  UPLOAD TO BMS and RESTART BMS each span the full page width, at the bottom of
  the available settings area.
  UPLOAD TO BMS has one warning
  popup and uploads changed fields. RESTART BMS has no warning or confirmation.
- **Events & Statistics:** stored event IDs/timestamps and stored statistics.
  CLEAR EVENTS and CLEAR STATISTICS each have one irreversible-action popup.
  Each half has its own refresh control, a scrolling body, and a fixed-height
  clear button. Card sizes do not change with their data; narrow panels stack
  equal-height cards. The upper operation feedback appears only for active requests or
  a result/error; no empty row or bottom footer is reserved. Idle pages end at the
  standard 8 px outer padding (scroll to the end of small panels).
  Service indicators use a few words (for example Reading Cell settings,
  Writing settings, UPLOADED, or READ FAILED); full progress/result/error details
  remain available on hover. Read operations have no cancel x; upload/command
  cancellation behavior is unchanged.
  Statistics use short labels (for example Max Dchg, UV Trips, and Dchg OC)
  with full names retained in accessible labels/tooltips. Reset causes use
  WWDG/IWDG and other compact labels, retaining the full reset cause on hover.
  One measured font size is shared across every statistics label, value, and
  unit; fitting accounts for the current panel width, bundled fonts, and values.

Normal BATTERY and ODRIVE measurement rows share BATTERY's base size:
60% of the saved font size, with a 12 px base minimum (15.6 px at the 26 px
default), before shrink-to-fit. Normal labels/units use ODRIVE's muted
gray-cyan (#a8c3c6); numeric values remain white. Cyan section headings and
semantic state/fault colors are unchanged. This includes BATTERY statistics,
but not writable settings, cell/current bars, enlarged readouts, or graphs.
The existing shared number-formatting module provides the common sizing/color
helpers; saved font sizes are preserved.
ODRIVE now fits each normal label/value/unit independently, like BATTERY.
A long label or unit no longer shrinks every measurement in every quadrant.
Genuinely constrained fields can still shrink to fit; enlarged/graph sizing
is unchanged. BATTERY statistics retain their own uniform fitted font.

The current bar is zero-centered, negative for discharge and positive for charge,
with a centered 3 px zero marker.
Discharge is yellow; charge remains cyan-blue. Text states use the bundled
Nasalization panel font and align to the right of the numeric value
column, leaving the units column blank.
The current state also drives the banner and its own text: idle blue, charging
lighter cyan-blue, regeneration magenta, fully charged green, discharging yellow,
and fault red. Unknown, missing, or invalid states are neutral gray;
the latest historical event does not set the
banner. The yellow banner uses white title/arrow text.
Live SOC is rounded to an integer percent; the Manual SOC setting retains its
protocol precision. Voltage/current readouts use two decimal places, temperature
readouts use one, and rounded negative zero is suppressed. Normal/enlarged
readouts share the same formatting; stored current/temperature indications use
the same precision. Current-scale endpoint labels round to whole amperes
without changing the scale calculation or detailed current readout.
Numeric values remain right-aligned and monospace with fixed decimal positions.
Temperature indications include degree symbols; clicking a temperature unit
switches all live/statistics indications between Celsius and Fahrenheit.
The saved Appearance setting offers the same choice. Writable temperature
settings show degree-marked Celsius units, and developer source values remain
in Celsius. Neither is converted by the indication-unit selector.
It initially reads cutoffs 317/318; blank display overrides use those cutoffs.
Display overrides never write the BMS. Missing/invalid values remain explicit;
disconnected external temperature sensors show N/A without units in both normal
and enlarged readouts. There are no age/staleness labels. Small panels scroll content;
the ten-cell chart can scroll horizontally below 380 px.
Old `cells`/`overview` pages migrate to BMS Telemetry and `controls`/`tools` to Settings.
Topics, services, font size and cell-bar thresholds are preserved; old status/imbalance
ribbon and freshness fields are no longer used.

The Revision C catalog includes 300/301 voltage endpoints, 304 charge-finished
current, 303 balancing, 308 disbalance, 307 series count, 306 capacity, 328 Manual
SOC, 315/316 voltage cutoffs, 317/318 current cutoffs, 319/320 temperature cutoffs,
and 332 Automatic Recovery. Register 328 uses 0.002 %/raw. Register 332 uses only
the low byte (1-30 s); writes merge with a fresh read to preserve its reserved byte.
Under Temp Cutoff means the charging cutoff at 320, as confirmed by the operator.
Current settings are now writable within the published general ranges; device-
specific sensor limits remain unavailable through the existing service. Published
ranges are not safe-pack recommendations or proof of firmware compatibility.

Profile confirmation, unlocks and the extra review page are removed by request.
Encoding/range validation, fresh changed-value comparison, sequential writes and
independent readback remain. A change by another client requires refreshing rather
than blindly overwriting its edit. Failure/mismatch/uncertainty stops remaining
writes; no automatic retry/rollback. Readback does not prove persistence.
Reads, uploads and commands are serialized only to prevent overlapping requests,
not as a write-permission gate. The initial load reads the whole panel regardless
of the visible page: cutoffs, firmware, Cell settings, remaining System settings,
events, then statistics (233 successful calls). Navigation does not cancel that load or
reload previously loaded pages. Section refreshes read only their own registers.
After a failed initial load, the first observed BMS topic message schedules at
most one full reload for that service target, including when it arrives during
the failing load. There is no polling or automatic repeated full reload.
The stop button cannot cancel a sent call. Target/mode changes discard old snapshots/drafts
and stop unsent writes. Drafts and outcomes are not saved in the layout.

Firmware reads use the existing serialized register service, not a new ROS API:
the Revision C PDF section 3.5 (page 25) defines register 501's low byte as the
public firmware release and register 502 as a uint16 internal firmware version.
The label is `FW <public> (<internal>)`; this does not assume semantic-version
decimal components. Upper bits of 501 contain device flags and are not version
digits. Both words must read successfully before publishing a version.
Unqueried/pending firmware is FW ..., failure is FW ERR with full hover detail,
and developer mode is explicitly FW DEV using simulated words. Target/mode changes
clear old firmware, and restart clears/rereads it. Section refreshes do not reread
firmware. These version-register meanings are sourced, but the live driver/device
responses remain unverified.

Transient register-read failures (timeout/deadline, temporary unavailability,
transport or CAN error/failure) receive one immediate retry after the SDK promise
settles. Permanent/malformed failures, writes, and commands never retry.
Independent verification reads may use the same safe-read retry.
No frontend timeout was introduced or driver timeout changed: an extra frontend
deadline cannot cancel the existing SDK call. Actual driver timing and CAN
activity after a rejected SDK promise remain unverified on hardware.

Stored events use 49 slots (200-297), each a 24-bit seconds timestamp plus 8-bit ID.
Two matching register passes reject changing snapshots; this is not the atomic
CAN 0x12 API. Timestamps display BMS time as days + HH:MM:SS, not calendar dates.
Statistics read nonreserved 100-117 entries, including distance, recorded maxima,
counts, packed min/max temperatures, reset/wakeup causes and last-cleared BMS time.
The 32-bit distance/time decoder assumes the lower-address word is the low word;
verify that ordering on the deployed hardware. Paired reads are checked for changes.
The BMS Telemetry Last Event still comes from the ROS node cache; clearing stored events
does not change that cache until the node reports another event.

Default services remain `/tiny_bms/register_access` and `/tiny_bms/bms_commands`;
full names stay configurable in panel settings. Unsupported service calls and
read/write failures are explicit. Manual mode simulates all three pages and
commands without calling ROS; response scenarios live in Developer settings.
Simulation starts off on reload. No ROS driver or package dependencies changed.
Dynamic limits/defaults, atomic transport, save-and-reboot, firmware flashing,
plots and transport/node editing are not implemented.

The BMS integration was based on
[`ros_tinybms` at `cac3076077a3079ad4fe20db13b2e30212420a81`](https://github.com/tamu-edu/ros_tinybms/tree/cac3076077a3079ad4fe20db13b2e30212420a81),
launched under `/tiny_bms/`. The repository may require access permissions.

| Default topic                   | Fields used                                                                             | Previously reported rate |
| ------------------------------- | --------------------------------------------------------------------------------------- | ------------------------ |
| `/tiny_bms/battery_diagnostics` | `cell_voltages`, `detected_cells`, `lifetime_counts`, balancing masks, recorded maxima and cached `last_event` | 5 seconds |
| `/tiny_bms/battery_telemetry` | status/SOC, voltage/current, remaining time, cell extremes, BMS and two external temperatures | 1 second |

Diagnostics contains up to 16 cell entries; the panel currently shows the first 10.
Nonpositive or unreadable voltages display as missing. Cell numbers and fault-bar
colors do not imply balancing.

Status and temperatures are compact readouts rather than duplicated ribbons.
Manual mode provides cell inputs/scenarios, state, current, temperatures and event
text; the discharge simulation always starts disabled on reload.

Default LFP voltage settings are 3.00 V empty/bar bottom, 3.60 V full/bar top,
2.50 V critical low, 3.00 V warning low, 3.62 V warning high, and 3.65 V critical
high. The BMS configuration supplied during development (`BMS_SP.ecf`, outside the
project) listed 3.00/3.60 V full-discharge/full-charge points and 2.50/3.65 V
cutoffs. The 3.62 V warning is a UI choice. The supplied Revision C map confirms
register 308 uses 1 mV/raw; its SETTINGS value is read from the BMS, not copied from
the obsolete display-imbalance threshold. Cell-bar values are display
defaults, not verified safety or control limits. Confirm them against the BMS and pack
documentation before using the panel for operational decisions.

Live follow-up: verify the actual deployed submodule/service schemas, device-
specific current limits, stored-register word ordering and physical pack values.
Native Foxglove/font rendering and live write/reset/clear effects remain unverified.

#### TinyBMS source and robot setup

Additional robot context:
[RoboBall garrett branch](https://github.com/tamu-edu/rad_lab_roboball/tree/garrett),
inspected at `72d3811193ec095f27ea6b9ab6047b67c6433110`.
Its [roboball4 launch](https://github.com/tamu-edu/rad_lab_roboball/blob/72d3811193ec095f27ea6b9ab6047b67c6433110/src/roboball/launch/roboball4.launch.py)
includes the TinyBMS launch and Foxglove bridge. Its separate `/battery` topic is
estimated from ODrive readings; it is not the TinyBMS service/diagnostics source.

That branch references TinyBMS submodule
`971f580cca148c082b6a391e51e5979e719283c0`, which GitHub could not retrieve
during review. Accessible `tamu-edu/ros_tinybms` main resolved to the previously
documented `cac3076077a3079ad4fe20db13b2e30212420a81`; its service definitions
and node implementation were inspected. Resolve the deployed submodule commit
and inspect live interfaces before relying on those contracts.

The user confirmed **TinyBMS uses `can1` on the robot**; `can0` belonged to a
deprecated ODrive USB-CAN testing environment. The checked TinyBMS launch uses
`can1`, node ID 1, namespace `/tiny_bms`. Confirm current hardware bitrate and
node ID before changing connection settings; 500 kbit/s and node ID 1 are the
previously documented assumptions, not panel-enforced hardware settings.

The operational guidance below was transferred from the standalone
`TINYBMS_OPERATIONS.md`, which was removed after transfer. Its older Rev. D URL
returned 403 and was not verified. The subsequently supplied
[ENEPAQ protocol URL](https://enepaq.com/wp-content/uploads/2025/02/Communication-Protocols-%E2%80%93-Battery-Management-System-BMS-Tiny-BMS-Enepaq.pdf)
also returned 403; the user's [local PDF](./docs/reference/Communication-Protocols-–-Battery-Management-System-BMS-Tiny-BMS-Enepaq.pdf)
was inspected instead. The cover/history identify **Revision C, 2022-03-24**,
Tiny BMS s516 30A/150A/750A, 27 pages. Settings/version registers are in sections
3.4/3.5 (pages 24-25); diagnostics/statistics are on pages 23-24 and events on
page 26. The hosting URL does not establish revision/date. These documented units
and ranges still require deployed-firmware/physical-device validation. Persistence,
save/apply, and reboot semantics have not been established.

#### TinyBMS container, build, and connection checks

These are Linux robot/container commands, not Windows extension-shell commands.
On the robot workspace host:

```bash
docker ps
ip -details -statistics link show can1
rad attach
# If the alias is unavailable, use ./rad.bash attach from the workspace root.
```

Historical container/workspace names were `ros_roboball_rad_x86` and
`/home/ros/ws`; adjust them to the actual environment. Noninteractive discovery:

```bash
docker exec -w /home/ros/ws ros_roboball_rad_x86 \
  bash -c 'source /opt/ros/humble/setup.bash && source install/setup.bash && ros2 service list'
```

Inside the container, check `can1` there too and source the overlay in every shell.
Build after changing driver source or service definitions:

```bash
cd /home/ros/ws
source /opt/ros/humble/setup.bash
colcon build --packages-select ros_tinybms
source install/setup.bash
ip -details -statistics link show can1
ros2 launch ros_tinybms tinybms_can.launch.py
```

Alternatively, run the node directly with an explicit namespace/interface:

```bash
ros2 run ros_tinybms tinybms_can_node --ros-args -r __ns:=/tiny_bms \
  -p interface:=can1 -p node_id:=1
```

Run only one instance per BMS and avoid independent raw CAN requests while it is
running: other clients can interfere with response matching. The node serializes
its own transactions. The CAN converter communicates only while the BMS is
active; unsolicited traffic is not required by this request/response protocol.
For timeouts, inspect interface state, bitrate/error counters, wiring,
termination, BMS active state, node ID, and node logs. Do not blindly change bus
settings or retry operations with an uncertain outcome. The converter may be
unavailable in a fault state.

#### TinyBMS ROS discovery and register semantics

```bash
ros2 node list
ros2 service list | grep -E 'bms_commands|register_access'
ros2 topic list | grep -E 'battery_telemetry|battery_diagnostics'
ros2 interface show ros_tinybms/srv/BmsRegisterAccess
ros2 interface show ros_tinybms/srv/BmsCommands
ros2 topic echo /tiny_bms/battery_telemetry --once
ros2 topic echo /tiny_bms/battery_diagnostics --once
```

Without the namespace remap, direct runs expose root topics/services. Discovery
does not prove the BMS responds. Telemetry polls nominally every second and
diagnostics every five seconds; complete valid responses are required to publish.
`last_event` is the latest event received since node startup, not a full event log
or necessarily an active fault. Check Foxglove bridge service-call support and
allowlisting on the actual connection; the checked robot launch does not
explicitly configure service permissions. The installed panel SDK offers optional
`callService(name, request)`, not a service-discovery list or a type-name argument.

`ros_tinybms/srv/BmsRegisterAccess` requests one register:
`uint16 register_address`, `bool write`, `uint16 value`. Response fields:
`bool success`, `uint16 value`, `string message`. Reads ignore request value.
Example raw read from the previous operations guide:

```bash
ros2 service call /tiny_bms/register_access ros_tinybms/srv/BmsRegisterAccess \
  "{register_address: 51, write: false, value: 0}"
```

The guide identifies register 51 (`0x0033`) as balancing decision and register 0
as cell 1 at 0.1 mV resolution (raw 32000 = 3.2 V). The supplied map confirms
balancing-requested register 51 and active register 52; raw examples still need
physical-device validation. Raw service
values are unsigned 16-bit words, not automatically scaled. Signed, floating,
and multiword values need the manual's exact interpretation; the panel does not
perform multiword writes.

The inspected driver restricts writes to configuration registers `0x012C..0x018F`
(300..399); that range is not per-register value validation or a safety guarantee.
Before any hardware write, verify the setting's address, allowed values, units,
device/firmware compatibility, and intended effect, record its old value, and
read it back afterward. An acknowledged write echoes the requested value.
A timeout does not prove failure; inspect device state before considering retry.
This is a non-executable template until verified decimal values replace the tokens:

```text
ros2 service call /tiny_bms/register_access ros_tinybms/srv/BmsRegisterAccess \
  "{register_address: ADDRESS, write: true, value: RAW_VALUE}"
```

#### TinyBMS maintenance commands and CAN reference

EVENTS & STATISTICS exposes clear events/statistics with one popup each; SETTINGS
exposes restart with no warning or confirmation, per the operator's system-specific
instructions. No identity/profile/unlock gate is used.
`ros_tinybms/srv/BmsCommands` takes `uint8 command` and returns `success/message`.
Selectors: 1 clear events, 2 clear statistics, 5 reset.

```bash
# Execute only when explicitly intended and safe.
ros2 service call /tiny_bms/bms_commands ros_tinybms/srv/BmsCommands "{command: 1}"
ros2 service call /tiny_bms/bms_commands ros_tinybms/srv/BmsCommands "{command: 2}"
ros2 service call /tiny_bms/bms_commands ros_tinybms/srv/BmsCommands "{command: 5}"
```

Clear operations are irreversible. The operator confirms restarting the BMS is
safe in this robot; communication can briefly restart with the device.
Lost acknowledgement does not prove a command did not execute. Verify device
state before considering retry; do not infer persistent changes from a response.

For node ID 1, request ID is `0x201` (`0x200 | node_id`) and response ID is
`0x241` (`0x240 | node_id`). The transferred protocol notes describe section 2.1.1
payload `02 OPTION` (01 clear events, 02 clear statistics, 05 reset), success
`01 02`, and error `00 02 ERROR`. One-register formats:

| Operation | Request payload | Success response |
| --- | --- | --- |
| Read | `03 ADDR_MSB ADDR_LSB 00 01` | `01 03 02 VALUE_MSB VALUE_LSB 00` |
| Write | `10 ADDR_MSB ADDR_LSB 00 01 VALUE_MSB VALUE_LSB 00` | `01 10 ADDR_MSB ADDR_LSB 00 01` |

Verify the manual before constructing raw frames; other commands use different
formats/byte orders. These notes do not authorize independent raw requests while
the driver is running.

### ODRIVE

The ODRIVE panel has four quadrants: DRIVE 1 and 2 (pitch) across the top, and
STEER 1 and 2 (roll) across the bottom. The title banner is blue for idle and green
for closed loop when `odrive_status.active_errors` is zero. Any nonzero active error
mask takes priority and turns it yellow, even if controller data is missing. Otherwise
it remains gray for other or missing axis states and missing or invalid error data.
Title arrows independently cycle each card through CONTROLLER STATUS, ODRIVE
STATUS, and CONTROLS pages. Clicking a card's page title switches all four cards to
that page; page selections are saved. The ECAM-inspired readout uses slightly
lighter gray data boxes on dark gray cards, mixed-case labels, thin labeled dividers,
and aligned labels and values. These dividers do not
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
Numbers use bundled Nasalization MonoNumeric, and normal readouts
place right-aligned numbers and units in separate columns so units stay stationary.
Normal measurement names, numbers, and units share BATTERY's base size of 60% of
the configured font size with a 12 px base minimum (15.6 px at the 26 px default).
Names/units retain muted gray-cyan (#a8c3c6), and values retain white.
Each label, number, and unit fits its own field rather than sharing the smallest
fitted size across all drives. This prevents a long label/unit in one quadrant
from making otherwise-fitting numbers smaller than BATTERY. The three-column
layout and fixed unit positions are preserved; an individual field can shrink
when its own text or available space requires it. Enlarged values and chart annotations retain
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
simulates one flag at a time. Appearance settings control the font size. The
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
| 0.0.101      | Added BATTERY controls foundation, raw reads, and guarded developer-only writes; transferred TinyBMS operations into this handoff, confirmed robot can1, packaged/installed, and reported a Foxglove refresh. Live writes were disabled in this foundation. |
| 0.0.102      | Added five Battery Insider-style BATTERY pages, named staged settings/review/readback, temperatures/balancing, historical events/statistics, guarded clear/reset, and freshness labels. Passed lint/types, 22 focused tests and mocked UI checks; packaged/installed and reported a Foxglove refresh. Live BMS behavior remains unverified. |
| 0.0.103      | Replaced BATTERY workflows with three compact arrow-only pages matching bms.txt; removed raw access, permission gates, and recency clutter. Added cutoff-scaled current bar, all 15 requested settings, and stored events/statistics with BMS-time timestamps. Upload/clear use one popup; restart has none. Passed lint/types, 27 focused tests, 32 mocked workflow checks, and nine contained layouts; packaged/installed, verified matching bundle hashes, and reported a Foxglove refresh. Live BMS behavior remains unverified. |
| 0.0.104      | Applied BATTERY display/layout feedback, saved clickable degree-marked Celsius/Fahrenheit indications (settings remain Celsius), independent group refreshes, complete initial load, and one transient safe-read retry without mutation retries. Passed lint/types, 33 focused tests, and 46 mocked browser checks; packaged/installed, verified bundle hashes, and reported a Foxglove refresh. Live CAN/BMS behavior remains unverified. |
| 0.0.105      | Rounded live SOC to integer percent; added state-driven banner/readout colors, Celsius setting degree symbols, settings heading spacing, and abbreviated uniformly fitted statistics. Passed lint/types, 33 regression tests, and 66 mocked browser checks; packaged/installed, verified bundle hashes, and reported a Foxglove refresh. Native/live BMS behavior remains unverified. |
| 0.0.106      | Added independent enlarged live readouts with keyboard restoration, shared fixed precision, numeric-column word alignment, a centered 3 px current-zero marker, and standard idle-page bottom padding. Passed lint/types, 33 regression tests, and mocked interaction/geometry/typography checks; packaged/installed, verified bundle hashes, and reported a Foxglove refresh. Native/live BMS behavior remains unverified. |
| 0.0.107      | Refined BATTERY state colors and white discharging banner text; rounded current-scale labels to whole amperes, shortened service indicators with full hover details, removed the cancel x from reads, and displayed N/A for disconnected external sensors. Passed lint/types, 33 regression tests, and 48 mocked browser checks; packaged/installed, verified bundle hashes, and reported a Foxglove refresh. Native/live BMS behavior remains unverified. |
| 0.0.108      | Harmonized normal ODRIVE/BATTERY measurement sizing and colors: BATTERY's 60%/12 px-minimum base, ODRIVE's muted labels/units, and white numbers. Preserved semantic colors, enlarged/graph sizing, saved choices, and fitting behavior. Passed lint/types, 48 regression tests, 48 mocked sizing/palette profiles, and interaction checks; packaged/installed, verified bundle hashes, and reported a Foxglove refresh. Native/live-hardware behavior remains unverified. |
| 0.0.109      | Replaced ODRIVE's global font shrink with independent normal-field fitting; made BATTERY MANAGEMENT permanent, added a matching page/firmware title bar, and moved service feedback above content. Added serialized, validated public/internal firmware reads and developer simulation. Passed lint/types, 50 regressions, mocked fitting/layout/firmware checks, and visual inspection; packaged/installed, verified matching bundle hashes, and reported a Foxglove refresh. Native/live-hardware behavior remains unverified. |
| 0.0.110      | Renamed the live page BMS Telemetry, title-cased BATTERY headings/actions/short labels, capitalized service feedback, and matched READ FAILED to missing-index caution yellow. Preserved saved IDs/choices, protocol values, and units. Passed lint/types, 35 regressions, and 66 mocked browser checks; packaged/installed, verified matching bundle hashes, and reported a Foxglove refresh. Native/live-hardware behavior remains unverified. |
| 0.0.111      | Restored the all-caps BATTERY MANAGEMENT banner, shortened long Cell/System labels with full names retained on hover/accessibility/review, and aligned feedback with the page title. Passed lint/types, 35 regressions, and 50 mocked browser checks; packaged/installed, verified matching bundle hashes, and reported a Foxglove refresh. Native/live-hardware behavior remains unverified. |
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
