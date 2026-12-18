# dsh-sidebar-tuner

**[简体中文](README.md) · English**

A client-side tuning plugin for the DSH desktop sidebar and body typography: a model-driven persistent icon rail, Compact native and Floating styles, a bundled icon library, workspace-folder icons, session-tree scale and density, body typography, terminal ligatures and a collapsible billing card — all live-previewed and saved automatically.

![dsh-sidebar-tuner: icon rail, session tree and typography](https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/hero-1280x640.png)

**Current version: `0.5.1` (stable)**

## Screenshots

The same DSH sidebar in three states, left to right: **original without the plugin**, **Compact native**, and **Floating**.

<img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/sidebar.png" width="880" alt="Side-by-side comparison: original without plugin, Compact native, Floating" />

> The account avatar and nickname at the bottom are replaced with the neutral placeholder `demo-user`; everything else is the real running interface.

The settings screen lives inside DSH's **native Settings** modal; one view covers the icon rail, session tree, body typography, terminal ligatures and reset:

![sidebar-tuner 0.5.1 full settings page: icon rail, session tree, body typography, terminal ligatures and reset](https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/settings.png)

## Languages and localization

- **Follows DSH live**: the settings page binds the host `ctx.locale` service and subscribes to its snapshot. Changing DSH *Settings → General → Language* re-renders the page immediately; browser/OS language is not used while DSH provides a locale.
- **All 8 built-in DSH languages**: 简体中文, English, 日本語, Español, Français, Deutsch, Русский, Português. Unknown locales fall back to English.
- **Everything keyed**: every user-visible string on the settings page comes from the `settings.*` namespace (shared unit patterns from `common.*`); UI code contains no hardcoded copy.
- **Placeholders, not concatenation**: variables such as the version interpolate through `{version}` placeholders so each language keeps its own word order.
- **Localized formatting**: percentages, line-height multiples, em/px units and dates use `Intl.NumberFormat` / `Intl.DateTimeFormat`; a CLDR plural helper (`dshstPlural` via `Intl.PluralRules`) is ready for count strings.
- **Flexible layout and logical properties**: setting rows wrap (`flex-wrap`), controls/sliders flex, value cells use `text-align:end`, buttons use `padding-inline`, and long German/Russian copy wraps instead of squeezing controls; `dir="auto"` is set for RTL readiness.
- Rail context menus/tooltips currently ship Chinese/English copy and fall back to English elsewhere; the full eight-language coverage applies to the settings page.

## Features

### Icon rail

- **Two styles**: `Compact native` (default, follows the host's compact look) and `Floating` (rounded glass capsule dock inspired by Qoder's sidebar dock; no live backdrop blur, for performance).
- **Independent sizes**: rail width `36 / 40 / 48px` (Compact / Comfortable / Wide) × icon size `14 / 16 / 20px` (Small / Medium / Large).
- **Icon spacing**: `0–12px`; `Auto` follows the current style (Compact native `2px`, Floating `4px`); explicit drag values are saved.
- **Model-driven**: entries come from the `sidebar.panellist` slot; by default each entry's own native icon component is rendered. Order, visibility and icon choices are remembered by `id`, so temporarily absent panels keep their configuration.
- **Active highlight**: the active panel (or conversation home) uses the DSH theme colour and tinted background in light/dark themes.
- **Tooltips**: ~340ms delay, switched immediately when another tooltip is open, portaled to body and following scroll/zoom.
- **Accessibility**: `aria-label`, `aria-current`, `aria-expanded`, `aria-checked`, focus rings.

### Collapse, retract and drag

- **Compact-native collapse**: the rail docks at the top of the sidebar in compact form and reserves a **48px collapsed column** for the host's collapsed session area, so it no longer covers the main content.
- **Floating collapse**: the capsule stays in place; only the session area folds. Expanded/collapsed share the same style and vertical offset.
- **Vertical drag**: drag the top grip; the rail always stays above the billing card. `↑/↓` nudge by 8px. Out-of-range stored offsets are clamped and written back on load.
- **Retract the floating rail**: while collapsed in Floating style, the button at the bottom hides the capsule and leaves a 14×44px glass restore handle at the left edge. Click it to restore; expanding the sidebar shows the full rail again. Persisted.
- **Drag to reorder**: drag ≥4px to start; a ghost follows the pointer, auto-scrolls within 28px of the edges, commits on release and suppresses accidental clicks.

### Icon library and context menus

- Bundled **Lucide 1.94.0**, 326 curated icons (ISC, no CDN/network, 24 grid, `stroke-width:2`, round cap/join).
- **Rail context menu**: show/hide entries, change each icon, reset (order/visibility/icons/floating position). `↑/↓/Home/End` navigation, Esc/outside click closes, focus is restored.
- **Workspace folder icons**: right-click a workspace row/folder icon in the session tree; a native menu item **“Change folder icon…”** with a palette icon opens the shared picker. Each workspace id can use its own Lucide icon or the native folder icon (default); survives collapse/expand/remount without touching the React subtree.
- **Icon picker**: search by name/keyword, 326-icon grid, arrow/Home/End focus, Esc cancel, and Use native icon / Reset at the bottom; the active icon is highlighted with the theme colour.
- Defaults are always native icons; replacement happens only after an explicit choice.

### Billing card and footer

- A thin chevron is injected at the top of the native footer billing area (`footerActions`): pointing down when expanded, hiding only billing/quota cards when clicked; pointing up after folding and keeping the avatar/settings entry. State persists and migrates the old `dst-foot-folded` key.
- Folding/unfolding updates the floating rail's allowed drag lower bound.

### Session tree scale and density

- **Session tree scale** `70%–160%` (1% steps, default 100%): affects only the expanded non-drawer session tree; rail, body and billing card keep their size and right-side content stays aligned.
- **Session row height** `24–40px` (1px steps, default 32px): only workspace/session row density; text/icon size, search cards and billing are unaffected.
- Both and icon spacing preview live and save automatically.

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

### Settings and reset

- Open via the gear button or DSH native Settings → **sidebar-tuner**.
- Groups: **Icon rail · Session tree · Body typography · Reset / Customisation**.
- Every change applies immediately and saves automatically.
- **Reset everything** restores rail style/width/icon size, tree scale/row height/icon spacing, body line height/letter spacing/weight/OpenType, terminal ligatures, icon and workspace-folder customisation, billing-card fold, floating position and retracted state.
- **Reset customisation only** clears order, visibility, rail icons, workspace icons, floating offset and retracted state, leaving appearance/scale/typography alone.

## Installation and updates

In DSH Plugin Manager → Add plugin → **Package name or address**, you can enter an **npm package name, a GitHub repository address, a direct `.tgz` link or a local directory path**. Pick any one of the options below, then reload/restart DSH when prompted.

### Option 1: Direct GitHub Release tarball link (available now, recommended)

Paste the v0.5.1 release asset URL into Plugin Manager:

```text
https://github.com/tangolee/dsh-sidebar-tuner/releases/download/v0.5.1/dsh-sidebar-tuner-0.5.1.tgz
```

- Set to stable `0.5.1` (does not follow `main`). GitHub addresses and direct `.tgz` links bypass npm registries, so this machine must reach GitHub directly or through a configured proxy.
- Release page: <https://github.com/tangolee/dsh-sidebar-tuner/releases/tag/v0.5.1>; the asset can also be downloaded manually for archival.

### Option 2: Local directory / offline install

Download and extract `dsh-sidebar-tuner-0.5.1.tgz` (an npm tarball extracts to a `package` directory), then enter that directory's absolute path in Plugin Manager, for example:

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

Now that `0.5.1` is published to npm, install the stable release by package name in Plugin Manager:

```text
dsh-sidebar-tuner@0.5.1
```

When a newer stable version is published (e.g. `0.5.2`), the native manager reads available versions from the configured npm registry and offers an update on the detail page. If `0.5.1` is not yet visible in the manager, use Option 1 or 2 (GitHub Release or local directory).

> Prereleases (such as `0.5.0-alpha.10`) are hidden behind “Show prerelease versions” in the native version list; stable `0.5.1` needs no checkbox.

### Requirements

- DSH Desktop 0.3.x; `package.json` declares `engines.dsh: >=0.3.0-rc.1 <0.4.0-0`, `engines.node: >=20`. DSH 0.4+ is not yet verified.
- 0.5 is a **pure client-plugin rewrite**, incompatible with the 0.4.x host CSS/override architecture. Uninstall 0.4.x and restart DSH before upgrading.

## Upgrading from 0.4.x

1. Uninstall the enabled 0.4.x plugin and restart DSH.
2. Install `0.5.1`. If the old folder still has `override.json`, first launch read-only maps `listScale`, `railWidth→Compact/Comfortable/Wide`, `foldedGap→icon spacing`, `terminalLigatures` and restored body-typography fields. The old icon rowHeight is not mapped to the new session-tree rowHeight; retired fields are dropped and existing 0.5 state is never overwritten.
3. The five-page custom panel is gone: use DSH **native Settings → sidebar-tuner**. State stays in local storage; `override.json` and `live.css` are no longer written.
4. Font family/size now belong to native DSH font settings; the old sidebar font family and terminal tracking are no longer offered.

## Configuration and privacy

- State lives in local `localStorage['dsh-sidebar-tuner:state']` as one versioned object; the old `dst-foot-folded` key is mirrored for compatibility.
- **Mutually exclusive with 0.4.x**: legacy host markers make 0.5 stay unmounted and prompt to uninstall the old plugin, avoiding double sidebars.
- The plugin makes **no network requests**: icons are bundled SVG/data, no remote fonts, CDN, external images or telemetry. The only optional production host route is the legacy read-only migration config (only when `override.json` exists); dev revision exists only with the `.dev-hot` marker.
- README screenshots replace only the bottom account avatar and nickname with a neutral placeholder; the rest is the real interface.

## Known limits

- **Whole-sidebar scale** is not implemented; only the session-tree `listScale` exists. Host column width/drag track are not rescaled.
- Independent “collapse only the workspace list / keep the rail” and rebinding `Ctrl+B` are not implemented; collapse is triggered by the host's native button.
- The icon picker has no categories/recent/hover preview/explicit confirm yet; it has search, grid, keyboard navigation and two footer buttons.
- Export/import and custom SVG upload are not offered.
- Rail context menus/tooltips have Chinese/English copy; the settings page covers all eight languages.

## FAQ

| Symptom | What to do |
|---|---|
| Nothing changed after installing | Fully quit and restart DSH. If 0.4.x is still present, 0.5 disables itself and warns. |
| Icon spacing seems to do nothing | Check the row is not showing Auto; Auto follows the style (2/4px). Dragging saves an explicit value immediately. |
| Floating rail covers the timeline after collapse | Click the retract button at the rail bottom to shrink to the left-edge handle; click the handle to restore, or expand the sidebar. |
| Right edge clipped after scaling | 0.5.0 contains the width-compensation and observer-scope fixes. Reload a fresh build and report if it persists. |
| Who changed a workspace folder icon? | Right-click the folder → Change folder icon… → Native folder icon (default). Icons are stored locally per workspace id. |
| How do I change the plugin language? | Follow DSH Settings → General → Language. The settings page switches live without restart. |
| My old copy did not update | Only copies installed from the plugin manager/registry update. Reinstall by package name to replace other installs. |
| Terminal ligatures show no change | The terminal font must support ligatures. Only `calt`/`liga` are enabled; terminal font/size stay native. |

## Development, build and tests

For contributors only — these are not user installation steps:

```sh
node build.mjs            # production build: single client.js + sourcemap
node scripts/check.mjs    # static assertions against the production build
npm test                  # node --test tests/*.test.mjs (store/migration/i18n)
```

Dev hot reload: place a `.dev-hot` marker in the plugin folder, load the host once so `index.js` registers the dev route, then run `node build.mjs --watch --dev`. The page polls the revision every 600ms and reloads on change. Remove `.dev-hot` and run `node build.mjs` when finished; production builds contain no polling or dev route references.

```text
src/
  bridge.js       host DOM token bridge (scoped observers, center-col, legacy host detection)
  i18n.js         DSH ctx.locale binding, 8-language settings catalog, Intl helpers, namespaced t()
  icons.js        bundled Lucide 1.94.0 (326 icons) and SVG serialization
  store.js        localStorage state, clamping and legacy override mapping
  rail.js         SidebarRail, icon picker, context menus/drag/collapse, footer, workspace icons
  settings.js     native DSH settings page (all copy keyed)
  plugin.js       client entry: slots/contextMenus/locale registration and cleanup
  styles/rail.css all styles gated by body[data-dshst-ui], flex/logical properties
tests/store.test.mjs  defaults, ranges, legacy mapping and ordering
tests/i18n.test.mjs   locale coverage, placeholders, hardcoded-copy check, locale switching, Intl
scripts/check.mjs     production bundle assertions
```

## License

[MIT](LICENSE) © 2026 tangolee · Icons from [Lucide](https://lucide.dev) (ISC, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)); third-party license texts are kept in the repository.
