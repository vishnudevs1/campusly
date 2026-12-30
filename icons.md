# Campusly icons: liquid glass + line tier

Two tiers, one rule: **glass icons for category and feature tiles at 24px and up; line icons for small UI at 16–20px.**

## Sources and licences

| Tier | Set | Licence | Where |
|---|---|---|---|
| Glass, 24px+ | [Icons8 Liquid Glass Icons](https://github.com/icons8/liquid-glass-icons) (React components, converted to plain SVG) | MIT © Icons8 | `art/icons/glass/*.svg` (source `.tsx` in `art/icons/icons8/`) |
| Line, 16–20px | [Lucide](https://lucide.dev) (`lucide-static` 1.97.0) | ISC | `art/icons/lucide/*.svg`, stroke set to **1.75** |

Every Icons8 name below was checked against the `icons/` folder of `icons8/liquid-glass-icons` (main), and every Lucide name against `lucide-static/icons`.

The converted glass SVGs are recoloured with CSS: gradient stops use `currentColor`, and gradient ids are prefixed with the icon name so several icons can share a page.

```tsx
// Inline the SVG (not <img>) so currentColor inherits.
<span className="glass-icon" style={{ color: "var(--lilac)" }} dangerouslySetInnerHTML={{ __html: documentSvg }} />
```

## Glass tier: category and feature tiles (24px and up)

| Use | Icons8 icon | Tile hue | Token |
|---|---|---|---|
| Notes / study material | `document` | lilac | `--lilac` |
| Code help | `idea` | lime | `--lime` |
| Events | `calendar` | coral | `--coral` |
| Campus news | `news` | sky | `--sky` |
| Chats | `speech-bubble` | sun | `--sun` |
| Groups / circles | `groups` | lilac | `--lilac` |
| Saved / bookmarks | `bookmark` | sun | `--sun` |
| Reminders | `appointment-reminders` | coral | `--coral` |
| Photos / memes / GIFs | `picture` | sky | `--sky` |
| Files / attachments | `file` | lilac | `--lilac` |
| Deadlines | `clock` | coral | `--coral` |
| Results / grades | `scroll` | lime | `--lime` |
| Starred | `star` | sun | `--sun` |
| Edit profile | `edit` | lilac | `--lilac` |
| Group call | `conference-call` | sun | `--sun` |
| Image files | `image-file` | sky | `--sky` |
| Appearance | `sun` | sun | `--sun` |

Sizes: 32px icon inside a 96–132px tile (default), 24px minimum. Below 24px the glass layers blur together, so switch to the line tier.

Tile hues follow "rhythm, not rainbow": one hue per tile, and a row of tiles is the one place a layout may show several hues, because the tiles are the category key. Elsewhere keep one accent.

## Line tier: small UI (16–20px), Lucide at 1.75 stroke

| Use | Lucide icon | Size |
|---|---|---|
| Search | `search` | 18 |
| Send message | `send` | 20 |
| Attach | `paperclip` | 20 |
| Emoji / GIF picker | `smile` | 20 |
| Stickers | `sticker` | 20 |
| Add | `plus` | 20 |
| Image upload | `image` | 20 |
| Voice note | `mic` | 20 |
| Settings | `settings` | 20 |
| Notifications | `bell` | 20 |
| Home | `house` | 20 |
| Chats (nav) | `message-circle` | 20 |
| Events (nav) | `calendar` | 20 |
| Notes (nav) | `notebook-pen` | 20 |
| News (nav) | `newspaper` | 20 |
| Groups (nav) | `users` | 20 |
| Saved | `bookmark` | 18 |
| Back | `arrow-left`, `chevron-left` | 20 |
| Next | `chevron-right` | 16 |
| Expand | `chevron-down` | 16 |
| Close | `x` | 18 |
| Done / selected | `check` | 16 |
| More | `ellipsis`, `ellipsis-vertical` | 20 |
| Menu | `menu` | 20 |
| Link | `link` | 16 |
| Pinned | `pin` | 16 |
| Reply | `reply` | 18 |
| Like | `heart` | 18 |
| Share | `share-2` | 18 |
| Download | `download` | 18 |
| Edit | `pencil` | 18 |
| Theme: light / dark / system | `sun` / `moon` / `monitor` | 18 |
| Lite mode | `zap` (off: `zap-off`) | 18 |
| Themes | `palette` | 18 |
| Help | `circle-help` | 18 |
| Info | `info` | 16 |
| Profile | `user` | 20 |
| Verified student | `shield-check` | 16 |
| Report | `flag` | 16 |
| Time | `clock` | 16 |
| Gift | `gift` | 18 |
| Highlight | `sparkles` | 16 |
| Sign out | `log-out` | 18 |

Line icons use `currentColor`: `--color-text-secondary` by default, `--color-text-primary` on hover/active.

## Glass tile CSS recipe

Tokens live in `tokens.css` (section "v3"), and the same rules are in `art/glass.css`.

```html
<div class="glass-tile" data-hue="lilac">
  <svg class="glass-icon" …>…</svg>
  <span class="glass-tile-label">Notes</span>
</div>
```

```css
.glass-tile {
  --tile-hue: var(--color-text-muted);
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-width: 96px;
  min-height: 96px;
  padding: 14px;
  border-radius: 18px 18px 6px 18px;          /* sticky-note corner family */
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--tile-hue) var(--glass-tile-tint), transparent), transparent 70%),
    var(--glass-tile-fill);
  -webkit-backdrop-filter: blur(12px) saturate(var(--glass-saturate));
  backdrop-filter: blur(12px) saturate(var(--glass-saturate));
  border: 1px solid var(--glass-border);
  box-shadow: inset 0 1px 0 var(--glass-highlight), var(--glass-shadow);
  color: var(--glass-text);                    /* label: AA on the tile */
}
/* folded corner of the signature sticky note */
.glass-tile::after {
  content: "";
  position: absolute; right: 0; bottom: 0;
  width: 18px; height: 18px;
  background: color-mix(in srgb, var(--tile-hue) 55%, var(--glass-tile-fallback));
  border-top-left-radius: 6px;
}
.glass-tile .glass-icon { width: 32px; height: 32px; color: var(--tile-hue); }
.glass-tile[data-hue="coral"] { --tile-hue: var(--coral); }
/* …lime, lilac, sky, sun */
```

Hover: lift `translateY(-2px)` and rotate `-1.5deg`, 180ms `cubic-bezier(0.4, 0, 0.2, 1)`. Press: `scale(0.97)`, 120ms. Both are disabled by reduced motion and Lite mode.

## Frosted surface

`.frosted` is for sticky headers, the mobile bottom nav, the chat composer and theme pills.

```css
.frosted {
  background: var(--glass-fill);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  border: 1px solid var(--glass-border);          /* 1px inner-looking white edge */
  box-shadow: inset 0 1px 0 var(--glass-highlight), var(--glass-shadow);
  color: var(--glass-text);
}
```

Glass tokens:

| Token | Light | Dark |
|---|---|---|
| `--glass-blur` | 18px | 18px |
| `--glass-saturate` | 1.6 | 1.6 |
| `--glass-fill` | rgba(255,255,255,0.72) | rgba(26,26,25,0.72) |
| `--glass-border` | rgba(255,255,255,0.85) | rgba(255,255,255,0.16) |
| `--glass-highlight` | rgba(255,255,255,0.95) | rgba(255,255,255,0.22) |
| `--glass-fallback` | #FFFFFF | #1A1A19 |
| `--glass-text` | #161514 | #E8E8E6 |
| `--glass-text-muted` | #555452 | #C9C8C5 |
| `--glass-tile-fill` | rgba(255,255,255,0.78) | rgba(35,35,34,0.78) |
| `--glass-tile-fallback` | #F6F6F6 | #232322 |
| `--glass-tile-tint` | 16% | 22% |

Fallbacks, all opaque:
- No `backdrop-filter` support: `@supports not (backdrop-filter: blur(1px))` nested with the `-webkit-` form.
- `prefers-reduced-transparency: reduce`.
- Lite mode: `html[data-lite="true"]` or `html.low-power`.

Budget: at most **3** backdrop-blurred surfaces visible on one screen (for example header + bottom composer + one pill row). Tiles count toward this if they blur; on tile grids, drop the tile blur (`backdrop-filter: none`) and keep the translucent fill.

Check page: `art/checks/glass.html`.
