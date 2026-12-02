# Quadrant Clash

[Play Quadrant Clash on GitHub Pages](https://dthuy681.github.io/quadrant-clash/)

Quadrant Clash is a medieval tournament-themed character-sorting game. Enter a display name and drag or tap each character into the square where you think they belong. Submit your board to see how your placements compare with the owner’s answer key.

| Placement | Points |
| --- | --- |
| Right quadrant, different square | 25 |
| Exact square | 100 |
| Exact highlighted center square | 200 |

Every submitted score appears on the leaderboard, grouped by the board played. Players see the correct board after finishing and can compare each character with their own placement.

Open **Owner console → Player rounds** and select a nickname to inspect that submission. Choose **Edit board** to change the fixed layout for future rounds.

## GitHub Pages

Publish from the root of the main branch. The game uses no frontend dependencies. HTML, CSS and JavaScript are directly editable. The stylesheet includes the manuscript fonts, their licenses, and heraldic icons. The castle panorama is in tournament.webp. The hosted API origin is set in config.js.

The server source, database migration, tests, and build workflow are in the source archive.
