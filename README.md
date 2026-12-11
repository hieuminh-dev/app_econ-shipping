# SFlash mobile app

## Run with Expo Go

Use Node.js 22.13 or newer with this Expo SDK. Install the project's dependencies, then start Metro:

```powershell
npm ci --legacy-peer-deps
npm run start:expo-go
```

The default Expo Go command uses an Expo tunnel, so a phone on 4G or a different network can reach Metro. Scan the newly generated QR code:

- **Android:** scan it from Expo Go, or run `npm run start:expo-go:android` to open an Android emulator.
- **iPhone/iPad:** scan it with the Camera app or Expo Go, then choose **Open in Expo Go**. The iOS script also starts Metro; it works on Windows with a physical iPhone. The iOS Simulator requires macOS.
- If the phone and computer are on the same Wi-Fi, `npm run start:expo-go:lan` uses the faster local-network connection.
- If Expo Go still shows an error, open **View error log** and check the first red error; do not keep reloading the same QR code.
- If iOS connects but Android stays on the loading screen, update Expo Go from Google Play, stop Metro, then run `npm run start:expo-go -- --clear` and scan the new tunnel QR code. Avoid the LAN script when the phone cannot reach the computer's local IP; allow Node.js through the computer's firewall if prompted.
- Start Metro with the project script (`npm run start:expo-go`) so it uses this project's Expo CLI and SDK; do not use a separately installed global `expo` command. After changing dependencies, restart Metro with `--clear`.

## Admin web

Run `npm run web` to open the responsive admin interface in a browser. Sign in with an admin account; the navigation switches to a desktop sidebar on wide screens and stays as a bottom tab bar on phones and narrow windows. Admin users, orders, and reports use web-optimized responsive layouts while sharing the same API and visual system as the mobile app.

The web admin reports page includes an explainable 48-hour SLA risk monitor, delivery-area hotspots, route ETA when fresh shipper GPS is available, and a read-only Copilot. Questions about risks, busy areas, and shipper performance are answered from verified order metrics with evidence; Gemini only summarizes aggregate metrics for general questions and receives no order IDs, addresses, names, or shipper IDs. SLA deadlines are operational rules, not ML probabilities or route ETAs. Copilot never executes actions—an admin must review and confirm changes in order management.

Expo Push notifications require notification permission and a valid EAS project ID. Use a development or production build to verify real push delivery; the admin web interface uses in-app notices for new orders.

The project SDK must be compatible with the Expo Go app installed on the phone. For this project, use Expo Go for the SDK version configured in `package.json`.

Expo Go can only run native modules included in its Expo SDK. If a screen later requires a custom native module, use a development build for that feature instead.

Shipper location uses `expo-location`, which is available in Expo Go. Allow location access when prompted. While the shipper dashboard is open, it syncs foreground GPS updates about every 30 seconds; customer order details refresh status/location about every 15 seconds and automatically refresh the route ETA at most once per minute (customers can also refresh it manually). This is foreground, near-real-time tracking, not background tracking.

## Connect to the deployed backend

1. Deploy `AppMobile_server-main` to Render by following its [backend deployment guide](../AppMobile_server-main/README.md). Copy the service's public HTTPS URL, for example `https://your-service.onrender.com`.
2. In this app's local `.env`, set the URL **without** `/api`:

   ```env
   EXPO_PUBLIC_API_URL=https://your-service.onrender.com
   ```

   Or copy `.env.example` to `.env` and replace the example host. This URL is public app configuration; never put Firebase, JWT, or Cloudinary secrets in the Expo app.
3. Start Expo again so it bundles the new value:

   ```powershell
   nvm use 22.16.0
   & "$env:NVM_HOME\v22.16.0\npm.cmd" run start:expo-go -- --clear
   ```

   Use the new QR code in Expo Go. On a physical phone, use the public HTTPS Render URL, not `localhost`.
4. Verify the backend URL in a browser or PowerShell:

   ```powershell
   curl.exe https://your-service.onrender.com/
   ```

   A working server returns `{"message":"Welcome to the server"}`. The app builds API routes under `/api` itself; the frontend also uses this host for legacy backend image URLs.

The API host is read centrally from `EXPO_PUBLIC_API_URL` in `src/config/api.config.ts`. If this variable is omitted, the app keeps using the existing `ghtk-backend.onrender.com` service.
For compatibility with an existing local `.env`, the app config also accepts the legacy `API_URL_API` variable and embeds that public API origin in Expo's runtime configuration.

Shipper geocoding and route requests are sent through the authenticated backend using the public OpenStreetMap Nominatim and OSRM services; no map API key or payment card is required. Public endpoints have rate limits and no uptime guarantee, so they are intended for low-volume testing. The app displays OpenStreetMap attribution on maps that show these routes.

**Before pushing the frontend repository:** the existing `.env` file is tracked by Git. Untrack it while keeping the local file (`git rm --cached .env`), then commit the `.gitignore` change. Review the file locally and rotate any credentials it may contain. Do not commit `.env`; `.env.example` is safe to share.

## Native development builds

The existing `npm run android` and `npm run ios` commands use `expo run:*` to build and launch a native app; they are not the Expo Go workflow.
