'use strict';

var WorkspaceTracker = class WorkspaceTracker {
    constructor({ onSwitched, onChanged }) {
        this._onSwitched = onSwitched;
        this._onChanged = onChanged;
        this._signals = [];
    }

    start() {
        const wsm = global.workspace_manager;
        this._signals.push(wsm.connect('workspace-switched', (_wsm, _from, to) => {
            this._onSwitched?.(to);
        }));
        this._signals.push(wsm.connect('workspace-added', () => this._onChanged?.()));
        this._signals.push(wsm.connect('workspace-removed', () => this._onChanged?.()));
        this._signals.push(wsm.connect('workspaces-reordered', () => this._onChanged?.()));
    }

    stop() {
        const wsm = global.workspace_manager;
        for (const id of this._signals)
            wsm.disconnect(id);
        this._signals = [];
    }
};
