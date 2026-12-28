# Ollie

[Play The Yard](https://josh72811.github.io/ollie/) in a landscape browser. Tap to start, tap to jump, and hold to repeat jumps. On desktop, use Space to jump, P to pause and O to pick a soundtrack.

## Local development

With Node.js and npm installed, run `npm start` and open [the local game](http://127.0.0.1:5193/). No package downloads are needed. Restart after edits to rebuild the standalone file.

- `npm test` checks jump timing, collisions and level completion.
- `npm run build` generates a self-contained `Ollie.html` for offline play.

## Publish

Commit changes to `main`, then run `npm run deploy`. This pushes committed changes to `origin/main`. Each new push runs the [Pages workflow](https://github.com/josh72811/ollie/actions/workflows/pages.yml), which tests the game and publishes the runtime files. To publish the same commit again, use **Run workflow**.

When adding assets, update both the Pages file list and the offline builder.
