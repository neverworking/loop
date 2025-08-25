# Escape the Loop — Browser Escape Room (MVP)

A responsive, no-signup, instant-play escape-room game for the browser. Built with **HTML + CSS + JavaScript** (no frameworks). Includes a **time-loop mechanic**, **3 levels**, **ad placeholders**, and a **Support** button you can point to Patreon/BuyMeACoffee later.

## Features
- 🎮 3 playable MVP levels (Office, Laboratory, Library)
- ⏳ Time loop per level (60s). On timeout, the room resets but your **inventory and notes persist**
- 🧠 Clickable objects, inventory, notes, code inputs (keypad modal), and hints
- 💻 Mobile-first, responsive layout (scales to all device sizes)
- 💰 **Ad placeholders** (top banner + modal + bottom) ready for AdSense or other providers
- ❤️ **Support** button in header (link to Patreon, etc.)
- 💾 Best time stored in **localStorage**
- ♿ Accessible: focus outlines, ARIA labels, and keyboard-friendly modals

## Files
- `index.html` — markup + ad slots + modals
- `styles.css` — responsive styles and simple vector-like objects
- `game.js` — game logic and levels
- `assets/` — (reserved for future images/audio; not required in MVP)

## How to Deploy
1. Drag-and-drop the 3 files to **Vercel**, **Netlify**, or **GitHub Pages**.
2. To add **Ads**, replace the placeholder inside `#ad-top`, `#ad-bottom`, and the modal ad slot with your provider script.
3. Update the **Support button** in `index.html`:
   ```html
   <a id="supportBtn" class="btn solid" href="https://patreon.com/YOUR_HANDLE" target="_blank">Support</a>
   ```

## Customization
- Change loop time in `game.js` → `state.loopTime` (default 60s).
- Modify puzzles inside `bindLevelHandlers` per level.
- Add assets like sound effects in `/assets` and play them on actions in `game.js`.

## Notes
- CDN fonts are used; everything else is self-contained.
- No personal data collected. Only localStorage for best time.
