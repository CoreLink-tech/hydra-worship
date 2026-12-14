# Electron E2E scaffold

The production CI contract reserves this directory for Playwright Electron checks. The current Phase 1 shell is renderer-only in the sandbox; a future checkpoint should add a packaged Electron main process, Playwright's `_electron.launch`, screenshots, crash-mid-save recovery, and NSIS install/uninstall smoke steps. Those checks are intentionally not claimed as passing here.
