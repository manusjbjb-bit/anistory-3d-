package com.example.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

enum class StoryGenre(val displayName: String, val promptHint: String) {
    FANTASY("Fantasy Magic", "A magical world with sorcery, mythical beasts, and floating castles."),
    SCI_FI("Sci-Fi Universe", "A futuristic space adventure with starships, AI companions, and alien worlds."),
    CYBERPUNK("Cyberpunk Neon", "A dystopian neon-lit megacity with hackers, cybernetic heroes, and rogue AI."),
    ADVENTURE("Epic Adventure", "A perilous quest through ancient ruins, dense jungles, and hidden treasures."),
    FAIRY_TALE("Fairy Tale", "A whimsical, heartwarming story with talking animals and enchanted forests."),
    MYSTERY("Mystery & Thriller", "A suspenseful detective story with secret clues and unexpected twists.")
}

enum class ArtStyle(val displayName: String) {
    PIXAR_3D("3D Pixar Cinematic"),
    ANIME_2D("2D Anime Masterpiece"),
    CYBERPUNK_NEON("Cyberpunk Neon Glow"),
    WATERCOLOR("Watercolor Storybook"),
    PIXEL_ART("Retro Pixel Art"),
    REALISTIC_3D("Photorealistic 3D Render")
}

enum class AnimationStyle(val displayName: String) {
    FLIP_3D("3D Card Flip & Tilt"),
    ZOOM_PAN("Cinematic Zoom & Pan"),
    PARALLAX("Parallax Slide & Shift"),
    BOUNCE_FADE("Fade & Smooth Bounce"),
    ORBIT_3D("3D Orbit Rotation")
}

@Keep
@IgnoreExtraProperties
data class SceneItem(
    val sceneNumber: Int = 1,
    val title: String = "",
    val narration: String = "",
    val visualDescription: String = "",
    val cameraMotion: String = "Zoom In"
)

@Keep
@IgnoreExtraProperties
data class StoryMovie(
    @DocumentId val id: String = "",
    val userId: String = "",
    val title: String = "",
    val genre: String = "",
    val artStyle: String = "",
    val animationStyle: String = "",
    val summary: String = "",
    val scenes: List<SceneItem> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

sealed interface StoryUiState {
    data object Idle : StoryUiState
    data object Loading : StoryUiState
    data class Streaming(val partialText: String) : StoryUiState
    data class Success(val story: StoryMovie) : StoryUiState
    data class Error(val message: String, val billingUrl: String? = null) : StoryUiState
}

sealed interface StoriesLibraryState {
    data object Loading : StoriesLibraryState
    data class Success(val stories: List<StoryMovie>) : StoriesLibraryState
    data class Error(val message: String) : StoriesLibraryState
}
