package com.example.data

import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import com.example.model.SceneItem
import com.example.model.StoryMovie
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

private const val TAG = "StoryRepository"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable", "overloaded", "high demand", "resource exhausted", "resource_exhausted",
    "quota", "rate limit", "too many requests", "deadline exceeded"
)

class StoryRepository {

    private val storySchema = Schema.obj(
        properties = mapOf(
            "title" to Schema.string(description = "Catchy title of the story movie"),
            "genre" to Schema.string(description = "Story genre"),
            "artStyle" to Schema.string(description = "Art style description"),
            "animationStyle" to Schema.string(description = "Animation transition style"),
            "summary" to Schema.string(description = "Brief 2-sentence story summary"),
            "scenes" to Schema.array(
                items = Schema.obj(
                    properties = mapOf(
                        "sceneNumber" to Schema.integer(description = "Scene sequence number starting at 1"),
                        "title" to Schema.string(description = "Scene title"),
                        "narration" to Schema.string(description = "Spoken narration script for this scene"),
                        "visualDescription" to Schema.string(description = "Detailed 3D/2D animation visual description for the scene"),
                        "cameraMotion" to Schema.string(description = "Camera motion instruction like Zoom In, 3D Orbit, Parallax Pan")
                    )
                ),
                description = "List of 4 to 6 cinematic story scenes"
            )
        )
    )

    private fun storyConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = storySchema
        maxOutputTokens = 6144
        thinkingConfig = thinkingConfig {
            thinkingLevel = level
        }
    }

    private val primaryModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-hydrogen",
            generationConfig = storyConfig(ThinkingLevel.LOW)
        )
    }

    private val fallbackModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-3.5-flash-lite",
            generationConfig = storyConfig(ThinkingLevel.MINIMAL)
        )
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) return true
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primaryModel) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out; falling back to flash-lite", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) throw e
            Log.w(TAG, "Primary model hit transient error; falling back", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallbackModel) }
    }

    suspend fun generateStoryMovie(
        prompt: String,
        genre: String,
        artStyle: String,
        animationStyle: String,
        onStreaming: (String) -> Unit
    ): StoryMovie {
        val fullPrompt = """
            Create a cinematic animated story movie script based on the following user idea or pasted script:
            ---
            $prompt
            ---

            Genre: $genre
            Visual Art Style: $artStyle
            Animation Slide Style: $animationStyle

            Instructions:
            - Write the title, summary, scene titles, visual descriptions, and narration in the SAME language as the user's input (for example, if the input is in Khmer, respond in Khmer; if in English, respond in English).
            - If the user pasted a detailed script, faithfully adapt it into 4 to 6 cinematic animated scenes while preserving their key plot and dialogue.
            - Provide vivid visual descriptions, dynamic camera motion instructions, and engaging spoken narration scripts suitable for 2D/3D slide animations.
        """.trimIndent()

        val jsonString = runWithFallback { model ->
            val buffer = StringBuilder()
            model.generateContentStream(fullPrompt).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    buffer.append(delta)
                    onStreaming(buffer.toString())
                }
            }
            buffer.toString()
        }

        if (jsonString.isBlank()) {
            throw IllegalStateException("Model returned empty story JSON.")
        }

        val json = JSONObject(jsonString)
        val title = json.optString("title", "Untitled Story").ifBlank { "Untitled Story" }
        val jsonGenre = json.optString("genre", genre).ifBlank { genre }
        val jsonArt = json.optString("artStyle", artStyle).ifBlank { artStyle }
        val jsonAnim = json.optString("animationStyle", animationStyle).ifBlank { animationStyle }
        val summary = json.optString("summary", "An exciting AI-generated animated journey.")

        val scenesArray = json.optJSONArray("scenes")
        val scenes = mutableListOf<SceneItem>()
        if (scenesArray != null) {
            for (i in 0 until scenesArray.length()) {
                val sceneObj = scenesArray.optJSONObject(i) ?: continue
                scenes.add(
                    SceneItem(
                        sceneNumber = sceneObj.optInt("sceneNumber", i + 1),
                        title = sceneObj.optString("title", "Scene ${i + 1}").ifBlank { "Scene ${i + 1}" },
                        narration = sceneObj.optString("narration", ""),
                        visualDescription = sceneObj.optString("visualDescription", ""),
                        cameraMotion = sceneObj.optString("cameraMotion", "Zoom In").ifBlank { "Zoom In" }
                    )
                )
            }
        }
        if (scenes.isEmpty()) {
            throw IllegalStateException("No scenes were generated. Please try again.")
        }

        return StoryMovie(
            title = title,
            genre = jsonGenre,
            artStyle = jsonArt,
            animationStyle = jsonAnim,
            summary = summary,
            scenes = scenes
        )
    }
}
