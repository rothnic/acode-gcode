# G-code for Acode

An Android Acode plugin for reading and editing G-code. The first release will
provide automatic syntax highlighting and inline linting for `.gcode`,
`.nc`, `.ngc`, and `.tap` files.

Target modern Acode builds with CodeMirror 6. Keep diagnostics useful across
common CNC and 3D printer dialects by focusing on syntax and tolerating
controller-specific commands. The plugin is an editor aid; it does not execute
G-code or validate machine safety.

## Development

Start with Acode's [plugin guide](https://docs.acode.app/docs/getting-started/create-plugin)
and [language registration API](https://docs.acode.app/docs/utilities/ace-modes).
Build an installable ZIP with `plugin.json` at the archive root and install it
through **Settings → Plugins → Local** in Acode. Open a supported file, confirm
highlighting, make and fix a syntax error, and confirm diagnostics update. Open
a plain-text file and disable the extension to verify the plugin is scoped to
its language and cleans up after itself.
