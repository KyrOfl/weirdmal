# WeirdMal

- [Orc Invasion](https://weirdmal.com/) is a tower defense game with three maps and 40 waves. [The original /td link](https://weirdmal.com/td) opens the same game.
- [What is normal?](https://weirdmal.com/guess) is the daily prediction game. Pick which of two everyday things is more normal and finish with a score out of ten.

## Where to make changes

| URL | Page | Game files |
| --- | --- | --- |
| `/` | [app/page.tsx](app/page.tsx) | Reuses the entire `/td` page, including its title and spaceship icon. |
| `/td` | [app/td/page.tsx](app/td/page.tsx) | [app/td/](app/td/) contains the screen, defense styles, game rules, renderer and sprites. |
| `/guess` | [app/guess/page.tsx](app/guess/page.tsx) | [app/guess/](app/guess/) contains the screen, guessing game styles and questions. |

Each game's `page.tsx` sets its metadata and loads its styles. Edit `GameScreen.tsx` in the same folder to change its interface. Keep shared HTML and CSS resets in [app/layout.tsx](app/layout.tsx) and [app/globals.css](app/globals.css).

Tower defense images, cursors and icons live in [public/defense/](public/defense/). The guessing game uses [public/weirdmal-logo.png](public/weirdmal-logo.png).

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Build for deployment

```bash
npm run build
```

The project is configured as a static export. The production site is written to `out/`, ready for Cloudflare Pages.
