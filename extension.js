'use strict';

const { Meta, Shell } = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Main = imports.ui.main;
const Me = ExtensionUtils.getCurrentExtension();

const { HeadnoteIndicator } = Me.imports.indicator;
const { WorkspaceTracker } = Me.imports.tracker;
const { Store } = Me.imports.store;
const { EditDialog } = Me.imports.editDialog;

class Extension {
    constructor(uuid) {
        this._uuid = uuid;
    }

    enable() {
        this._settings = ExtensionUtils.getSettings();
        this._store = new Store();
        this._store.load();

        this._indicator = new HeadnoteIndicator(() => this._openEditor());
        Main.panel.addToStatusArea(this._uuid, this._indicator, 100, 'left');

        this._tracker = new WorkspaceTracker({
            onSwitched: (toIndex) => this._refreshLabel(toIndex),
            onChanged: () => {
                this._store.sync();
                this._refreshLabel(global.workspace_manager.get_active_workspace_index());
            },
        });
        this._tracker.start();

        // Main.wm.insertWorkspace(pos) appends a new workspace at the end and
        // then moves every window at index >= pos one workspace later. The
        // Meta.Workspace objects never shift — only the windows do. Without
        // intervention, our intent→Meta.Workspace map stays pinned to the now-
        // empty workspaces while the user's windows (and mental intent) have
        // migrated. Wrap it so intents follow the window shift.
        this._origInsertWorkspace = Main.wm.insertWorkspace.bind(Main.wm);
        Main.wm.insertWorkspace = (pos) => {
            const snapshot = this._store.snapshotByIndex();
            this._origInsertWorkspace(pos);
            this._store.applyInsertShift(pos, snapshot);
            this._refreshLabel(global.workspace_manager.get_active_workspace_index());
        };

        Main.wm.addKeybinding(
            'edit-intent-shortcut',
            this._settings,
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this._openEditor(),
        );

        this._refreshLabel(global.workspace_manager.get_active_workspace_index());
    }

    disable() {
        Main.wm.removeKeybinding('edit-intent-shortcut');
        if (this._origInsertWorkspace) {
            Main.wm.insertWorkspace = this._origInsertWorkspace;
            this._origInsertWorkspace = null;
        }
        this._tracker?.stop();
        this._indicator?.destroy();
        this._tracker = null;
        this._indicator = null;
        this._store = null;
        this._settings = null;
    }

    _refreshLabel(index) {
        this._indicator.setIntent(this._store.get(index));
    }

    _openEditor() {
        const index = global.workspace_manager.get_active_workspace_index();
        const current = this._store.get(index) ?? '';
        const dialog = new EditDialog({
            workspaceIndex: index,
            initialText: current,
            onSave: (text) => {
                this._store.set(index, text);
                this._refreshLabel(index);
            },
            onClear: () => {
                this._store.clear(index);
                this._refreshLabel(index);
            },
        });
        dialog.open();
    }
}

function init(meta) {
    return new Extension(meta.uuid);
}
