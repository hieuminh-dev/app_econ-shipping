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

The project SDK must be compatible with the Expo Go app installed on the phone. For this project, use Expo Go for the SDK version configured in `package.json`.

Expo Go can only run native modules included in its Expo SDK. If a screen later requires a custom native module, use a development build for that feature instead.

Shipper location uses `expo-location`, which is available in Expo Go. Allow location access when prompted; live location tracking only works while the app is open.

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

Shipper geocoding and route requests are sent through the authenticated backend; keep `HERE_API_KEY` on the server and never add it to the mobile app.

**Before pushing the frontend repository:** the existing `.env` file is tracked by Git. Untrack it while keeping the local file (`git rm --cached .env`), then commit the `.gitignore` change. Review the file locally and rotate any credentials it may contain. Do not commit `.env`; `.env.example` is safe to share.

## Native development builds

The existing `npm run android` and `npm run ios` commands use `expo run:*` to build and launch a native app; they are not the Expo Go workflow.
