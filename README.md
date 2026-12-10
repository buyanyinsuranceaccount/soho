# SohoMerch website + Studio prototype

Static site: `index.html` with garment cutouts in `img/`. Deploys to Vercel as-is (no build step); `vercel.json` sets image optimisation and clean URLs.

Client logos load from `logos/` if present, otherwise from sohomerch.com.

## Brand (Soho Merch Brand Guidelines 2026)

The site follows the March 2026 brand guide.

- **Colour.** Primary palette: Asphalt `#141114`, Car Rubber `#47403E`, Sandstone `#C9BDAB`, Marble `#F1EDE6`, Concrete `#87888A`, Steel Beam `#55575C`. Secondary palette, used as section blocks and accents: Raw Brick `#A85840`, City Sky `#A5B9C6`, Canopy `#333E2C`, Taxi `#D89833`. The tokens live in `:root` and in the brand layer at the end of `index.html`.
- **Type.** The guide's fonts are Eighties Comeback Medium Semi Condensed (headlines) and Lyyra Standard (secondary and body). Both are commercial. Until licensed webfonts are added, Libre Caslon Condensed and Schibsted Grotesk (OFL, self-hosted in `fonts/`) stand in. The font stacks already name the licensed families first: drop their `.woff2` files in `fonts/` and add `@font-face` rules for `'Eighties Comeback'` and `'Lyyra Standard'`.
- **Logo and icons.** `brand/logo/` holds the wordmark, the Curated Apparel lockup, the block, the sm. monogram and the star (dark and `-light` versions). `brand/icons/` holds the ten service icons. All are vectors extracted from the guide.
- **Photography.** `img/life/` holds the guide's reference lifestyle shots, colour-graded toward the palette. They are placeholders: replace them with Soho Merch's own licensed shoot before launch.
