# @capgo/capacitor-native-popup

<a href="https://capgo.app/?ref=plugin_native_popup"><img src="https://capgo.app/readme-banner.svg?repo=Cap-go/capacitor-native-popup" alt="Capgo - Build Capacitor apps with AI, ship updates instantly" /></a>

<div align="center">
  <p><b>Capgo</b>: push fixes to your Capacitor users in minutes, build signed iOS and Android apps without a Mac, and roll back in one click.</p>
  <h2><a href="https://capgo.app/register/?ref=plugin_native_popup">➡️ Get started for free</a></h2>
  <p>14-day free trial</p>
</div>

> 🤖 **Building with an AI coding agent?** Install [Capgo skills](https://capgo.app/skills/?ref=plugin_native_popup) so Claude Code, Codex, Cursor, Copilot, or Gemini CLI know how to install and use `@capgo/capacitor-native-popup` in your Capacitor app: `npx skills add Cap-go/capgo-skills`. Then ask your agent: *"Add @capgo/capacitor-native-popup to my Capacitor app and wire it up."* [Agent setup guides](https://capgo.app/agents/?ref=plugin_native_popup) · [Hosted MCP](https://capgo.app/docs/ai/mcp/?ref=plugin_native_popup)

Genuine native **iOS UIKit** and **Android View** popups, glass cards, popovers, context menus, and action sheets rendered directly inside a transparent DOM `<canvas>` (Mode A stacked RGB+Alpha with hit-tested native buttons) — plus optional Mode B same-layer native view hosting — powered by `@capgo/capacitor-native-surface`.

## Features

- **5 native popup presets**: `'glass-card'`, `'popover'`, `'action-sheet'`, `'context-menu'`, and `'alert'`.
- **Mode A (Transparent `<canvas>`, default)**: Offscreen UIKit (`UIVisualEffectView` blur/glass, `UIButton`) and Android Material-styled Views streamed via hardware H.264 with stacked RGB+Alpha transparency (`alpha: true`) and interactive pointer hit-testing.
- **Mode B (`mode: 'native-view'`)**: Mount the exact same native `native-popup-view` directly via `NativeViewController` (`same-layer`, `overlay`, or `underlay`).
- **Live updates**: Update `title`, `message`, `badge`, `style`, `actions`, `theme` (`'dark' | 'light' | 'auto'`), and `visible` without recreating the surface.
- **Zero-framework Custom Element**: Drop `<native-popup-canvas>` straight into any HTML/React/Vue/Angular/Ionic view.
- **Interactive Web fallback**: Renders crisp transparent Canvas2D previews with clickable actions in desktop browsers.

## Install

```bash
npm install @capgo/capacitor-native-popup @capgo/capacitor-native-surface
npx cap sync
```

## Usage

### High-level `NativePopupSurface`

```typescript
import { NativePopupSurface } from '@capgo/capacitor-native-popup';

const canvas = document.querySelector<HTMLCanvasElement>('#popup-canvas')!;
const popup = new NativePopupSurface(canvas, {
  style: 'glass-card',
  theme: 'dark',
  badge: 'NATIVE POPUP',
  title: 'Deploy Live Update?',
  message: 'Push v9.0.0 with transparent native UIKit/Android glass styling.',
  actions: [
    { id: 'deploy', title: 'Deploy Now', role: 'default' },
    { id: 'rollback', title: 'Rollback', role: 'destructive' },
    { id: 'cancel', title: 'Cancel', role: 'cancel' },
  ],
  onAction: (event) => {
    console.log('Tapped:', event.actionId, event.title);
  },
});

await popup.start();
await popup.setStyle('action-sheet');
await popup.update({ title: 'Updated live!', visible: true });
```

### Custom Element (`<native-popup-canvas>`)

```typescript
import { defineNativePopupElement } from '@capgo/capacitor-native-popup';

defineNativePopupElement();
```

```html
<native-popup-canvas
  popup-style="glass-card"
  popup-title="Native Glass Card"
  message="Rendered inside a transparent DOM canvas."
  badge="CAPGO"
  theme="dark"
  alpha
  style="width: 100%; height: 340px;"
></native-popup-canvas>
```

### Mode B Same-Layer Hosting

```typescript
const popup = new NativePopupSurface(containerDiv, {
  mode: 'native-view',
  placement: 'same-layer',
  style: 'popover',
  title: 'Live Native Popover',
  actions: [{ id: 'ok', title: 'Got it', role: 'default' }],
});
await popup.start();
```

## Compatibility

| Plugin version | Capacitor compatibility | Maintained |
| -------------- | ----------------------- | ---------- |
| v9.\*.\* | v9.\*.\* | ✅ |

## Integration Notes

- **iOS:** Requires iOS 16+. Registers `NativePopupViewProvider` (`native-popup-view`) and `NativePopupProducer` (`native-popup`) with `CapgoNativeSurfaceCore` automatically in `load()`.
- **Android:** Requires API 26+ (compileSdk 37). Registers `NativePopupViewProvider` (`native-popup-view`) and `NativePopupProducer` (`native-popup`) with `app.capgo.nativesurface.core` automatically in `load()`.
- **Web:** Automatically falls back to an interactive high-DPI transparent Canvas2D renderer emitting real `popupAction` events.

## Example App

The `example-app/` folder showcases all 5 popup styles over a patterned HTML backdrop with dark/light/auto themes, Mode A/Mode B switching, live copy updates, and a real-time `popupAction` event log.

## API

<docgen-index>

* [`getPluginVersion()`](#getpluginversion)
* [`configurePopup(...)`](#configurepopup)
* [`updatePopup(...)`](#updatepopup)
* [`addListener('popupAction', ...)`](#addlistenerpopupaction-)
* [`removeAllListeners()`](#removealllisteners)
* [Interfaces](#interfaces)
* [Type Aliases](#type-aliases)

</docgen-index>

<docgen-api>
<!--Update the source file JSDoc comments and rerun docgen to update the docs below-->

Capacitor plugin interface for `@capgo/capacitor-native-popup`.

Renders genuine native UIKit (iOS) and Android View popups, glass cards, popovers,
context menus, and action sheets directly inside a DOM `<canvas>` with stacked alpha
transparency and interactive hit-tested buttons, or via Mode B same-layer hosting.

### getPluginVersion()

```typescript
getPluginVersion() => Promise<PluginVersionResult>
```

Returns the plugin version (`"9.0.0"`).

**Returns:** <code>Promise&lt;<a href="#pluginversionresult">PluginVersionResult</a>&gt;</code>

--------------------


### configurePopup(...)

```typescript
configurePopup(options: NativePopupConfig) => Promise<void>
```

Configures default popup options or applies a full configuration to an active popup surface.

| Param         | Type                                                            |
| ------------- | --------------------------------------------------------------- |
| **`options`** | <code><a href="#nativepopupconfig">NativePopupConfig</a></code> |

--------------------


### updatePopup(...)

```typescript
updatePopup(options: UpdatePopupOptions) => Promise<void>
```

Updates text, badge, style, actions, theme, or visibility on an active popup surface.

| Param         | Type                                                              |
| ------------- | ----------------------------------------------------------------- |
| **`options`** | <code><a href="#updatepopupoptions">UpdatePopupOptions</a></code> |

--------------------


### addListener('popupAction', ...)

```typescript
addListener(eventName: 'popupAction', listenerFunc: (event: PopupActionEvent) => void) => Promise<PluginListenerHandle>
```

Subscribes to native button/menu action taps emitted by active popup surfaces.

| Param              | Type                                                                              |
| ------------------ | --------------------------------------------------------------------------------- |
| **`eventName`**    | <code>'popupAction'</code>                                                        |
| **`listenerFunc`** | <code>(event: <a href="#popupactionevent">PopupActionEvent</a>) =&gt; void</code> |

**Returns:** <code>Promise&lt;<a href="#pluginlistenerhandle">PluginListenerHandle</a>&gt;</code>

--------------------


### removeAllListeners()

```typescript
removeAllListeners() => Promise<void>
```

Removes all listeners attached to this plugin.

--------------------


### Interfaces


#### PluginVersionResult

Plugin version response payload.

| Prop          | Type                | Description                                                                      |
| ------------- | ------------------- | -------------------------------------------------------------------------------- |
| **`version`** | <code>string</code> | Semantic version identifier returned by the platform implementation (`"9.0.0"`). |


#### NativePopupConfig

Full configuration payload for a native popup surface.

| Prop            | Type                                                          | Description                                                                                                                                                                           | Default                   |
| --------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **`surfaceId`** | <code>string</code>                                           | Optional target surface identifier. When provided, configures an active surface immediately; when omitted, updates the default configuration applied to newly created popup surfaces. |                           |
| **`style`**     | <code><a href="#nativepopupstyle">NativePopupStyle</a></code> | Popup visual style preset.                                                                                                                                                            | <code>'glass-card'</code> |
| **`title`**     | <code>string</code>                                           | Primary heading text rendered inside the popup.                                                                                                                                       |                           |
| **`message`**   | <code>string</code>                                           | Supporting body copy rendered beneath the title.                                                                                                                                      |                           |
| **`badge`**     | <code>string</code>                                           | Optional uppercase pill/badge displayed above the title.                                                                                                                              |                           |
| **`actions`**   | <code>NativePopupAction[]</code>                              | Ordered list of interactive native buttons or menu items.                                                                                                                             |                           |
| **`theme`**     | <code><a href="#nativepopuptheme">NativePopupTheme</a></code> | Color theme applied to the native popup material and typography.                                                                                                                      | <code>'dark'</code>       |


#### NativePopupAction

Interactive button/row action displayed inside a native popup.

| Prop        | Type                                                                    | Description                                                                                                | Default                |
| ----------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------- |
| **`id`**    | <code>string</code>                                                     | Unique identifier emitted back in <a href="#popupactionevent">`PopupActionEvent.actionId`</a> when tapped. |                        |
| **`title`** | <code>string</code>                                                     | Visible label rendered on the native button or menu item.                                                  |                        |
| **`role`**  | <code><a href="#nativepopupactionrole">NativePopupActionRole</a></code> | Semantic button role controlling native styling (`'default'`, `'cancel'`, or `'destructive'`).             | <code>'default'</code> |


#### UpdatePopupOptions

Partial live-update payload for an existing native popup surface.

| Prop            | Type                                                          | Description                                                                                                    |
| --------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **`surfaceId`** | <code>string</code>                                           | Target active surface identifier.                                                                              |
| **`style`**     | <code><a href="#nativepopupstyle">NativePopupStyle</a></code> | Updated presentation style preset.                                                                             |
| **`title`**     | <code>string</code>                                           | Updated primary heading text.                                                                                  |
| **`message`**   | <code>string</code>                                           | Updated body message text.                                                                                     |
| **`badge`**     | <code>string</code>                                           | Updated badge label (pass empty string `""` to hide the badge).                                                |
| **`actions`**   | <code>NativePopupAction[]</code>                              | Updated list of interactive actions.                                                                           |
| **`theme`**     | <code><a href="#nativepopuptheme">NativePopupTheme</a></code> | Updated color theme.                                                                                           |
| **`visible`**   | <code>boolean</code>                                          | Whether the popup content should be visible (`false` hides the popup smoothly inside its transparent surface). |


#### PluginListenerHandle

| Prop         | Type                                      |
| ------------ | ----------------------------------------- |
| **`remove`** | <code>() =&gt; Promise&lt;void&gt;</code> |


#### PopupActionEvent

Event payload emitted when a user taps a native action button inside a popup.

| Prop            | Type                | Description                                                                         |
| --------------- | ------------------- | ----------------------------------------------------------------------------------- |
| **`surfaceId`** | <code>string</code> | Surface identifier of the popup whose action was tapped.                            |
| **`actionId`**  | <code>string</code> | Action identifier matching <a href="#nativepopupaction">`NativePopupAction.id`</a>. |
| **`title`**     | <code>string</code> | Visible title of the tapped action.                                                 |


### Type Aliases


#### NativePopupStyle

Visual presentation style for a native popup rendered inside a `&lt;canvas&gt;` or same-layer view.

<code>'glass-card' | 'popover' | 'action-sheet' | 'context-menu' | 'alert'</code>


#### NativePopupActionRole

Semantic role determining button styling for a popup action.

<code>'default' | 'cancel' | 'destructive'</code>


#### NativePopupTheme

Color appearance theme for the native popup UI.

<code>'dark' | 'light' | 'auto'</code>

</docgen-api>
