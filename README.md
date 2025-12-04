Asteroids Clone

A modern, canvas-based remake of the classic Asteroids arcade game, built with HTML5 and vanilla JavaScript. The project focuses on smooth physics, retro visuals, and a tight arcade feel.

🎮 Overview

This implementation reproduces the core Asteroids experience with added polish:

Inertia-based ship movement with rotation and thrust

Procedural turbo flame and particle effects

Irregular asteroids that fragment when shot (Large → Medium → Small → Destroyed)

Extra-life "friend" power-ups that appear occasionally

Fullscreen gameplay with responsive canvas

HUD with score, lives (icons), level, and controls

✨ Features

Ship: rotation, acceleration, shooting, and brief invulnerability after respawn

Asteroids: polygonal shapes, rotation, speed scaling (smaller = faster), and fragmentation logic

Bullets: limited lifetime and pooling-friendly behavior

Particles: explosion and thrust particle effects for visual feedback

Friends: single on-screen life power-up with collection animation

Pause (P), Mute (M placeholder), Restart (Enter), Fullscreen start (user gesture), Exit fullscreen (ESC)

High score saved in localStorage

🕹 Controls

Rotate left: ← or A

Rotate right: → or D

Thrust (accelerate): ↑ or W

Shoot: Space

Pause / Resume: P

Mute (if enabled): M

Start / Restart: Enter

Exit fullscreen: Esc

📁 Project Structure
asteroids-clone/
├── index.html        # game shell + canvas + overlay start
├── styles.css        # layout and overlay styles
├── game.js           # full game logic (entities, loop, input, rendering)
└── assets/           # sprites
    ├── ship_sidesA.png
    ├── meteor_detailedLarge.png
    ├── meteor_detailedSmall.png
    └── star_small.png
▶ How to run locally

Open the project folder in VS Code (or any editor).

Start a local HTTP server (recommended) — for example, using the Live Server extension in VS Code or npx http-server so browser security allows asset loading.

Open the served index.html in your browser.

Click Start (or press Enter) to begin (this allows entering fullscreen mode).

🎨 Assets

Sprites are used for ship, asteroids and the life power-up. Keep the assets/ folder next to index.html or change the paths in game.js.

⚙️ Notes for customization

Tweak constants at the top of game.js (speeds, spawn rates, particle counts) to tune difficulty and visual density.

Replace sprite files in assets/ to change the visual style — the code scales the images to match game objects.