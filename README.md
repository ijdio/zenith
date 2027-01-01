# Zenith

The personal site of Ian Dempsey: the real night sky over Seattle, right now, one chapter to a screen.

Plain HTML, CSS and JavaScript with WebGL2. There is no build step and there are no dependencies, the same as
[ijdio/ijdio](https://github.com/ijdio/ijdio): the repository root is the site.

## Run it

```sh
python3 -m http.server 8770
```

Then open <http://localhost:8770>. `?still` freezes the clock and the easing, for screenshots: `?still&at=2026-12-22T05:20:00Z`.

## Deploy

Vercel project `zenith`, live at <https://zenith-eight-ruddy.vercel.app>. Every push to `main` deploys to production, and other
branches get a preview. By hand, from a linked checkout: `vercel link --project zenith` once, then `vercel deploy --prod`.

## Where things are

| Path | What |
|---|---|
| `index.html` | All the words, and the one-page version behind "In brief" (`#brief`) |
| `css/` | `style.css` and the font faces |
| `fonts/` | Newsreader, cut down to the letters and weights in use |
| `js/gl.js` | WebGL2 helpers, the drawing loop and the scrolling |
| `js/astro.js` | Where the Sun, Moon and planets are |
| `js/sky.js` | The sky, the camera and the chapters |
| `js/orion.js`, `band.js`, `evening.js`, `orbit.js`, `suns.js`, `years.js` | One picture each |
| `js/sky-data.js`, `cities.js`, `relief.js`, `moon.js`, `sunlight.js` | Data |

The fonts hold only the characters they need. After adding a new character to the copy, check that it doesn't fall back to another typeface.

Sources and licences for the data and the typeface are in [licences.txt](licences.txt).
