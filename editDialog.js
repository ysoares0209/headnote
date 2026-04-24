'use strict';

const { Clutter, GObject, St } = imports.gi;
const ModalDialog = imports.ui.modalDialog;

var EditDialog = GObject.registerClass(
class EditDialog extends ModalDialog.ModalDialog {
    _init({ workspaceIndex, initialText, onSave, onClear }) {
        super._init({ styleClass: 'headnote-dialog', destroyOnClose: true });

        this._onSave = onSave;
        this._onClear = onClear;
        this._done = false;

        const content = new St.BoxLayout({
            vertical: true,
            style_class: 'headnote-dialog-content',
        });

        const title = new St.Label({
            text: `Workspace ${workspaceIndex + 1} — Intent`,
            style_class: 'headnote-dialog-title',
        });
        content.add_child(title);

        this._entry = new St.Entry({
            style_class: 'headnote-dialog-entry',
            can_focus: true,
            hint_text: 'e.g. Debugging tokenization pipeline',
        });
        this._entry.set_text(initialText || '');
        this._entry.clutter_text.set_selection(0, -1);
        this._entry.clutter_text.connect('activate', () => this._save());
        content.add_child(this._entry);

        this.contentLayout.add_child(content);

        this.setButtons([
            { label: 'Clear', action: () => this._clear() },
            { label: 'Cancel', action: () => this.close(), key: Clutter.KEY_Escape },
            { label: 'Save', action: () => this._save(), default: true },
        ]);
    }

    _save() {
        if (this._done) return;
        this._done = true;
        const text = this._entry.get_text();
        this._onSave?.(text);
        this.close();
    }

    _clear() {
        if (this._done) return;
        this._done = true;
        this._onClear?.();
        this.close();
    }

    open() {
        super.open();
        global.stage.set_key_focus(this._entry);
    }
});
