# DOM Runner

A browser extension that lets you attach JavaScript to DOM element conditions: the script runs when the conditions are met, and the function it returns runs as cleanup when they're no longer met — a setup-then-teardown lifecycle.

## How it works

1. Click **Add** in the popup — a DevTools-style element picker activates on the page.
2. Click elements to turn them into triggers. Each gets a condition and an optional variable name.
3. Write a script. When **all** element conditions are met, it runs.
4. If the script returns a function, that function runs as cleanup when any condition stops being met.

### Conditions

- **exists** (default) — the element is present in the DOM, hidden or not.
- **visible** — the element is present *and* on screen (in the viewport, not `display:none`/`visibility:hidden`/`opacity:0`/zero-size).
- **none** — never gates the script; the element is still exposed as a variable.

### Element variables

Each picked element can be given a valid JS identifier as a name. Before the script runs, the engine injects `const <name> = document.querySelector("<selector>")` for every named element, so your script can reference the picked elements directly.

### URL scoping

A runner can be limited to specific URLs using glob patterns (`*` → match anything), e.g. `https://github.com/*`. An empty list matches everywhere. The popup offers **This page**, **This site**, and **All sites** presets. Scoping is SPA-aware — client-side navigation re-evaluates without a full reload.

## Usage

This extension runs user code via the `chrome.userScripts` API, which is gated behind a manual toggle:

1. `bun run dev` to start WXT and load the extension.
2. In `chrome://extensions`, enable **Allow user scripts** for the extension (Developer mode).
3. Reload the extension. (The API is resolved at service-worker boot, so a reload is required after flipping the toggle.)

The popup gates its entire UI behind this check and tells you what to do if it's off.

Runners can be backed up and shared via **Export** / **Import** (JSON) in the popup header.

## Development

Requires [Bun](https://bun.sh).

```sh
bun install      # install dependencies
bun run dev      # run the extension in development
bun run build    # production build
bun run zip      # packaged zip for the store
```

After any code change, run formatting and type checks:

```sh
bun run fix      # biome check --write
bun run tsc      # type check
```

## Tech stack

- [WXT](https://wxt.dev) — browser extension framework
- [CodeMirror](https://codemirror.net) — script editor
- [@medv/finder](https://github.com/antonmedv/finder) — CSS selector generation in the picker
- [@webext-core/messaging](https://webext-core.aklinker1.io/messaging/installation) — typed cross-context messaging

## Architecture

- `lib/engine.ts` — content-script engine: watches the page (MutationObserver + scroll/resize + SPA history patching), evaluates each runner's conditions, and runs/cleans up scripts.
- `lib/picker.ts` — the on-page element picker.
- `lib/messaging.ts` — typed message protocol shared across background / content / popup.
- `lib/storage.ts` — runner data model and WXT storage items.
- `lib/url.ts` — glob URL matching and scope presets.
- `lib/visibility.ts` — shared "is this element visible on screen" check.
- `entrypoints/background.ts` — runs user code via `chrome.userScripts` in the `USER_SCRIPT` world (the only CSP-exempt path in MV3) and reports run status back.
- `entrypoints/content.ts` — boots the engine and picker, and evaluates selectors live for the popup.
- `entrypoints/popup/` — the React popup UI.
