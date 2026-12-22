# Compose Font for Thunderbird

Set the font, size, line spacing and colors of the emails you write in Thunderbird, both in the compose window and in the email that is sent.

Thunderbird's composer only offers relative sizes (small, medium, large) and doesn't write an exact size into outgoing mail, so recipients see whatever their mail app defaults to. Compose Font writes your style into each email as inline CSS when you send it, and shows the same style while you write.

## Features

- Font (with a fallback for recipients who don't have it), size in px, line spacing, space after paragraphs and text color
- Optionally styles quoted text in replies and forwards too
- Compose window colors (background, text, links) that only show while you write and are never sent
- Removes the page colors Thunderbird writes into the email body (`bgcolor`, `text` and link colors on `<body>`), so recipients get their own defaults. Can be turned off.
- Settings page with a live preview of the sent email and of the compose window
- *Compose Font settings…* in the compose window's right-click menu opens the settings. It can be switched off; the settings are also in Add-ons and Themes.

## Install

1. Build the `.xpi` (see below).
2. In Thunderbird, open **Tools → Add-ons and Themes**, click the gear icon and choose **Install Add-on From File…**
3. If Thunderbird refuses the unsigned file, use the gear icon → **Debug Add-ons → Load Temporary Add-on…** instead. A temporary add-on has to be loaded again after each restart.

Tips:

- In **Settings → Composition**, keep the font on *Variable Width* and the size on *Medium*, so Thunderbird doesn't add its own font tags.
- If sent emails arrive without styling, set **Settings → Composition → Sending Format** to *Both HTML and Plain Text*.

## Build

From the repository root:

```sh
zip -r compose-font.xpi . -x '.git/*' '.gitignore' 'README.md' '*.xpi'
```

This works for every version in the history.

## How it works

- **Compose window:** a compose script stylesheet (`composeScripts.register`) applies the text style and the compose-only colors to the editor, and keeps Thunderbird's 8 px of space around the text when the original email's own styles would remove it. It is never part of the message.
- **Sending:** `compose.onBeforeSend` wraps your own content in a `<div>` with inline styles (quoted text stays outside unless you include it), sets paragraph margins inline and removes the page color attributes from `<body>`. If anything fails, the email is sent unchanged.
- Settings are stored with `storage.local`.

Plain-text emails are left alone. In the compose window, line spacing applies to paragraphs, lists and the signature; Thunderbird forces its own spacing on text typed directly into the message body (the *Body Text* format), but the sent email gets your line spacing either way. The font list contains fonts that ship with macOS; any other installed font can be entered under *Other…*.

## Requirements

Thunderbird 115 or later.

## Versions

Each version is its own commit. Follow a link to browse or download that version's files.

| Version | Changes |
| --- | --- |
| [1.3.2](https://github.com/Bumu72/thunderbird-compose-font/tree/b7a9117) | Replies and forwards keep the space around the text, even when the original email removes its own page margin |
| [1.3.1](https://github.com/Bumu72/thunderbird-compose-font/tree/0bb693a) | Line spacing now shows in the compose window (Thunderbird forces its own line spacing on the message body, so it's applied to the paragraphs inside) |
| [1.3.0](https://github.com/Bumu72/thunderbird-compose-font/tree/cbc4605) | The **Aa** button is replaced by a *Compose Font settings…* entry in the compose window's right-click menu, which can be switched off |
| [1.2.0](https://github.com/Bumu72/thunderbird-compose-font/tree/1b820ed) | Compose-window-only colors (background, text, links); removes Thunderbird's page colors from sent mail; preview switch between sent email and compose window |
| [1.1.0](https://github.com/Bumu72/thunderbird-compose-font/tree/6318cf1) | Settings page with live preview: font and fallback, size, line spacing, paragraph spacing, text color, quoted text option; **Aa** button in the compose toolbar |
| [1.0.0](https://github.com/Bumu72/thunderbird-compose-font/tree/7e8f81c) | Fixed Menlo 14px in the compose window and in sent mail |

## License

Compose Font is free software by Raz D. Mutilica, released under the [Mozilla Public License 2.0](LICENSE).
