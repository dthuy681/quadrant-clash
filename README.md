# Quadrant Clash

[Play Quadrant Clash on GitHub Pages](https://dthuy681.github.io/quadrant-clash/)

Quadrant Clash is a retro arcade character-sorting game. Enter a display name and drag or tap each character into the square where you think they belong. Submit your board to see how your placements compare with the owner’s answer key.

| Placement | Points |
| --- | --- |
| Right quadrant, different square | 25 |
| Exact square | 100 |
| Exact highlighted center square | 200 |

Choose **Owner console** in the footer to sign in and edit the fixed layout. The server stores the answer key and scores and keeps leaderboards separate by layout version.

## GitHub Pages

Publish from the root of the main branch. The game uses no frontend dependencies. HTML, CSS and JavaScript are directly editable. The font and original pixel artwork are embedded in the stylesheet. The hosted API origin is set in config.js.

The server source, database migration, tests, and build workflow are in the source archive.
