package com.example.util

import android.content.Context
import android.speech.tts.TextToSpeech
import android.util.Log
import java.util.Locale

private const val TAG = "TtsSpeaker"

interface NarrationSpeaker {
    fun speak(text: String)
    fun stop()
    fun shutdown()
}

class AndroidTtsSpeaker(context: Context) : NarrationSpeaker, TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var isInitialized = false

    init {
        try {
            tts = TextToSpeech(context.applicationContext, this)
        } catch (e: Exception) {
            Log.e(TAG, "TextToSpeech could not be initialized on this device", e)
            tts = null
            isInitialized = false
        }
    }

    override fun onInit(status: Int) {
        try {
            if (status == TextToSpeech.SUCCESS) {
                val result = tts?.setLanguage(Locale.getDefault())
                if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                    val fallback = tts?.setLanguage(Locale.US)
                    isInitialized = fallback != TextToSpeech.LANG_MISSING_DATA &&
                        fallback != TextToSpeech.LANG_NOT_SUPPORTED
                } else {
                    isInitialized = true
                }
            } else {
                isInitialized = false
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error configuring TTS language", e)
            isInitialized = false
        }
    }

    override fun speak(text: String) {
        if (!isInitialized || text.isBlank()) return
        try {
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "scene_narration")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to speak narration", e)
        }
    }

    override fun stop() {
        try {
            tts?.stop()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to stop narration", e)
        }
    }

    override fun shutdown() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to shutdown TTS", e)
        }
    }
}
