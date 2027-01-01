  const macroMath = /^(?:ATAN2|ASIN|ACOS|ATAN|SIN|COS|TAN|FIX|FUP|ROUND|SQRT|ABS|LN|EXP)(?=[ \t]*\[)/i;
  const addressValue = /(?:#[0-9]+|#<[\w.-]+>|[+-]?(?:\d+\.?\d*|\.\d+))/y;
  const trailingComments = /^(?:\([^()]*\)[ \t]*)+$/;

  function bracketEnd(text, start) {
    let depth = 0;
    for (let at = start; at < text.length; at++) {
      const ch = text[at];
      if (ch === "[") {
        if (/^\[[ \t]*\]/.test(text.slice(at))) return 0;
        depth++;
      } else if (ch === "]" && --depth === 0) return at + 1;
      else if (ch !== "]" && !/[A-Z0-9#<>_.*+/=\t -]/i.test(ch)) return 0;
    }
    return 0;
  }

  function spaceBefore(code, at, positions) {
    if (!/[ \t]/.test(code[at - 1]) && !/[ \t]/.test(code[at])) positions.push(at);
  }

  function valueEnd(code, start, macro) {
    const bracketsAt = code[start] === "#" ? start + 1 : start;
    if (macro && code[bracketsAt] === "[") return bracketEnd(code, bracketsAt);
    if (!macro && code[start] === "#") return 0;
    addressValue.lastIndex = start;
    return addressValue.test(code) ? addressValue.lastIndex : 0;
  }

  function completeAssignment(code, start) {
    while (start < code.length) {
      // Allow a unary sign before a parameter, expression or function.
      const operandAt = "+-".includes(code[start]) ? start + 1 : start;
      if (operandAt !== start && (code[operandAt] === "+" || code[operandAt] === "-")) return false;
      const math = macroMath.exec(code.slice(operandAt));
      const end = math
        ? bracketEnd(code, code.indexOf("[", operandAt + math[0].length))
        : valueEnd(code, operandAt, true);
      if (!end) return false;
      const rest = code.slice(end).trimStart();
      if (!rest || trailingComments.test(rest)) return true;
      if (!"+-*/".includes(rest[0])) return false;
      start = code.length - rest.slice(1).trimStart().length;
    }
    return false;
  }

  function addressSpaces(code, head) {
    const positions = [];
    const command = head[2];
    const macro = /^G65$/i.test(command);
    let end = head[0].length;
    if (macro && !/^[ \t]*P\d+(?=[ \tA-Z(]|$)/i.test(code.slice(end))) return [];
    if (head[1]) spaceBefore(code, end - command.length, positions);

    while (end < code.length) {
      const at = end + /^[ \t]*/.exec(code.slice(end))[0].length;
      if (at === code.length || trailingComments.test(code.slice(at))) break;
      const address = code[at];
      const letters = macro ? /^[A-FH-LP-Z]$/i : /^[XYZABCUVWIJKRFE]$/i;
      if (!letters.test(address) || (/^E$/i.test(address) && at === end)) return [];
      end = valueEnd(code, at + 1, macro);
      if (!end) return [];
      spaceBefore(code, at, positions);
    }
    return positions;
  }

  function blockSpaces(line) {
    // Limit expansion for controllers with an 80-byte line buffer.
    if (line.length > 79 || /[^\x20-\x7e\t]|\*[ \t]*\d+[ \t]*(?:;.*)?$/.test(line)) return [];
    const code = line.split(";", 1)[0];
    const assignment = /^[ \t]*(?:#\d+|#<[\w.-]+>)[ \t]*=[ \t]*(?=[#\[+\-.\dA-Z])/i.exec(code);
    const conditional = /^[ \t]*IF[ \t]*(?=\[)/i.exec(code);
    const words = /^[ \t]*(?:(N\d+)[ \t]*)?(G0*[0-3]|G65)(?=[ \t]*[A-Z])/i.exec(code);
    const positions = [];
    if (assignment) {
      if (!completeAssignment(code, assignment[0].length)) return [];
      const equals = assignment[0].indexOf("=");
      spaceBefore(code, equals, positions);
      spaceBefore(code, equals + 1, positions);
    } else if (conditional) {
      const open = conditional[0].length;
      const close = bracketEnd(code, open);
      if (!close || !/^[ \t]*GOTO[ \t]*\d+[ \t]*(?:\([^()]*\)[ \t]*)*$/i.test(code.slice(close))) return [];
      spaceBefore(code, open, positions);
      spaceBefore(code, close, positions);
    } else if (words) {
      positions.push(...addressSpaces(code, words));
    }
    return line.length + positions.length <= 79 ? positions : [];
  }

  function formatActiveFile() {
    if (editorManager.activeFile?.currentMode !== mode) return;
    const view = editorManager.editor;
    if (!view || view.state.readOnly || !view.state.facet(EditorView.editable)) return;
    const changes = [];
    const lines = view.state.doc.iterLines();
    let offset = 0;
    for (let line = lines.next(); !line.done; line = lines.next()) {
      for (const at of blockSpaces(line.value)) {
        changes.push({ from: offset + at, insert: " " });
      }
      offset += line.value.length + 1;
    }
    if (changes.length) view.dispatch({ changes, userEvent: "input.format" });
  }
