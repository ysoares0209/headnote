UUID := headnote@yan.westpoint.io
EXT_DIR := $(HOME)/.local/share/gnome-shell/extensions/$(UUID)

SOURCES := metadata.json extension.js indicator.js tracker.js store.js editDialog.js stylesheet.css

.PHONY: install uninstall reload schemas clean enable disable logs

install: schemas
	mkdir -p $(EXT_DIR)
	@for f in $(SOURCES); do \
		ln -sfn $(CURDIR)/$$f $(EXT_DIR)/$$f; \
	done
	ln -sfn $(CURDIR)/schemas $(EXT_DIR)/schemas
	@echo "Installed to $(EXT_DIR)"
	@echo ""
	@echo "Next steps (in order):"
	@echo "  1. Reload GNOME Shell: press Alt+F2, type r, Enter"
	@echo "     (needed so the Shell scans the new extension directory)"
	@echo "  2. make enable"

schemas:
	glib-compile-schemas schemas/

uninstall:
	-gnome-extensions disable $(UUID)
	rm -rf $(EXT_DIR)

enable:
	gnome-extensions enable $(UUID)

disable:
	gnome-extensions disable $(UUID)

reload: schemas
	@echo "Schema recompiled. Press Alt+F2, type r, Enter to reload GNOME Shell (X11 only)."

logs:
	journalctl -f -o cat /usr/bin/gnome-shell | grep -i headnote

clean:
	rm -f schemas/gschemas.compiled
