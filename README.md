# AniStory 3D

AniStory 3D is an Android/Kotlin app for generating animated stories and storyboards, with Google sign-in, Firebase AI Logic, and per-user Cloud Firestore storage. It remains an Android application; GitHub Actions builds APK/AAB artifacts and does not deploy the app as a website.

An optional, separate browser demo is in [`web-demo/`](web-demo/README.md). It uses Firebase AI Logic for generation and browser `localStorage` for saved stories; it does not replace the Android app or use Firestore for web story storage. GitHub Pages deployment is handled by `.github/workflows/deploy-web-demo.yml`.

## Firebase project

- Project: `sincere-axon-516102-a2`
- Android application ID: `com.aistudio.animatestory.qkjxmn`
- Firestore database: `ai-studio-android-anistory-287b3740-9c1e-46df-aef3-42d9ce4f2576`

The Android client configuration is in `app/google-services.json`; it is Firebase client configuration, not a service-account credential. Do not put Gemini private keys, Firebase service-account JSON, signing passwords, or keystores in the repository. The app uses Firebase AI Logic and does not read `GEMINI_API_KEY` from `.env`.

## Build locally

Open this directory in Android Studio or use JDK 21 with the Android SDK:

```sh
keytool -genkeypair -v \
  -keystore debug.keystore \
  -storepass android \
  -alias androiddebugkey \
  -keypass android \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Android Debug,O=Android,C=US"
./gradlew check :app:testDebugUnitTest :app:lintDebug
./gradlew :app:assembleDebug
```

The local debug keystore is ignored by Git and is only for local debug builds.

## GitHub Actions artifacts

The workflow runs on pushes and pull requests targeting `main`, and on manual execution from **Actions → AniStory 3D Android Build → Run workflow**. It runs Gradle checks, builds a debug APK, and uploads it as `AniStory3D-debug-apk`.

Signed release APK and AAB artifacts are built only when all four repository or environment secrets are configured:

- `ANDROID_KEYSTORE_BASE64` — base64-encoded upload keystore
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

The signing keystore and passwords must remain outside source control. Add the release signing certificate's SHA fingerprints to the Android app's Firebase/Google authentication configuration as needed.

For consistent Google sign-in in debug APKs, optionally add `ANDROID_DEBUG_KEYSTORE_BASE64` containing a stable standard Android debug keystore (alias `androiddebugkey`, password `android`). The workflow prints its SHA-1 fingerprint; add that fingerprint to the Android app in Firebase Console. Without this secret, CI generates a temporary key, so each debug APK has a different signing fingerprint and Google sign-in may fail until that exact fingerprint is registered.

## Firebase setup

Enable Google as a Firebase Authentication provider, confirm the configured Firestore database exists, and publish `firestore.rules` to that database. The rules deny access by default and permit a signed-in user to access only stories under their own UID.

The app's App Check debug and release providers require corresponding Firebase Console registration. Verify Firebase AI Logic is enabled and that both model IDs in `app/src/main/java/com/example/data/StoryRepository.kt` are currently supported and enabled for this project before relying on cloud generation. Do not substitute model IDs without validating behavior.

See [`CLOUD_DEPLOY_GUIDE_KM.md`](CLOUD_DEPLOY_GUIDE_KM.md) for the cloud setup checklist.
