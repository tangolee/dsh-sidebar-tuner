# dsh-sidebar-tuner

**[简体中文](README.md) · English**

A small plugin that re-lays the DSH desktop sidebar: a two-column rail + session layout, a collapsible icon rail, sidebar scale and leading, tracking and glyph features — all on sliders. Font families and sizes stay with DSH's own settings; this plugin only covers what DSH does not.

Works with DSH 0.2.2-rc.3 and later, and with 0.3.x (verified on 0.3.0-rc.1 and 0.3.0-rc.3).

![dsh-sidebar-tuner: a different arrangement for the DSH sidebar](https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/hero-1280x640.png)

## How it splits work with DSH's own settings

DSH already has Settings → General → More font settings: body font, text size, code font, code size, terminal font and terminal size. The sidebar follows them. Since 0.4.0 this plugin no longer duplicates that:

| What you want | Where to change it |
|---|---|
| Typeface for the UI and conversation body | DSH Settings → General → Body font |
| Conversation size / code size / terminal size | DSH Settings → General → Text size, More font settings |
| Monospace font for the terminal | DSH Settings → General → Terminal font |
| **Pick CJK and Latin fonts separately, with fallbacks in order** | This plugin → Type |
| **Sidebar scale (content and column width together), leading, row gap, tracking, weight, OpenType** | This plugin → Spacing |
| **Icon rail + session column side by side; keep the rail when collapsed** | This plugin → Layout |
| **Conversation line-height, terminal tracking and ligatures** | This plugin → Chat & terminal |

The panel has exactly five pages: **Type · Spacing · Layout · Chat & terminal · Advanced**.

![Settings panel](https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/panel.png)

## What it changes

| Problem | Where to fix it |
|---|---|
| The sidebar text is too small or too tight | Spacing → Scale (content and native column widen together), line-height, row gap — all sliders |
| CJK and Latin text want different fonts | Type → CJK font / Latin font chosen separately, with a fallback order |
| Your font isn't in the list | Type → the picker searches every font installed on the machine and marks whether it is present |
| Too many workspaces for one screen | Layout → icon rail + session column; collapsed leaves only the rail |
| Digits run together | Spacing → tracking, weight, OpenType features such as `tnum` |
| Conversation line spacing is tight | Chat & terminal → conversation line-height (DSH has no such setting) |
| Arrows in the terminal should join | Chat & terminal → terminal ligatures and tracking (experimental sliders) |

## Install

Paste this link into DSH's plugin page:

```
https://github.com/tangolee/dsh-sidebar-tuner
```

**Settings → Plugins → Add plugin → paste → Install → Enable now**, then **quit DSH completely (including the tray icon) and start it again**.

That link installs the latest commit. For a pinned build, use the packaged release:

```
https://github.com/tangolee/dsh-sidebar-tuner/releases/download/v0.4.12/dsh-sidebar-tuner.tgz
```

The command-line equivalent (the desktop profile is owned by the app, so the CLI only works for `web` / headless):

```sh
dsh plugin --profile web add https://github.com/tangolee/dsh-sidebar-tuner
```

Or install from npm:

```sh
dsh plugin --profile web add dsh-sidebar-tuner
```

> A version published to npm in the last few minutes is held back by the profile's supply-chain delay (`minimumReleaseAge`) and resolves to the previous one. If that happens, name the version explicitly: `dsh-sidebar-tuner@0.4.8`.

All of these register the plugin in `dsh.profile.bundles` for you. The only exception is editing the source yourself: after `corepack pnpm@11 add "dsh-sidebar-tuner@link:<your source dir>"`, add `"dsh-sidebar-tuner"` to the profile's `dsh.profile.bundles` by hand.

## Using it

There is a slider-shaped icon in the sidebar rail; click it to open the panel. Categories run down the left, that category's settings down the right, so nothing needs long scrolling:

```
Type · Spacing · Layout
Chat & terminal · Advanced
```

The bottom of the left column always shows the effective CJK font, Latin font, scale and terminal state, so you do not have to switch pages to confirm. The panel remembers the category you left it on.

- **Switches** (side-by-side layout, collapse behaviour) apply on the first click
- **Sliders** (scale, line-height, row gap, rail width, tracking, weight) apply when you press "Apply and save"; the current number is shown live
- "Restore defaults" puts everything back
- "Apply and save" writes `override.json` on this machine, so the settings survive a restart
- Keyboard works too: **Up/Down** change category, `Home` / `End` jump to the first and last, `Esc` closes the panel

### Protecting regions

Scaling and font rules cover the whole sidebar by default. Some plugins (billing cards,
quota bars) lay themselves out in absolute pixels and crush when scaled, so pull them out
under **Advanced → Protect**:

- two presets cover DSH's own footer area
- **Sidebar containers** re-scans the sidebar every time the panel opens and lists every
  container carrying a `data-slot`, labelled as `quota 2% · quota-bar.root` — no DevTools
  selector hunting
- the free-form **Other regions** field stays at the bottom for anything not listed,
  comma-separated

Checked regions ignore font, line-height, and scaling — they keep their original size.

### Configuration backup

Advanced has two buttons for moving to another machine or reinstalling:

- **Copy current config** — exports the current settings as JSON to the clipboard
- **Import from clipboard** — paste that JSON back, restore, and apply immediately

The same page has **Rescan local fonts**, so a freshly installed font needs no DSH restart.

### Picking a font

Clicking any font field opens a search box (the one shown in the screenshot above):

- Type a few letters to filter — `display` leaves only the Display families
- Every row renders in its own font, so `Inter` and `Inter Display` are easy to tell apart
- ✓ means the font is installed here, `?` means it was not detected and the next fallback will be used
- `Esc` closes, `Enter` takes the first match

These two sidebar fields sit on top of DSH's body font: leave both empty to follow DSH entirely.

### About the Chat & terminal page

Conversation line-height applies to body paragraphs only. Terminal tracking and ligatures are the two things DSH does not offer: tracking affects painting only and not xterm's column arithmetic, so large values shift text slightly, and it is off by default. Terminal font and size stay in DSH's settings; open tabs reflow after a change.

## FAQ

| Symptom | Cause and fix |
|---|---|
| Nothing happens after installing | DSH was not fully quit. Quit from the tray icon and start it again |
| Dragging a slider changes nothing | Sliders need "Apply and save"; switches are immediate |
| Font family / size settings are gone | They belong to DSH now — see "How it splits work with DSH's own settings" |
| A chosen font does not appear | Rows marked `?` are not installed here, so the next fallback is used |
| No session list after collapsing | Collapsing hides everything. Use the two-column layout while expanded |
| `dsh plugin add` refuses to install | The desktop profile is held by Electron, so the CLI is rejected — use `pnpm add` above |
| Must I restart after editing `cordis.patch.yml`? | Yes. Panel changes do not need a restart |
| With dsh-unlag installed, is a restart needed? | No. Its refresh button reloads plugin code, and this plugin's stylesheet follows within 3 seconds |
| A theme plugin breaks DSH's body font | Theme plugins (e.g. dsh-theme) inline the font variables onto `body` once you pick a font, overriding DSH's own setting. Reset the theme's font to default to hand the font back; the panel warns about this |
| After upgrading to DSH 0.3 the icon rail is misaligned, or a blank band appears under New session | The plugin is too old. 0.4.7 fixed the icon shift caused by the new row trailing slot; 0.4.8 removed the 42px blank band at the top of the panel list. Install 0.4.8 or newer |
| DSH marks the plugin "incompatible" after an upgrade | Support for 0.3.0 is declared from 0.4.6 on. Install the latest version; the red notice is DSH judging `engines.dsh`, not a plugin error |

## Upgrading from 0.3.x

0.4.0 handed several duplicated settings back to DSH: conversation font and size, code font and size, terminal font and size. If you had tuned those here, set them again under DSH Settings → General.

The panel was also rearranged into five pages: Type / Spacing / Layout / Chat & terminal / Advanced. "Tracking & glyphs" merged into Spacing, "Conversation" and "Terminal" merged into Chat & terminal, and the buttons that jumped to native settings were removed — fonts and sizes live in DSH anyway.

Redundant items were dropped as well: **flat font size** (duplicated the scale), **entry icon style** (fixed to the slider glyph), **push content when collapsed** (folded into the rail switch), **show names on icon hover** (folded into the two-column layout). Leftover fields in `override.json` are ignored.

## Compatibility

| DSH version | Status |
|---|---|
| 0.3.0-rc.1, 0.3.0-rc.3 and 0.3.x | Supported, verified |
| 0.2.2-rc.3 / rc.4 / rc.5 | Supported, verified |

Declared as `engines.dsh: >=0.2.2-rc.3 <0.3.0-0 \|\| >=0.3.0-rc.1 <0.4.0-0`: each branch carries a prerelease comparator for its own version line, and 0.4.0 onward is still refused — untested versions are not silently allowed.

DSH 0.3.0 changed three sidebar structures and tightened route admission; 0.4.6 adapts to each of them:

- Panel rows gained a trailing slot (`panelTrailing`) that plugins can fill with badges — 0.4.7 keeps the rail to icons only so other nodes can no longer push them off center, and the same release started hiding `newSessionLabelMask` and `brandIdentity`, class names that already existed in 0.2.2 but were missed by earlier rules;
- HTTP routes now require a token by default, so the plugin's four local routes declare anonymous access and keep their loopback check, reachable from this machine only;
- The collapsed sidebar no longer renders `newSessionRow`, so since 0.4.5 the collapsed state keeps the icon rail only instead of drawing its own session column; 0.4.8 removed an old rule that pushed a 42px blank band to the top of the panel list.

The top of the panel shows an adaptation line: normally "Adapted", shaped like "Plugin 0.4.12 · Adapted (detected DSH 0.3.0-rc.3, compatible with 0.2.x)"; it turns yellow when a sidebar anchor cannot be found.

The plugin does not use the network: icons are inline SVG, with no CDN, remote fonts or external images, so it works offline.

## More

- Every configuration key with comments: [examples/cordis.patch.example.yml](examples/cordis.patch.example.yml)
- What changed in each version: [Releases](https://github.com/tangolee/dsh-sidebar-tuner/releases)
- Older line: [0.3.x](https://github.com/tangolee/dsh-sidebar-tuner/tree/v0.3.7)

## License

[MIT](LICENSE) © 2026 tangolee · icons from [Lucide](https://lucide.dev) (ISC, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))
