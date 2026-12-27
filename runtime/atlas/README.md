# Atlas runtime

The browser runtime behind `/atlas` pages ([the skill](../../skills/atlas/SKILL.md) says how to write one).
A page loads it with one `<script type="module">` and the runtime draws the Markdown in the page's
`<script type="text/markdown">`.

## Hosting it in your own page

**Colors are CSS variables.** Set the ones listed in [`styles/tokens.css`](styles/tokens.css) on
`:root[data-atlas-theme]`, or on `:root[data-atlas-theme="dark"]` for one theme; a plain `:root` rule
loses to the runtime's own stylesheet, which loads later.

**Light and dark: set `<html data-atlas-theme>`, and listen for `atlas-theme`.**

- To choose the theme, set the attribute to `light` or `dark`. Set it before the runtime loads and
  the Atlas opens in it, whatever the page's `theme:` says. Change it later and the Atlas follows
  at once. Remove it to hand the choice back to the page's `theme:` (`auto` follows the computer).
- When the reader presses the Atlas's own button, `window` gets an `atlas-theme` event with `light` or
  `dark` in `detail`. Nothing else sends it. Don't watch the attribute for this: the Atlas also writes
  the theme it shows there, for its stylesheets.
- A page restored by Back or Forward keeps the theme it had when the reader left. A host whose
  theme may have changed elsewhere sets or removes the attribute again on `pageshow`.
