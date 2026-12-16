const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_story_123";
const BOB_UID = "bob_story_456";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validStoryPayload(uid, timestamp = new Date(Date.now() - 2000)) {
  return {
    userId: uid,
    title: "Crystal Planet Adventure",
    genre: "Sci-Fi Universe",
    artStyle: "3D Pixar Cinematic",
    animationStyle: "3D Card Flip & Tilt",
    summary: "A young explorer discovers glowing crystal whales.",
    scenes: [
      {
        sceneNumber: 1,
        title: "Crash Landing",
        narration: "Her ship touched down on the glowing surface.",
        visualDescription: "3D crystal valley under twin moons",
        cameraMotion: "Slow Zoom In",
      },
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated user cannot read, list, or write stories", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("stories").get()
  );
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("stories")
      .doc("story_1")
      .set(validStoryPayload(ALICE_UID))
  );
});

test("Authenticated owner can create, list, get, partially update, and delete own story", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 10000);
  const storyRef = aliceDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("stories")
    .doc("story_1");

  // Create matching Kotlin repository payload (NO 'id' key)
  await assertSucceeds(storyRef.set(validStoryPayload(ALICE_UID, created)));

  // List matching Kotlin observeStories() query
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("stories")
      .orderBy("createdAt", "desc")
      .get()
  );

  // Get single story
  await assertSucceeds(storyRef.get());

  // Partial update of scenes matching Kotlin updateStoryScenes()
  await assertSucceeds(
    storyRef.update({
      scenes: [
        {
          sceneNumber: 1,
          title: "Updated Opening",
          narration: "Edited narration script.",
          visualDescription: "Brighter 3D crystals",
          cameraMotion: "3D Orbit",
        },
      ],
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Delete own story
  await assertSucceeds(storyRef.delete());
});

test("Rejects shadow fields, @DocumentId 'id' field, immutable mutations, and future timestamps", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const storiesCol = aliceDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("stories");

  // Extra 'id' key rejected
  await assertFails(
    storiesCol.doc("story_bad_id").set({
      ...validStoryPayload(ALICE_UID),
      id: "story_bad_id",
    })
  );

  // Ghost field rejected
  await assertFails(
    storiesCol.doc("story_ghost").set({
      ...validStoryPayload(ALICE_UID),
      isAdmin: true,
    })
  );

  // Future timestamp rejected
  const future = new Date(Date.now() + 60000);
  await assertFails(
    storiesCol.doc("story_future").set(validStoryPayload(ALICE_UID, future))
  );

  // Empty scenes array rejected
  await assertFails(
    storiesCol.doc("story_empty_scenes").set({
      ...validStoryPayload(ALICE_UID),
      scenes: [],
    })
  );

  // Immutable createdAt mutation rejected on update
  const created = new Date(Date.now() - 10000);
  await assertSucceeds(
    storiesCol.doc("story_immut").set(validStoryPayload(ALICE_UID, created))
  );
  await assertFails(
    storiesCol.doc("story_immut").update({
      createdAt: new Date(Date.now() - 500),
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Cross-user isolation: Bob cannot read, list, update, or delete Alice's stories", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context
      .firestore()
      .collection("users")
      .doc(ALICE_UID)
      .collection("stories")
      .doc("alice_story")
      .set(validStoryPayload(ALICE_UID));
  });

  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const aliceStoryRef = bobDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("stories")
    .doc("alice_story");

  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).collection("stories").get()
  );
  await assertFails(aliceStoryRef.get());
  await assertFails(
    aliceStoryRef.update({
      title: "Hijacked",
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(aliceStoryRef.delete());
});
