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

// How quoted text looks in the preview when it keeps its original formatting.
const ORIGINAL_QUOTE_STYLE = {
  "font-family": "Helvetica, Arial, sans-serif",
  "font-size": "13px",
  "line-height": "normal",
  color: "#000000",
};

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
  color: $("color"),
  colorAuto: $("colorAuto"),
  quotes: $("quotes"),
  reset: $("reset"),
  status: $("status"),
  previewText: $("previewText"),
  previewQuote: $("previewQuote"),
  quoteHint: $("quoteHint"),
};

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
  el.colorAuto.checked = s.textColor === null;
  el.color.disabled = s.textColor === null;
  el.color.value = s.textColor ?? "#000000";
  el.quotes.checked = s.applyToQuotes;
  updatePresetState(s.lineHeight);
}

function readForm() {
  return normalizeSettings({
    fontFamily: el.font.value === OTHER_FONT ? el.customFont.value : el.font.value,
    fallback: el.fallback.value,
    fontSize: el.size.value,
    lineHeight: el.lineHeight.value,
    paragraphSpacing: el.paragraphAuto.checked ? null : el.paragraph.value,
    textColor: el.colorAuto.checked ? null : el.color.value,
    applyToQuotes: el.quotes.checked,
  });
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
  const decl = textDeclarations(s);
  setStyles(el.previewText, decl);
  setParagraphMargins(el.previewText, s.paragraphSpacing);

  if (s.applyToQuotes) {
    setStyles(el.previewQuote, decl);
    setParagraphMargins(el.previewQuote, s.paragraphSpacing);
    el.quoteHint.textContent = "Quoted text uses these settings too.";
  } else {
    setStyles(el.previewQuote, ORIGINAL_QUOTE_STYLE);
    setParagraphMargins(el.previewQuote, null);
    el.quoteHint.textContent = "Quoted text keeps the formatting of the original email.";
  }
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

  el.colorAuto.addEventListener("change", () => {
    el.color.disabled = el.colorAuto.checked;
    changed();
  });
  el.color.addEventListener("input", changed);

  el.quotes.addEventListener("change", changed);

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
