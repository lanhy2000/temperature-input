# temperature-input — Body Temperature Input Plugin

[中文](README.md) | English

A zero-dependency vanilla JS body temperature input component: block selection (integer part 36–39, decimal digit 0–9) plus a direct-typing text box as dual input channels, with built-in undo/redo, range validation (24.0–46.5 ℃), accessibility annotations, and mobile adaptation. No framework required — embeds in plain pages, Vue, React, and other environments.

## Live Demo

**<https://lanhy2000.github.io/temperature-input/demo.html>** (GitHub Pages, auto-deploys on push)

- If GitHub Pages is slow in your region, clone or download this repository and open `demo.html` directly in a browser (pure static, zero dependencies, no build step);
- This repository is also mirrored on Gitee: <https://gitee.com/bjfu_lhy_lanhy2000/temperature-input>

## Getting Started

```html
<link rel="stylesheet" href="temperature-input.css">
<script src="temperature-input.js"></script>
<div id="temperature"></div>
<script>
  const input = new TemperatureInput("#temperature", {
    value: "36.5",
    onChange: (detail) => console.log(detail.value)
  });
</script>
```

Works in CommonJS environments (bundlers) too: `const { TemperatureInput, TemperatureInputModel } = require("./temperature-input.js")`.

Multiple instances may live on the same page — DOM ids and event listeners never interfere.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | string | `""` | Initial value; invalid formats are cleared automatically, complete out-of-range values follow `invalidPolicy` |
| `locale` | `"zh-CN" \| "en" \| "auto"` | `"auto"` | Language for UI and accessibility strings; `"auto"` picks from `navigator.language` (zh prefix → zh-CN, otherwise → en), unknown languages fall back to zh-CN |
| `label` | string | `"体温"` | Field label text (also configurable via `texts.label`) |
| `placeholder` | string | `"可输入 24.0-46.5"` | Input placeholder; pass an empty string to hide |
| `invalidPolicy` | `"clear" \| "keep"` | `"clear"` | Handling of complete out-of-range values: `clear` wipes immediately with an error; `keep` keeps the value highlighted for correction and only clears on blur if still uncorrected |
| `texts` | object | See below | Custom UI and accessibility strings, shallow-merged over the active language pack |
| `onChange` | function | — | Change callback; the argument matches the custom event `detail` |

Keys overridable via `texts` and their defaults (they vary with the `locale` pack): `label` (体温 / Temperature), `placeholder` (可输入 24.0-46.5 / Enter 24.0-46.5), `rangeError` (温度不合理，请输入 24.0-46.5℃ / Invalid temperature. Enter a value between 24.0 and 46.5 ℃), `integerGroup` (整数位 / Integer part), `decimalGroup` (小数位 / Decimal digit), `keypadGroup` (数字键盘 / Numeric keypad), `historyGroup` (录入历史 / Input history), `undo` (撤销录入 / Undo entry), `redo` (重做录入 / Redo entry), `undoTitle` (撤销 / Undo), `redoTitle` (重做 / Redo), `delete` (删除 / Delete), `integerKeyFormat` (`整数 {n}` / `Integer {n}`), `decimalKeyFormat` (`小数 {n}` / `Decimal {n}`). `{n}` is the placeholder in format strings.

## Internationalization

- Two built-in language packs, `zh-CN` (Simplified Chinese) and `en` (English), covering UI strings and all accessibility annotations;
- `locale: "auto"` (default) selects from the browser language; pass `"zh-CN"` / `"en"` to force a language — language prefixes also match (e.g. `en-GB` → en);
- The `texts` option shallow-merges over the active pack to override individual keys, ideal for mixed-language or branded copy;
- Adding a language: add a pack to the `I18N` object in `temperature-input.js` following the existing key structure — no component logic changes needed; the resolved language is available at runtime as `plugin.locale`.

## Instance Methods (all chainable)

- `getValue()` — current value, e.g. `"36.5"`, intermediate `"36."`, or `""` when empty
- `getNumber()` — returns a number for complete in-range temperatures (e.g. `36.5`), otherwise `null`
- `setValue(value)` — assign from outside; complete out-of-range values follow `invalidPolicy`
- `undo()` / `redo()` — undo / redo
- `destroy()` — unbinds all listeners and empties the mount element

`TemperatureInput.version` is the plugin version, kept in sync with `package.json`.

Instance properties `element`, `input`, and `model` are available for testing or extensions.

## Events

A `temperature-input:change` event bubbles from the mount element whenever the value changes:

```js
detail = { value: "36.5", integer: 36, decimal: 5, source: "decimal" }
```

Possible `source` values: `integer`, `decimal` (block selection), `keypad`, `delete` (editing keypad), `input` (direct typing), `blur` (validation clearing on blur), `undo`, `redo`, `api` (programmatic assignment).

## Value Rules

- Intermediate states are allowed: 1–2 integer digits, an optional decimal point and one decimal digit (e.g. `36`, `36.`).
- A complete value `NN.N` must be within 24.0–46.5: the default policy (`invalidPolicy: "clear"`) clears immediately and shows an error; the `"keep"` policy keeps the value highlighted for correction and only clears on blur if still uncorrected.
- Block selection always produces a valid complete value: tapping an integer defaults to `.5` (when no decimal digit is selected), tapping a decimal defaults to integer 36; switching integers keeps the current decimal.
- A complete out-of-range value is likewise cleared with an error on blur (identical for both policies).

## Undo & Redo

- Quick block entry: every tap records one history step;
- Editing session (numeric keypad typing and direct typing while the text box is focused): an entire typing round counts as one entry and is recorded only when the session ends (on blur); undo inside a session reverts to the session start in one step instead of character by character;
- Sessions ending with an incomplete value (e.g. `36.`) or with the same value as the session start are not recorded in history.

## Theming

Override the CSS variables on `.temperature-input` or any ancestor to re-skin:

```css
.my-theme .temperature-input {
  --ti-accent: #0f766e;      /* accent (selection, hover) */
  --ti-accent-soft: #ccfbf1; /* light accent (focus ring fallback) */
  --ti-border: #94a3b8;      /* borders */
  --ti-text: #1c1917;        /* text */
  --ti-surface: #fafaf9;     /* key/input background */
}
```

The font inherits from the host page (`font-family: inherit`); overriding the variables above is enough to match light or dark page styles.

## Interaction & Touch

- Every key has `:active` press feedback, and the system tap highlight is disabled (`-webkit-tap-highlight-color: transparent`) for immediate visual response on touch;
- Key hit areas extend 3px outward (visual size unchanged), making the 38px-tall keys roughly 44px touch targets; on 320px-class screens key width is still limited by the 11-column layout;
- The editing keypad reuses the two-row layout of the quick-select decimal blocks (1-5 / 6-0) — a deliberate trade-off: consistent spatial memory across modes beats the telephone-style 3×4 convention;
- Some mobile kernels fire a real blur on the text box when tapping the custom keys: the plugin guards focus with both `pointerdown` and `mousedown`, and defers blur handling by one tick (if the key's click has already returned focus, editing continues), so continuous typing is never interrupted.

## Accessibility

- Integer/decimal groups carry `role="group"` with labels, blocks express selection via `aria-pressed`;
- The error message uses `role="alert"`, associated to the input via `aria-describedby` and `aria-invalid`;
- Fully keyboard operable; `inputMode="none"` prevents the native keyboard from stacking on top of the custom keypad on mobile;
- The focus ring falls back to a solid color on browsers without `color-mix()`.

## Browser Support

Chrome/Edge 88+, Firefox 89+, Safari 15+ (relies on CSS Grid and `aspect-ratio`).

## Sponsor

If this plugin helps you, buy the author a cup of tea ☕ (WeChat appreciation code on the left, Alipay on the right):

<p>
  <img src="docs/donate-wechat.jpg" alt="WeChat appreciation code" width="220">
  <img src="docs/donate-alipay.jpg" alt="Alipay QR code" width="220">
</p>

## Development & Testing

```
npm test                      # model unit tests (node --test)
test/browser.test.html        # browser interaction tests, run automatically when opened
```

## Version & Release

- The version number lives in two places: `version` in `package.json` and the `VERSION` constant at the top of `temperature-input.js` (exposed at runtime as `TemperatureInput.version`);
- Before releasing, run `npm test` and open `test/browser.test.html` to confirm all interaction tests pass;
- Package with the system bsdtar so archive paths use the standard `/` separator (avoids the `\` produced by `Compress-Archive`, which breaks extraction on Linux):

  ```
  tar -a -cf temperature-input-plugin.zip demo.html package.json README.md README.en.md temperature-input.css temperature-input.js test
  ```
