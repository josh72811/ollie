# Ollie

[Play The Yard](https://josh72811.github.io/ollie/) in a landscape browser. Tap to start, tap to jump, and hold to repeat jumps. On desktop, use Space to jump, P to pause and O to pick a soundtrack.

## Levels and creator

Tap **Levels + Creator** on the title or pause screen, or press L. Choose a course or ride Endless for a distance record. The landscape layout turns sideways when the screen is in portrait.

The creator saves three lines in this browser. Select a tile to insert after it, or select Start to insert at the beginning. Spacing changes the distance to the next obstacle. Chain is an immediate rebound on flat ground. Downhill jumps have fixed spacing for the longer landing. Ride tests the current line, adding any descents needed to finish at street height.

Select **More +** in the creator for construction sections. Roll under the hanging beams and let the ramps launch you. Hold jump from the broken edge through all three numbered crates. In a Release section, lift your finger during the jump off crate 03, land, then tap again to clear the cone. Cables are scenery.

## Local development

With Node.js and npm installed, run `npm start` and open [the local game](http://127.0.0.1:5193/). No package downloads are needed. Restart after edits to rebuild the standalone file.

- `npm test` checks jump timing, collisions and level completion.
- `npm run build` generates a self-contained `Ollie.html` for offline play.

## Publish

Commit changes to `main`, then run `npm run deploy`. This pushes committed changes to `origin/main`. Each new push runs the [Pages workflow](https://github.com/josh72811/ollie/actions/workflows/pages.yml), which tests the game and publishes the runtime files. To publish the same commit again, use **Run workflow**.

When adding assets, update both the Pages file list and the offline builder.
