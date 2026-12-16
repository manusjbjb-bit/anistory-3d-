package com.example

import com.example.data.StoryLibraryRepository
import com.example.model.SceneItem
import com.example.model.StoryMovie
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.map
import java.util.UUID

class FakeStoryLibraryRepository(
    initialStories: List<StoryMovie> = emptyList()
) : StoryLibraryRepository {

    private val stories = MutableStateFlow(initialStories)

    override fun observeStories(userId: String): Flow<List<StoryMovie>> =
        stories.map { list -> list.filter { it.userId == userId || it.userId.isBlank() } }

    override suspend fun saveStory(movie: StoryMovie): Result<StoryMovie> {
        val saved = movie.copy(
            id = movie.id.ifBlank { UUID.randomUUID().toString() }
        )
        stories.value = listOf(saved) + stories.value.filterNot { it.id == saved.id }
        return Result.success(saved)
    }

    override suspend fun updateStoryScenes(storyId: String, scenes: List<SceneItem>): Result<Unit> {
        stories.value = stories.value.map { movie ->
            if (movie.id == storyId) movie.copy(scenes = scenes) else movie
        }
        return Result.success(Unit)
    }

    override suspend fun deleteStory(storyId: String): Result<Unit> {
        stories.value = stories.value.filterNot { it.id == storyId }
        return Result.success(Unit)
    }
}
