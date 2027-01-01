import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const zip = process.argv[2] ?? "dist/acode-gcode.zip";
const unzip = (...args) => execFileSync("unzip", args, { encoding: "utf8" });
assert.deepEqual(unzip("-Z1", zip).trim().split("\n").sort(), [
  "README.md", "icon.png", "main.js", "plugin.json",
]);
const manifest = JSON.parse(unzip("-p", zip, "plugin.json"));
assert.equal(manifest.minVersionCode, 1034);
assert.equal(manifest.icon, "icon.png");

const releaseTag = process.env.ACODE_RELEASE_TAG;
if (releaseTag) {
  assert.equal(releaseTag.replace(/^v/, ""), manifest.version, "Release tag must match plugin.json version");
}

let init, unmount, registration;
const languages = {
  register: (...args) => { registration = args; },
  unregister: (name) => {
    assert.equal(name, registration[0]);
    registration = undefined;
  },
};
const modules = {
  editorLanguages: languages,
  settings: { value: { lintGutter: true } },
  "@codemirror/language": { StreamLanguage: { define: (spec) => spec } },
  "@codemirror/lint": { linter: (source) => source, lintGutter: () => "gutter" },
  "@codemirror/view": { EditorView: { theme: (spec) => spec } },
  "@codemirror/state": {
    Compartment: class {
      of(extension) { return extension; }
    },
  },
};
runInNewContext(unzip("-p", zip, manifest.main), {
  acode: {
    require: (name) => {
      assert.ok(name in modules, name);
      return modules[name];
    },
    setPluginInit: (id, callback) => {
      assert.equal(id, manifest.id);
      init = callback;
    },
    setPluginUnmount: (id, callback) => {
      assert.equal(id, manifest.id);
      unmount = callback;
    },
  },
  editorManager: { files: [], panes: [] },
});

init();
const [, extensions, caption, load] = registration;
assert.deepEqual([...extensions], ["gcode", "nc", "ngc", "tap"]);
assert.equal(caption, "G-code");
const [language, lint, gutter, colorTheme] = load();
assert.equal(colorTheme[".cm-color-chip[data-color-source=regex]"].display, "none !important");
assert.equal(language.languageData.commentTokens.line, ";");
assert.equal(gutter, "gutter");
modules.settings.value.lintGutter = false;
assert.equal(load()[2].length, 0);

function check(text) {
  const doc = { iterLines: () => text.split(/\r?\n/).values() };
  return Array.from(lint({ state: { doc } }), ({ from, to, message }) => [from, to, message]);
}

assert.deepEqual(check("N1G1X-.5Y+2. F500*33 ; comment\nG28 X Y\n%"), []);
assert.deepEqual(check("G1 X1.2 Y0\nG1 X[1.2 + #3] (macro)\nG1 X#<named>"), []);
assert.deepEqual(check("M117 X1..2 (display\nM23 part.2.gcode\nSET_PIN PIN=fan VALUE=1"), []);
assert.deepEqual(check("M30 PART.GCO\nM33 PART.GCO"), []);
assert.deepEqual(check("#149=#0\n#149=10"), []);
assert.deepEqual(check("G1 X1.2 ; ignore X.. )\nG1 X1..2\nG1 X0 (test"), [
  [27, 31, "Malformed number"],
  [38, 39, "Unclosed comment"],
]);
assert.deepEqual(check("G1 X- Y0\n)"), [
  [4, 5, "Malformed number"],
  [9, 10, "Unexpected closing parenthesis"],
]);
assert.equal(check("G1 X..\n".repeat(150)).length, 100);

const examples = readFileSync(new URL("../docs/editor-examples.gcode", import.meta.url), "utf8")
  .replaceAll("\r\n", "\n");
const exampleWarnings = check(examples).map(([from, to, message]) => [examples.slice(from, to), message]);
assert.deepEqual(exampleWarnings, [
  ["1.2.3", "Malformed number"],
  ["-", "Malformed number"],
  ["(", "Unclosed comment"],
  [")", "Unexpected closing parenthesis"],
]);

unmount();
assert.equal(registration, undefined);
console.log("Packaged plugin registration, lint ranges, dialect samples and unmount passed.");
