# AniStory 3D — GitHub and Firebase cloud setup

This guide covers the existing Android/Kotlin app. GitHub Actions builds Android artifacts; it does not deploy an APK to GitHub Pages or turn the app into a website. The app already calls Firebase Authentication, Cloud Firestore, Firebase AI Logic, and App Check directly, so no additional backend service is needed.

## Project configuration

- Firebase Project ID: `sincere-axon-516102-a2`
- Android application ID: `com.aistudio.animatestory.qkjxmn`
- Firestore database ID: `ai-studio-android-anistory-287b3740-9c1e-46df-aef3-42d9ce4f2576`
- Firebase client config: `app/google-services.json`

The package and project values in the Android configuration match the values above. `google-services.json` contains a Firebase client API key, not a service-account credential. Restrict that key in Google Cloud to the Android application and required APIs. Never commit a service-account JSON file, private Gemini API key, signing keystore, or signing password.

## Firebase Console setup

1. In Firebase Authentication, enable the Google sign-in provider.
2. Confirm the named Firestore database exists and publish this repository's `firestore.rules` to it. Do not replace the rules with public read/write permissions. The rules deny access by default and scope story reads and writes to the authenticated user's UID.
3. In App Check, register the Android app and verify the release reCAPTCHA provider/site key configured in `app/src/main/res/values/firebase_applet_config.xml`. Debug builds use the App Check debug provider; register their debug token only for testing. Enable enforcement only after verifying the registered providers and production app.
4. Enable Firebase AI Logic and check the exact model IDs in `app/src/main/java/com/example/data/StoryRepository.kt`—currently `gemini-4-hydrogen` and `gemini-3.5-flash-lite`—against the models enabled for this project. The app intentionally retains both IDs; do not change them without checking support and behavior.
5. Add the SHA fingerprints for the signing certificate used by each build to the Firebase Android app and Google sign-in configuration, as needed.

The repository includes Firestore rules tests in `firestore.test.js`; run them against the Firestore emulator after installing the Firebase test dependencies and emulator tooling.

## GitHub Actions and APK downloads

The workflow `.github/workflows/android-build.yml` runs for pushes and pull requests targeting `main`, and for manual runs from the **Actions** tab. It runs `./gradlew check`, builds a debug APK, and uploads the APK artifact. It builds and uploads signed release APK and AAB artifacts only for non-PR runs where all four signing secrets are present:

- `ANDROID_KEYSTORE_BASE64`: base64-encoded upload keystore
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Add these as repository or environment Actions secrets only after creating/locating the correct upload keystore. Keep the keystore and its passwords backed up securely outside GitHub. The workflow never prints the secret values.

For repeatable Google sign-in testing with debug APKs, configure the optional `ANDROID_DEBUG_KEYSTORE_BASE64` secret with a stable standard Android debug keystore (alias `androiddebugkey`, password `android`). The workflow prints the certificate SHA-1, which must be added to the Android app in Firebase Console. Pull-request builds do not receive this secret and use a temporary debug key.

To get a debug APK, open **Actions → AniStory 3D Android Build**, select a successful run, and download `AniStory3D-debug-apk`. If release secrets are configured, download `AniStory3D-release` for the signed APK and AAB.

## Getting source and cloud configuration into GitHub

Extract `AniStory3D_Cloud_Ready.zip` into the repository root, preserving its directory structure, then review and commit the extracted source, Firebase rules/configuration, and workflow. Do not commit generated `.env` files, signing material, service-account credentials, or build outputs. Push the changes to `main` to run the workflow.

## Deployment boundary

Authentication, Firestore, Firebase AI Logic, and App Check are cloud services. The Android app connects to them over the network when installed and used on a device. No Cloud Functions or Cloud Run service is required by the existing client integration. Firebase rules must be published and the relevant Console providers enabled separately; a successful APK build alone does not deploy or verify those cloud settings.
