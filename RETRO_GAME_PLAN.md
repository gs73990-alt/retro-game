# Retro Handheld Browser Game Website Plan

## Summary
Build a polished browser-based retro gaming website where the main experience feels like playing inside a 3D handheld console. The site uses Three.js, TypeScript, Vite, DOM overlays for readable UI, and embedded playable mini-games rendered inside the console screen.

## Design
- 3D handheld console with a glowing screen, D-pad, A/B buttons, Start/Select, speaker grille, LEDs, cartridge slot, screen glass, and tactile button animation.
- Neon arcade visual direction: dark room, glowing screen, scanlines, phosphor green/cyan accents, magenta highlights, pixel-inspired typography, and plastic materials.
- Motion includes boot-up, selection scroll, button depression, screen flicker, game launch zoom, and low-amplitude idle drift.
- Full-screen 3D scene with the device as the playable object, not a marketing landing page.
- DOM HUD stays compact and edge-aligned so the device screen remains the star.

## UX
- App opens directly on the 3D handheld.
- Keyboard, mouse wheel, and 3D button clicks all flow through one input bus.
- Up/Down or W/S scroll the game list.
- Enter/Space/A/J launches or confirms.
- Escape/B/K/Start pauses or backs out depending on state.
- Mouse wheel scrolls the on-device game list.
- Reduced-motion and low-flash settings reduce flicker, idle motion, and heavy transitions.

## Game List
- Neon Snake
- Brick Pulse
- Star Blaster
- Turbo Lane
- Memory Chips

Each game implements:
- `mount(screenElement, inputBus)`
- `start()`
- `pause()`
- `resume()`
- `destroy()`
- `getState()`

## AI Skills Used
- web-game-foundations
- three-webgl-game
- game-ui-frontend
- game-playtest
- sprite-pipeline, optional for future sprite polish
- web-3d-asset-pipeline, optional for future GLB assets
- imagegen, optional for cartridge and cover art

## AI Agent Workstreams
- Architecture Agent: app structure, input bus, save/settings boundaries.
- 3D Device Agent: Three.js handheld, camera, materials, effects.
- UI/UX Agent: HUD, game list, settings, responsive layout.
- Mini-Game Agent: playable games and shared lifecycle.
- QA Playtest Agent: screenshots, input sync, performance checks.
- Asset Agent: future textures, sounds, cartridge art, and GLB pipeline.

## Test Plan
- Verify app boots into the 3D handheld scene on desktop and mobile widths.
- Verify keyboard, mouse click, and scroll all update the same selected-game state.
- Verify 3D buttons visually depress when triggered by keyboard and mouse.
- Verify each mini-game mounts inside the console screen, pauses, resumes, and exits cleanly.
- Verify reduced-motion mode lowers flicker and idle animation.
- Verify no text overlaps, no HUD blocks the screen, and all buttons remain readable.
- Verify the production build completes successfully.

