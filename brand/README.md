# Plekje brand

**Mark: "Trois boules".** Three boules in a column, a nod to the three crosses of Amsterdam's arms (and to the three players of a triplette). Their grooves cross as a quiet ×. A terracotta cochonnet sits beside them.

All brand files are generated from one geometry in `lib/brand/mark.ts`:

```bash
pnpm icons
```

| File | Use |
|---|---|
| `public/brand/logo-mark.svg` / `-paper.svg` | Bare mark on light / dark backgrounds |
| `public/brand/logo-wordmark.svg` / `-paper.svg` | Mark + "Plekje" (Fraunces SemiBold, outlined) |
| `public/brand/logo-tile.svg` | App-icon tile |
| `app/icon.svg`, `app/favicon.ico` | Favicons (compact mark, no grooves) |
| `app/apple-icon.png` | iOS home screen (full-bleed; iOS rounds the corners) |
| `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | PWA manifest |

## Palette

| Name | Hex | Meaning |
|---|---|---|
| Paper | `#F7F3EA` | Background |
| Ink navy | `#1F2A44` | Text, tiles (bleu de France, deepened) |
| Terracotta | `#C8553D` | Primary action, markers, cochonnet (Provençal clay / canal-house brick) |
| Gracht green | `#2F4F4A` | Secondary accent, wins (canal-house doors) |
| Steel | `#9AA3AD` | Boules |

## Don't look official

Plekje uses the city's open data but is not a Gemeente Amsterdam product: no official red `#EC0000`, no Amsterdam Sans, no copy of the municipal logo.

`brand/concepts/` keeps the three options that were considered.
