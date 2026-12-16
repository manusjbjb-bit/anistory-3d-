package com.example.util

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.util.Log
import com.example.model.SceneItem
import com.example.model.StoryMovie

private const val TAG = "ClipboardHelper"
private const val MAX_CLIPBOARD_CHARS = 20_000

object ClipboardHelper {

    fun copyText(context: Context, label: String, text: String): Boolean {
        if (text.isEmpty()) return false
        return try {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                ?: return false
            val safeText = if (text.length > MAX_CLIPBOARD_CHARS) text.take(MAX_CLIPBOARD_CHARS) else text
            val clip = ClipData.newPlainText(label, safeText)
            clipboard.setPrimaryClip(clip)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to copy text to clipboard", e)
            false
        }
    }

    fun pasteText(context: Context): String? {
        return try {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                ?: return null
            if (!clipboard.hasPrimaryClip()) return null
            val clipData = clipboard.primaryClip ?: return null
            if (clipData.itemCount <= 0) return null
            val item = clipData.getItemAt(0) ?: return null

            // Prefer plain text directly to avoid SecurityException from unreadable content URIs
            val directText = item.text?.toString()
            val resolved = if (!directText.isNullOrEmpty()) {
                directText
            } else {
                try {
                    item.coerceToText(context)?.toString()
                } catch (e: SecurityException) {
                    Log.w(TAG, "No permission to coerce clipboard URI to text", e)
                    null
                }
            }
            resolved?.takeIf { it.isNotEmpty() }?.take(MAX_CLIPBOARD_CHARS)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to read text from clipboard", e)
            null
        }
    }

    fun shareText(context: Context, title: String, text: String): Boolean {
        return try {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, text)
                type = "text/plain"
            }
            val shareIntent = Intent.createChooser(sendIntent, title)
            context.startActivity(shareIntent)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to launch share sheet", e)
            false
        }
    }

    fun formatSceneScript(scene: SceneItem): String {
        return buildString {
            appendLine("Scene ${scene.sceneNumber}: ${scene.title}")
            appendLine("Camera Motion: ${scene.cameraMotion}")
            appendLine("Visual: ${scene.visualDescription}")
            append("Narration: \"${scene.narration}\"")
        }
    }

    fun formatFullMovieScript(movie: StoryMovie): String {
        return buildString {
            appendLine(movie.title)
            appendLine("Genre: ${movie.genre} | Style: ${movie.artStyle} | Motion: ${movie.animationStyle}")
            appendLine()
            appendLine("Summary: ${movie.summary}")
            appendLine()
            movie.scenes.forEachIndexed { index, scene ->
                appendLine(formatSceneScript(scene))
                if (index < movie.scenes.lastIndex) {
                    appendLine()
                }
            }
        }
    }
}
