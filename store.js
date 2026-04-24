'use strict';

const { Gio, GLib } = imports.gi;
const ByteArray = imports.byteArray;

const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), 'headnote']);
const STORE_PATH = GLib.build_filenamev([CONFIG_DIR, 'intents.json']);

var Store = class Store {
    constructor() {
        this._intents = new Map(); // Map<Meta.Workspace, string>
    }

    load() {
        try {
            GLib.mkdir_with_parents(CONFIG_DIR, 0o700);
            const file = Gio.File.new_for_path(STORE_PATH);
            if (!file.query_exists(null)) {
                this._intents = new Map();
                return;
            }
            const [ok, bytes] = file.load_contents(null);
            if (!ok) {
                this._intents = new Map();
                return;
            }
            const parsed = JSON.parse(ByteArray.toString(bytes));
            this._intents = new Map();
            if (parsed && parsed.intents && typeof parsed.intents === 'object') {
                const wsm = global.workspace_manager;
                for (const [key, value] of Object.entries(parsed.intents)) {
                    const idx = Number(key);
                    if (!Number.isInteger(idx) || idx < 0 || typeof value !== 'string')
                        continue;
                    if (idx >= wsm.n_workspaces)
                        continue;
                    const ws = wsm.get_workspace_by_index(idx);
                    if (ws) this._intents.set(ws, value);
                }
            }
        } catch (e) {
            log(`[headnote] failed to load store: ${e.message}`);
            this._backupCorruptStore();
            this._intents = new Map();
        }
    }

    _backupCorruptStore() {
        try {
            const ts = new Date().toISOString().replace(/[:.]/g, '-');
            const bad = Gio.File.new_for_path(STORE_PATH);
            const backup = Gio.File.new_for_path(`${STORE_PATH}.corrupt-${ts}`);
            if (bad.query_exists(null))
                bad.move(backup, Gio.FileCopyFlags.NONE, null, null);
        } catch (e) {
            log(`[headnote] failed to back up corrupt store: ${e.message}`);
        }
    }

    _persist() {
        try {
            GLib.mkdir_with_parents(CONFIG_DIR, 0o700);
            const obj = { version: 1, intents: {} };
            for (const [ws, text] of this._intents.entries()) {
                const idx = ws.index();
                if (idx >= 0)
                    obj.intents[String(idx)] = text;
            }
            const text = JSON.stringify(obj, null, 2);
            const file = Gio.File.new_for_path(STORE_PATH);
            file.replace_contents(
                ByteArray.fromString(text),
                null,
                false,
                Gio.FileCreateFlags.REPLACE_DESTINATION,
                null,
            );
        } catch (e) {
            log(`[headnote] failed to persist: ${e.message}`);
        }
    }

    _workspaceAt(index) {
        const wsm = global.workspace_manager;
        if (index < 0 || index >= wsm.n_workspaces) return null;
        return wsm.get_workspace_by_index(index);
    }

    get(index) {
        const ws = this._workspaceAt(index);
        if (!ws) return null;
        return this._intents.get(ws) ?? null;
    }

    set(index, text) {
        const ws = this._workspaceAt(index);
        if (!ws) return;
        const trimmed = (text || '').trim();
        if (trimmed === '')
            this._intents.delete(ws);
        else
            this._intents.set(ws, trimmed);
        this._persist();
    }

    clear(index) {
        const ws = this._workspaceAt(index);
        if (!ws) return;
        this._intents.delete(ws);
        this._persist();
    }

    sync() {
        const wsm = global.workspace_manager;
        const live = new Set();
        for (let i = 0; i < wsm.n_workspaces; i++)
            live.add(wsm.get_workspace_by_index(i));
        let changed = false;
        for (const ws of [...this._intents.keys()]) {
            if (!live.has(ws)) {
                this._intents.delete(ws);
                changed = true;
            }
        }
        this._persist();
        return changed;
    }

    // Snapshot current intents keyed by each workspace's current index.
    // Used before Main.wm.insertWorkspace(pos), which shifts windows one
    // workspace later without changing Meta.Workspace identity.
    snapshotByIndex() {
        const snap = new Map();
        for (const [ws, text] of this._intents.entries()) {
            const idx = ws.index();
            if (idx >= 0)
                snap.set(idx, text);
        }
        return snap;
    }

    // Rebuild intents to follow the window shift that Main.wm.insertWorkspace(pos)
    // performs: every window on a workspace with old index >= pos moves to index + 1.
    // Re-key intents onto the workspace now at that destination index.
    applyInsertShift(pos, snapshot) {
        const wsm = global.workspace_manager;
        const next = new Map();
        for (const [oldIdx, text] of snapshot.entries()) {
            const newIdx = oldIdx < pos ? oldIdx : oldIdx + 1;
            if (newIdx < 0 || newIdx >= wsm.n_workspaces) continue;
            const ws = wsm.get_workspace_by_index(newIdx);
            if (ws) next.set(ws, text);
        }
        this._intents = next;
        this._persist();
    }
};
