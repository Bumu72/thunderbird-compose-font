// Compose Font: background script.
// Uses DEFAULT_SETTINGS, loadSettings, composeCss and styleOutgoingHtml from common.js.
"use strict";

let registration = null;
const insertedCss = new Map(); // compose tab id -> CSS added for live updates
let pending = Promise.resolve();

function refreshComposeStyle() {
  pending = pending
    .then(applyComposeStyle)
    .catch((error) => console.error("Compose Font:", error));
  return pending;
}

async function applyComposeStyle() {
  const css = composeCss(await loadSettings());

  // Compose windows opened from now on.
  if (registration) {
    await registration.unregister();
    registration = null;
  }
  registration = await messenger.composeScripts.register({ css: [{ code: css }] });

  // Compose windows that are already open (best effort).
  const tabs = await messenger.tabs.query({});
  for (const tab of tabs) {
    if (tab.type !== "messageCompose") continue;
    try {
      const previous = insertedCss.get(tab.id);
      if (previous) await messenger.tabs.removeCSS(tab.id, { code: previous });
      await messenger.tabs.insertCSS(tab.id, { code: css });
      insertedCss.set(tab.id, css);
    } catch (error) {
      // The window may be closing, or live updates aren't available here.
    }
  }
}

// Sending: put the style into the email itself as inline styles.
messenger.compose.onBeforeSend.addListener(async (tab, details) => {
  if (details.isPlainText || !details.body) return {};
  try {
    const settings = await loadSettings();
    return { details: { body: styleOutgoingHtml(details.body, settings) } };
  } catch (error) {
    // Never block sending: send the email unchanged instead.
    console.error("Compose Font: sending without changes.", error);
    return {};
  }
});

messenger.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "settings" in changes) refreshComposeStyle();
});

messenger.tabs.onRemoved.addListener((tabId) => insertedCss.delete(tabId));

// The "Aa" button in the compose window's formatting toolbar opens the settings.
messenger.composeAction.onClicked.addListener(() => messenger.runtime.openOptionsPage());

refreshComposeStyle();
