# Project guide

- Start with [README.md](README.md) for scope, Acode API links, and the Android
  smoke test.
- Use Acode's CodeMirror language API and host-provided packages where
  available. Keep the plugin ZIP suitable for local installation.
- Keep dialect extensions editable and diagnostics conservative. Validate
  G-code syntax without executing it.
- Use Assura for repository checks and pre-commit hooks as the project grows.
