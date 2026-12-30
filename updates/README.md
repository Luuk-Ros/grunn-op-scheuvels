# Updates site

What is new in the game, at **https://luuk-ros.github.io/grunn-op-scheuvels/**. You only write text; after a merge to `main`
the site updates itself. You can edit these files on github.com, no tools needed.

## A small update
Add a line to [small.md](small.md), under the day it goes live. Newest day on top. Dutch first, then ` | `, then English,
then the pull request:

```md
## 2026-12-30
- Lichtslingers hangen niet meer voor de ramen. | String lights no longer hang in front of windows. (#65)
```

Without the English part, the English page shows the Dutch line.

## A big update
1. Put a picture from the game in `img/`: `.webp` or `.jpg`, 1400 pixels wide, landscape.
2. Copy a file in `big/` and name it `date-name.md`, such as `2026-12-30-fietsen.md`. The name becomes the link: `#fietsen`.
3. Fill it in:

```md
---
image: fietsen.webp
alt: What the picture shows, in Dutch | and in English
play: ?x=140&z=-10
by: github-name
---
# Dutch title
Dutch text. An empty line starts a new paragraph.

# en: English title
English text.
```

`play` (the place in the game) and `by` (who built it) can be left out. In the text you can use `**bold**`,
`[a link](https://…)` and `#12` for a pull request. The newest big update is shown largest.

Write for players: say what they notice, not how it was made.

## See it on your computer
`node updates/build.mjs` makes the site in `updates/dist/`; open `index.html` there. It stops with a message when a file
is not right. The look is in `style.css`; the logo comes from `game/src/ui/logo.ts`.
