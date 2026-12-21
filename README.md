# Bublizi

A React Native chat app with real-time messaging, voice and video calls, and an AI assistant.

> **Status:** in development. CI checks types, dependencies and voice-upload validation, and builds the Android JavaScript bundle. Calls and messaging have not been load tested.

## Features

- **Messaging:** typing indicators, read receipts, reactions, pinned messages, editing and deleting
- **Media:** images, documents and voice notes stored on Cloudinary
- **Calls:** one-to-one voice and video over WebRTC, with call history
- **Stories:** post, view and delete
- **AI assistant:** mention `@ai` in a chat to get a reply from Gemini
- **Contacts:** finds people you know from your phone contacts

## How it works

| Part | Built with |
| --- | --- |
| Mobile app | React Native, Expo, Expo Router, Zustand |
| API | Node.js, Express 5, TypeScript |
| Real time | Socket.IO with a Redis adapter, so several servers can share events |
| Data | MongoDB with Mongoose |
| Background jobs | BullMQ with retries and a dead-letter queue |
| Sign-in | Clerk and Firebase phone verification |

- **No duplicate messages:** each message carries a temporary ID, and Redis rejects the same ID for five minutes. A second attempt with the same ID is acknowledged but not saved twice.
- **Private rooms:** the server checks that a user belongs to a conversation or call before letting them send to it.
- **AI outages:** a circuit breaker and a 15-second timeout keep a slow Gemini response from blocking chat.

## Run it locally

You need Node.js 24.12 or newer, MongoDB, Redis (Upstash works), and accounts for Clerk, Stream, Firebase and Cloudinary. AI replies also need a Gemini API key.

1. Start the API:

   ```bash
   git clone https://github.com/suvankar11223/Bublizi.git
   cd Bublizi/backend
   npm install
   cp .env.example .env      # add your keys
   npm run dev
   ```

2. Set `PRODUCTION_URL` and `SERVER_IP` in `frontend/utils/network.ts` to your API's address.

3. Start the app. It uses native modules, so it needs a development build instead of Expo Go:

   ```bash
   cd Bublizi/frontend
   npm install
   cp .env.example .env
   npm run android           # or: npm run ios
   ```

## Checks

- `npm test` in `backend` runs the module, voice-upload, access and request-sanitizing checks.
- `npx tsc --noEmit` checks types in either folder.
- `GET /health`, `/ready`, `/live` and `/stats` report on a running API.

## Deploying

In production the API won't start without Redis, `MONGO_URI`, `PORT`, `STREAM_API_KEY`, `STREAM_API_SECRET`, `JWT_SECRET` and `JWT_REFRESH_SECRET` (32 characters or more each), `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` and an HTTPS `CORS_ORIGIN`. Monitoring pages are open only to users listed in `ADMIN_USER_IDS`.

## Security

See [SECURITY.md](SECURITY.md). Real keys belong in your host's settings, never in this repository.

Built by [Suvankar Nayak](https://github.com/suvankar11223).
