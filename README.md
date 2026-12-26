# Desi Delivery: 3D City Courier Simulator

A single-player 3D delivery game. Drive an Indian city on a bike or van. Take orders,
check UPI payments for scams, return change via DesiPay, and end each shift with a
profit and loss slip.

Built with Three.js + Vite. Wrapped for Android with Capacitor. The APK is built in the
cloud by GitHub Actions, so you do not need a PC or Termux.

## Play in a browser

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build the APK with GitHub

1. Push this repository to GitHub. The default branch must be `main`.
2. Open the **Actions** tab and pick **Build Android APK**.
3. Press **Run workflow** (or push a commit).
4. When the run is green, open the run and download the
   `desi-delivery-debug-apk` artifact. Install `app-debug.apk` on the phone.

The workflow does these steps: install Node 20 and Java 17, install Android SDK,
`npm install`, `npm run build`, `npx cap add android`, `npx cap sync`, and
`./gradlew assembleDebug`.

## What is in the world

- Textured asphalt, paver footpaths, lane paint and zebra crossings.
- Multi-floor buildings with lit windows at night, shop shutters, signboards and awnings.
- Hoardings, street lamps with warm light pools, trees, barricades.
- Traffic: hatchbacks, SUVs, autos and scooters, some on the wrong side.
- Day and night cycle with sun, stars and fog. Headlight turns on for night shifts.
- Two cameras: chase view and handlebar POV with mirrors and a live navigation phone.
- On low frame rate the game drops shadows and render scale on its own.

You can preview a fixed time of day with `?hour=20.5` in the URL.

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Accelerate | GAS | W / Up |
| Brake | BRAKE | S / Down |
| Steer | ◀ ▶ | A D / Left Right |
| Boost | N2O | Space |
| Phone | 📱 button | P |
| Camera view | 👁 button | C |
| Horn | 📢 | H |
| Headlight | 💡 | L |

## Core loop

1. Start Shift. A new offer appears in the Courier App.
2. Accept the order, then ride to the pickup point (green ring).
3. Ride to the drop point (amber ring).
4. Open the Courier App at the door:
   - UPI orders: compare the customer screenshot with a fresh bank server check.
     A fake screenshot can be held (fraud bonus and blacklist entry) or delivered
     (money leaves your bank balance).
   - COD orders: return change through DesiPay UPI before you confirm.
5. Confirm with the 4-digit OTP. Money lands in your bank.
6. End the shift and read the profit and loss slip.

## Project layout

```
src/
  main.js            game loop and game rules
  styles.css         UI theme
  core/state.js      save data, money, ledger
  core/orders.js     order generator
  core/audio.js      soundbox voice and beeps
  world/city.js      city, roads, buildings, day and night
  world/vehicle.js   bike and van
  world/traffic.js   city traffic
  ui/hud.js          HUD, minimap, toasts
  ui/phone.js        Delivery OS phone with all apps
  ui/controls.js     keyboard and touch input
.github/workflows/build-apk.yml
capacitor.config.json
```

## Notes

- Progress is saved in `localStorage` on the phone.
- No leaderboard, no account, no server. Everything is local.
