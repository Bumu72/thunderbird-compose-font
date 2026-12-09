// Compose Font: background script.
// Uses loadSettings, composeCss and styleOutgoingHtml from common.js.
"use strict";

const MENU_ID = "compose-font-settings";

let registration = null;
const insertedCss = new Map(); // compose tab id -> CSS added for live updates
let pending = Promise.resolve();

function refreshSettings() {
  pending = pending
    .then(applySettings)
    .catch((error) => console.error("Compose Font:", error));
  return pending;
}

async function applySettings() {
  const settings = await loadSettings();
  try {
    await updateMenu(settings.showContextMenu);
  } catch (error) {
    console.error("Compose Font: couldn't update the right-click entry.", error);
  }
  await applyComposeStyle(composeCss(settings));
}

// "Compose Font settings…" in the compose editor's right-click menu.
async function updateMenu(show) {
  await messenger.menus.removeAll();
  if (show) {
    messenger.menus.create({
      id: MENU_ID,
      title: "Compose Font settings…",
      contexts: ["compose_body"],
    });
  }
}

async function applyComposeStyle(css) {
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

messenger.menus.onClicked.addListener((info) => {
  if (info.menuItemId === MENU_ID) messenger.runtime.openOptionsPage();
});

messenger.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "settings" in changes) refreshSettings();
});

messenger.tabs.onRemoved.addListener((tabId) => insertedCss.delete(tabId));

refreshSettings();
