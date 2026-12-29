# Ollie

[Play The Yard](https://josh72811.github.io/ollie/) in a landscape browser. Tap to start, tap to jump, and hold to repeat jumps. On desktop, use Space to jump, P to pause and O to pick a soundtrack. On touchscreens, pause to access sound and options.

For [slide controls](https://josh72811.github.io/ollie/?slide), tap to start, then rest a thumb on the screen. Slide up to jump and down to roll. Keep your thumb up to repeat jumps. You can keep the same contact through a whole run.

## Levels and creator

Tap **Levels + Creator** on the title or pause screen, or press L. Choose a course or ride Endless for a distance record. The landscape layout turns sideways when the screen is in portrait.

The map editor autosaves three lines in this browser. Drag a cone, wooden crate, platform, pit or beam onto the map. Drop a cone or crate on a beam to attach it. It moves with the beam. Widen the beam if the crate does not fit. Drop below a high beam to place a piece on the street. Drag a platform up to the top of the screen, or move a beam anywhere vertically. Land on it like a crate or leave enough clearance to roll underneath. Drag a piece to move it, or swipe empty space to pan. Select a beam, pit or platform and drag its end handles or use Narrow and Widen. Zoom from 30% to 400% with the zoom buttons. Select a piece first to center it. At high zoom, drag empty space or the top ruler to pan in either direction. The finish follows the last piece.

Cones snap to the surface below them. Move any red unsupported cones onto solid ground before selecting **Ride**. Free placement allows impossible layouts, so playtest your jumps. Pause and choose **Edit Line** to go back. Older lines are imported on first use, with former launch sections converted to regular gaps.

## Local development

With Node.js and npm installed, run `npm start` and open [the local game](http://127.0.0.1:5193/). No package downloads are needed. Restart after edits to rebuild the standalone file.

- `npm test` checks jump timing, collisions and level completion.
- `npm run build` generates a self-contained `Ollie.html` for offline play.

## Phone motion check

Open the [touch test](https://josh72811.github.io/ollie/?probe) and follow the prompts. Each phase lasts five seconds. Leave the phone untouched for the first and last phases. Tap repeatedly during the middle phase. The test deliberately registers no gameplay input handlers and plays no audio. Jumps in the final phase are automatic.

The report compares actual callback gaps against the first phase's median. A gap above 1.5 times that median counts as late. Browser callbacks and displayed frames can differ. Reload to repeat. Measurements stay on the device.

The [motion test](https://josh72811.github.io/ollie/?motion) enables normal controls and sound on a clear road. Pause to see the timing report. With Playwright and its WebKit browser installed, run `npm run build` then `node test-motion.cjs` to check both tests. Pass the live game URL as an argument to check the published version.

## Publish

Commit changes to `main`, then run `npm run deploy`. This pushes committed changes to `origin/main`. Each new push runs the [Pages workflow](https://github.com/josh72811/ollie/actions/workflows/pages.yml), which tests the game and publishes the runtime files. To publish the same commit again, use **Run workflow**.

When adding assets, update both the Pages file list and the offline builder.
