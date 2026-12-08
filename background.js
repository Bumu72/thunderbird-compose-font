// Compose Font: Menlo 14px while writing and in every sent HTML email.
// Change these two values to use another font or size.
const FONT_FAMILY = "Menlo, monospace";
const FONT_SIZE = "14px";

// 1. Compose window: show body and signature in the chosen font while writing.
messenger.composeScripts.register({
  css: [
    {
      code: `body, body .moz-signature {
        font-family: ${FONT_FAMILY} !important;
        font-size: ${FONT_SIZE} !important;
      }`,
    },
  ],
});

// 2. Sending: wrap the whole body in a div with inline styles, so the
//    recipient's mail program shows the exact font and size.
messenger.compose.onBeforeSend.addListener((tab, details) => {
  if (details.isPlainText || !details.body) {
    return;
  }

  const doc = new DOMParser().parseFromString(details.body, "text/html");

  const wrapper = doc.createElement("div");
  wrapper.style.fontFamily = FONT_FAMILY;
  wrapper.style.fontSize = FONT_SIZE;

  while (doc.body.firstChild) {
    wrapper.appendChild(doc.body.firstChild);
  }
  doc.body.appendChild(wrapper);

  return {
    details: { body: "<!DOCTYPE html>\n" + doc.documentElement.outerHTML },
  };
});
