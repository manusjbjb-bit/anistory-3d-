package com.example

import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import com.example.model.SceneItem
import com.example.model.StoryMovie
import com.example.ui.StoryViewModel
import com.example.ui.screens.PlayerScreen
import com.example.ui.screens.StoryboardScreen
import com.example.ui.theme.MyApplicationTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ScreensRobolectricTest {

    @get:Rule
    val composeRule = createComposeRule()

    private fun createPopulatedViewModel(): StoryViewModel {
        val fakeRepo = FakeStoryLibraryRepository()
        return StoryViewModel(
            firestoreRepository = fakeRepo,
            currentUserId = "test_user_123"
        ).apply {
            selectStory(
                StoryMovie(
                    id = "story_1",
                    userId = "test_user_123",
                    title = "Crystal Planet",
                    genre = "Sci-Fi Universe",
                    artStyle = "3D Pixar Cinematic",
                    animationStyle = "3D Card Flip & Tilt",
                    summary = "A young explorer finds singing crystal whales.",
                    scenes = (1..5).map { idx ->
                        SceneItem(
                            sceneNumber = idx,
                            title = "Scene $idx",
                            narration = "Narration for scene $idx",
                            visualDescription = "3D crystal scene $idx",
                            cameraMotion = "3D Orbit"
                        )
                    }
                )
            )
        }
    }

    @Test
    fun `StoryboardScreen renders and supports copy and edit dialog without crashing`() {
        val vm = createPopulatedViewModel()
        composeRule.setContent {
            MyApplicationTheme {
                StoryboardScreen(
                    viewModel = vm,
                    onBack = {},
                    onPlayMovie = {}
                )
            }
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("storyboard_list")
            .performScrollToNode(hasTestTag("edit_scene_0_button"))
        composeRule.onNodeWithTag("edit_scene_0_button").performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("save_scene_dialog_button").performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("copy_full_script_button").performClick()
        composeRule.waitForIdle()
    }

    @Test
    fun `PlayerScreen renders and controls work without crashing`() {
        val vm = createPopulatedViewModel()
        composeRule.setContent {
            MyApplicationTheme {
                PlayerScreen(
                    viewModel = vm,
                    onBack = {}
                )
            }
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("player_copy_scene_button").performClick()
        composeRule.onNodeWithTag("player_next_button").performClick()
        composeRule.onNodeWithTag("player_prev_button").performClick()
        composeRule.onNodeWithTag("player_play_pause_button").performClick()
        composeRule.waitForIdle()
    }
}
