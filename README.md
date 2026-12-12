# SFLASH: Full Stack Ecommerce Mobile and Web Documentation

SFLASH is a full-stack delivery and ecommerce application. This folder contains the React Native/Expo frontend for customers, shippers and administrators, including a responsive web admin interface. The API runs from [AppMobile_server-main](../AppMobile_server-main/).

## Features

### Customer

- Register, login and update customer profiles.
- Browse products, manage the cart and create orders.
- Upload package photos and track order status.
- View shipper location and route ETA when data is available.
- Receive in-app and Expo push notifications.

### Shipper

- View assigned orders and update delivery status.
- Send foreground GPS locations and use suggested routes.
- Complete deliveries with photos and OTP verification.

### Admin

- Manage users, products and orders.
- View SLA risk, delivery-area hotspots and shipper performance.
- Use the admin Control Tower and read-only Copilot.
- Manage orders from the responsive web interface.

## Technology Stack

### Frontend

- React Native 0.88
- Expo SDK 58
- React 19
- React Navigation
- NativeWind/Tailwind CSS
- Axios
- AsyncStorage
- Expo Location, Notifications and Image Picker
- React Native Maps
- React Native Chart Kit

### Backend

- Node.js
- Express
- Firebase Realtime Database
- Firebase Admin SDK
- JWT
- Cloudinary
- Gemini API
- OpenStreetMap Nominatim and OSRM
- Socket.IO

## Requirements

- Windows 10/11 or a compatible operating system
- Node.js 22.13 or newer
- npm
- Android Studio and Android SDK for emulator testing
- Expo Go for a physical Android or iOS device
- A running backend from [AppMobile_server-main](../AppMobile_server-main/)

## Project Structure

```text
App_ghtk-main/                 # React Native and Expo frontend
  App.tsx                     # Mobile entry
  App.web.tsx                 # Web admin entry
  app.config.js               # Public Expo environment configuration
  package.json
  src/
    config/
    navigation/
    screens/
    services/

AppMobile_server-main/         # Node.js/Express backend
  server.js
  src/routes/
  src/controllers/
  src/services/
```

## Local Setup

### 1. Start the backend

Follow [the backend setup guide](../AppMobile_server-main/README.md).

```powershell
cd "E:\ĐNT\AppMobile_server-main"
Copy-Item .env.example .env
npm ci
npm start
```

Fill in `.env` before starting. Verify the backend:

```powershell
curl.exe http://localhost:3000/
```

Expected response:

```json
{"message":"Welcome to the server"}
```

### 2. Install and configure the frontend

```powershell
cd "E:\ĐNT\App_ghtk-main"
npm ci --legacy-peer-deps
Copy-Item .env.example .env
```

Set `.env` for a local backend:

```env
EXPO_PUBLIC_API_URL=http://<computer-ipv4>:3000
```

Find the IPv4 address:

```powershell
ipconfig
```

Do not include `/api` at the end. Use `localhost` only when both the Expo web app and backend run on the same computer.

For a physical phone, `localhost` and `127.0.0.1` refer to the phone, not the development computer. Use the computer's IPv4 address and allow Node.js through Windows Firewall.

For a deployed backend:

```env
EXPO_PUBLIC_API_URL=https://<service-name>.onrender.com
```

Never put Firebase service-account JSON, JWT secrets or Cloudinary API secrets in the frontend `.env`.

The API origin is read in `src/config/api.config.ts`. The frontend automatically appends `/api`.

## Run the Mobile App

Install Expo Go on the phone, then start Metro:

```powershell
cd "E:\ĐNT\App_ghtk-main"
npm run start:expo-go
```

Scan the QR code:

- Android: open Expo Go and scan the QR code.
- iOS: scan with the Camera app, then open the project in Expo Go.

Use the phone and computer on the same Wi-Fi:

```powershell
npm run start:expo-go:lan
```

Open Android directly:

```powershell
npm run start:expo-go:android
```

After changing `.env` or dependencies:

```powershell
npm run start:expo-go -- --clear
```

### Native development builds

```powershell
npm run android
npm run ios
```

These commands build and launch native apps instead of using Expo Go. `npm run ios` requires macOS or a compatible remote build workflow.

## Run the Web Admin

Start the responsive admin interface:

```powershell
cd "E:\ĐNT\App_ghtk-main"
npm run web
```

Open the URL printed by Expo, usually `http://localhost:8081`.

Sign in with an account whose role is `admin`. The web layout uses a desktop sidebar on wide screens and a bottom tab bar on narrow screens.

Press `Ctrl+C` in the terminal to stop Expo or the web server.

## Testing Instructions

### Backend check

```powershell
cd "E:\ĐNT\AppMobile_server-main"
npm test
npm start
curl.exe http://localhost:3000/
```

### Frontend check

```powershell
cd "E:\ĐNT\App_ghtk-main"
npm test
```

### Manual test flow

1. Start the backend.
2. Start the mobile app or web admin.
3. Confirm the app can reach `/api`.
4. Register a customer account and log in.
5. Add products to the cart and create an order.
6. Verify an admin account can view and update the order.
7. Verify the shipper account can see and update assigned orders.
8. Confirm package images and delivery proof appear as HTTPS Cloudinary URLs.

Expo Push notifications require notification permission and a valid development or production build.

## Deploy the Frontend

Set `EXPO_PUBLIC_API_URL` to the public HTTPS origin of the backend. A hosted backend URL must not include `/api`.

```powershell
cd "E:\ĐNT\App_ghtk-main"
npx eas-cli build --platform android
npx eas-cli build --platform ios
npx eas-cli build --platform web
```

Follow [the backend deployment guide](../AppMobile_server-main/README.md) before configuring the deployed frontend.

## Troubleshooting

- `Unable to connect`: verify the backend is running and use the computer IPv4 address for a physical phone.
- `404` API responses: remove `/api` from `EXPO_PUBLIC_API_URL`; the app appends `/api` itself.
- Environment changes are missing: restart Metro with `npm run start:expo-go -- --clear`.
- Expo Go cannot open the app: update Expo Go and confirm it is compatible with Expo SDK 58.
- Android loading screen: try tunnel or LAN mode, allow Node.js through the firewall and rescan the QR code.
- iOS physical device cannot connect: use tunnel mode or confirm both devices can reach the computer.
- Web navigation reload returns to login: this is normal if no valid admin session is stored in the browser.
- Firebase, Cloudinary or Gemini errors: inspect backend logs; never place secrets in this README or frontend `.env`.
