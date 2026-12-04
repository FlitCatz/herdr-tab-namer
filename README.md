# herdr-tab-namer

A [Herdr](https://herdr.dev) mod that names agent tabs after the work they run, so a tab
bar of `1`, `2`, `3` becomes `my-app · fix login`, `Refactor auth`, ... It can sit either as a
row in the window's left sidebar (`placement: "sidebar"`, shrinking to a compact rail badge
when folded) or as a small button in the top bar (the default when `placement` is omitted).
It shows how many agent tabs are named (`3/3` in the sidebar, `Tabs 3/3` in the top bar), and
its color shows whether the namer is on.

![herdr-tab-namer](preview.png)

## What it does

- Every few seconds it looks at tabs that run an agent (a terminal whose program reports a
  status or is marked as an agent with `program.agent === true`, or one Firstmate labelled)
  and gives each unnamed one a name with `tab.rename`. Tabs with only plain shells are left
  alone.
- It never overwrites a name a person gave: it remembers which names it set itself, and
  only updates those. Rename a tab by hand and the namer leaves it for good.
- Its own names only get better: a tab keeps its name when the source goes quiet, and a
  bare task id never replaces a name.
- Names are at most 40 characters, cut with `…`.
- **On** (the default): a filled dot in the theme's `done` color. Click to re-apply names now.
  Right-click to turn it off.
- **Off**: text and a hollow dot in the theme's `blocked` color (plus a `blocked` border in
  top-bar placement). New renames stop: unnamed agent tabs keep their numbers, while tabs
  already named keep their existing names. Click to turn it on and apply names at once, or
  right-click to toggle it back on (names refresh on the next timer tick).
- On/off and the names it set are kept in Herdr's shared state, so they survive restarts.

### Where names come from

For each agent tab, the first source that has something:

1. **Firstmate task.** A terminal carrying the `firstmate.task` label is a Firstmate task;
   a leading `fm-` prefix on the label (`firstmate.task=fm-<id>`) is stripped to get the
   task id. When the layout gives the button a `firstmate_home` and the terminal's
   `firstmate.home` label matches that home, the name is `<project> · <task title>` from
   that home's backlog (`data/backlog.md`: the row's `(repo: ...)` and title, the same ones
   Firstmate's Board shows), or `<task title>` alone when the row has no project
   (`(repo: -)` or no `repo` field). A title that starts with its project (`my-app: ...`,
   `my-app ...`) loses that prefix, so the project shows once. Without a matching home, or
   for a task the backlog doesn't list, the name is the task id, and an id never replaces a
   better name the namer already gave.
2. **Terminal name.** The name the terminal was started with (`hc run --name ...`), unless
   it is a bare terminal address (`t1j`, `vps/t7`).
3. **Terminal or pane title.** The terminal's title (`terminal.title`), then the pane's
   title (`pane.title`), taking the first usable one (Claude Code and Codex set a title
   that says what they're working on), without leading spinner glyphs. Titles that are
   empty or whitespace-only, only the program's name or key (`Claude Code`, `claude`), a
   version (`2.1.318`), a folder (`~/src`, `/tmp`, with or without a leading spinner) or a
   bare terminal address (`t1j`, `vps/t7`, which Herdr shows for a terminal with no title)
   don't count, so a generic, blank, folder, or address-only terminal title falls through
   to the pane's title.

Herdr and herdr-core don't keep an agent's first message, so that can't be a source. A tab
with none of these stays unnamed until one shows up.

## Add it

Requires Herdr 0.1.16 or later (the mod imports `checking` from `herdr`).

1. Copy `mods/herdr-tab-namer/` into `~/.config/herdr-app/mods/`.
2. Herdr's own layouts are read-only, so clone the one you use (here `main`):

   ```sh
   herdr-app do layout.clone '{"name":"main","as":"my-main"}'
   ```

3. In `~/.config/herdr-app/layouts/my-main.json`, choose where the control sits:

   - **Left sidebar** (recommended for Herdr 0.1.20+ `main` sheet layout): inside the
     `"sidebar"` column's `"children"`, insert the block just before `"sidebar-footer"`:

     ```json
     { "id": "tab-namer", "type": "block", "size": { "px": 32 },
       "content": { "mod": "herdr-tab-namer", "props": { "placement": "sidebar", "firstmate_home": "~/firstmate" } } }
     ```

   - **Top bar** (default when `placement` is omitted or `"top"`): turn the top bar block
     (`"id": "tabs"`) into a row with the tab bar and the button. Keep the bar's own `size`
     on the row:

     ```json
     { "id": "top", "type": "row", "size": { "px": 30 }, "resizable": false,
       "children": [
         { "id": "tabs", "type": "block", "content": { "mod": "tabs" }, "window_drag": true },
         { "id": "tab-namer", "type": "block", "size": { "px": 112 }, "window_drag": true,
           "content": { "mod": "herdr-tab-namer", "props": { "firstmate_home": "~/firstmate" } } } ] }
     ```

   Leave out `firstmate_home` if you don't use Firstmate. `firstmate_home` is the folder that
   holds Firstmate's `data/backlog.md`; `~` is your home folder.

4. Check it: `herdr-app check ~/.config/herdr-app/mods/herdr-tab-namer`.

The button starts with the window, because it is part of the layout.

## Develop

Plain JavaScript, no build step. `mods/herdr-tab-namer/naming.js` holds the naming rules as
pure functions; `main.js` is the button.

```sh
node --test                                   # naming rules and windowless view checks
herdr-app check mods/herdr-tab-namer          # loads the mod; also writes gpui-kit.d.ts
tsc -p mods/herdr-tab-namer/jsconfig.json     # type-check against those types
```

The repository has no CI and declares that to no-mistakes in `.no-mistakes.yaml`.
