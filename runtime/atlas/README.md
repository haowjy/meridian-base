# Atlas runtime

The browser runtime behind `/atlas` pages ([the skill](../../skills/atlas/SKILL.md) says how to write one).
A page loads it with one `<script type="module">` and the runtime draws the Markdown in the page's
`<script type="text/markdown">`.

## Hosting it in your own page

**Colors are CSS variables.** Set the ones listed in [`styles/tokens.css`](styles/tokens.css) on
`:root[data-atlas-theme]`, or on `:root[data-atlas-theme="dark"]` for one theme; a plain `:root` rule
loses to the runtime's own stylesheet, which loads later.

**Light and dark live on `<html data-atlas-theme>`.**

- To choose the theme, set the attribute to `light` or `dark`. Set it before the runtime loads and
  the Atlas opens in it, whatever the page's `theme:` says. Change it later and the Atlas follows
  at once. Remove it to hand the choice back to the page's `theme:` (`auto` follows the computer).
- To hear the reader's choice, watch the attribute with a `MutationObserver`: the Atlas's theme
  button writes it.
- With `theme: auto` the runtime also writes the computer's current theme there, so a host that
  wants to keep following the computer should treat a value equal to what the computer shows as
  no choice at all.
- A page restored by Back or Forward keeps the value it had when the reader left. A host whose
  theme may have changed elsewhere sets the attribute again on `pageshow`.
