# G-code for Acode

An offline Android Acode plugin with automatic CodeMirror highlighting and live
syntax warnings for `.gcode`, `.nc`, `.ngc`, and `.tap`. It also enables
Acode's Toggle Comment command with `;`.

Warnings cover malformed numbers and unmatched parenthesis comments in plain
G-code blocks. Macros, expressions, bare axis flags, and controller-specific
commands are accepted. The plugin is an editor aid. It does not execute code
or validate machine safety.

![Acode showing highlighted G-code, an underline beneath X1.2.3, and a warning in the gutter](https://raw.githubusercontent.com/rothnic/acode-gcode/main/docs/acode-gcode-android.png)

Acode 1.13.12 on an Android 13 emulator. Changing the malformed value
`X1.2.3` to `X1.2` clears the inline and gutter warnings.

## Install

Requires Acode **1.13.12** (build **1034**) or newer. Open the latest
successful [Package Acode plugin build on main](https://github.com/rothnic/acode-gcode/actions/workflows/package.yml?query=branch%3Amain)
and download the **acode-gcode-plugin** artifact. Extract it to get
`acode-gcode.zip`.

In Acode, go to **Settings → Plugins → + → Local** and select
`acode-gcode.zip`. Open a supported file. Reopen any tabs that were already
open at installation to apply automatic language detection.

## Verify on Android

1. Open a file named `sample.gcode` containing the lines below. Confirm
   the command, address, number, and comment receive syntax styling.
2. Change `X1.2` to `X1.2.3`. After a short pause, confirm the malformed
   value is underlined and a warning appears in Acode's lint gutter when the
   gutter is enabled. Fix the number and confirm the warning clears.
3. Repeat with `.nc`, `.ngc`, and `.tap`. In a separate `.txt` file with
   the same invalid input, confirm there is no G-code highlighting or warning.
4. Disable G-code from **Settings → Plugins → Installed** with a G-code
   file still open. Return to the editor and check that its G-code formatting
   and warnings disappear.

```gcode
G1 X1.2 Y0 F600 ; example block
(comment)
```

## Develop

Build and check the installable ZIP with `zip`, `unzip`, and Node.js.

```sh
./scripts/package.sh
node tests/plugin-check.mjs
```

Install and verify the Assura structure hooks from the checkout:

```sh
assura hooks install "$(git rev-parse --show-toplevel)"
assura hooks verify "$(git rev-parse --show-toplevel)"
assura check
```

For a linked Git worktree, give it its own hook directory before installing:

```sh
git config --local extensions.worktreeConfig true
git config --worktree core.hooksPath "$(git rev-parse --absolute-git-dir)/hooks"
```

The plugin uses Acode's [language registration API](https://docs.acode.app/docs/utilities/ace-modes)
and host CodeMirror packages. The mode loader supplies the language and
lint extension together, with a lint gutter when enabled in Acode's settings.
