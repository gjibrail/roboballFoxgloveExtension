# RAD RoboBall extension instructions

- Read [HANDOFF.md](../HANDOFF.md) for panel behavior, BMS assumptions, version history,
  machine handoff notes, and the current project state. Verify details against the code.
- This is a Foxglove extension using TypeScript and React. Register panels in
  `src/index.ts`; follow the existing panel settings and saved-state patterns.
- Preserve the shared visual style: 8 px outer padding and gaps, 4 px card padding,
  shrink-to-fit text, configurable font size, and optional Nasalization font. Maintain
  usable layouts when panels are resized. Reuse shared helpers where practical.
- Keep panels configurable and preserve existing saved settings. New defaults should
  not overwrite saved choices. Maintain developer/manual test controls for panel states.
- Keep the battery bars dependency-free, real-time, and without historical plots unless
  requested otherwise. Treat BMS thresholds and units documented in the handoff as
  assumptions to verify, not as guaranteed hardware safety limits.
- Before changing a panel, inspect its existing behavior, topic parsing, settings, and
  related shared helpers; preserve existing behavior unless a change is requested.
- Validate code changes with `npm run lint` and `npx tsc --noEmit`, and run relevant
  tests if available. Use `npm run lint:fix` only when automatic fixes are intended.
- `npm run build` and `npm run package` both increment the patch version. Packaging
  also removes older matching local archives and installed versions, installs into
  Foxglove, and attempts to refresh its Windows window. Install changes using
  `npm run package` after validation in this development environment; report failures
  and whether refresh succeeded. Avoid unnecessary separate builds.
- On a transferred Windows machine, Node may be installed but absent from the current
  shell's PATH; refresh the machine and user PATH for the command if necessary. See
  the handoff for commands. Never assume a Foxglove build was visually verified.
- Update the handoff when behavior, assumptions, build workflow, or project status
  changes; record version history only to the extent supported by available evidence.
