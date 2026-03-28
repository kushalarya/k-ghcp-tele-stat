# Change Log

All notable changes to the `GHCP Telemetry Status` extension are documented in this file.

## [0.0.2] - 2026-03-28

### Changed
- Activity Bar icon replaced with a broadcast/signal icon for clarity.
- Tree view status icons: checkmark-in-circle (green) and warning-triangle (red).
- Status bar: compact `$(check) Telemetry` when healthy; prominent `$(warning) Telemetry Off!` with red background when broken.
- View description: `✓ Enabled` / `⚠ Action Required` instead of color names.
- Tree view now shows a second "Why does this matter?" info row.
- Badge tooltip shortened to "Telemetry needs attention".
- Notifications include **Fix Now** button that auto-sets telemetry to "all".
- Startup warning fires if telemetry is not "all" on every activation.

### Added
- `Fix Telemetry (Set to All)` command — one-click fix from Command Palette.
- Clicking broken status bar or tree item triggers fix instead of just opening settings.

## [0.0.1] - 2026-03-25

- Added Activity Bar telemetry container with empty-circle icon.
- Added Telemetry Status view with green/red state icon.
- Added numeric badge (`1`) when telemetry level is not `all`.
- Added persistent Status Bar indicator with click-to-open settings.
- Added change notifications when `telemetry.telemetryLevel` updates.
- Added telemetry setting command: `GHCP Telemetry Status: Open Telemetry Setting`.