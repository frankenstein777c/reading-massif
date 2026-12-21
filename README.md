# Reading massif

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
- Next recommended climb marker, searchable route sheet, follow / spin / reset controls
- Climbing journal (bottom right) with a page-by-page log of finished books and dates
- Progress saves in the browser (`localStorage`)

## Files

| File | Purpose |
| --- | --- |
| `data-books.js` | The book list: title, author, genre, difficulty score (0 to 100), reason |
| `scene.js` | Terrain, contour lines, route and state logic |
| `props.js` | Camps, signposts, footpath, stones |
| `climber.js` | The mountaineer model and walking animation |
| `main.js` | Renderer, camera, sky, picking, labels |
| `ui.js` | Panels, saved progress, journal |

## Editing the list

Add or change a row in `data-books.js`. Rows are `[title, author, genre, difficulty, why]`. The mountain re-sorts by difficulty on load. Existing progress is keyed by title, so renaming a book resets its status.

To mark books as in progress by default, edit the `def` rule in `buildItems` in `scene.js`.
