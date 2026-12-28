<div align="center">

# Roborock Vacuum Map Card

**Clean exactly the rooms you want, the way the Roborock app does it, right from your Home Assistant dashboard.**

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?logo=homeassistantcommunitystore&logoColor=white)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/domidyon/roborock-vacuum-map-card?logo=github)](https://github.com/domidyon/roborock-vacuum-map-card/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/domidyon/roborock-vacuum-map-card/ci.yml?branch=main&label=CI&logo=githubactions&logoColor=white)](https://github.com/domidyon/roborock-vacuum-map-card/actions/workflows/ci.yml)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.8%2B-18BCF2?logo=homeassistant&logoColor=white)](https://www.home-assistant.io/integrations/roborock/)
[![License: MIT](https://img.shields.io/github/license/domidyon/roborock-vacuum-map-card)](LICENSE)

[![Open your Home Assistant instance and open this repository inside HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=domidyon&repository=roborock-vacuum-map-card&category=plugin)

<img src="docs/screenshots/demo-desktop.png" alt="Room selection and job configuration on desktop" width="720">

</div>

> [!NOTE]
> **A hobby project, shared as-is.** I build this card for my own home, mostly
> with the help of AI coding assistants, for fun. Some people found the repo and
> started using it, so I've tried to make it useful for others too. Expect
> rough edges, no support guarantees, and features shaped by my own Roborock
> setup. Issues and pull requests are welcome, and I'll look at them when I can.

---

## Why this card?

Most vacuum cards give you a map and a Start button. This card behaves like the
Roborock app: tap rooms or draw a zone, pick a mode, tune suction, water and
route, and the card sends the job through Home Assistant's **official Roborock
integration**. There's no cloud bridge, no custom component, and nothing that
guesses room boundaries.

## ✨ Highlights

| | |
|---|---|
| 🗺️ **Real maps** | Calibrated Roborock maps with zoom, pan, room labels and accessible SVG room overlays; optional transparent background and fit-to-house zoom |
| 🏠 **Room & floor jobs** | Multi-room selection, *Entire floor* with per-room exclusions, and multi-floor homes with automatic map switching |
| ▭ **Zone cleaning** | Draw, move and resize rectangles for Vacuum, Mop, or Vac & Mop jobs; zoom in for small zones, or make a zone-only card |
| 🧠 **App-style modes** | SmartPlan, Vac followed by Mop (native routines), Vac & Mop, Vacuum, and opt-in Mop only |
| 🎚️ **Only what your robot supports** | Suction, water flow, passes and mop routes are detected live from your entities. Internal Roborock modes stay hidden |
| 🧽 **Dock control** | Empty, wash, dry, wash frequency/mode/temperature, auto-empty, drying duration, child lock, with confirmation before anything noisy |
| 🪜 **Assisted carry** | A guided, reload-safe workflow for cleaning a floor that has no dock |
| 🛡️ **Safe by design** | Settings stay a draft until you press Start. Every option is validated against live entities, and a failed step aborts before cleaning |
| 🚰 **Pre-start checks** | An empty clean-water tank or a detached mop blocks a mop job; a full dirty tank, missing cleaning fluid, a dock error or low battery gets a warning first |
| 🧹 **Maintenance** | Brush, filter, sensor and strainer life in the dock panel, a badge when something is due, and resets with confirmation |
| 🤖 **Robot settings** | Volume, do not disturb hours and off-peak charging from the robot panel, a live system health list and lifetime cleaning time, area and count |
| 🗓️ **Schedules** | Create, edit, switch and delete cleaning schedules (Scheduler integration) from the *Schedule* button |
| 📱 **Feels native** | Mobile bottom sheet, desktop dialog, light and dark themes, keyboard support |
| 🌍 **Translated** | English, Nederlands, Polski, Türkçe, Español, Français, Deutsch, Euskara, Italiano, Svenska ([add yours](#-translations)) |
| 🧩 **Visual editor** | Setup assistant, Re-detect, sections, Home Assistant's own pickers, lossless YAML round-tripping |
| 🩹 **Diagnostics** | One click copies a redacted report for bug and model reports |

<table>
  <tr>
    <td><img src="docs/screenshots/demo-mobile-dark.png" alt="Mobile, dark theme" width="260"></td>
    <td><img src="docs/screenshots/pre-start-checks.png" alt="Pre-start checks blocking a mop job" width="420"><br>
        <img src="docs/screenshots/maintenance.png" alt="Dock panel with maintenance" width="420"></td>
  </tr>
</table>

## 🤖 Supported robots

The card works with any Roborock vacuum that the official Home Assistant
integration supports. Features adapt to the entities your model exposes.

| Model | Status | Notes |
|---|---|---|
| Qrevo Curv 2 Flow | ✅ Tested daily | Full dock, multi-floor, assisted carry |
| Saros 10R | 🟢 Community | Mop only supported (`enable_mop_only: true`) |
| Qrevo Edge 2 Pro | 🟢 Community | Reported working in [#27](https://github.com/domidyon/roborock-vacuum-map-card/issues/27) |
| S7 / S7+ | 🟡 Experimental | Profile included, awaiting hardware confirmation ([#2](https://github.com/domidyon/roborock-vacuum-map-card/issues/2)) |
| Others | ❔ Probably works | [Send a model report](https://github.com/domidyon/roborock-vacuum-map-card/issues/new?template=model_report.yml) |

See [supported models](docs/models.md) for what each model profile changes.

## 📋 Requirements

- **Home Assistant 2026.8** or newer (for native `vacuum.clean_area` and the Roborock *Cleaning mode* select)
- The official **[Roborock integration](https://www.home-assistant.io/integrations/roborock/)**, with map segments mapped to Home Assistant areas
- **[Roborock Custom Map](https://github.com/Python-roborock/RoborockCustomMap)**, which provides the calibrated map images with room data
- [HACS](https://hacs.xyz) (recommended)
- Optional: the [Scheduler integration](https://github.com/nielsfaber/scheduler-component) for the *Schedule* button

## Cleaning schedules

In **Schedule**, new cleaning schedules use a start time only. No weekdays are selected by default: leave them empty for a one-time run at the next occurrence of that time in Home Assistant's timezone, or select weekdays for a repeating schedule. Tap the start time to pick it on a scroll wheel, which opens just below the button.

Choose **Schedule clock format** in the visual editor, or set `time_format: 24h` (default) or `time_format: 12h` (AM/PM) in the card YAML. This changes the display only; Scheduler service data always uses 24-hour times.

## 📦 Installation

### HACS (recommended)

1. Click the **Open in HACS** button above, or in HACS go to **⋮ → Custom repositories**,
   add `https://github.com/domidyon/roborock-vacuum-map-card`, and choose **Dashboard**.
2. Install **Roborock Vacuum Map Card**.
3. Reload your browser when HACS asks.

### Manual

1. Download `roborock-vacuum-map-card.js` from the [latest release](https://github.com/domidyon/roborock-vacuum-map-card/releases/latest).
2. Copy it to `/config/www/`.
3. Under **Settings → Dashboards → ⋮ → Resources**, add `/local/roborock-vacuum-map-card.js` as a **JavaScript module**.

### Upgrading

Update through HACS and reload the browser. Your existing card config keeps working as it is:
config options are only ever added, nothing is rewritten, and the card type stays
`custom:roborock-vacuum-map-card`. New features that need entities (dock, robot and
maintenance sensors) show up after **Re-detect** in the card editor. See the
[CHANGELOG](CHANGELOG.md) for what each release adds.

#### Coming from 0.8 or older

- 0.9 and later need **Home Assistant 2026.8** or newer. HACS won't install it on older versions, so they stay on 0.8.
- The new pre-start checks, maintenance view and dock sensors only use entities that are in
  your config. Open the card editor and press **Re-detect** to add the ones Home Assistant
  has for your robot. You can accept or skip each suggestion.
- `vacuum_mode_fallback` is deprecated. It still works but logs a notice in the browser console.
- Mop jobs that use water are now blocked while the clean-water tank is empty or the mop is
  detached, if those sensors are in your config.

## 🚀 Quick start

1. Edit a dashboard → **Add card** → **Roborock Vacuum Map Card**.
2. The card starts with your vacuum, maps, rooms and areas already filled in. Open the
   editor and the **setup assistant** walks you through checking them: floors,
   rooms, dock helpers and a default mode.
3. Save, tap a room, and press **Start**.

Changed something in Home Assistant later? **Re-detect** in the editor offers the fixes
(new rooms, renamed maps, deleted areas) one by one.

<p align="center"><img src="docs/screenshots/setup-assistant.gif" alt="The setup assistant, from checks to a saved card" width="620"></p>

A minimal YAML config looks like this:

```yaml
type: custom:roborock-vacuum-map-card
entity: vacuum.roborock_qrevo
entities:
  cleaning_mode: select.roborock_qrevo_cleaning_mode
  mop_mode: select.roborock_qrevo_mop_mode
  mop_intensity: select.roborock_qrevo_mop_intensity
floors:
  - id: home
    name: Home
    map_entity: image.roborock_qrevo_home_custom
    rooms:
      - { segment_id: 16, area_id: kitchen, name: Kitchen, icon: mdi:countertop }
      - { segment_id: 17, area_id: living_room, name: Living room, icon: mdi:sofa }
```

📖 **Full option list, multi-floor setup, dock helpers, assisted carry and service
behavior are documented in the [configuration reference](docs/configuration.md).**

## 🔧 How it works

When you press **Start**, the card:

1. Checks every chosen option against the live options of your entities.
2. Switches to the right floor and confirms the switch, if needed.
3. Applies the cleaning mode, then suction, water flow, route and pass count.
4. Starts one native job: `vacuum.start` for a full floor, `vacuum.clean_area` for
   selected rooms, or `roborock.set_vacuum_zoned_cleaning` for zones.

If any step is rejected, the card stops, keeps your draft, and tells you which step
failed. It never rolls back or improvises. Details are in
[Service behavior](docs/configuration.md#service-behavior).

## 🩺 Troubleshooting

| Symptom | Fix |
|---|---|
| "Calibration/rooms missing" | Select the `…_custom` image from Roborock Custom Map, and reload that integration after the Roborock integration has loaded |
| A room is greyed out | Assign it a Home Assistant area in the editor, and map that segment in the Roborock entity settings |
| Vacuum only / Mop only unavailable | Configure the *Cleaning mode* select (HA 2026.8+). For Mop only, also set `enable_mop_only: true` |
| Floor switch times out | Make `map_select_option` exactly match an option of your selected-map entity |
| Card not found after install | Hard-refresh the browser and check the resource is loaded as a JavaScript module |

More answers are in the [troubleshooting guide](docs/troubleshooting.md) and the [FAQ](docs/faq.md).
Reporting a bug? Use **Copy diagnostics** in the card editor and paste the result.

## 🗺️ Roadmap

- ✅ 0.9: setup assistant, Re-detect, model profiles and a model catalog, one-click dock
  helpers, presets as scripts, pre-start checks, maintenance and diagnostics export
- ✅ 0.10–0.17: robot panel and system health, Scheduler schedules, transparent and fitted
  maps, Rooms/Zone selection modes, zoom while drawing zones, and five more languages
- ✅ 0.18–0.20: schedule time picker with 12h/24h display, one-time schedules, Swedish, and a
  pre-start warning for cleaning fluid
- 🎉 **1.0**: the card is feature complete for everyday use. Config options stay backwards
  compatible within 1.x
- ✅ Native *Empty mode* select instead of a helper (Home Assistant 2026.11+)
- 🧰 Next: native entities for the other dock settings (wash, drying, auto-empty) once Home
  Assistant exposes them as settings rather than actions
- 🤖 Confirmed support for more models: [send a model report](https://github.com/domidyon/roborock-vacuum-map-card/issues/new?template=model_report.yml)

All work happens on `main`, and every release is tagged from it. See the [CHANGELOG](CHANGELOG.md) for what has already shipped.

## 🤝 Contributing

Bug reports, model reports and pull requests are very welcome. This is a
spare-time project, so please be patient with responses. See
[CONTRIBUTING](CONTRIBUTING.md) for the development setup and pull-request checklist,
and the [Code of Conduct](CODE_OF_CONDUCT.md). Security issues: see [SECURITY](SECURITY.md).

### 🌍 Translations

The card and the editor are translated into English, Nederlands, Polski, Türkçe, Español, Français, Deutsch, Euskara, Italiano and Svenska.
[docs/translating.md](docs/translating.md) explains how to add or improve a language.
Thanks to everyone who contributed a language: Turkish, Polish, Spanish, German, Basque, Italian and Swedish!

### 📚 Documentation

[Configuration](docs/configuration.md) · [Supported models](docs/models.md) ·
[Troubleshooting](docs/troubleshooting.md) · [FAQ](docs/faq.md) · [Translating](docs/translating.md)

## 🙏 Credits

Selected interaction and presentation patterns were adapted from the MIT-licensed
[Dreame Vacuum Map Card](https://github.com/noambergauz/dreame-vacuum-map-card).
See [NOTICE](NOTICE) for exact attribution. Map data is provided by
[Roborock Custom Map](https://github.com/Python-roborock/RoborockCustomMap) and
the [python-roborock](https://github.com/Python-roborock/python-roborock) project.

*Roborock is a trademark of Beijing Roborock Technology Co., Ltd. This is an
unofficial community project and is not affiliated with or endorsed by Roborock.*

## 📄 License

[MIT](LICENSE) © [domidyon](https://github.com/domidyon)
