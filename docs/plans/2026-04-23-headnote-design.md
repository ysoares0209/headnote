# Headnote — Design

## Problem

Virtual desktops preserve window layout but not mental context. Returning to a workspace after a detour forces a small reconstruction: *why is this workspace open, what am I doing here?* The goal is to make that context immediately visible, ambient, and low-effort.

## Product shape

A GNOME Shell extension that:

1. Attaches a single short intent sentence to each workspace.
2. Displays the current workspace's intent as a label in the top panel (left side).
3. Opens a modal editor on a hotkey (default `Super+I`) or on clicking the label.
4. Persists intents to a JSON file in `~/.config/headnote/`.

No fade-in overlay, no always-on mini-bar floating above windows, no per-workspace metadata, no cycling view. Just a label that tells you what this workspace is for.

## Target environment

- Pop!_OS 22.04 LTS
- GNOME Shell 42.9 (X11 session)
- Single monitor (1920x1080)
- Dynamic workspaces enabled — intent shifts with workspace collapse

Not currently targeting Wayland, multi-monitor, or other GNOME versions. Non-production, personal tool.

## Architecture

All logic lives inside the GNOME Shell process as a single extension.

| Component | Responsibility |
|-----------|----------------|
| `extension.js` | Lifecycle (`enable`/`disable`), wires components together, owns keybinding registration |
| `indicator.js` | `PanelMenu.Button` with the intent label; forwards clicks to the editor |
| `tracker.js` | Subscribes to `workspace-switched` and `workspace-removed`; exposes callbacks |
| `store.js` | In-memory `Map<index, string>`; loads/persists JSON; handles intent shifting on workspace removal |
| `editDialog.js` | `ModalDialog` subclass with a single `St.Entry` for editing |

### Why a Shell extension rather than a standalone app

The Shell already owns both workspace state and the top panel. Writing a Rust/GTK app would force us to poll X11 for workspace changes, manage an always-on-top overlay window, and fight focus-stealing behavior. A Shell extension skips all of that: `global.workspace_manager` emits exact signals, `Main.panel` hands us a slot for our label, and the whole thing is <500 lines of GJS.

## Workspace identity

**At runtime** intents are keyed by `Meta.Workspace` object identity — the GObject instance Mutter uses to represent a workspace. These objects survive reorderings (same C object, different index), so a `Map<Meta.Workspace, string>` is stable across every workspace topology change we care about.

**At rest** (in JSON) we have to key by integer index because `Meta.Workspace` objects aren't serializable. On persist we call `ws.index()` to get each workspace's *current* index and emit the index-keyed JSON. On load we read the file and re-associate each index with the matching `Meta.Workspace` from `global.workspace_manager`.

**Signals wired:**

- `workspace-switched` → refresh the label to show the new active workspace's intent.
- `workspace-added`, `workspace-removed`, `workspaces-reordered` → call `Store.sync()`, which drops any `Meta.Workspace` keys that are no longer in the workspace manager (handles removals cleanly), and re-persists so the JSON indices match the new topology.

Why not index-keyed in memory too? Because GNOME fires three distinct topology signals and only `workspace-removed` gives us an index. `workspaces-reordered` passes no arguments — we'd have no way to know how to re-shuffle index-keyed intents after a drag-reorder in Activities. Object identity sidesteps the whole problem.

The user's stated semantic — *"when the last window of a workspace closes, the workspace is gone, and so is its intent"* — drops out naturally: when Mutter removes the workspace, its `Meta.Workspace` is no longer in the manager's list, and `Store.sync()` drops the corresponding intent on the next signal tick.

### Caveat: `insertWorkspace` moves windows, not workspaces

GNOME Shell's "add a workspace at the top" (e.g. Shift+Super+Up when on workspace 1, or dragging a window above the top thumbnail in Activities) calls `Main.wm.insertWorkspace(pos)`. That helper does **not** insert a new `Meta.Workspace` at `pos`. It `append_new_workspace()`s a workspace at the end and then moves every window currently on index `>= pos` one workspace later. The `Meta.Workspace` objects never shift — only their windows do.

Because our map is keyed by `Meta.Workspace` object identity, intents stay pinned to the now-empty old workspaces while the user's work has migrated. From the user's perspective, each intent appears to stick to its original position while their windows have moved down a slot.

We patch around this by wrapping `Main.wm.insertWorkspace` in `enable()`: snapshot intents keyed by each workspace's current index, call the original helper, then re-key each snapshot entry onto the workspace now at `newIndex = oldIndex < pos ? oldIndex : oldIndex + 1`. The wrapper is restored in `disable()`. This keeps intents travelling with the windows that carry them, which matches the user's mental model.

## Data model

Single JSON file at `~/.config/headnote/intents.json`:

```json
{
  "version": 1,
  "intents": {
    "0": "Debugging tokenization pipeline",
    "2": "Designing CDK infra for multi-account deploy"
  }
}
```

- Sparse — absent keys mean no intent.
- Integer indices stringified (JSON requirement).
- `version` reserved for future migrations.
- Writes are synchronous via `Gio.File.replace_contents()` (atomic rename). File is tiny; main-loop blocking is negligible.
- On corrupt parse: file is renamed to `intents.json.corrupt-<timestamp>` and in-memory state starts empty.

## UI behavior

- Panel label inserted into `Main.panel._leftBox` at end position.
- When intent is set: full text shown up to 60 chars, truncated with ellipsis, full text available via label hover.
- When intent is unset: muted placeholder `Set intent…` (styled via `.headnote-placeholder`).
- Clicking the label opens the editor dialog. Same action as the hotkey.
- Editor dialog: modal, pre-filled with current intent, text pre-selected so typing replaces. Enter saves, Escape cancels, Clear button wipes the intent. Empty save equals clear.

## Keybinding

Default `Super+I`, registered via a GSettings schema
(`org.gnome.shell.extensions.headnote`) so it is rebindable through `dconf-editor` or the GNOME Extensions app without touching code. Available in both normal and Overview action modes.

## Non-goals for v1

- Fade-in overlay on workspace entry.
- Persistent mini-bar floating above windows.
- Intent cycling view.
- Workspace metadata (git branch, last-active time, etc.).
- Wayland support.
- Multi-monitor workspace isolation.
- Automated tests.

Any of these can be layered on later; explicitly deferred to keep v1 small enough to spike in one pass and live with for a week before iterating.

## Development loop

- Source files are symlinked into `~/.local/share/gnome-shell/extensions/headnote@yan.westpoint.io` via `make install`, so edits are live after a Shell reload.
- On X11, reload-in-place is `Alt+F2` → `r` → Enter. ~2s per iteration.
- `make logs` tails the GNOME Shell journal filtered to Headnote output.
