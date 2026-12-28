# Portal design

The visual rules of the portal. Change them on purpose, and change this file with them. Colors, sizes and spacing live in `portal/src/styles/tokens.css`, and no other style file creates its own.

## The idea

The portal is signage for code. Repositories are stations, contract kinds are lines, a product screen is a route between them. The language exists because it describes what the data is. It does not show up in the text: the interface says repository, contract and screen.

## Color

- The interface is dark ink on a light plate. The dark theme is the reverse. Color exists only for the five lines and the four results.
- Each line has a color, a shape and a name: Remote module (solid and thick), API (hollow), Event (dots), Browser storage (dashed), Package (thin). The colors were checked for color blindness in both themes. If you change one, check again.
- Broke, Warned, Survived and Not simulated have reserved colors, always with a mark and a word. A filled mark was seen in the lab. An outline is only what the code suggests.
- Severity is text with weight. No colored tags.

## Type

- Overpass for everything, drawn for road signs. Overpass Mono only for code, paths and commands.
- Three weights: 400 for text, 600 for labels, 800 for titles.
- Long text at 17px, line height 1.6 and up to 70 characters per line. Numbers in tables always aligned.

## Structure

- Fixed navigation on the left. Up to 68rem wide it becomes a top bar.
- One drawer on the right for every proof, always opened the same way. Up to 78rem it covers the page.
- Lists and tables with thin lines, not cards. Filled boxes only for code, forms and notices.
- What the user picks stays in the address. Back always works and returns the page where it was.
- On a defect, what happened comes first, in large type.

## Map

- Consumers sit on the left, providers on the right.
- Every name stays readable at any zoom. When they do not all fit, the repositories with the most connections stay, and the others show on zoom, on focus and under the pointer.
- The table shows the same as the map. A change to one applies to the other.

## Access

- Everything works from the keyboard, with visible focus. On the map, arrow keys move between repositories.
- 44px touch targets for everything that is not inside a sentence (`touch.css`).
- Works at 320px wide, at 200% zoom and without motion.

## Do not use

Grids of identical cards, giant numbers as decoration, colored side borders, gradients, glass, emoji as icons, gray uppercase labels above titles, arrows inside links, em dashes.

## Text

US English, short sentences, sentence case, active voice. An empty list says what to do. Numbers only when they come from the data. What the code does not show is said that way, never as yes or no.

## Check a change

```bash
npm run typecheck && npm test
node src/cli.ts build -C demo/docs   # opens at demo/docs/portal/index.html
```

Look at widths of 375, 768 and 1440, in both themes.
