'use strict';

const { Clutter, GObject, St } = imports.gi;
const PanelMenu = imports.ui.panelMenu;

const PLACEHOLDER = 'Set intent…';
const MAX_LENGTH = 60;

var HeadnoteIndicator = GObject.registerClass(
class HeadnoteIndicator extends PanelMenu.Button {
    _init(onClick) {
        super._init(0.0, 'Headnote', true);

        this._onClick = onClick;
        this._fullText = '';

        this._label = new St.Label({
            text: PLACEHOLDER,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'headnote-label headnote-placeholder',
        });
        this.add_child(this._label);
    }

    vfunc_event(event) {
        const t = event.type();
        if (t === Clutter.EventType.BUTTON_PRESS || t === Clutter.EventType.TOUCH_BEGIN) {
            this._onClick?.();
            return Clutter.EVENT_STOP;
        }
        return super.vfunc_event(event);
    }

    setIntent(text) {
        this._fullText = text || '';
        if (!text) {
            this._label.text = PLACEHOLDER;
            this._label.add_style_class_name('headnote-placeholder');
        } else {
            const display = text.length > MAX_LENGTH
                ? text.slice(0, MAX_LENGTH - 1) + '…'
                : text;
            this._label.text = display;
            this._label.remove_style_class_name('headnote-placeholder');
        }
    }
});
