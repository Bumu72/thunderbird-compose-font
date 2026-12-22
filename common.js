// Compose Font: shared settings and styling logic.
// Loaded by the background script and by the options page.
"use strict";

const DEFAULT_SETTINGS = Object.freeze({
  fontFamily: "Menlo",
  fallback: "monospace",
  fontSize: 14,           // px
  lineHeight: 1.5,        // multiple of the font size
  paragraphSpacing: null, // px after each paragraph; null = leave the default
  textColor: null,        // "#rrggbb"; null = let the recipient's app decide
  applyToQuotes: false,   // also style quoted text in replies and forwards

  // Compose window only: never sent. null = Thunderbird's own color.
  composeBackground: null,
  composeTextColor: null,
  composeLinkColor: null,
  // Remove the page colors Thunderbird writes into the email body when sending.
  stripPageColors: true,

  // "Compose Font settings…" in the compose editor's right-click menu.
  showContextMenu: true,
});

// Page color attributes Thunderbird puts on <body> (Settings > Composition colors,
// Format > Page Colors and Background).
const PAGE_COLOR_ATTRS = ["bgcolor", "text", "link", "vlink", "alink"];

// Fonts used when the recipient doesn't have the chosen font.
const FALLBACK_STACKS = Object.freeze({
  monospace: ["Consolas", "Courier New", "monospace"],
  "sans-serif": ["Arial", "Helvetica", "sans-serif"],
  serif: ["Georgia", "Times New Roman", "serif"],
});

const GENERIC_FAMILIES = new Set([
  "monospace", "sans-serif", "serif", "system-ui", "cursive", "fantasy",
]);

// Quoted text in replies and inline forwards.
const QUOTE_SELECTORS = ['blockquote[type="cite"]', ".moz-forward-container"];
const QUOTE_SELECTOR = QUOTE_SELECTORS.join(", ");

// Space around the text in the compose window: Thunderbird's own 8 px.
const COMPOSE_PAGE_MARGIN = 8;

// Marks the wrapper added to sent mail, so a re-send replaces it instead of nesting.
const WRAPPER_ATTR = "data-compose-font";

async function loadSettings() {
  const { settings } = await messenger.storage.local.get("settings");
  return normalizeSettings(settings);
}

function saveSettings(settings) {
  return messenger.storage.local.set({ settings: normalizeSettings(settings) });
}

function normalizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, ...(raw && typeof raw === "object" ? raw : {}) };
  const spacing = s.paragraphSpacing;
  return {
    fontFamily: cleanFontName(s.fontFamily) || DEFAULT_SETTINGS.fontFamily,
    fallback: Object.hasOwn(FALLBACK_STACKS, s.fallback) ? s.fallback : DEFAULT_SETTINGS.fallback,
    fontSize: toNumber(s.fontSize, 8, 48, DEFAULT_SETTINGS.fontSize),
    lineHeight: toNumber(s.lineHeight, 0.8, 3, DEFAULT_SETTINGS.lineHeight),
    paragraphSpacing:
      spacing === null || spacing === undefined || spacing === ""
        ? null
        : toNumber(spacing, 0, 64, null),
    textColor: toColor(s.textColor),
    applyToQuotes: s.applyToQuotes === true,
    composeBackground: toColor(s.composeBackground),
    composeTextColor: toColor(s.composeTextColor),
    composeLinkColor: toColor(s.composeLinkColor),
    stripPageColors: s.stripPageColors !== false,
    showContextMenu: s.showContextMenu !== false,
  };
}

function toColor(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}

function toNumber(value, min, max, fallback) {
  const n = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
}

function cleanFontName(name) {
  return String(name ?? "")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64);
}

function quoteFamily(name) {
  const lower = name.toLowerCase();
  return GENERIC_FAMILIES.has(lower) ? lower : `"${name}"`;
}

function fontStack(s) {
  const seen = new Set();
  return [s.fontFamily, ...FALLBACK_STACKS[s.fallback]]
    .filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(quoteFamily)
    .join(", ");
}

// The CSS properties that make up the text style.
function textDeclarations(settings) {
  const s = normalizeSettings(settings);
  const decl = {
    "font-family": fontStack(s),
    "font-size": `${s.fontSize}px`,
    "line-height": String(s.lineHeight),
  };
  if (s.textColor) decl.color = s.textColor;
  return decl;
}

function cssText(decl, important) {
  return Object.entries(decl)
    .map(([prop, value]) => `${prop}: ${value}${important ? " !important" : ""};`)
    .join(" ");
}

// Stylesheet for the compose window, so writing looks like what gets sent.
// The compose-only colors are added here and nowhere else, so they are never sent.
function composeCss(settings) {
  const s = normalizeSettings(settings);
  const { "line-height": lineHeight, ...bodyDecl } = textDeclarations(s);
  const rules = [`body { ${cssText(bodyDecl, true)} }`];

  // Thunderbird forces `line-height: initial !important` on <body> in the composer
  // (messageQuotes.css, loaded as a user-agent sheet), which no add-on rule can
  // beat. So the line spacing goes on every element inside the body instead.
  const lineTargets = s.applyToQuotes
    ? "body *"
    : `body *:not(${QUOTE_SELECTORS.flatMap((q) => [q, `${q} *`]).join(", ")})`;
  rules.push(`${lineTargets} { line-height: ${lineHeight}; }`);

  // Forwarding copies the original email's <body> attributes onto the compose page, and
  // older Thunderbird versions also let its stylesheet reach the page in replies and
  // forwards. Many newsletters have `margin: 0` there, which pushes your text against
  // the window's edge. No stylesheet can beat an inline `margin: 0 !important`, so the
  // space goes on <html>, which gets nothing from the email inline.
  // `:not(#_)` only makes the rules outweigh the email's own, even with !important.
  rules.push(
    `html:not(#_) { box-sizing: border-box !important; margin: 0 !important; ` +
      `padding: ${COMPOSE_PAGE_MARGIN}px !important; }`,
    "body:not(#_) { margin: 0 !important; }"
  );

  if (s.composeBackground) {
    rules.push(`html, body { background-color: ${s.composeBackground} !important; }`);
  }
  if (s.composeTextColor) {
    // More specific than the rule above, so it wins over the email text color on screen.
    rules.push(`html body { color: ${s.composeTextColor} !important; }`);
  }
  if (s.composeLinkColor) {
    rules.push(`a[href] { color: ${s.composeLinkColor} !important; }`);
  }

  if (!s.applyToQuotes) {
    // Quoted text keeps Thunderbird's normal look instead of inheriting the style.
    const reset = { "font-family": "initial", "font-size": "initial", "line-height": "normal" };
    if (s.textColor && !s.composeTextColor) reset.color = "initial";
    rules.push(`${QUOTE_SELECTOR} { ${cssText(reset, false)} }`);
  }

  if (s.paragraphSpacing !== null) {
    const p = s.applyToQuotes
      ? "p"
      : "p" + QUOTE_SELECTORS.map((q) => `:not(${q} p)`).join("");
    rules.push(
      `${p} { margin-top: 0 !important; margin-bottom: ${s.paragraphSpacing}px !important; }`
    );
  }

  return rules.join("\n");
}

// Rewrites the outgoing HTML with inline styles, which mail apps respect
// far more reliably than stylesheets.
function styleOutgoingHtml(html, settings) {
  const s = normalizeSettings(settings);
  const doc = new DOMParser().parseFromString(html, "text/html");
  const body = doc.body;

  // Remove wrappers from an earlier attempt (failed send, "Edit as New").
  for (const old of Array.from(body.children)) {
    if (old.hasAttribute(WRAPPER_ATTR)) old.replaceWith(...old.childNodes);
  }

  // Keep page colors on your screen only: recipients get their own defaults.
  if (s.stripPageColors) {
    for (const attr of PAGE_COLOR_ATTRS) body.removeAttribute(attr);
  }

  const decl = textDeclarations(s);
  const isQuote = (node) =>
    !s.applyToQuotes && node.nodeType === 1 && node.matches(QUOTE_SELECTOR);
  const isBlank = (node) => node.nodeType === 3 && !node.textContent.trim();

  // Wrap each run of your own content; quotes stay outside when excluded.
  let wrapper = null;
  for (const node of Array.from(body.childNodes)) {
    if (isQuote(node)) {
      wrapper = null;
      continue;
    }
    if (!wrapper) {
      if (isBlank(node)) continue;
      wrapper = doc.createElement("div");
      wrapper.setAttribute(WRAPPER_ATTR, "");
      for (const [prop, value] of Object.entries(decl)) {
        wrapper.style.setProperty(prop, value);
      }
      body.insertBefore(wrapper, node);
    }
    wrapper.appendChild(node);
  }

  if (s.paragraphSpacing !== null) {
    for (const p of body.querySelectorAll("p")) {
      if (!s.applyToQuotes && p.closest(QUOTE_SELECTOR)) continue;
      p.style.setProperty("margin-top", "0");
      p.style.setProperty("margin-bottom", `${s.paragraphSpacing}px`);
    }
  }

  return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
}
