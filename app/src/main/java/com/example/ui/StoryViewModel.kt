package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.StoryLibraryRepository
import com.example.data.StoryRepository
import com.example.model.AnimationStyle
import com.example.model.ArtStyle
import com.example.model.SceneItem
import com.example.model.StoriesLibraryState
import com.example.model.StoryGenre
import com.example.model.StoryMovie
import com.example.model.StoryUiState
import com.example.util.NarrationSpeaker
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

private const val TAG = "StoryViewModel"
private const val STOP_TIMEOUT_MILLIS = 5000L

class StoryViewModel(
    private val firestoreRepository: StoryLibraryRepository,
    private val currentUserId: String,
    private val ttsSpeaker: NarrationSpeaker? = null,
    private val aiRepository: StoryRepository = StoryRepository()
) : ViewModel() {

    private val _scriptInput = MutableStateFlow("")
    val scriptInput: StateFlow<String> = _scriptInput.asStateFlow()

    private val _uiState = MutableStateFlow<StoryUiState>(StoryUiState.Idle)
    val uiState: StateFlow<StoryUiState> = _uiState.asStateFlow()

    private val _currentStory = MutableStateFlow<StoryMovie?>(null)
    val currentStory: StateFlow<StoryMovie?> = _currentStory.asStateFlow()

    private val _syncMessage = MutableStateFlow<String?>(null)
    val syncMessage: StateFlow<String?> = _syncMessage.asStateFlow()

    // Two-tier Flow error handling: unwrap CancellationException cause down to FirebaseFirestoreException
    val savedStoriesState: StateFlow<StoriesLibraryState> = firestoreRepository
        .observeStories(currentUserId)
        .map<List<StoryMovie>, StoriesLibraryState> { StoriesLibraryState.Success(it) }
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val rootError = firestoreError ?: error
            Log.w(TAG, "Error observing stories library", rootError)
            emit(StoriesLibraryState.Error(rootError.localizedMessage ?: "Failed to sync stories"))
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = StoriesLibraryState.Loading
        )

    fun updateScriptInput(newText: String) {
        _scriptInput.value = newText
    }

    fun clearScriptInput() {
        _scriptInput.value = ""
    }

    fun consumeSyncMessage() {
        _syncMessage.value = null
    }

    fun speakNarration(text: String) {
        ttsSpeaker?.speak(text)
    }

    fun stopNarration() {
        ttsSpeaker?.stop()
    }

    fun generateStory(
        prompt: String,
        genre: StoryGenre,
        artStyle: ArtStyle,
        animationStyle: AnimationStyle
    ) {
        if (prompt.isBlank()) {
            _uiState.value = StoryUiState.Error("Please enter or paste a story idea or script.")
            return
        }

        viewModelScope.launch {
            _uiState.value = StoryUiState.Loading
            try {
                val generatedMovie = aiRepository.generateStoryMovie(
                    prompt = prompt,
                    genre = genre.displayName,
                    artStyle = artStyle.displayName,
                    animationStyle = animationStyle.displayName,
                    onStreaming = { partial ->
                        _uiState.value = StoryUiState.Streaming(partial)
                    }
                )
                val saveResult = firestoreRepository.saveStory(generatedMovie)
                val finalMovie = saveResult.getOrElse { error ->
                    _syncMessage.value = "Created locally; cloud save failed: ${error.localizedMessage ?: "Error"}"
                    generatedMovie.copy(userId = currentUserId)
                }
                _currentStory.value = finalMovie
                _uiState.value = StoryUiState.Success(finalMovie)
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Story generation timed out", e)
                _uiState.value = StoryUiState.Error("Generation timed out. Please try again.")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Failed to generate story movie", e)
                val rawMessage = e.localizedMessage ?: "Failed to generate story movie."
                val isBillingError = rawMessage.contains("billing", ignoreCase = true) ||
                    rawMessage.contains("free tier", ignoreCase = true)
                _uiState.value = StoryUiState.Error(
                    message = rawMessage,
                    billingUrl = if (isBillingError) "https://aistudio.google.com/billing" else null
                )
            }
        }
    }

    /**
     * Converts the user's own pasted/typed script directly into slide scenes (non-AI mode)
     * and persists the storyboard to Cloud Firestore.
     */
    fun buildDirectMovieFromScript(
        rawScript: String,
        genre: StoryGenre,
        artStyle: ArtStyle,
        animationStyle: AnimationStyle
    ): Boolean {
        val cleaned = rawScript.trim()
        if (cleaned.isBlank()) {
            _uiState.value = StoryUiState.Error("Please type or paste your script first.")
            return false
        }

        val paragraphs = cleaned
            .split(Regex("\\n\\s*\\n|\\n"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }

        val chunks = if (paragraphs.size >= 2) {
            paragraphs
        } else {
            cleaned
                .split(Regex("(?<=[.!?។])\\s+"))
                .map { it.trim() }
                .filter { it.isNotEmpty() }
                .ifEmpty { listOf(cleaned) }
        }

        val cameraMotions = listOf(
            animationStyle.displayName,
            "Slow Zoom In",
            "Parallax Pan",
            "3D Tilt Reveal",
            "Cinematic Drift"
        )

        val scenes = chunks.take(12).mapIndexed { idx, line ->
            SceneItem(
                sceneNumber = idx + 1,
                title = "Slide ${idx + 1}",
                narration = line,
                visualDescription = "${artStyle.displayName} — ${animationStyle.displayName}",
                cameraMotion = cameraMotions[idx % cameraMotions.size]
            )
        }

        val movieTitle = chunks.first().take(42).let { first ->
            if (chunks.first().length > 42) "$first..." else first
        }

        val draftMovie = StoryMovie(
            userId = currentUserId,
            title = movieTitle,
            genre = genre.displayName,
            artStyle = artStyle.displayName,
            animationStyle = animationStyle.displayName,
            summary = "Direct animated slides created from your script (${scenes.size} slides).",
            scenes = scenes
        )

        _currentStory.value = draftMovie
        _uiState.value = StoryUiState.Success(draftMovie)

        viewModelScope.launch {
            val result = firestoreRepository.saveStory(draftMovie)
            result.onSuccess { savedMovie ->
                if (_currentStory.value === draftMovie) {
                    _currentStory.value = savedMovie
                }
                _syncMessage.value = "Storyboard saved to Firebase Cloud"
            }.onFailure { error ->
                _syncMessage.value = "Cloud save failed: ${error.localizedMessage ?: "Error"}"
            }
        }
        return true
    }

    fun selectStory(movie: StoryMovie) {
        _currentStory.value = movie
        _uiState.value = StoryUiState.Success(movie)
    }

    fun updateScene(
        sceneIndex: Int,
        title: String,
        cameraMotion: String,
        visualDescription: String,
        narration: String
    ) {
        val story = _currentStory.value ?: return
        if (sceneIndex !in story.scenes.indices) return

        val updatedScenes = story.scenes.toMutableList()
        val oldScene = updatedScenes[sceneIndex]
        updatedScenes[sceneIndex] = oldScene.copy(
            title = title.ifBlank { oldScene.title },
            cameraMotion = cameraMotion.ifBlank { oldScene.cameraMotion },
            visualDescription = visualDescription,
            narration = narration
        )
        val updatedStory = story.copy(scenes = updatedScenes)
        _currentStory.value = updatedStory
        if (_uiState.value is StoryUiState.Success) {
            _uiState.value = StoryUiState.Success(updatedStory)
        }

        if (story.id.isNotBlank()) {
            viewModelScope.launch {
                val result = firestoreRepository.updateStoryScenes(story.id, updatedScenes)
                result.onFailure { error ->
                    _syncMessage.value = "Failed to sync scene edit: ${error.localizedMessage ?: "Error"}"
                }
            }
        }
    }

    fun deleteStory(storyId: String) {
        if (storyId.isBlank()) return
        viewModelScope.launch {
            val result = firestoreRepository.deleteStory(storyId)
            result.onSuccess {
                if (_currentStory.value?.id == storyId) {
                    _currentStory.value = null
                    _uiState.value = StoryUiState.Idle
                }
                _syncMessage.value = "Story deleted from cloud"
            }.onFailure { error ->
                _syncMessage.value = "Failed to delete story: ${error.localizedMessage ?: "Error"}"
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        ttsSpeaker?.shutdown()
    }
}
