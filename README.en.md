# dsh-sidebar-tuner

**[简体中文](README.md) · English**

A client-side tuning plugin for the DSH desktop sidebar and body typography: a model-driven persistent icon rail, Compact native and Floating-bar styles, a bundled icon library, rainbow workspace folders and custom colors, workspace-folder icons, session-tree scale and density, body typography, terminal ligatures, independent scaling for the footer actions area and account entry, a footer fold bar, a master switch for sidebar management, independent three-tier interaction depth for buttons/session slots and main/right floating cards, plus a floating main-session card and a matching floating card for the expanded right sidebar, Quiet Paper main-conversation refinements, an optional Clear Star Trail turn navigator, sidebar hover micro-interactions a breathing glow with a double-layer feather sheen on the running session, and Quiet Instrument composer controls — everything live and saved automatically.

![dsh-sidebar-tuner: icon rail, session tree, footer actions area and typography](https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/hero-1280x640.png)

**Current version: `0.5.15` (stable)**

## Screenshots

### Sidebar and main view

Captured from a real DSH desktop window (sidebar-tuner 0.5.14):

| Floating bar | Compact native |
|---|---|
| <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/floating-bar.png" width="280" alt="Floating bar: rounded capsule icon rail left of the session tree, draggable and collapsible" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/compact-native.png" width="280" alt="Compact native: self-drawn icon rail docked left of the session tree, following DSH native collapse position" /> |

### Menus, color cards and icon library

| Rail management menu | Workspace context menu | Icon library picker |
|---|---|---|
| <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/rail-menu.png" width="280" alt="Rail right-click management: change icon, change icon color, visibility rows with blue pushpins and reset" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/workspace-icon-menu.png" width="320" alt="Workspace context menu: change folder icon, change folder color and native workspace actions" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/icon-library.png" width="320" alt="Icon library picker: search field, native icon, 326 icon grid and highlighted current icon" /> |

| Workspace folder icon library | Rail color card | Workspace folder color card |
|---|---|---|
| <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/workspace-icon-library.png" width="310" alt="Workspace folder icon library: search, native folder icon and icon grid" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/rail-color-picker.png" width="280" alt="Rail color card: automatic theme color, 24 preset swatches, custom color well and hex input" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/workspace-color-picker.png" width="280" alt="Workspace folder color card: automatic rainbow cycle, 24 presets and custom color" /> |

### Settings page

The settings page is registered inside DSH's **native Settings** modal. In 0.5.14 it is grouped as **Sidebar management → Interaction feel (independent Button/session-slot and Floating-card three-tier controls) → Icon rail → Session tree → Text & terminal → Conversation timeline → Footer actions & account → Reset / Customisation**. The three captures below are the top, middle and bottom of the same settings page:

<img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/settings-top.png" width="620" alt="sidebar-tuner 0.5.14 settings top: sidebar management master switch, two independent interaction-depth controls, icon rail and session-tree start" />

<img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/settings-mid.png" width="620" alt="sidebar-tuner 0.5.14 settings middle: icon rail, session-tree scaling and row height, rainbow workspace folders, text and terminal controls" />

<img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/0.5.14/settings-bottom.png" width="620" alt="sidebar-tuner 0.5.14 settings bottom: text and terminal, conversation timeline, footer and account scaling, reset and customization" />

## Languages and localization

- **Follows DSH live**: the settings page, icon rail, rail management menu, tooltips, icon library picker, color cards, active-session follow switch, footer fold bar and legacy warning all read the host `ctx.locale` or its current snapshot. Switching DSH *Settings → General → Language* re-renders them immediately; browser/OS language is not used while DSH provides a locale.
- **All 8 built-in DSH languages**: 简体中文, English, 日本語, Español, Français, Deutsch, Русский, Português. Unknown locales fall back to English.
- **Everything keyed**: user-visible copy comes from the `settings.*`, `ui.*` and `common.*` namespaces; the settings page, rail, menus, tooltips, icon/color pickers, rainbow settings and warnings contain no hardcoded interface copy. All eight locales cover the folder-color and icon-color menu entries, Automatic/preset/custom/Apply color-card copy, and the independent active-session follow switch. Icon library names use curated Chinese labels for zh and the official English Lucide icon names (proper nouns) elsewhere.
- **Placeholders, not concatenation**: variables such as the version or the icon picker title interpolate through `{version}` / `{name}` placeholders so every language keeps its own word order; icon names and shortcut glyphs are not concatenated into sentences.
- **Localized formatting**: percentages, px/em/multiple units and dates use `Intl.NumberFormat` / `Intl.DateTimeFormat`; a CLDR plural helper (`dshstPlural` via `Intl.PluralRules`) is ready for count strings.
- **Flexible layout and logical properties**: setting rows wrap (`flex-wrap`), controls and sliders flex, value cells use `text-align:end`, buttons use `padding-inline`, and long German/Russian copy wraps instead of squeezing controls; `dir="auto"` prepares for RTL.
- `tests/i18n.test.mjs` verifies complete non-empty key coverage for all eight locales in both `settings` and `ui`, matching placeholders and live locale switching.

## Features

### Sidebar management master switch

- At the top of the settings page, **Sidebar management → Enable sidebar management** is a sliding `role="switch"` toggle, enabled by default and stored in the local state record.
- Turning it off restores the **native DSH sidebar** immediately: the custom rail, tooltips, management menu, icon picker, drag ghost and retract handle are removed; the footer fold bar, workspace rainbow coloring and custom workspace-folder glyphs are hidden; the workspace context-menu entries “Change folder icon…” and “Change folder color…” are no longer offered.
- Every sidebar and composer change is suspended and cleaned up too: session-tree scale and row height, body and terminal typography, footer actions/account scaling, footer fold state, native-collapse reservation and Quiet Instrument composer-control styling are cleared; the native panel list, left indentation, bottom fade and list padding return.
- All preferences, custom icons and scale values are kept; switching back on reapplies them. This settings page stays available while management is off, so it can always be turned back on.

### Interaction feel

- Two independent three-tier controls — **Buttons & session slots** (`surfaceDepth`) and **Floating cards** (`cardDepth`), each **Flat / Restrained / Tactile** and default **Restrained**. Buttons/slots control shadows, highlights and hover lift for main-conversation/-tree buttons and session slots; cards separately control the main-conversation and right-sidebar cards. Flat changes color and borders only and makes cards flush, square and shadowless; Restrained keeps a light paper edge, one soft shadow and at most a 1px lift without icon rotation/scaling, with a quiet 1px rim + single shadow on cards; Tactile keeps the full paper-key relief, layered card elevation, lift and rebound, plus a session-slot head-lift (`-2px`, `-2.5px` selected) that tilts the leading icon. The two controls never affect each other, nor the floating bar, menus, dialogs, message text and running-session animations.
- Settings logic: icon spacing lives in the Icon rail group, Body typography is now “Text & terminal”, and active-session follow is disabled while rainbow folders are off.

### Icon rail

- **Two styles**: `Compact native` (default, follows the host's compact look) and `Floating bar` (rounded glass capsule dock; no live backdrop blur, for performance).
- **Independent sizes**: rail width `36 / 40 / 48px` (Compact / Comfortable / Wide) × icon size `14 / 16 / 20px` (Small / Medium / Large).
- **Icon spacing**: `0–12px`; `Auto` follows the current style (Compact native `2px`, Floating bar `4px`); explicit values are saved.
- **Model-driven**: entries come from the `sidebar.panellist` slot; by default each entry's own native icon component is rendered. Order, visibility and icon choices are remembered by `id`, so temporarily absent panels keep their configuration.
- **Active highlight**: the active panel (or conversation home) uses the DSH theme color and tinted background in light/dark themes.
- **Hover feedback**: an unselected icon reveals a soft wash while hovered. The Floating bar uses an 8% ink wash; an icon with its own custom color gets a matching 10% wash in every rail style instead of a generic gray.
- **Subtle motion**: on real mouse hover, only an unselected, non-dragging icon glyph eases to 1.10× and rotates −6° (about 180ms in, 160ms back). The hit area and neighbouring icons stay put. Selecting the icon immediately restores its resting pose while keeping the selected highlight; drags and touch input do not animate, and `prefers-reduced-motion: reduce` removes the movement and transitions entirely.
- **Tooltips**: ~340ms delay, switched immediately when another tooltip is open, portaled to body and following scroll/zoom.
- **Accessibility**: `aria-label`, `aria-current`, `aria-expanded`, `aria-checked`, focus rings.

### Sidebar hover micro-interactions

- **Floating main-session card**: the main session area becomes its own rounded, elevated card. Expanded, it sits flush against the sidebar (`0px` left gap) with `10px` top/right/bottom breathing room, an `18px` radius, a 1px theme-aware rim and two soft shadows. Collapsed mode has its own left gap (`10px`) so the card never glues itself to the viewport edge. Rim and shadows adapt to light/dark themes without backdrop blur; every gap, radius and shadow parameter is driven by `--dshst-float-*` variables and is live-tunable from the Dev Lab in dev builds.
- **Floating expanded right sidebar**: in normal (push) mode the expanded right sidebar is a tall floating card too, with the same `10px` top/right/bottom breathing room, `18px` radius, theme-aware rim and two soft shadows, plus a clear gutter beside the main session card. Both cards share the `--dshst-float-*` parameters. Its radius, fill, rim and shadow ride the native docked surface itself during the host slide, so there is no second animation to drift out of sync and no backdrop blur. A fullscreen right sidebar keeps its native presentation.
- **Clear Star Trail turn navigator (experimental skin, off by default)**: choose Right (default) or Left under Settings → sidebar-tuner → Conversation timeline. Position and skin are independent: native mode still mirrors DSH’s original ticks and preview to the chosen side; only selecting “Clear Star Trail (Experimental)” applies the blue-dot skin — hollow dots for unloaded turns, filled dots for loaded turns, and a short capsule with a restrained halo for the current turn. There is no vertical reading line or floating track plate, and click, keyboard, hover preview, history loading and virtual scrolling keep their native behaviour.
- **Quiet Paper main-conversation refinements**: the floating main card gains static bright-to-shaded inner rim light. User bubbles get a faint accent-tinted diagonal wash, a fine top inner highlight and a soft contact shadow. Code blocks and inline code share cooler paper tones, with rounded fenced blocks, a pale blue hairline and a light outer shadow. The header rule fades at both ends; the active tab has a tinted rounded wash, inner highlight and short gradient underline. The composer shows a pale accent focus ring, and the primary send/stop button makes a small hover/press scale. Shadows do not animate; reduced motion removes the scaling and transitions.
- **Workspace header actions** (search, filter, add workspace): use the same hover wash as the icon rail, nudge the button up `1px`, and spring the glyph to `scale(1.1) rotate(-6deg)`; pressing settles it back.
- **New-session button**: carries a faint resting shadow; on hover it rises `1.5px` with a deeper soft shadow and slightly crisper border, while the glyph nudges up and scales; pressing settles it down.
- **Session tree**: in the light theme, session rows lift `1px` on hover with a soft shadow; the active session and workspace folder rows keep a `-0.5px` resting elevation, and the active session rises to `-1.5px` on hover. Works alongside the 0.5.3 rainbow folders and custom colours. From `0.5.11`, dark mode automatically switches to cleaner flat list rows, described below.
- **Running session**: keeps its 3.2s breathing glow and adds an independent 5.6s double-layer feather sheen that occasionally sweeps across: a wider low-opacity tinted tail beneath a narrow bright white core, feathered at both ends. Drag insertion indicators keep priority; reduced-motion mode removes the sweep and keeps a static tinted halo.
- Micro-motion only runs on fine-pointer hover devices; `prefers-reduced-motion: reduce` removes movement and transitions, keeping only static washes/shadows.

### Dark theme: flat list rows

From `0.5.11`, this follows DSH's `data-ds-dark-theme` automatically. No setting or plugin restart is needed:

- In the dark theme, workspace rows and the selected session no longer carry a plugin-painted shadow or white inner highlight, and hover no longer adds lift or elevation. Native surfaces, selected background and hover feedback remain.
- The floating bar uses the same flat dark list rows; the rail itself keeps its existing appearance.
- Light-theme paper depth and micro-motion stay unchanged. Running-session breathing halo/feather sheen, keyboard focus, drag indicators, the dark rainbow palette, the new-session button and Quiet Instrument composer controls are untouched.

### New Year spark (seasonal easter egg)

- During the local-time window **December 31 20:00 through January 3 23:59**, the first mounted rail plays a one-time ~two-second “New Year spark”: the colored icons softly lift and brighten from top to bottom, tiny star and paper sparks appear beside the colored icons and gold gear, and a brief “Happy New Year · {year}” paper tag appears alongside.
- The effect stays beside the sidebar: no sound, full-screen overlay, focus stealing, blocked input or changes to conversations or preferences. It auto-plays once per year and is remembered in the separate local key `localStorage['dsh-sidebar-tuner:newyear-seen']`.
- It stays silent while sidebar management is disabled. With `prefers-reduced-motion`, particles and icon motion are suppressed and only the static greeting tag appears. Inside the seasonal window, “Replay New Year spark” in the rail context menu plays it again on demand.

### Collapse, retract and drag

- **Compact-native collapse**: the rail docks at the top of the sidebar in compact form and reserves a **48px collapsed column** for the host's collapsed session area, so it no longer covers the main content.
- **Floating-bar collapse**: the capsule stays in place; only the session area folds. Expanded/collapsed share the same style and vertical offset. The floating capsule and its “Fold icon rail” button remain visible at the left edge.
- **Vertical drag**: hold the `⋯` grip at the capsule top to drag up/down (arrow keys `↑/↓` nudge by 8px); the whole rail always stays above the footer actions area. Hovering the grip shows “Drag up/down to move the rail (arrow keys nudge)”. If the gesture is cancelled, the preview is discarded and the rail returns to its last confirmed position.
- **Retract the floating rail**: while collapsed in Floating-bar style, the “Fold icon rail” button at the bottom hides the capsule and leaves a 14×44px glass restore handle at the far-left window edge; click it to restore. Expanding the sidebar shows the full capsule again. The preference persists.
- **Drag to reorder**: hold and drag ≥4px to start; the dragged icon becomes a floating ghost following the pointer while the other icons make room live, auto-scrolls within 28px of the edges, commits order on release and suppresses accidental clicks.

### Icon library and context menus

- Bundled **Lucide 1.94.0**, 326 curated icons (ISC, no CDN/network, 24 grid, `stroke-width:2`, round cap/join), shipped in the bundle.
- **Rail context menu**: hover tooltips; right-click to “Change icon…”, show/hide entries and reset (order / visibility / icons / floating bar position). Visibility uses a **pin** marker (shown entries get an accent-blue pushpin, hidden rows stay blank). Supports wrapping `↑/↓`, Home/End, Tab dismissal, Esc/outside-click dismissal and focus restoration to the original button.
- **Workspace folder icons**: right-click a workspace row or its folder icon; the native menu gains **“Change folder icon…”** with a palette icon and opens the shared picker. Each workspaceId can get its own Lucide icon, or “Native folder icon (default)” restores it; choices survive collapse/expand/remount.
- **Workspace color entry**: the same workspace menu also offers **“Change folder color…”** with a swatch-book icon, setting the color for the workspace and its active session using the Automatic theme color or any custom color.
- **Rail color entry**: every icon in the rail management menu (including the built-in conversation home) offers **“Change icon color…”**; its custom color affects that rail icon only.
- **Icon picker**: search by name/keyword/alias, 326-icon grid, arrow/Home/End focus and Esc cancel; the top row is the Native icon (default) choice, and a single Restore default action sits at the bottom; the current icon is highlighted with the theme color.
- Defaults are always native icons; replacement happens only after an explicit choice.

### Rainbow workspace folders and the active session

Settings → `sidebar-tuner` → **Session tree → Rainbow workspace folders**:

Cycles rainbow colors across workspaces in session-tree order. The three levels grow from light to full, and right-clicking a workspace also lets you choose a custom color. Applies live and saves automatically.

| Level | What is colored |
|---|---|
| Off (default) | Workspaces and sessions keep native DSH colors |
| Icons only | The workspace folder glyph and its hover chevron slot use the rainbow tone |
| Icon + name | Adds the workspace name to the previous level |
| Add tint | Adds a soft same-hue row wash to the previous level (6% idle, 10% hover) |

- Six hues cycle in session-tree workspace order: red, orange, yellow, green, blue and purple. Light and dark themes have separate lightness palettes and adapt live.
- **Active-session follow**: the active session title uses its workspace’s tone in every rainbow level; Add tint also gives the active row a same-hue wash (8% idle, 10% hover). Inactive sessions stay neutral native rows, and search cards are unaffected. A workspace and its active session share one color, including a custom workspace color.
- **Independent switch**: a subordinate **“Active session follows workspace color”** sliding switch sits inside the rainbow-folder setting. It defaults to on and is stored separately. Turning it off removes only rainbow coloring from the active session and other session rows; workspace folders/names/tints and custom colors keep working. Turning it back on restores the follow live. Turning only this switch on never enables the rainbow level itself, and resetting restores it to on.

### Custom workspace and rail colors

Right-click entry points:

- **Workspace**: right-click a workspace row → **“Change folder color…”**. The color applies wherever the current rainbow level reaches on that workspace (folder glyph, name and optional row tint), and—when following is on—to the active session beneath it.
- **Icon rail**: right-click any rail icon or the built-in home icon → **“Change icon color…”**. The color applies to the glyph, hover/active states and selected background tint; the matching glyph preview in the management menu also shows it.

Color card (shown in the live capture above):

- **Automatic** is the first item. For a workspace, **Automatic (rainbow)** removes that workspace’s custom color and returns to the six-color cycle. For a rail icon, **Automatic (theme accent)** follows DSH’s theme accent.
- **24 presets**: a three-row, eight-column grid; clicking a swatch applies it immediately and closes the card. Keyboard users can move through the grid with the arrows, jump with Home/End, apply with Enter or Space, and cancel with Esc; focus returns to the original entry. The active color has an outline and check mark.
- **Any custom color**: use the native color well or type a hexadecimal color such as `#ef4444` (the `#` is optional; six `0-9a-f` digits). When valid, **Apply custom color** is enabled; click it or press Enter to apply. Invalid input disables the button.
- Picking a custom workspace color while Rainbow folders is Off automatically switches the level to Icons only so the color is visible. Whether session rows also follow is still controlled independently by the Active-session follow switch.
- Rail custom colors are independent of workspace rainbows and of Compact native / Floating bar / Compact collapsed styles. Normal, hover, pressed and selected highlight states all use the custom icon color in each style.
- Close the card with its ×, Esc, the scrim or a right-click on empty space. Colors apply live and save automatically; choose **Automatic** for one target to remove only that override.

### Footer actions area and account entry

- The native DSH `SidebarRoot` splits `footArea` into `footerActions` (the native `sidebar.footer.action` list slot, where third-party plugins such as `dsh-cost-meter` render billing/quota cards) and `settingsArea` (the `sidebar.settings` slot, the account/settings entry). This plugin calls the former the **footer actions area** in its UI. It is a generic slot, not billing-specific: with no such plugin installed the slot is simply empty.
- The footer fold bar is injected as the first item of `footArea`: pointing down when expanded, it hides only `footerActions` when clicked; folded, it rotates 180° to point up and keeps the account entry. The state persists and stays compatible with legacy `dst-foot-folded`.
- **Footer actions scale** `70%–160%` (1% steps, default 100%): affects only `footerActions` (and scales the fold bar with it). With no widget in the slot, the area is empty and adjusting the scale only changes the fold bar; nothing errors. Account entry, session tree, body copy and icon rail are unaffected.
- **Account entry scale** `70%–160%`: affects only `settingsArea` at the very bottom of the sidebar (avatar, account and settings chips); footer actions, session tree and icon rail are unaffected.
- These two scales and the three sizes (rail/tree/body) are independent. The footer stays in normal document flow: when a plugin adds another info row or the footer scale grows, `footArea` gets taller and the list viewport shorter — cards are never clipped and the fold bar is never covered. Only if the whole footer exceeds the sidebar height does the host clip it; reduce the scale in that extreme case.
- Folding/unfolding updates the floating rail's allowed drag lower bound.

### Session tree scale and density

- **Session tree scale** `70%–160%` (1% steps, default 100%): affects only the expanded non-drawer session tree; the floating bar, body and footer actions keep their own size and right-side content stays aligned.
- **Session row height** `24–40px` (1px steps, default 32px): only workspace/session row density; text/icon size, search cards and footer actions are unaffected.
- The native 16px bottom padding and 24px fade on the workspace list are trimmed by the plugin, so the last row sits directly above the fold bar; the list still scrolls itself when content overflows.
- All of these preview live and save automatically.

### Body typography and terminal

Settings → `sidebar-tuner` → **Body typography**:

| Option | Range | Notes |
|---|---|---|
| Body line height | Follow native or `1.10×–2.40×` (0.05 steps) | Only conversation paragraphs, lists, quotes, tables |
| Letter spacing | `-0.05em` to `+0.08em` (0.005 steps) | 0 follows native |
| Font weight | `50–900` (50 steps) | Native by default; intermediate values need a variable font |
| OpenType features | `calt / case / tnum / ss01 / cv11` | Stackable; no effect when unsupported by the font |
| Terminal ligatures | Off / On | Enables `calt + liga` on `.xterm` only; font, size and tracking stay native |

Body typography affects conversation text blocks only. **Code blocks, terminal font/size, body font family/size remain under native DSH settings.**

### Composer controls (Quiet Instrument)

The permission, model and reasoning controls along the bottom of the main composer use the **Quiet Instrument** paper-instrument look. They follow the sidebar-management master switch, require no extra configuration, and preserve native behaviour, menu entries and shortcuts.

- **Permission and command controls**: the permission trigger keeps the host's semantic icon and text and joins the plus command button in one 30px neutral paper-tool family: translucent paper fill, soft top highlight, fine outline and a light 1px shadow. Hover adds a faint theme tint and lifts slightly; press settles back; keyboard focus uses a theme ring.
- **Model and reasoning**: the model trigger is the single theme-tinted capsule, with an 18% fine blue outline, inner top highlight and one very light shadow instead of an outer glow. The model name stays compact; reasoning effort appears beside it as softer companion text separated by a dot. Hovering or opening the menu gently rotates the star and chevron. The host's narrow-width text/icon visibility still applies.
- **Model / reasoning menus**: the `data-model-menu` popup becomes a nearly opaque solid paper panel widened to 300px for long model names. Model, reasoning and third-level rows, switches, search field and group headings change appearance only; native items, ARIA, keyboard and focus behaviour remain. Reasoning levels use a theme-colored dot for the selected state.
- **Send button**: a 32px emphasized, lightly tactile round button with a fine inner highlight and small shadow. Hover lifts and enlarges it slightly; press settles back; disabled keeps a low-saturation edge instead of fading out. Shared triggers are not squeezed into squares in narrow containers.
- Light and dark themes are supported. Only color, borders and small-control transform/box-shadow transition; `prefers-reduced-motion` removes movement and transitions. No `backdrop-filter`, filters or keyframes are used. Turning off the sidebar-management master switch also suspends these composer styles and restores the native look.

### Settings and reset

- Open via the gear button or DSH native Settings → **sidebar-tuner**.
- Groups: **Sidebar management · Icon rail · Session tree · Body typography · Conversation timeline · Footer actions & account · Reset / Customisation**.
- Every change applies immediately and saves automatically.
- **Reset everything** restores sidebar management to enabled, rail style/width/icon size/icon spacing, tree scale/row height, body and terminal typography, footer actions and account entry scales, icon and workspace-folder customisation, rainbow folders to Off, active-session follow to On, all workspace/rail custom colors to empty, footer fold, floating position and retracted state, and the conversation timeline back to native/right.
- **Reset customisation only** clears order, visibility, rail icons, workspace icons, workspace/rail custom colors, turns rainbow folders Off and active-session follow back On, and resets floating offset and retracted state; rail appearance, scales, typography and the master switch stay unchanged.

## Installation and updates

In DSH Plugin Manager → Add plugin → **Package name or address**, you can enter an **npm package name, a GitHub repository address, a direct `.tgz` link or a local directory path**. Pick any one of the options below, then reload/restart DSH when prompted.

### Option 1: Direct GitHub Release tarball link (available now, recommended)

Paste the v0.5.15 release asset URL into Plugin Manager:

```text
https://github.com/tangolee/dsh-sidebar-tuner/releases/download/v0.5.15/dsh-sidebar-tuner-0.5.15.tgz
```

- Set to stable `0.5.15` (does not follow `main`). GitHub addresses and direct `.tgz` links bypass npm registries, so this machine must reach GitHub directly or through a configured proxy.
- Release page: <https://github.com/tangolee/dsh-sidebar-tuner/releases/tag/v0.5.15>; the asset can also be downloaded manually for archival.

### Option 2: Local directory / offline install

Download and extract `dsh-sidebar-tuner-0.5.15.tgz` (an npm tarball extracts to a `package` directory), then enter that directory's absolute path in Plugin Manager, for example:

```text
D:\plugins\sidebar-tuner\package
```

Useful for offline/intranet machines or pinning an exact version. Use the path where you actually extracted it.

### Option 3: GitHub repository address

```text
https://github.com/tangolee/dsh-sidebar-tuner
```

Installs from the repository and follows the latest commit on the default branch `main`; reinstall the target commit/version to update. Requires direct GitHub access or a configured proxy.

### Option 4: npm package name

Now that `0.5.15` is published to npm, install the stable release by package name in Plugin Manager:

```text
dsh-sidebar-tuner@0.5.15
```

When a newer stable version is published (e.g. `0.5.16`), the native manager reads available versions from the configured npm registry and offers an update on the detail page. If `0.5.15` is not yet visible in the manager, use Option 1 or 2 (GitHub Release or local directory).

> Prereleases (such as `0.5.0-alpha.10`) are hidden behind “Show prerelease versions” in the native version list; stable `0.5.15` needs no checkbox.

### Requirements

- DSH Desktop 0.3.x, 0.4.0-alpha.1, **0.4.0-rc.1** and **0.4.0-rc.2**; `package.json` declares `engines.dsh: >=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`, `engines.node: >=20`. The 0.4 line is supported from alpha.1; 0.4.0-rc.1 / 0.4.0-rc.2 have passed regression on both real Electron Desktop and the official npm runtime web host. Later prereleases or stable releases are documented as they are verified.
- 0.5 is a **pure client-plugin rewrite**, incompatible with the 0.4.x host CSS/override architecture. Uninstall 0.4.x and restart DSH before upgrading.

## Upgrading from 0.4.x

1. Uninstall the enabled 0.4.x plugin and restart DSH.
2. Install `0.5.15`. If the old folder still has `override.json`, first launch read-only maps `listScale`, `railWidth→Compact/Comfortable/Wide`, `foldedGap→icon spacing`, `terminalLigatures` and restored body-typography fields. The old icon rowHeight is not mapped to the new session-tree rowHeight; retired fields are dropped and existing 0.5 state is never overwritten.
3. The five-page custom panel is gone: use DSH **native Settings → sidebar-tuner**. State stays in local storage; `override.json` and `live.css` are no longer written.
4. Font family/size now belong to native DSH font settings; the old sidebar font family and terminal tracking are no longer offered.

## Configuration and privacy

- State lives in local `localStorage['dsh-sidebar-tuner:state']` as one versioned object; the old `dst-foot-folded` key is mirrored for compatibility.
- The New Year spark stores its yearly de-duplication marker separately in local `localStorage['dsh-sidebar-tuner:newyear-seen']`; the easter egg writes no session data and makes no network requests.
- **Mutually exclusive with 0.4.x**: legacy host markers make 0.5 stay unmounted and prompt to uninstall the old plugin, avoiding double sidebars.
- The plugin makes **no network requests**: icons are bundled SVG/data, no remote fonts, CDN, external images or telemetry. The host exposes only two optional read-only routes: legacy migration config (only when `override.json` exists) and the dev revision (only with the `.dev-hot` marker). Neither overrides `auth`; both use DSH's default signed-in authentication and route admission, with no anonymous access.

## Known limits

- A single whole-sidebar `scale` is not implemented; three independent scales exist today — session tree (`listScale`), footer actions (`footerScale`) and account entry (`accountScale`). Host column widths/drag track are not rescaled.
- Independent “collapse only the workspace list / keep the rail” and rebinding `Ctrl+B` are not implemented; collapse is triggered by the host's native button.
- The icon picker has no categories/recent/hover preview/explicit confirm yet; it has search, grid, keyboard navigation and a single Restore default footer button.
- Export/import and custom SVG upload are not offered.
- Icon library names use curated Chinese labels for Simplified Chinese and the official English Lucide names (proper nouns) elsewhere; search still matches Chinese/English keywords and aliases.
- Custom colors for workspaces and rail icons accept only six-digit `#rrggbb` hex values. Session rows have no separate per-session color: they inherit the owning workspace’s rainbow or custom tone, controlled by whether the row is active and by the active-session follow switch.
- **Quiet Instrument currently follows the sidebar-management master switch and has no separate toggle.** The permission popup is rendered by DSH’s shared `Menu` portal without a separate stable root, so shared menus were not restyled globally; risk states keep the host’s semantic icon rather than guessing color from label text. Model-menu width and appearance rely on observed stable attributes; if a host rename removes them, the native look returns.

## FAQ

| Symptom | What to do |
|---|---|
| Nothing changed after installing | Fully quit and restart DSH. If 0.4.x is still present, 0.5 disables itself and warns. |
| Icon spacing seems to do nothing | Check the row is not showing Auto; Auto follows the style (2/4px). Dragging saves an explicit value immediately. |
| Floating rail covers the timeline after collapse | Click the retract button at the rail bottom to shrink to the left-edge handle; click the handle to restore, or expand the sidebar. |
| Right edge clipped after scaling | 0.5.0 contains the width-compensation and observer-scope fixes. Reload a fresh build and report if it persists. |
| A scale or the master switch went back to default | State is stored in local `localStorage`; check that site data was not cleared and that the profile was not changed. If saving really fails, keep the state record for diagnosis. |
| Who changed a workspace folder icon? | Right-click the folder → Change folder icon… → Native folder icon (default). Icons are stored locally per workspace id. |
| Why is the active session title still native after picking a custom color? | Check Settings → `sidebar-tuner` → “Active session follows workspace color”. That switch affects only session rows; the workspace itself keeps its selected color. |
| How do I remove one workspace or rail icon custom color? | Right-click that workspace or icon → change color → click **Automatic** at the top of the card (rainbow cycle for workspaces, theme accent for rail icons). Reset restores all custom colors at once. |
| How do I change the plugin language? | Follow DSH Settings → General → Language. The settings page, icon rail, context menus, tooltips, icon library and legacy warning switch live without restart. |
| What is the footer billing-card area called? What if no billing plugin is installed? | Natively it is `footerActions` (the `sidebar.footer.action` list slot); this plugin's UI calls it the footer actions area. Billing cards are merely what plugins such as `dsh-cost-meter` render in that slot. With none installed the slot is empty, the fold bar still works, and scaling neither errors nor affects other regions. |
| My old copy did not update | Only copies installed from the plugin manager/registry update. Reinstall by package name to replace other installs. |
| Terminal ligatures show no change | The terminal font must support ligatures. Only `calt`/`liga` are enabled; terminal font/size stay native. |

## Development, build and tests

For contributors only — these are not user installation steps:

> Developer tooling: browser smoke needs real Chrome; `coverage` uses `node:test isolation:none` (Node >= 22.8, CI uses Node 24). The plugin runtime declaration remains `engines.node >=20`; the two requirements are intentionally separate.

```powershell
node build.mjs            # production build: single client.js + sourcemap
node scripts/check.mjs    # static assertions against the production build
npm run lint              # ESLint flat config (src / tests / scripts / build / index)
npm run typecheck         # TypeScript allowJs + checkJs (JSDoc type check, no emit)
npm test                  # node --experimental-vm-modules --no-warnings --test tests/*.test.mjs
```

`src/*.js` are real ES modules; dependencies come from static `import` / `export` only. `build.mjs` uses esbuild to bundle from the `plugin.js` entry into a readable IIFE, then wraps it in DSH's `__ModuleLoader__` factory (which supplies React, ReactDOM and the inlined CSS). `plugin.js` exports `inject` / `apply`; DEV builds side-effect-import `dev.js` through a virtual entry. The source map maps lines back to each source module. A missing export or unresolved local import fails the build. `scripts/source-parts.mjs` is only the file list used by the host-contract audit and static checks. Unit tests load the real ES modules into sandboxes through Node `vm.SourceTextModule` (`--experimental-vm-modules`); coverage keeps inspector precise ranges and skips import / re-export lines.

The host contract lives in `src/host-contract.js`: slot names and services, settings entry / legacy account-menu fallbacks, DOM selectors, local CSS-module class names, workspace row keys, plugin registration ids, the CSS-facing data/ARIA/variable/class hook lists, the host version matrix and the engine floor. `scripts/host-contract-audit.mjs` rejects repeated host literals in JS, unregistered or stale CSS hooks, and version-matrix drift against `package.json` engines.

Tooling gates: `eslint.config.js` (`@eslint/js` recommended + browser/Node globals; `src` additionally declares the factory-injected `React` / `ReactDOM` / `DSHST_CSS`; browser/host smoke files get both Node and browser globals) and `tsconfig.json` (`allowJs` + `checkJs`, `noEmit`, ES2022 + DOM, with `types/dsh-globals.d.ts` declaring injected globals). CI and Release run `npm run lint` and then `npm run typecheck` after the static invariants.

Dev hot reload: place a `.dev-hot` marker in the plugin folder, load the host once so `index.js` registers the dev route, then run `node build.mjs --watch --dev`. The page polls the revision every 600ms and reloads on change. Remove `.dev-hot` and run `node build.mjs` when finished; production builds contain no polling or dev route references.

**Dev Lab debug panel (dev builds only)**: build with `node build.mjs --dev` or `--watch --dev`; DSH native Settings → `sidebar-tuner` gains an **Open debug panel** button at the top-right of its title area (localized in all 8 languages). Click it to show the draggable, collapsible **sidebar-tuner · Dev Lab** overlay; click again or use its `×` close button to hide it, and the open state is remembered. It exposes live controls for the 12 floating-card parameters (expanded left gap, collapsed left gap, top/bottom/right gaps, radius, rim width/strength, shadow Y/blur/spread/opacity), Reset appearance, Copy current variables (a paste-ready CSS custom-property block), and a live Custom CSS box. Tuned values persist in `localStorage['dshst:dev-lab:v1']`. The expanded left gap defaults to `0px` (flush with the sidebar); the collapsed left gap defaults to `10px` so the card does not glue to the viewport edge when collapsed. The panel and button are inlined only in dev builds; the production `client.js` does not contain them.

```text
src/
  host-contract.js  single host registry: slots/services, selectors, local class names, row keys, CSS hooks, version matrix and engine floor
  bridge.js       host DOM token bridge (sidebar slots, footer parts, center-col, legacy host detection)
  element.js      shared `h = React.createElement`
  meta.js         version string and logging
  dev-hooks.js    optional DEV hook registry (null in production builds)
  i18n.js         DSH ctx.locale binding, 8-language settings + ui catalogs, Intl helpers, namespaced t()
  icons.js        bundled Lucide 1.94.0 (326 icons) and SVG serialization
  store.js        localStorage state, clamping and legacy override mapping
  picker-controls.js / workspace-requests.js  picker request bus and workspace menu requests
  rail-geometry.js / rail-drag.js / rail-grip.js / rail-actions.js  rail geometry, drag, grip and action hooks
  rail-overlays.js / rail-overlays-view.js  overlay state and rendering (icon/color pickers, context menu)
  rail-host.js    host-state subscriptions and body publication hooks
  rail-shared.js  shared rail helpers (copy, swatches, color props, entry reading, labels, glyphs)
  rail-surface-view.js  pure rail surface view
  newyear.js      New Year spark easter egg (local window, yearly dedupe, particles/tag, reduced motion)
  settings-opener.js  native settings dialog opener/cancel (including the structured legacy account-menu fallback)
  rail.js         SidebarRail, drag/collapse, footer fold bar, workspace icon injection
  timeline.js / settings.js  Clear Star Trail appearance and native DSH settings page (all copy keyed)
  plugin.js       single client entry: slots/contextMenus/locale registration and cleanup
  styles/rail.css all styles gated by body[data-dshst-ui], flex/logical properties
tests/store.test.mjs  defaults, ranges, legacy mapping and ordering
tests/i18n.test.mjs   settings/ui coverage in 8 locales, placeholders, hardcoded-copy check, locale switching, Intl
tests/host-contract.test.mjs failure-mode tests for the host contract audit
tests/helpers/vm-modules.mjs SourceTextModule test loader (with dependency stubs)
scripts/source-parts.mjs     source file list used by audits and static checks
scripts/host-contract-audit.mjs  host contract audit (JS/CSS drift, engine floor, version matrix)
scripts/check.mjs     production bundle assertions
eslint.config.js      ESLint flat config
tsconfig.json         TypeScript allowJs/checkJs configuration
types/dsh-globals.d.ts  declarations for injected React / ReactDOM / DSHST_CSS and the DEV panel window field
```

## License

[MIT](LICENSE) © 2026 tangolee · Icons from [Lucide](https://lucide.dev) (ISC, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)); third-party license texts are kept in the repository.
