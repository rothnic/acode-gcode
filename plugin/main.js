  const id = "com.rothnic.acode.gcode";
  const mode = "rothnic-gcode";
  const extensions = ["gcode", "nc", "ngc", "tap"];
  const textCommand = /^(?:\s*\/\d?)?\s*(?:N\s*\d+\s*)?M\s*(?:0|1|23|28|30|32|33|117|118|928)(?![\d.])/i;
  const word = /([a-z])[ \t]*([+-]?[\d.]*)/gi;
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
  const comments = /;.*|\([^)]*(?:\)|$)|\)/g;

  function tokenize(stream, state) {
    if (stream.sol()) {
      state.operandAt = -1;
      state.text = Boolean(stream.match(textCommand));
      if (state.text) return "keyword";
      state.text = Boolean(stream.match(/^[ \t]*(?:N\d+[ \t]*)?(?:DPRNT|BPRNT)(?=[ \t]*\[)/i));
      if (state.text) return "variableName.function";
    }
    if (state.text) {
      stream.skipToEnd();
      return "string";
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^;.*/) || stream.match(/^\([^)]*(?:\)|$)/)) return "comment";
    if (stream.match(/^"[^"]*(?:"|$)/)) return "string";
    if (stream.match(/^#(?:\d+|<[^>]*>|(?=\[))/)) return "variableName";
    const macroBoundary = !/[A-Z_]/i.test(stream.string[stream.pos - 1] || "");
    if (macroBoundary && stream.match(/^(?:GOTO|IF|THEN|WHILE|DO|END|ELSE|ENDIF|ENDWHILE)(?![A-Z_])/i)) {
      return "controlKeyword";
    }
    const comparison = macroBoundary && stream.match(/^(?:EQ|NE|LT|GT|LE|GE|AND|OR|XOR)/i, false);
    if (comparison) {
      const end = stream.pos + comparison[0].length;
      const operand = stream.string.slice(end).trimStart();
      if (/^[#+\-.\d\[]/.test(operand) || macroMath.test(operand)) {
        stream.pos = state.operandAt = end;
        return "operatorKeyword";
      }
    }
    if (((macroBoundary || state.operandAt === stream.pos) && stream.match(macroMath)) ||
        (macroBoundary && stream.match(/^(?:POPEN|PCLOS)(?![A-Z_])/i))) {
      return "variableName.function";
    }
    if (stream.match(/^[GMOT](?=[ \t]*[+-]?[\d.])/i)) return "keyword";
    if (stream.match(/^[A-Z](?=[ \t]*[+-]?(?:[\d.]|#|\[))/i)) return "propertyName";
    if (stream.match(/^[+-]?(?:\d+\.?\d*|\.\d+)/)) return "number";
    if (stream.match(/^(?:%|\/|\*|[\[\]=])/)) return "operator";
    stream.next();
    return null;
  }

  function lint(doc) {
    const diagnostics = [];
    const lines = doc.iterLines();
    let offset = 0;
    for (let line = lines.next(); !line.done; line = lines.next()) {
      checkLine(line.value, offset, diagnostics);
      offset += line.value.length + 1;
      // ponytail: cap warnings at 100 to bound decorations in large files.
      if (diagnostics.length >= 100) return diagnostics.slice(0, 100);
    }
    return diagnostics;
  }

  function checkLine(line, offset, diagnostics) {
    if (textCommand.test(line)) return;
    const add = (from, to, message) => {
      diagnostics.push({ from: offset + from, to: offset + to, severity: "warning", message });
    };

    const delimiters = [];
    const code = line.replace(comments, (comment, start) => {
      if (comment === ")" || (comment.startsWith("(") && !comment.endsWith(")"))) {
        delimiters.push([start, comment[0]]);
      }
      return " ".repeat(comment.length);
    });

    // Only inspect plain blocks. Macros, expressions and named arguments
    // have controller-specific syntax.
    const block = code.replace(/^\s*\/\d?/, (prefix) => " ".repeat(prefix.length))
      .replace(/\*\d+\s*$/, "");
    if (block.trim() === "%") return;

    let end = 0;
    const malformed = [];
    for (const match of block.matchAll(word)) {
      if (block.slice(end, match.index).trim()) return;
      end = match.index + match[0].length;
      const value = match[2];
      if (value && !decimal.test(value)) malformed.push([end - value.length, end]);
    }
    if (block.slice(end).trim()) return;

    for (const [start, delimiter] of delimiters) {
      add(start, start + 1, delimiter === "(" ? "Unclosed comment" : "Unexpected closing parenthesis");
    }
    for (const [from, to] of malformed) add(from, to, "Malformed number");
  }

  const languages = acode.require("editorLanguages");
  const settings = acode.require("settings");
  const { StreamLanguage } = acode.require("@codemirror/language");
  const { linter, lintGutter } = acode.require("@codemirror/lint");
  const { Compartment } = acode.require("@codemirror/state");
  const { EditorView } = acode.require("@codemirror/view");
  const scope = new Compartment();
  const language = StreamLanguage.define({
    name: mode,
    languageData: { commentTokens: { line: ";" } },
    startState: () => ({ text: false }),
    token: tokenize,
  });
  const liveLint = linter((view) => lint(view.state.doc));
  // ponytail: scope the DOM rule to G-code until Acode supports a per-language Canvas opt-out.
  const hideColorChips = EditorView.theme({
    ".cm-color-chip[data-color-source=regex]": { display: "none !important" },
  });

  acode.setPluginInit(id, () => {
    languages.register(mode, extensions, "G-code", () => scope.of([
      language,
      liveLint,
      settings.value.lintGutter === false ? [] : lintGutter(),
      hideColorChips,
    ]));
    acode.registerFormatter(id, extensions, formatActiveFile, "G-code Spacing");
  });
  acode.setPluginUnmount(id, () => {
    acode.unregisterFormatter(id);
    languages.unregister(mode);
    for (const file of editorManager.files) {
      if (file.currentMode === mode) file.setMode(undefined, { recommend: false });
    }
    for (const { editor } of editorManager.panes) {
      if (editor && scope.get(editor.state)) editor.dispatch({ effects: scope.reconfigure([]) });
    }
  });
