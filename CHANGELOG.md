# Changelog

## 1.0.0 — 2026-12-28

The first stable release. It works the same as 0.20.0, so updating needs no changes: your card config keeps working, and config options stay backwards compatible within 1.x.

- Setup assistant, Re-detect and a full visual editor, in 10 languages.
- Room, floor and zone cleaning on calibrated Roborock maps, with SmartPlan, presets and schedules.
- Dock and robot controls, pre-start checks and maintenance tracking.
- S7 / S7+ support stays **experimental** until someone confirms it on a real robot (#2). [Model reports](https://github.com/domidyon/roborock-vacuum-map-card/issues/new?template=model_report.yml) are welcome.

Thanks to everyone who contributed code, translations and reports.

## 0.20.0 — 2026-12-28

- Warn before a job that uses water when the dock's cleaning fluid is empty or not installed. You can still start the job. If you don't use cleaning fluid, clear *Cleaning fluid empty* in the editor to stop the warning.
- Add a community profile for the Qrevo Edge 2 Pro (`roborock.vacuum.a226`), so new cards for it offer Mop only; on an existing card, use Re-detect (#27). Thanks @nysaziomek-source.
- Remove the *Detergent empty* field from the editor: Home Assistant only has that sensor for Roborock washing machines. Configs that set it still load.

## 0.19.0 — 2026-12-27

- Add Swedish (Svenska) to the card, editor, setup assistant, live options and dock settings. New cards default to Swedish when Home Assistant uses Swedish (#37). Thanks @kfk232.

## 0.18.0 — 2026-12-20

- Improve cleaning schedules with a scroll-wheel start-time picker anchored directly below the time button, configurable 24h/12h display (`time_format`), and one-time schedules when no weekdays are selected (the default for new schedules) (#35). Thanks @matanmesika.
- Editing a schedule whose repeat type is *pause* keeps it as *pause*.

## 0.17.0 — 2026-12-17

- Zoom and pan the map in Zone mode, so small zones can be drawn precisely on a phone (#34). The **+** / **−** buttons now work in Zone mode, a two-finger pinch zooms and pans, and on a computer Ctrl + mouse wheel or a trackpad pinch zooms, and middle-button or Shift + drag pans. One finger or a plain left-button drag still draws, moves or resizes the zone; a second finger landing mid-drag undoes that drag and becomes a pinch. A plain mouse wheel keeps scrolling the dashboard. The zone stays on the same spot of the map while zooming, also with `map_fit` and on zone-only cards. Thanks @Quanteneso.

## 0.16.0 — 2026-12-16

- Add Italian (Italiano) across the card, dock controls, configuration editor, setup assistant and live option labels. New cards default to Italian when Home Assistant uses Italian (#31).
- Add `default_selection_mode` and `available_selection_modes` to choose which of Rooms / Zone the card offers and which it opens in. With one mode the Rooms/Zone switch is hidden. Also in the visual editor as **Map selection** (#32).

## 0.15.0 — 2026-12-14

- Add Basque (Euskara) to the card, dock controls, configuration editor, setup assistant and option labels. New cards default to Basque when Home Assistant uses Basque (#30, thanks @jokinzengotita).

## 0.14.0 — 2026-12-12

- Add German (Deutsch) across the dashboard card, dock controls, configuration editor, setup assistant and live option labels. New cards default to German when Home Assistant uses German (#29, thanks @TungilG).

## 0.13.0 — 2026-12-10

- Add French (Français) across the card, dock controls, configuration editor, setup assistant and live option labels. New cards default to French when Home Assistant's language is French (#28).

## 0.12.1 — 2026-12-05

- Fix the water-flow slider on water-slider robots (Qrevo Curv, Qrevo Edge, Saros…) in Home Assistant 2026.12.0, which only offered *Slight* (1) and *Moderate* (25) (#27). HA 2026.12.0 lists four of the levels under python-roborock's raw names (`pure_water_flow_small`, `pure_water_flow_middle`, `pure_water_super_begin`, `pure_water_flow_end`); the card now knows them, labels them *Low*, *Medium*, *High* and *Extreme*, and also offers *Gentle*, so the slider has all seven levels. Presets and carried jobs saved under one name keep working when Home Assistant lists the other. Preset scripts (the ones schedules run) exported from now on pick whichever name the entity lists when they run, so they survive the HA release that switches back to `low` / `medium` / `high` / `extreme`; re-create a preset script exported before this version if it sets *Medium*, *Low*, *High* or *Extreme* water flow.
- The example Vac followed by Mop script (`docs/vacuum-then-mop-script.yaml`) offers *Gentle* and sets the water flow under whichever name the entity lists.
- The slider shows the Roborock app's numbers for the current seven-step slider (1, 5, 10, 15, 20, 25, 30); robots on older integrations without *Gentle* keep the six-step numbers.

## 0.12.0 — 2026-12-04

- Add two map options (card editor → *Basics*, both off by default): `map_transparent: true` makes the map image's own background transparent, so the map sits on the card (and on glass themes); the background colour is read from the image's border, so it works with any map colours. `map_fit: true` zooms the map onto the house: the map image is mostly empty margin, so the part with the house is measured and the map is zoomed to fill the frame, keeping the top free for the map buttons. Rooms, labels and zones scale with it, and the zoom, pan and reset buttons work on top of it (pinch zoom is capped so the two together stay within 4×). Switching floors never shows the other floor's map, and the map is only re-measured when it changes, so neither option adds downloads while the robot cleans. Thanks @matanmesika (#26).

## 0.11.0 — 2026-12-02

- Add a robot panel (*Robot* in the action bar) for the robot's own settings: volume, do not disturb on/off and hours, and off-peak charging on/off and hours, each written to its native Home Assistant entity. It also shows lifetime cleaning time, area and count and when the last clean started. Setup and *Re-detect* find the new entities by translation key; the button only appears when at least one is configured.
- The robot panel also lists system health from entities the card already uses: robot and dock errors, mop and water tank attached, robot water, clean and dirty water tanks and cleaning fluid. Problems are listed first and highlighted.
- Add a *Schedule* button that schedules cleanings with the [Scheduler integration](https://github.com/nielsfaber/scheduler-component): list the robot's schedules with their next run, switch them on and off, and create, edit or delete them. Each schedule runs a script (the preset scripts the editor creates, or the jobs in `schedule_actions`), so it runs without a dashboard open. Schedules with several times or actions are listed but edited in the Scheduler card. The schedule editor follows the Roborock app: job tabs, each choice with its current value and a pill of icon buttons (deep routes highlighted as time-consuming), a water-flow slider with the app's levels, room rows, and each schedule lists its rooms and choices.
- Native select lists are readable on translucent themes (dark text on a light list).
- Pop-up sheets (robot, dock, schedules, job) open in the middle of the card, or as tall as the card when their content needs it, in the same place on the card wherever the page is scrolled: the page keeps scrolling and the sheet moves with the card. Opening or closing a sheet never scrolls the page: focus moves into the sheet and back to its button without scrolling. Every sheet has a *Back* button. In the dock station, Empty, Wash and Dry are three small status tiles in one row. Dock and robot sheets are compact: Back and the title share one line; system health, statistics and consumables are small tiles two to a row (problems first and marked); auto-empty, auto-drying, do not disturb and off-peak charging carry their switch in the group heading; a setting and its list stay on one line on phones. Consumables take one line each (name, time left, reset); auto-empty and auto-drying carry their list in the heading and an on/off switch that always works through the dock command; a helper records the value, and without one the card remembers the last value the dock accepted from it (the dock's native `dust_emptying` / `mop_drying` switches start and stop emptying and drying, so they are not used for these settings); a setting applies at once, without a "saved" message — only a failure shows a message; the child lock and the drain button join the dock settings, so the dock sheet fits on a phone screen. The card keeps its own layers to itself, so its map buttons and sheets never cover Home Assistant's bars. Their glass comes from the theme (`--card-popup-background` / `--card-popup-backdrop-filter`, then the theme's dialog surface), and the card stays visible around them without dimming.
- The *Robot* button shows how many system-health items need attention (for example an empty clean-water tank), as *Dock station* does for overdue consumables. Every status in the card has one look: a tile that needs attention (system health, consumables, setup verdicts, unmapped rooms) gets a tint and coloured value text — red when it needs action now, amber when it is due soon — and notices and banners get a light tint with a thin border. Error states start with a capital letter.
- While Empty, Wash or Dry runs, its tile in the dock station shows a live timer under *Stop*: drying counts down from the dock's remaining-time sensor every second, and emptying and washing (which report no end time) count up from when they started.
- The card surface follows `--ha-card-background` first, like Home Assistant's own cards, so glass themes no longer need `card_mod` on this card.

## 0.10.0 — 2026-11-25

- Add Spanish language support across the card UI, dock controls, configuration editor and live option labels.
- Translate vacuum header states using each language's casing and wording, including `returning_home`.
- New cards default to Spanish when Home Assistant's language is Spanish.

## 0.9.3 — 2026-11-25

- Fix the card editor opening the setup assistant on an empty starter config for existing cards. Home Assistant hands the editor `hass` before the card config, and the editor drew the starter config in between, so the assistant reported every hand-made helper as missing and offered to create duplicates. The editor now waits for the real config.

## 0.9.2 — 2026-11-25

- Rooms in the setup assistant and editor: ignoring a segment is now clearly a choice. An unticked *Show on card* reads *Ignored: this segment stays off the card*, with no prompt to pick an area and no warning border. Only a shown room without an area is flagged.
- Fix the room checkboxes being cut off in Home Assistant's card editor dialog: room rows now wrap to the available width.

## 0.9.1 — 2026-11-25

- Use the dock's own *Empty mode* select on Home Assistant 2026.11 and newer, which fixed it (core PR #186486). New cards pick it during setup, and *Re-detect* offers it in place of the Empty mode helper. Older Home Assistant versions keep the card's own command.
- Show a one-time *New sensors available* hint to administrators on cards set up before 0.9, pointing to *Re-detect*. It disappears after Re-detect or *Dismiss*.
- Translations: relative times (*5 min ago*) are now whole phrases with a `{n}` placeholder, and dock setting labels moved into typed dictionaries, so new languages can use their own word order and can't miss a label.

## 0.9.0 — 2026-11-25

Setup that mostly does itself: *Add card* discovers your robot, maps, rooms and areas, a setup
assistant and Re-detect keep the config right, and model profiles pick the right options for
each robot. This release also adds pre-start checks, a maintenance view, presets as scripts,
a redesigned and translated editor, and a smaller bundle.

**Upgrading from 0.8:** existing configs keep working unchanged and are never rewritten.
0.9 needs Home Assistant 2026.8 or newer, and HACS won't install it on older versions. To use the new
pre-start checks, maintenance view and dock sensors, open the card editor and press
**Re-detect**. See *Upgrading from 0.8* in the README.

- Keep a preset's Deep or Deep+ route on models that offer only the other one. A 0.8 preset with `mop_mode: deep` on a Qrevo Curv 2 Flow now runs Deep+ instead of dropping to Fast.
- Require Home Assistant 2026.8 or newer, which provides the Roborock Cleaning mode select.
- Deprecate `vacuum_mode_fallback`. Existing configs keep working and log a console notice; the option is hidden from the editor unless already set.
- Report the card version from `package.json` instead of a hand-maintained constant.
- Add a backward-compatibility test suite for v0.8.0 configs.
- Run CI and HACS validation on the `beta` branch.
- Add registry-based device discovery (`src/discovery/`): finds the robot, its separate dock device and the Roborock Custom Map device. Entities are matched by translation key instead of entity ID, every map becomes a floor, and rooms are mapped to areas using Home Assistant's own segment ↔ area mapping.
- Add model profiles (`src/profiles.ts`, `docs/models.md`) for the Qrevo Curv 2 Flow, Saros 10R and S7/S7+. They decide SmartPlan, Mop only, mop routes and how the cleaning count is sent. Explicit config wins over the profile, and the profile wins over live-option detection.
- Support the S7/S7+ (issue #2, from PR #3): no `set_clean_repeat_times`, two-pass room jobs via `app_segment_clean`, mild/standard/intense water flow, and SmartPlan hidden.
- Add the `enable_smartplan` and `cleaning_count_command` config overrides.
- Offer the Deep+ route on the Qrevo Curv 2 Flow, whose app has Deep+ rather than Deep.
- Show the matched model profile in the editor and add a model-report issue form.
- Add a model catalog generated from python-roborock v7.13.0 (98 model ids, 15 with real-device feature data) and port its mop-route rules. Known models get the right cleaning count, SmartPlan and routes without a hand-written profile.
- During setup, read the robot's own feature flags from Home Assistant's Roborock diagnostics (admin only, flags only) for models the card doesn't know yet.
- Add a compatibility verdict (supported / limited / unsupported) to discovery, and show recognised and unsupported models in the editor. B01/A01 protocol robots and wet-dry vacuums are reported as unsupported.
- Audit native dock entities. None replaces a dock helper yet: the *Empty mode* select needs a Home Assistant fix due in 2026.11, and the dock switches are actions, not settings. The result is documented in `docs/configuration.md`.
- Add helper provisioning (`src/provisioning/helpers.ts`): deterministic `rvmc_` dock and assisted-carry helpers, created idempotently by an administrator, or as a `configuration.yaml` snippet.
- Add script blueprints for Vac followed by Mop and the three assisted-carry scripts, linked from the card editor.
- Share the dock option lists and defaults between the dock panel, the dock commands and the helpers (`src/dock-settings.ts`).
- Add pre-start checks: an empty clean-water tank, a water shortage or a detached mop or water tank blocks jobs that use water. A full dirty-water tank, a dock error, low battery or overdue maintenance shows a warning with *Start anyway*. The executor enforces the blocking checks too.
- Add a maintenance view to the dock panel, with remaining time per part, a badge for overdue parts and resets that ask for confirmation. Discovery finds the consumable sensors and reset buttons.
- Add a *Setup needs attention* notice for config drift (missing areas or entities, renamed maps, lost calibration). Rooms whose area was deleted are disabled with a reason.
- Discover the dock water-tank and dock-error sensors.
- Fix the editor hiding a configured dock mop-drying switch (Home Assistant replaced the binary sensor with a switch).
- Add the setup assistant in the editor (checks, robot, floors, rooms, dock helpers, presets, review). It opens by itself for cards that can't work yet.
- "Add card" now starts from a discovered config for the first Roborock vacuum, including Home Assistant's room-to-area mapping and the robot's feature flags.
- Show a localized *Finish setting up* state with fix links instead of Home Assistant's error card when the config is unusable or the vacuum is gone.
- Add Re-detect: per-change fixes for new entities, rooms and maps, renamed map images or options, deleted areas and consumables, without touching working choices.
- Add presets as Home Assistant scripts (created by administrators, YAML for others).
- Add `config_version` and an in-memory migration pipeline for future format changes.
- Redesign the editor into collapsible sections (Basics, Floors and rooms, Dock, Presets, Advanced). Mark entities auto-detected or manual, offer detected entities for empty fields, and use Home Assistant's entity, area and icon pickers narrowed to the vacuum's devices.
- Choose preset suction, route and water flow from the robot's supported options instead of free text.
- Translate the editor, setup assistant, Re-detect and preset scripts into English, Dutch, Polish and Turkish, following the Home Assistant user language.
- Fix the native area picker in the editor not receiving `hass`.
- Ship Preact's React-compatible runtime instead of React DOM and fully minify the bundle: 754 → 374 KB (181 → 109 KB gzipped). Unit and e2e tests run on the shipped runtime.
- Add *Copy diagnostics* to the editor and the *Finish setting up* screen: a redacted report for bug and model reports.
- Add map loading and *Retry* states, and banners when the vacuum is offline or reports an error.
- Improve accessibility: sheets trap focus, close on Escape and return focus to the opener; the setup assistant moves focus to each step; animations respect *reduce motion*.
- Add troubleshooting, FAQ and translation guides, CONTRIBUTING, Code of Conduct, SECURITY, bug and feature templates, a pull-request template and Dependabot.
- Refresh screenshots and add an onboarding GIF (`scripts/capture-screenshots.mjs --gif`).
- Split the card component into header, controls, dock and assisted-carry hooks without behaviour changes.
- Update dependencies (zod 4.6, react-zoom-pan-pinch 4.2, lucide-react 0.577, tooling); bundle 374 → 405 KB.
- Add a sandbox test build (`npm run build:sandbox`): it registers as `custom:roborock-vacuum-map-card-beta`, so it runs next to an installed release, and it blocks every command except reads and writes to its own `rvmc_` helpers.
- Fix discovery crashing on devices with numeric identifiers (found in the first live sandbox test), and let *Add card* fall back to the starter config instead of hanging if discovery ever fails.
- Setup assistant: pick the assisted-carry scripts in the dock step, explain what assisted carry needs, and offer *Pick the scripts* or *Turn off assisted carry for now* instead of blocking Save with raw errors.
- Add a per-room *Show on card* switch (`hidden` in YAML). Discovery hides segments Home Assistant never mapped to an area until they get one.
- Add `scripts/capture-discovery-fixture.mjs`, which takes a redacted, read-only registry snapshot for tests and model reports.

## 0.8.1 — 2026-11-25

- Stop refreshing the map while the card is off the page or the Home Assistant connection is down. Detached cards kept polling with an expired token, and Home Assistant counts those requests as failed logins while the map image is reloading, which could ban the user's own IP (#16, thanks @infy1995).
- Update the build tooling: sass 1.107.0, typescript-eslint 8.72.1 (#15).

## 0.8.0 — 2026-10-21

- Add an explicitly opt-in Mop-only mode for supported Roborock models without exposing it on the Qrevo Curv 2 Flow by default.
- Add per-mode mop-route allow-lists with UI normalization and executor preflight enforcement.
- Add Polish translations and localized mode, option, and time labels.

## 0.7.1 — 2026-10-12

- Add Turkish language support across the card UI, dock controls, configuration editor, and time formatting (thanks @koltuknil).
- Report the correct card version in the browser console.

## 0.7.0 — 2026-08-11

- Add free-drawn, movable, and resizable rectangular zone cleaning on calibrated Roborock maps.
- Apply validated Vacuum or Vac & Mop settings before calling Home Assistant's native `roborock.set_vacuum_zoned_cleaning` action.
- Keep SmartPlan, Vac followed by Mop, and assisted-carry workflows out of Zone mode.

## 0.6.6 — 2026-08-10

- Expose Vac followed by Mop on assisted isolated maps without a native Roborock routine by using the shared no-dock two-phase start script.

## 0.6.5 — 2026-08-10

- Support multiple isolated maps with assisted carry while retaining one durable, mutually exclusive workflow.
- Persist the exact floor, Roborock map option, mapped areas, whole-map intent, and optional native routine in each carry job.
- Restore the correct map tab after dashboard reloads and use whole-map cleaning for single-room isolated maps.
- Keep legacy upstairs payloads compatible with the existing `Map 1` flow.

## 0.6.2 — 2026-08-10

- Treat completed and failed assisted-carry workflows as terminal so floor switching is unlocked again.
- Re-synchronize the displayed floor with Home Assistant's selected-map entity when an assisted upstairs job ends.
- Add regression coverage for returning from a completed upstairs job to the downstairs dashboard map.

## 0.6.1 — 2026-08-04

- Start Vac & Mop jobs after Home Assistant accepts the Roborock cleaning-mode command, even when its delayed derived selector remains `unknown`.
- Preserve strict state confirmation for Vacuum mode and abort when Home Assistant rejects the cleaning-mode service call.
- Add regression coverage for the Qrevo Curv 2 Flow's delayed Vac & Mop selector state.

## 0.5.1 — 2026-08-03

- Run each floor's saved native Roborock routine for Vac followed by Mop jobs.
- Treat the routine as a whole-floor job and hide suction, water flow, cleaning count, and route controls that are owned by the Roborock app.
- Preserve the durable assisted-carry handoff while allowing the upstairs start script to launch the saved routine.
- Keep the older cancellable Home Assistant two-phase script as a compatibility fallback for cards without a configured routine.

## 0.4.0 — 2026-08-03

- Add a durable assisted-carry workflow for cleaning a floor without its dock.
- Persist the selected rooms and Vac & Mop settings in Home Assistant helpers so the workflow survives browser and iPhone reloads.
- Guide mop preparation, the upstairs carry, cleaning, the return carry, docking, emptying, mop washing, and verified auto-drying through one contextual card panel.
- Restrict assisted jobs to explicit Vac & Mop settings instead of dock-dependent SmartPlan or Vac followed by Mop modes.
- Add mobile-first progress, cancellation, recovery, and completion states plus visual-editor configuration for the workflow entities and assisted floor.

## 0.3.1 — 2026-08-03

- Use Home Assistant's content-driven `rows: auto` grid sizing so the card cannot overflow into the following section on narrow iPhone layouts.
- Correct the version reported by the card's browser console banner.

## 0.3.0 — 2026-08-03

- Add an app-style dock panel with Empty, Wash, Dry, and onboard-water-tank drain controls.
- Require explicit confirmation before every noisy dock start or drain action; stopping an active dock process remains immediate.
- Add mop-wash frequency, washing mode, wash-water temperature, auto-empty, empty mode, auto-drying, drying duration, and dock child-lock settings.
- Use the Qrevo's accepted native Roborock payloads for every dock setting, including separate dryer configuration and dryer-start commands.
- Support optional Home Assistant input helpers so dock settings persist across browser reloads and stay synchronized across dashboard clients.
- Add unit and browser coverage for all setting payloads, accepted-helper updates, rejected-setting behavior, and physical-action confirmation guards.

## 0.2.0 — 2026-08-03

- Match the Roborock app's four General modes: SmartPlan, Vac followed by Mop, Vac & Mop, and Vacuum.
- Add app-style contextual suction, six-step water flow, one/two-pass cleaning, and fast/standard/deep route controls.
- Filter internal values such as `custom`, `smart_mode`, `deep_plus`, and `off_raise_main_brush` from the job UI.
- Use Home Assistant 2026.8's high-level Cleaning mode select when available.
- Set SmartPlan as one atomic Roborock AI bundle instead of changing only the mop route.
- Add tested native one/two-pass cleaning and a cancellable Home Assistant two-phase script for reliable Vac followed by Mop jobs.
- Cancel any active two-phase orchestration before Stop or Dock so a later mop phase cannot start unexpectedly.

## 0.1.2 — 2026-08-03

- Add configurable dock mop-drying state and formatted remaining-time display beside the vacuum state.
- Surface dock-side mop washing from the detailed Roborock status sensor even while Home Assistant reports the vacuum as docked.
- Use Home Assistant's high-level Roborock Cleaning mode select for true Vacuum mode instead of the incompatible mop-intensity `off` workaround.
- Add an explicit, tested `set_clean_motor_mode` fallback for true Vacuum mode on Home Assistant 2026.7 and older.

## 0.1.1 — 2026-08-03

- Fix the production bundle failing to load in Home Assistant when the browser has no Node.js `process` global.
- Add a browser regression test that imports the shipped bundle directly.

## 0.1.0 — 2026-08-02

- Initial public release
- Multi-floor calibrated map rendering and room selection
- Whole-floor inclusion/exclusion rules
- Built-in and configurable job presets
- SmartPlan-safe native Roborock job execution
- English and Dutch UI
- Lovelace visual editor
