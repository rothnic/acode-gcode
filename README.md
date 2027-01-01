# G-code for Acode

An offline Android Acode plugin with automatic CodeMirror highlighting and live
syntax warnings for `.gcode`, `.nc`, `.ngc`, and `.tap`. It also enables
Acode's Toggle Comment command with `;`.

Warnings cover malformed numbers and unmatched parenthesis comments in plain
G-code blocks. Macros, expressions, bare axis flags, and controller-specific
commands are accepted. The plugin is an editor aid. It does not execute code
or validate machine safety.

## Install or update

**[Download the latest Acode plugin ZIP](https://github.com/rothnic/acode-gcode/releases/latest/download/acode-gcode.zip)**

Requires Acode **1.13.12** (build **1034**) or newer. Copy this URL for
Acode's **Remote** installer:

```text
https://github.com/rothnic/acode-gcode/releases/latest/download/acode-gcode.zip
```

### First-time install

1. In Acode, open **Settings → Plugins**, then tap **+ → Remote**.
2. Paste the URL above into **Enter plugin source** and confirm.
3. Check that **G-code** appears under **Installed**. Reopen any G-code tabs
   that were already open to apply highlighting.

To install from a file instead, download the ZIP above and select it under
**Settings → Plugins → + → Local**. Leave the ZIP intact.

### Update an existing install

Until G-code is listed in the Acode Plugin Registry, install updates from
GitHub. The same URL always points to the latest release ZIP.

1. Repeat **Settings → Plugins → + → Remote** with the same URL. If you
   prefer **Local**, download a fresh copy of the ZIP before selecting it.
2. Under **Installed**, tap **G-code** and check that the version matches the
   [latest GitHub release](https://github.com/rothnic/acode-gcode/releases/latest).
   Reopen any open G-code tabs and select **G-code Spacing** again if prompted.

See [Acode's plugin installation guide](https://docs.acode.app/docs/getting-started/intro)
for more about Remote and Local installs.

## Notation examples

![Acode showing G-code words, Macro B flow and expressions, print text, and four syntax warnings](https://raw.githubusercontent.com/rothnic/acode-gcode/main/docs/acode-gcode-notation.png)

Captured with G-code for Acode 0.2.0 in Acode 1.13.12 on Android 13. Open the
[example file](https://github.com/rothnic/acode-gcode/blob/main/docs/editor-examples.gcode)
in Acode to try the same cases. The file mixes CNC and 3D printer syntax and
contains deliberate errors for editor testing.

| Case | In the example file |
| --- | --- |
| Commands, addresses, and numbers | `O1200`, `N10 G90`, `T2 M6`, and compact `g1x-.5Y+2.Z0.25` |
| Block markers and comments | `%`, `/1`, `*47`, `(absolute mode)`, and `; Editor sample only.` |
| Variables, expressions, and strings | `#1`, `#<offset>`, `[#1 * 2]`, and `"Print profile"` |
| Macro variables and functions | `#149=FIX[ABS[#1]]` and indirect lookup in `#2=#[#1+3]` |
| Macro flow and conditions | `IF[ABS[#149]GEABS[#1]]GOTO80`, an `IF…THEN` with `OR`, and `WHILE…DO1…END1` |
| Macro calls and output | `G65P9526X0B#149S[#1]` and `POPEN`, `DPRNT[END1*#149[44]]`, `BPRNT`, `PCLOS` |
| Messages and filenames | `M0 Insert tool`, `M23 PART.GCO`, and `M117 Pass 1 (preview)` |
| Tolerated dialect syntax | Bare axes in `G28 X Y` and named parameters in `SET_PIN PIN=fan VALUE=1` |
| Live syntax warnings | `X1.2.3`, `X-`, an unclosed `(`, and a stray `)` |

The editor highlights program markers and checksum fields. It checks numbers
and parentheses in plain blocks. Macro evaluation and checksum verification
are outside the lint rules.

Macro highlighting follows the token categories in the BSD-licensed
[G-Code Companion grammar](https://github.com/Olevenbaum/GCode-Companion/blob/main/assets/gcode.tmLanguage.json).
Control flow, comparisons, math functions, variables, and addresses use
Acode's CodeMirror theme colors.

Acode's Color Preview can mistake macro variables such as `#149` for hex
colors. The plugin hides those swatches in G-code tabs with the default DOM
renderer. With the experimental Canvas renderer, turn off **Color Preview**
in **Settings → Editor Settings** to hide them.

## Format G-code

Open **Format Code** from Acode's command palette with a G-code file active.
Choose **G-code Spacing** when prompted. You can also select it under
**Settings → Formatter → G-code**. Acode can run the selected formatter on
save if you enable **Format on Save** in **Editor Settings**.

Like [CIMCO's Insert Spaces](https://docs.cimco.com/en/docs/edit/2025/program-tabs/nc-functions/insert-remove/),
this formatter adds missing spaces at recognized boundaries and preserves
existing whitespace. Supported examples include:

| Before | After |
| --- | --- |
| `N10G1X-.50Y+2. F0600` | `N10 G1 X-.50 Y+2. F0600` |
| `#131=#[#18]+#[#18+3](X)` | `#131 = #[#18]+#[#18+3](X)` |
| `IF[#5EQ0]GOTO155` | `IF [#5EQ0] GOTO155` |
| `G65P9526X0B#30S[#14]` | `G65 P9526 X0 B#30 S[#14]` |

It handles plain numeric G0–G3 moves, numeric-program G65 calls, simple
macro assignments, and bracketed IF…GOTO statements. It preserves values,
case, order, comments, and expression contents. It leaves DPRNT output,
checksummed lines, ambiguous compact E words, and lines over 79 ASCII
characters as written.

## Verify on Android

1. Open a file named `sample.gcode` containing the lines below. Confirm
   the command, address, number, and comment receive syntax styling.
2. Change `X1.2` to `X1.2.3`. After a short pause, confirm the malformed
   value is underlined and a warning appears in Acode's lint gutter when the
   gutter is enabled. Fix the number and confirm the warning clears.
3. Repeat with `.nc`, `.ngc`, and `.tap`. In a separate `.txt` file with
   the same invalid input, confirm there is no G-code highlighting or warning.
4. Disable G-code from **Settings → Plugins → Installed** with a G-code
   file still open. Return to the editor and check that its G-code
   highlighting and warnings disappear.

```gcode
G1 X1.2 Y0 F600 ; example block
(comment)
```

## Develop

Development builds are available from
[Package Acode plugin](https://github.com/rothnic/acode-gcode/actions/workflows/package.yml?query=branch%3Amain).
Extract the Actions download to get the inner `acode-gcode.zip`.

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

### Refresh the notation screenshot

When highlighting or visible warnings change, install the candidate ZIP in
Acode, open `docs/editor-examples.gcode`, and enable the lint gutter. Dismiss
the Android text-selection menu and keyboard before capturing with `adb`:

```sh
adb exec-out screencap -p > docs/acode-gcode-notation.png
```

Inspect the saved PNG to confirm the examples and four warning markers are
visible before committing. The release workflow checks and uploads the ZIP.
Refresh the README screenshot alongside changes to the example or its rendering.

## Publish a GitHub release

Set the version in `plugin/plugin.json` and publish a GitHub release from
`main` with a matching tag, such as `v0.1.0` for version `0.1.0`. Actions builds and checks
the tagged source, then attaches `acode-gcode.zip` to the release. The ZIP has
`plugin.json` and `main.js` at its root for Acode's installer.

If a failed upload leaves an empty asset, remove the empty asset before
rerunning the failed attachment job.

For an Acode Plugin Store listing, submit that same ZIP through
[Acode's publishing page](https://acode.app/publish).
