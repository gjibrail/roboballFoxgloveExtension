# RAD RoboBall Extension

[Foxglove](https://foxglove.dev) allows developers to create [extensions](https://docs.foxglove.dev/docs/visualization/extensions/introduction), or custom code that is loaded and executed inside the Foxglove application. This can be used to add custom panels. Extensions are authored in TypeScript using the `@foxglove/extension` SDK.

## Panels

- **ESTOP**: enable and ODrive axis state indicators.
- **CONTROLLER**: controller, autonomy, and control-platform indicators. The Control
  Platform arrows send configured nonblank names as ROS requests; verify that those
  names are supported by the robot.
- **BATTERY**: live cell-voltage bars and optional status and imbalance ribbons.
- **ODRIVE**: four drive/steer quadrants with Controller Status, ODrive Status, and
  Controls pages. Advanced status is the default; separate status topics remain
  selectable. Clicking a page title switches all four cards to that page. For an
  active MISSING ESTIMATE error, a yellow SUBERROR line automatically displays the
  historical last-disarm detail when available; hover for the full description. It
  may not explain the current error.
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

Each panel has manual developer settings, indicated by a yellow DEV ribbon. See
[HANDOFF.md](./HANDOFF.md) for configuration, topic and hardware assumptions,
validation status, version history, and machine transfer instructions.

## Develop

Install locked dependencies from the project root:

```powershell
npm ci
```

Validate changes with:

```powershell
npm run lint
npx tsc --noEmit
node --test tests\odriveErrors.test.cjs tests\odriveTopics.test.cjs tests\odriveService.test.cjs tests\odriveFirmware.test.cjs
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
