# AniStory 3D Web Demo

This static site is a separate browser demo. It does not replace or change the Android app. Story generation uses Firebase AI Logic; storyboards are saved only in the current browser's `localStorage`. The web demo does not use Firebase Authentication or Cloud Firestore.

## Connect Firebase AI Logic

1. In Firebase Console, open project `sincere-axon-516102-a2` and add a **Web app**.
2. Copy its Firebase web configuration into `firebase-config.js`. This browser configuration is public, not a secret. Restrict its API key to the deployed GitHub Pages domain and the required Firebase APIs.
3. In Firebase App Check, register the web app with reCAPTCHA v3. Put its site key in `appCheckSiteKey` in `firebase-config.js` and configure the GitHub Pages origin as an allowed domain.
4. Confirm Firebase AI Logic is enabled for the project. The demo uses the same model IDs as Android (`gemini-4-hydrogen`, then `gemini-3.5-flash-lite` for transient failures); model availability must be confirmed in Firebase Console.
5. Commit the completed `firebase-config.js` change and deploy again. Do not put service-account credentials or private API keys in the site.

Until the web app and App Check are configured, script-to-slide conversion and local saving work, while AI generation shows a setup message.

## Deploy with GitHub Pages

The workflow `.github/workflows/deploy-web-demo.yml` publishes the `web-demo/` directory on pushes to `main` and on manual runs. In repository **Settings → Pages**, select **GitHub Actions** as the build and deployment source if it is not already selected. The repository must be eligible for GitHub Pages; private-repository Pages availability depends on the account plan.

To try the site locally, serve this directory over HTTP (ES modules and browser storage do not work reliably from `file://`):

```sh
python3 -m http.server 8000 --directory web-demo
```

Open `http://localhost:8000`. Configure a Firebase web app and App Check site key before testing AI generation.

## Browser-only storage

Saved stories stay in this browser and origin. They are not synced between devices, shared between browsers, or backed up to Firestore. Clearing the browser's site data deletes them. AI prompts are sent to Firebase AI Logic when **Generate with AI** is used.
