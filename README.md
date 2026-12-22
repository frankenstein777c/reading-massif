# Reading Mountain

A 3D topographic-blueprint mountain of books. Easy reads sit at base camp and dense classics near the summit, ordered by reading difficulty (prose, vocabulary, structure) and conceptual density. A mountaineer walks up the route as you mark books finished.

## Run it

No build step. Open `index.html` in a browser (Chrome or Safari on a Mac), or serve the folder:

```
python3 -m http.server 8000
# then visit http://localhost:8000
```

It also works on GitHub Pages as a plain static site. Drag to rotate, scroll or pinch to zoom, tap a camp for details.

## Features

- 85 books, each a camp on a spiral route, coloured by genre, with title, author, genre and the reason for its altitude
- Status per book: to climb, climbing now, finished. Finishing a book moves the climber and raises the flag
- Searchable route sheet (base camp first), follow / spin controls, and a marker on the next recommended camp
- Climbing journal (bottom right) with a page-by-page log of finished books and dates
- Every camp sits on its own levelled terrace. The climber leaves his tent, walks the trail, and crawls into the next tent when he arrives
- The sky, light, mist, cloud and snow follow your local time of day. Add `?hour=18.5` to the address to preview another time
- Progress saves in the browser (`localStorage`)

## Files

| File | Purpose |
| --- | --- |
| `data-books.js` | The book list: title, author, genre, difficulty score (0 to 100), reason |
| `scene.js` | Terrain (eroded heightfield, trail benches, camp terraces), contour lines, route and climber state logic |
| `weather.js` | Sky dome, sun and moon, stars, cloud, mist and snow by time of day |
| `props.js` | Camps, signposts, footpath, stones |
| `climber.js` | The mountaineer model and walking animation |
| `main.js` | Renderer, camera, sky, picking, labels |
| `ui.js` | Panels, saved progress, journal |

## Editing the list

Add or change a row in `data-books.js`. Rows are `[title, author, genre, difficulty, why]`. The mountain re-sorts by difficulty on load. Existing progress is keyed by title, so renaming a book resets its status.

To mark books as in progress by default, edit the `def` rule in `buildItems` in `scene.js`.
