# Headnote

A GNOME Shell extension that attaches a short intent sentence to each virtual workspace and shows it in the top panel. When you return to a workspace after a context switch, the intent is already visible — no need to reconstruct what that workspace was for.

## Targets

- **GNOME Shell 42** (Pop!_OS 22.04 LTS, X11 session)

It will likely also work on other GNOME 42 distributions, but it is only actively tested on Pop!_OS 22.04. Wayland and other GNOME versions are not supported.

## Prerequisites

On Pop!_OS / Ubuntu / Debian:

```sh
sudo apt install make libglib2.0-bin gnome-shell-extensions
```

- `make` — drives the install/enable/uninstall targets.
- `libglib2.0-bin` — provides `glib-compile-schemas`, used to compile the GSettings schema.
- `gnome-shell-extensions` — provides the `gnome-extensions` CLI used by `make enable`.

## Install

```sh
git clone git@github.com:ysoares0209/headnote.git ~/Projects/headnote
cd ~/Projects/headnote
make install
make enable
```

Then reload GNOME Shell so it picks up the new extension:

- **X11:** press `Alt+F2`, type `r`, press Enter.
- **Wayland:** log out and back in (Wayland cannot reload the Shell in place).

> `make install` symlinks the source files from the cloned directory into
> `~/.local/share/gnome-shell/extensions/headnote@yan.westpoint.io`. Keep the
> clone where it is — moving or deleting it will break the extension.

Verify the extension is loaded:

```sh
gnome-extensions list | grep headnote
gnome-extensions info headnote@yan.westpoint.io
```

## Use

- Click the panel label (left side of the top bar) or press `Super+I` to open the editor.
- Type an intent sentence and press Enter to save.
- Press Escape to cancel, or use the Clear button to remove the intent for the current workspace.
- Empty save = clear.

Intents persist to `~/.config/headnote/intents.json`.

## Workspace lifecycle

- **Closing the last window of a workspace** drops that workspace and its intent. Higher-indexed intents shift down so your other workspaces keep the intents you assigned them.
- **Inserting a workspace above the current one** (Shift+Super+Up while on workspace 1, or drag-prepend in Activities) shifts every intent along with the windows GNOME Shell moves. The new empty workspace at the top starts with no intent.
- **Reordering workspaces** in Activities preserves intents on the workspaces being moved.

## Rebinding the shortcut

```sh
dconf write /org/gnome/shell/extensions/headnote/edit-intent-shortcut "['<Ctrl><Alt>i']"
```

Or edit via `dconf-editor` under `/org/gnome/shell/extensions/headnote/`.

## Uninstall

```sh
cd ~/Projects/headnote
make uninstall
```

This disables the extension and removes the symlink directory. Your saved intents at `~/.config/headnote/intents.json` are left untouched — delete that file if you want to wipe state too.

## Development

- `make install` symlinks source files into `~/.local/share/gnome-shell/extensions/`, so edits are live after a Shell reload.
- `make reload` recompiles the GSettings schema after you change `schemas/*.gschema.xml`. You still need to reload the Shell yourself (X11: `Alt+F2`, `r`, Enter).
- `make logs` tails GNOME Shell's journal filtered to Headnote output. Useful when debugging signal handlers.
- `make disable` / `make enable` toggle without uninstalling.

See `docs/plans/2026-04-23-headnote-design.md` for the design notes and the rationale behind the `Meta.Workspace`-identity-based store.
