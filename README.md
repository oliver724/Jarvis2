# JARVIS Gesture Interface

A mobile-friendly, browser-based JARVIS-inspired assistant. It uses your camera and MediaPipe hand tracking directly in the browser. It is a static site and can be hosted on **GitHub Pages**.

## Features
- Live camera hand tracking using MediaPipe Tasks Vision
- Pinch detection, open-palm wake, fist pause, pointing cursor
- Three.js animated holographic reactor
- Chat interface with a local fallback assistant
- Optional OpenAI-compatible chat endpoint
- Browser text-to-speech and speech recognition (browser support varies)
- Responsive layout for phones, tablets and desktops
- PWA manifest and service worker

## Run locally
Because browsers require a secure context for camera access, use a local web server rather than opening `index.html` as a file.

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser and allow camera access.

## Deploy to GitHub Pages
1. Create a new GitHub repository, for example `jarvis-gesture`.
2. Upload all files from this folder to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then Save.
6. Wait for the deployment and open `https://YOUR-USERNAME.github.io/jarvis-gesture/`.

For a repository named `YOUR-USERNAME.github.io`, the site URL is `https://YOUR-USERNAME.github.io/`.

## Camera and browser notes
- Camera access requires HTTPS (GitHub Pages provides HTTPS) or localhost.
- The browser will ask permission before camera use.
- Camera frames are processed locally by MediaPipe in your browser; this app does not upload camera video.
- MediaPipe's runtime and model are loaded from public CDNs, so the first launch requires internet access.
- Chrome and Chromium browsers generally have the broadest speech recognition support. Safari speech recognition support may vary.
- On iPhone/iPad, open the deployed site in Safari and use Share → Add to Home Screen if you want an app-like shortcut.

## AI endpoint setup
Open Settings and provide:
- Endpoint: an OpenAI-compatible `/v1/chat/completions` URL
- Model: the provider's model name
- API key: the key for that provider

The key is kept in JavaScript memory for the current page session and is not written to local storage or a file. It will be cleared when the page is reloaded.

**Security warning:** this is a static frontend. A key entered here is visible to the browser runtime and network requests. Do not use a personal or production secret in a public website. For a public deployment, put the provider key in a private backend/proxy and have the browser call that backend. Provider CORS policies may also prevent direct browser requests.

## Gesture controls
- Open palm: wake/resume the interface
- Point with index finger: show a virtual cursor in the camera area
- Pinch thumb and index finger: click a visible button when the cursor is over it
- Closed fist: pause gesture controls

Gesture detection is experimental and depends on lighting, camera quality, and hand visibility.

## Customize
Edit `styles.css` for colors and layout, and `app.js` for gesture thresholds and assistant behavior.
