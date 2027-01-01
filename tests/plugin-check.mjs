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

let init, unmount, registration, formatter;
const editorManager = { files: [], panes: [] };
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
    registerFormatter: (id, exts, format, name) => {
      assert.equal(id, manifest.id);
      assert.deepEqual([...exts], ["gcode", "nc", "ngc", "tap"]);
      assert.equal(name, "G-code Spacing");
      formatter = format;
    },
    unregisterFormatter: (id) => {
      assert.equal(id, manifest.id);
      formatter = undefined;
    },
    setPluginUnmount: (id, callback) => {
      assert.equal(id, manifest.id);
      unmount = callback;
    },
  },
  editorManager,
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
function formatted(text, { currentMode = registration[0], readOnly = false, editable = true } = {}) {
  let dispatches = 0;
  editorManager.activeFile = { currentMode };
  editorManager.editor = {
    state: { doc: { iterLines: () => text.split("\n").values() }, readOnly, facet: () => editable },
    dispatch({ changes, userEvent }) {
      assert.equal(userEvent, "input.format");
      assert.ok(++dispatches === 1 && changes.length > 0);
      for (const { from, to, insert } of [...changes].reverse()) {
        assert.equal(to, undefined);
        assert.equal(insert, " ");
        text = text.slice(0, from) + insert + text.slice(from);
      }
    },
  };
  formatter();
  return text;
}
const compact = [
  "  N10g01X-.50 Y+2.E3",
  "N20G1X-.50   Y+2. F0600 ; comment (unchanged)",
  "  G1X1 Y2  E.50",
  "#131=#[#18]+#[#18+3](X)",
  "#104=#[5203+[[#14+1]*20]]",
  "IF[[ABS[#26]/#3]GE2.]GOTO30",
  "IF[#5EQ0]GOTO155",
  "G65P9526X0B#30S[#14]T[#18]D#10U#20V#21 (call)",
].join("\n");
const spaced = [
  "  N10g01X-.50 Y+2.E3",
  "N20 G1 X-.50   Y+2. F0600 ; comment (unchanged)",
  "  G1 X1 Y2  E.50",
  "#131 = #[#18]+#[#18+3](X)",
  "#104 = #[5203+[[#14+1]*20]]",
  "IF [[ABS[#26]/#3]GE2.] GOTO30",
  "IF [#5EQ0] GOTO155",
  "G65 P9526 X0 B#30 S[#14] T[#18] D#10 U#20 V#21 (call)",
].join("\n");
assert.equal(formatted(compact), spaced);
assert.equal(formatted(spaced), spaced);
assert.equal(formatted(compact, { readOnly: true }), compact);
assert.equal(formatted(compact, { editable: false }), compact);
assert.equal(formatted(compact, { currentMode: "text" }), compact);
const untouched = [
  "/1G1X1Y2", "N1G1X1Y2*33", "G1X1; keep this serial suffix*42",
  "G1X1.2.3Y0", "G1X#1", "G1X1E-3",
  "G65P9X[#1", "G65P9X1M30", 'G65P"PATH"X1', "G65P9X[]",
  "IF[#1EQ0]THEN#2=1", "IF[]GOTO1", "IF[[ ]GE2.]GOTO30",
  "DPRNT[#131[44]*#132[44]*#133[44]]", "GOTO150", "N145", "M117 Print profile",
  "#1=1G1X#1", "#1=FIX[#2", "#1=--1",
  "G1" + "X" + "1".repeat(76),
].join("\n");
assert.equal(formatted(untouched), untouched);
function styled(text) {
  const stream = {
    string: text,
    pos: 0,
    sol() { return this.pos === 0; },
    match(pattern, consume = true) {
      const match = pattern.exec(this.string.slice(this.pos));
      if (match?.index !== 0) return null;
      if (consume) this.pos += match[0].length;
      return match;
    },
    eatSpace() { return this.match(/^\s+/); },
    next() { return this.string[this.pos++]; },
    skipToEnd() { this.pos = this.string.length; },
  };
  const state = language.startState();
  const tokens = [];
  while (stream.pos < text.length) {
    const start = stream.pos;
    const style = language.token(stream, state);
    assert.ok(stream.pos > start);
    if (style) tokens.push([text.slice(start, stream.pos), style]);
  }
  return tokens;
}
assert.deepEqual(styled("IF[ABS[#149]NE0]GOTO155"), [
  ["IF", "controlKeyword"], ["[", "operator"], ["ABS", "variableName.function"], ["[", "operator"],
  ["#149", "variableName"], ["]", "operator"], ["NE", "operatorKeyword"], ["0", "number"],
  ["]", "operator"], ["GOTO", "controlKeyword"], ["155", "number"],
]);
assert.deepEqual(styled("IF[ABS[#1]GEABS[#2]]GOTO10").filter(([, style]) => /Keyword|function/.test(style)), [
  ["IF", "controlKeyword"], ["ABS", "variableName.function"], ["GE", "operatorKeyword"],
  ["ABS", "variableName.function"], ["GOTO", "controlKeyword"],
]);
assert.deepEqual(styled("DPRNT[END1*#1[44]]"), [["DPRNT", "variableName.function"], ["[END1*#1[44]]", "string"]]);
unmount();
assert.equal(registration, undefined);
assert.equal(formatter, undefined);
console.log("Packaged plugin registration, highlighting, formatting, lint and unmount passed.");
