import { appCheckSiteKey, firebaseConfig } from "./firebase-config.js";

const STORAGE_KEY = "anistory3d:web:stories:v1";
const FIREBASE_VERSION = "11.10.0";
const SAMPLE_IDEA =
  "A tiny astronaut discovers a glowing garden on a forgotten moon and must save it before sunrise.";
const MODEL_NAMES = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];
const transientFailure = /\b(429|503|504|unavailable|overloaded|high demand|resource[-_ ]exhausted|quota|rate limit|too many requests|deadline exceeded)\b/i;
const nonTransientFailure = /\b(400|401|403|app check|invalid argument|not found)\b/i;

const form = document.querySelector("#story-form");
const promptInput = document.querySelector("#story-prompt");
const genreInput = document.querySelector("#genre");
const artStyleInput = document.querySelector("#art-style");
const animationStyleInput = document.querySelector("#animation-style");
const generateButton = document.querySelector("#generate-button");
const scriptButton = document.querySelector("#script-button");
const notice = document.querySelector("#notice");
const storyList = document.querySelector("#story-list");
const storyCount = document.querySelector("#story-count");
const emptyPreview = document.querySelector("#empty-preview");
const storyPreview = document.querySelector("#story-preview");
const sceneDots = document.querySelector("#scene-dots");

let stories = [];
let selectedStoryId = null;
let currentSceneIndex = 0;
let playbackTimer = null;
let firebaseAiPromise = null;
let storageLoadError = null;

function showNotice(message, kind = "info") {
  notice.textContent = message;
  notice.dataset.kind = kind;
  notice.hidden = false;
}

function clearNotice() {
  notice.hidden = true;
  notice.textContent = "";
}

function readStories() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === null) return [];

  const value = JSON.parse(stored);
  const isScene = (scene) =>
    scene !== null &&
    typeof scene === "object" &&
    Number.isInteger(scene.sceneNumber) &&
    ["title", "narration", "visualDescription", "cameraMotion"].every(
      (key) => typeof scene[key] === "string",
    );
  const isStory = (story) =>
    story !== null &&
    typeof story === "object" &&
    !Array.isArray(story) &&
    ["id", "title", "genre", "artStyle", "animationStyle", "summary", "createdAt"].every(
      (key) => typeof story[key] === "string",
    ) &&
    Array.isArray(story.scenes) &&
    story.scenes.length > 0 &&
    story.scenes.every(isScene);

  if (!Array.isArray(value) || !value.every(isStory)) {
    throw new Error("Saved story data is invalid. Do not clear browser data if you need to recover it.");
  }
  return value;
}

function persistStories() {
  if (storageLoadError) {
    throw new Error("Saved browser data could not be loaded, so it was left unchanged.");
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
  renderLibrary();
}

function selectedStory() {
  return stories.find((story) => story.id === selectedStoryId) ?? null;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderLibrary() {
  storyCount.textContent = String(stories.length);
  storyList.replaceChildren();

  if (stories.length === 0) {
    storyList.append(makeElement("p", "library-empty", "Your saved storyboards will appear here."));
    renderPreview();
    return;
  }

  for (const story of stories) {
    const row = makeElement("div", `story-row${story.id === selectedStoryId ? " is-selected" : ""}`);
    const openButton = makeElement("button", "story-open");
    openButton.type = "button";
    openButton.setAttribute("aria-label", `Open ${story.title}`);
    openButton.append(
      makeElement("span", "story-row-title", story.title),
      makeElement("span", "story-row-meta", `${story.genre} · ${story.scenes.length} scenes`)
    );
    openButton.addEventListener("click", () => {
      stopPlayback();
      selectedStoryId = story.id;
      currentSceneIndex = 0;
      clearNotice();
      renderLibrary();
    });

    const deleteButton = makeElement("button", "delete-story", "×");
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${story.title}`);
    deleteButton.addEventListener("click", () => {
      const confirmed = window.confirm(`Delete “${story.title}” from this browser?`);
      if (!confirmed) return;
      const previousStories = stories;
      const previousSelectedStoryId = selectedStoryId;
      stories = stories.filter((item) => item.id !== story.id);
      if (selectedStoryId === story.id) {
        selectedStoryId = stories[0]?.id ?? null;
        currentSceneIndex = 0;
      }
      try {
        persistStories();
        clearNotice();
      } catch (error) {
        stories = previousStories;
        selectedStoryId = previousSelectedStoryId;
        renderLibrary();
        showNotice(`Could not update local storage: ${error.message}`, "error");
      }
    });

    row.append(openButton, deleteButton);
    storyList.append(row);
  }

  renderPreview();
}

function renderPreview() {
  const story = selectedStory();
  emptyPreview.hidden = Boolean(story);
  storyPreview.hidden = !story;
  if (!story) return;

  const scene = story.scenes[currentSceneIndex];
  if (!scene) {
    showNotice("This saved story has no scenes to preview.", "error");
    return;
  }

  document.querySelector("#preview-title").textContent = story.title;
  document.querySelector("#preview-summary").textContent = story.summary;
  document.querySelector("#preview-genre").textContent = story.genre;
  document.querySelector("#preview-art-style").textContent = story.artStyle;
  document.querySelector("#scene-counter").textContent =
    `${String(currentSceneIndex + 1).padStart(2, "0")} / ${String(story.scenes.length).padStart(2, "0")}`;
  document.querySelector("#scene-number").textContent = `SCENE ${String(scene.sceneNumber).padStart(2, "0")}`;
  document.querySelector("#scene-title").textContent = scene.title;
  document.querySelector("#scene-visual").textContent = scene.visualDescription;
  document.querySelector("#scene-camera").textContent = scene.cameraMotion;
  document.querySelector("#scene-narration").textContent = scene.narration;

  sceneDots.replaceChildren();
  story.scenes.forEach((item, index) => {
    const dot = makeElement("button", `scene-dot${index === currentSceneIndex ? " active" : ""}`);
    dot.type = "button";
    dot.setAttribute("aria-label", `Show scene ${index + 1}: ${item.title}`);
    dot.addEventListener("click", () => {
      currentSceneIndex = index;
      renderPreview();
    });
    sceneDots.append(dot);
  });
}

function saveStory(story) {
  const previousStories = stories;
  const previousSelectedStoryId = selectedStoryId;
  const previousSceneIndex = currentSceneIndex;
  stories = [story, ...stories.filter((item) => item.id !== story.id)];
  selectedStoryId = story.id;
  currentSceneIndex = 0;
  try {
    persistStories();
  } catch (error) {
    stories = previousStories;
    selectedStoryId = previousSelectedStoryId;
    currentSceneIndex = previousSceneIndex;
    throw error;
  }
}

function makeStoryId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function directStoryFromScript(rawScript) {
  const cleaned = rawScript.trim();
  if (!cleaned) throw new Error("Enter or paste a script first.");

  const paragraphs = cleaned
    .split(/\n\s*\n|\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks = paragraphs.length >= 2
    ? paragraphs
    : cleaned.split(/(?<=[.!?។])\s+/).map((part) => part.trim()).filter(Boolean);
  const motions = [
    animationStyleInput.value,
    "Slow Zoom In",
    "Parallax Pan",
    "3D Tilt Reveal",
    "Cinematic Drift",
  ];
  const scenes = chunks.slice(0, 12).map((text, index) => ({
    sceneNumber: index + 1,
    title: `Slide ${index + 1}`,
    narration: text,
    visualDescription: `${artStyleInput.value} — ${animationStyleInput.value}`,
    cameraMotion: motions[index % motions.length],
  }));
  const titleStart = chunks[0] ?? cleaned;

  return {
    id: makeStoryId(),
    title: titleStart.length > 42 ? `${titleStart.slice(0, 42)}...` : titleStart,
    genre: genreInput.value,
    artStyle: artStyleInput.value,
    animationStyle: animationStyleInput.value,
    summary: `Direct animated slides created from your script (${scenes.length} slides).`,
    scenes,
    createdAt: new Date().toISOString(),
  };
}

function isConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

async function getFirebaseAi() {
  if (!isConfigured()) {
    throw new Error("Firebase web app is not configured. Follow web-demo/README.md to connect AI generation.");
  }
  if (!appCheckSiteKey) {
    throw new Error("Firebase App Check is not configured. Add the web reCAPTCHA site key in firebase-config.js.");
  }

  firebaseAiPromise ??= (async () => {
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
    const [appSdk, aiSdk, appCheckSdk] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-ai.js`),
      import(`${base}/firebase-app-check.js`),
    ]);

    const app = appSdk.initializeApp(firebaseConfig);
    appCheckSdk.initializeAppCheck(app, {
      provider: new appCheckSdk.ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
    const ai = aiSdk.getAI(app, { backend: new aiSdk.GoogleAIBackend() });
    return { ai, aiSdk };
  })();

  try {
    return await firebaseAiPromise;
  } catch (error) {
    firebaseAiPromise = null;
    throw error;
  }
}

function responseSchema(SchemaType) {
  return {
    type: SchemaType.OBJECT,
    properties: {
      title: { type: SchemaType.STRING },
      genre: { type: SchemaType.STRING },
      artStyle: { type: SchemaType.STRING },
      animationStyle: { type: SchemaType.STRING },
      summary: { type: SchemaType.STRING },
      scenes: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            sceneNumber: { type: SchemaType.INTEGER },
            title: { type: SchemaType.STRING },
            narration: { type: SchemaType.STRING },
            visualDescription: { type: SchemaType.STRING },
            cameraMotion: { type: SchemaType.STRING },
          },
        },
      },
    },
  };
}

async function generateWithModel(ai, aiSdk, modelName, prompt) {
  const model = aiSdk.getGenerativeModel(ai, {
    model: modelName,
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: responseSchema(aiSdk.SchemaType),
      maxOutputTokens: 6144,
    },
  });
  const result = await model.generateContent(prompt);
  const raw = result.response.text();
  if (!raw) throw new Error("Firebase AI Logic returned an empty response.");
  const generated = JSON.parse(raw);
  if (!Array.isArray(generated.scenes) || generated.scenes.length === 0) {
    throw new Error("The generated story did not contain any scenes. Please try again.");
  }

  return {
    id: makeStoryId(),
    title: generated.title || "Untitled Story",
    genre: generated.genre || genreInput.value,
    artStyle: generated.artStyle || artStyleInput.value,
    animationStyle: generated.animationStyle || animationStyleInput.value,
    summary: generated.summary || "An AI-generated animated story.",
    scenes: generated.scenes.map((scene, index) => ({
      sceneNumber: Number(scene.sceneNumber) || index + 1,
      title: scene.title || `Scene ${index + 1}`,
      narration: scene.narration || "",
      visualDescription: scene.visualDescription || "",
      cameraMotion: scene.cameraMotion || "Zoom In",
    })),
    createdAt: new Date().toISOString(),
  };
}

async function generateStory(prompt) {
  const { ai, aiSdk } = await getFirebaseAi();
  const fullPrompt = `Create a cinematic animated story movie script based on this user idea or pasted script:
---
${prompt}
---

Genre: ${genreInput.value}
Visual Art Style: ${artStyleInput.value}
Animation Motion Style: ${animationStyleInput.value}

Write the title, summary, scene titles, visual descriptions, and narration in the same language as the user's input. Faithfully adapt any detailed script into 4 to 6 cinematic scenes while preserving its key plot and dialogue. Provide vivid visual descriptions, camera motion instructions, and engaging narration suitable for a storyboard.`;

  try {
    return await generateWithModel(ai, aiSdk, MODEL_NAMES[0], fullPrompt);
  } catch (error) {
    const errorDetails = `${error?.code ?? ""} ${error?.message ?? error}`;
    if (nonTransientFailure.test(errorDetails) || !transientFailure.test(errorDetails)) throw error;
    return generateWithModel(ai, aiSdk, MODEL_NAMES[1], fullPrompt);
  }
}

async function runGeneration(button, label, action) {
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${label}</span>`;
  clearNotice();
  try {
    const story = await action();
    saveStory(story);
    showNotice("Your storyboard was saved in this browser.", "success");
  } catch (error) {
    showNotice(error.message || "Could not create the storyboard.", "error");
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}

function stopPlayback() {
  if (playbackTimer !== null) {
    window.clearInterval(playbackTimer);
    playbackTimer = null;
  }
  document.querySelector("#play-scenes").textContent = "▶";
  document.querySelector("#play-scenes").setAttribute("aria-label", "Play scenes");
}

document.querySelector("#sample-button").addEventListener("click", () => {
  promptInput.value = SAMPLE_IDEA;
  promptInput.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runGeneration(generateButton, "Creating storyboard…", () => {
    if (!promptInput.value.trim()) throw new Error("Enter a story idea or script first.");
    return generateStory(promptInput.value.trim());
  });
});

scriptButton.addEventListener("click", () => {
  runGeneration(scriptButton, "Building slides…", () => directStoryFromScript(promptInput.value));
});

document.querySelector("#previous-scene").addEventListener("click", () => {
  const story = selectedStory();
  if (!story) return;
  currentSceneIndex = (currentSceneIndex - 1 + story.scenes.length) % story.scenes.length;
  renderPreview();
});

document.querySelector("#next-scene").addEventListener("click", () => {
  const story = selectedStory();
  if (!story) return;
  currentSceneIndex = (currentSceneIndex + 1) % story.scenes.length;
  renderPreview();
});

document.querySelector("#play-scenes").addEventListener("click", () => {
  if (playbackTimer !== null) {
    stopPlayback();
    return;
  }
  const story = selectedStory();
  if (!story || story.scenes.length < 2) return;
  document.querySelector("#play-scenes").textContent = "Ⅱ";
  document.querySelector("#play-scenes").setAttribute("aria-label", "Pause scenes");
  playbackTimer = window.setInterval(() => {
    const activeStory = selectedStory();
    if (!activeStory) {
      stopPlayback();
      return;
    }
    if (currentSceneIndex >= activeStory.scenes.length - 1) {
      stopPlayback();
      return;
    }
    currentSceneIndex += 1;
    renderPreview();
  }, 3500);
});

try {
  stories = readStories();
  selectedStoryId = stories[0]?.id ?? null;
  renderLibrary();
} catch (error) {
  storageLoadError = error;
  renderLibrary();
  showNotice(`Could not read saved stories from this browser: ${error.message}`, "error");
}
