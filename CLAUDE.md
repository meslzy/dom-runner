# DOM Runner

Browser extension (WXT + React) that runs a user's JS/CSS when picked DOM elements meet conditions, and runs the script's returned function as cleanup when they stop — a setup/teardown lifecycle.

## Gotchas (non-obvious, read before changing)

- **User JS can't run directly** — extension + page CSP block `eval`/inline `<script>`. Only `chrome.userScripts` (`USER_SCRIPT` world) works, so the engine sends code to background to execute. Don't try to run it in the content script.
- **`runScript` must not try/catch the user code** — a throw has to propagate to the `userScripts.execute` `InjectionResult.error`; that's the only way run status reaches the popup.
- **CSS goes through `scripting.insertCSS`/`removeCSS`**, not a `<style>` tag (page CSP blocks it). `removeCSS` needs the *exact* string passed to `insertCSS`.
- **`userScripts` needs the manual "Allow user scripts" toggle**, resolved at SW boot — after flipping it in dev you must reload the extension (`wxt dev` keeps the SW alive).
- **Drafts are per-tab** — use `getDraft`/`setDraft`, not the raw `draftRunners` item.
- **Cross-context messages**: add to the `ProtocolMap` in `lib/messaging.ts`; never raw `browser.runtime.sendMessage`.
- **SPA scoping** patches `history.pushState`/`replaceState` — restore the originals on engine teardown.

## Conventions

- After any code change, run `bun run fix` (biome) then `bun run tsc`.
