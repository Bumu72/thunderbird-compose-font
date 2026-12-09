// Compose Font: settings page.
// Uses DEFAULT_SETTINGS, normalizeSettings, loadSettings, saveSettings and
// textDeclarations from common.js.
"use strict";

// Fonts offered in the list (all ship with macOS). "Other…" allows any installed font.
const FONT_GROUPS = [
  {
    label: "Monospace",
    fallback: "monospace",
    fonts: ["Menlo", "Monaco", "Courier New", "Andale Mono"],
  },
  {
    label: "Sans-serif",
    fallback: "sans-serif",
    fonts: ["Helvetica", "Helvetica Neue", "Arial", "Verdana", "Trebuchet MS", "Avenir Next", "Gill Sans"],
  },
  {
    label: "Serif",
    fallback: "serif",
    fonts: ["Georgia", "Times New Roman", "Palatino", "Baskerville", "Charter", "Iowan Old Style"],
  },
];
const OTHER_FONT = "__other__";

// Color settings with an "Automatic" checkbox. `suggestion` fills the picker
// when the setting is Automatic, so unticking it starts from a sensible color.
const COLOR_FIELDS = [
  { key: "textColor", suggestion: "#000000" },
  { key: "composeBackground", suggestion: "#ffffff" },
  { key: "composeTextColor", suggestion: "#1d1d1f" },
  { key: "composeLinkColor", suggestion: "#1d4ed8" },
];

// How quoted text looks in the preview when it keeps its original formatting.
const ORIGINAL_QUOTE_STYLE = {
  "font-family": "Helvetica, Arial, sans-serif",
  "font-size": "13px",
  "line-height": "normal",
  color: "#000000",
};

// Default colors the preview uses for "Automatic".
const PREVIEW_BACKGROUND = "#ffffff";
const PREVIEW_LINK = "#0b57d0";

const $ = (id) => document.getElementById(id);
const el = {
  font: $("font"),
  customFont: $("customFont"),
  fallback: $("fallback"),
  size: $("size"),
  sizeRange: $("sizeRange"),
  lineHeight: $("lineHeight"),
  lineHeightRange: $("lineHeightRange"),
  presets: $("lineHeightPresets"),
  paragraph: $("paragraph"),
  paragraphAuto: $("paragraphAuto"),
  quotes: $("quotes"),
  stripPageColors: $("stripPageColors"),
  showContextMenu: $("showContextMenu"),
  reset: $("reset"),
  status: $("status"),
  previewMode: $("previewMode"),
  preview: $("preview"),
  previewText: $("previewText"),
  previewQuote: $("previewQuote"),
  previewHint: $("previewHint"),
  quoteHint: $("quoteHint"),
};

let previewMode = "email";

function buildFontSelect() {
  for (const group of FONT_GROUPS) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = group.label;
    for (const name of group.fonts) {
      const option = new Option(name, name);
      option.dataset.fallback = group.fallback;
      optgroup.append(option);
    }
    el.font.append(optgroup);
  }
  el.font.append(new Option("Other…", OTHER_FONT));
}

function listedFont(name) {
  const lower = name.toLowerCase();
  for (const group of FONT_GROUPS) {
    const match = group.fonts.find((font) => font.toLowerCase() === lower);
    if (match) return match;
  }
  return null;
}

function fillForm(s) {
  const listed = listedFont(s.fontFamily);
  el.font.value = listed ?? OTHER_FONT;
  el.customFont.hidden = listed !== null;
  el.customFont.value = listed ? "" : s.fontFamily;
  el.fallback.value = s.fallback;
  el.size.value = s.fontSize;
  el.sizeRange.value = s.fontSize;
  el.lineHeight.value = s.lineHeight;
  el.lineHeightRange.value = s.lineHeight;
  el.paragraphAuto.checked = s.paragraphSpacing === null;
  el.paragraph.disabled = s.paragraphSpacing === null;
  el.paragraph.value = s.paragraphSpacing ?? s.fontSize;
  for (const { key, suggestion } of COLOR_FIELDS) {
    const auto = $(`${key}Auto`);
    const input = $(key);
    auto.checked = s[key] === null;
    input.disabled = auto.checked;
    input.value = s[key] ?? suggestion;
  }
  el.quotes.checked = s.applyToQuotes;
  el.stripPageColors.checked = s.stripPageColors;
  el.showContextMenu.checked = s.showContextMenu;
  updatePresetState(s.lineHeight);
}

function readForm() {
  const raw = {
    fontFamily: el.font.value === OTHER_FONT ? el.customFont.value : el.font.value,
    fallback: el.fallback.value,
    fontSize: el.size.value,
    lineHeight: el.lineHeight.value,
    paragraphSpacing: el.paragraphAuto.checked ? null : el.paragraph.value,
    applyToQuotes: el.quotes.checked,
    stripPageColors: el.stripPageColors.checked,
    showContextMenu: el.showContextMenu.checked,
  };
  for (const { key } of COLOR_FIELDS) {
    raw[key] = $(`${key}Auto`).checked ? null : $(key).value;
  }
  return normalizeSettings(raw);
}

function setStyles(node, decl) {
  node.removeAttribute("style");
  for (const [prop, value] of Object.entries(decl)) node.style.setProperty(prop, value);
}

function setParagraphMargins(node, spacing) {
  for (const p of node.querySelectorAll("p")) {
    p.style.margin = spacing === null ? "1em 0" : `0 0 ${spacing}px`;
  }
}

function renderPreview(s) {
  const compose = previewMode === "compose";

  const decl = textDeclarations(s);
  if (compose && s.composeTextColor) decl.color = s.composeTextColor;
  setStyles(el.previewText, decl);
  setParagraphMargins(el.previewText, s.paragraphSpacing);

  el.preview.style.setProperty(
    "--preview-bg",
    compose && s.composeBackground ? s.composeBackground : PREVIEW_BACKGROUND
  );
  el.preview.style.setProperty(
    "--preview-link",
    compose && s.composeLinkColor ? s.composeLinkColor : PREVIEW_LINK
  );

  if (s.applyToQuotes) {
    setStyles(el.previewQuote, decl);
    setParagraphMargins(el.previewQuote, s.paragraphSpacing);
    el.quoteHint.textContent = "Quoted text uses these settings too.";
  } else {
    const quote = { ...ORIGINAL_QUOTE_STYLE };
    if (compose && s.composeTextColor) quote.color = s.composeTextColor;
    setStyles(el.previewQuote, quote);
    setParagraphMargins(el.previewQuote, null);
    el.quoteHint.textContent = "Quoted text keeps the formatting of the original email.";
  }

  el.previewHint.textContent = compose
    ? "How the compose window looks on your screen. Automatic colors show as white, black and blue here; in Thunderbird they follow its own settings."
    : "How recipients see the email. Recipients without the chosen font see the fallback.";
}

function updatePresetState(value) {
  for (const button of el.presets.querySelectorAll("button")) {
    button.classList.toggle("active", Number(button.dataset.value) === Number(value));
  }
}

// Saving

let saveTimer = null;
let statusTimer = null;

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
}

async function save() {
  try {
    await saveSettings(readForm());
    showStatus("Saved");
  } catch (error) {
    showStatus(`Couldn't save: ${error.message}`);
  }
}

function showStatus(text) {
  el.status.textContent = text;
  el.status.style.opacity = "1";
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => (el.status.style.opacity = "0"), 1800);
}

function changed() {
  renderPreview(readForm());
  updatePresetState(el.lineHeight.value);
  scheduleSave();
}

// Puts out-of-range or empty values back to valid ones once a field is left.
function tidyForm() {
  fillForm(readForm());
  changed();
}

// Events

function linkRangeAndNumber(range, number) {
  range.addEventListener("input", () => {
    number.value = range.value;
    changed();
  });
  number.addEventListener("input", () => {
    if (number.value !== "") range.value = number.value;
    changed();
  });
  number.addEventListener("change", tidyForm);
}

function setPreviewMode(mode) {
  previewMode = mode;
  for (const button of el.previewMode.querySelectorAll("button")) {
    button.classList.toggle("active", button.dataset.mode === mode);
  }
  renderPreview(readForm());
}

function wireEvents() {
  el.font.addEventListener("change", () => {
    const custom = el.font.value === OTHER_FONT;
    el.customFont.hidden = !custom;
    if (custom) {
      el.customFont.focus();
    } else {
      el.fallback.value = el.font.selectedOptions[0].dataset.fallback;
    }
    changed();
  });
  el.customFont.addEventListener("input", changed);
  el.fallback.addEventListener("change", changed);

  linkRangeAndNumber(el.sizeRange, el.size);
  linkRangeAndNumber(el.lineHeightRange, el.lineHeight);

  el.presets.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    el.lineHeight.value = button.dataset.value;
    el.lineHeightRange.value = button.dataset.value;
    changed();
  });

  el.paragraphAuto.addEventListener("change", () => {
    el.paragraph.disabled = el.paragraphAuto.checked;
    if (!el.paragraphAuto.checked && el.paragraph.value === "") {
      el.paragraph.value = el.size.value || DEFAULT_SETTINGS.fontSize;
    }
    changed();
  });
  el.paragraph.addEventListener("input", changed);
  el.paragraph.addEventListener("change", tidyForm);

  for (const { key } of COLOR_FIELDS) {
    const auto = $(`${key}Auto`);
    const input = $(key);
    auto.addEventListener("change", () => {
      input.disabled = auto.checked;
      // Show the compose-only colors right away when one is switched on.
      if (!auto.checked && key.startsWith("compose")) setPreviewMode("compose");
      changed();
    });
    input.addEventListener("input", changed);
  }

  el.quotes.addEventListener("change", changed);
  el.stripPageColors.addEventListener("change", changed);
  el.showContextMenu.addEventListener("change", changed);

  el.previewMode.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-mode]");
    if (button) setPreviewMode(button.dataset.mode);
  });

  el.reset.addEventListener("click", () => {
    fillForm(normalizeSettings(DEFAULT_SETTINGS));
    changed();
  });
}

async function init() {
  buildFontSelect();
  wireEvents();
  let settings;
  try {
    settings = await loadSettings();
  } catch (error) {
    settings = normalizeSettings(DEFAULT_SETTINGS);
    showStatus("Couldn't load saved settings, showing defaults");
  }
  fillForm(settings);
  renderPreview(settings);
}

init();
