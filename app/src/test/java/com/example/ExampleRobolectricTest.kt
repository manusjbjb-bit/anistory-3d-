package com.example

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.example.model.AnimationStyle
import com.example.model.ArtStyle
import com.example.model.SceneItem
import com.example.model.StoryGenre
import com.example.model.StoryMovie
import com.example.ui.StoryViewModel
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.HomeScreen
import com.example.ui.theme.MyApplicationTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun `read string from context`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val appName = context.getString(R.string.app_name)
        assertEquals("AniStory 3D", appName)
    }

    @Test
    fun `AuthScreen displays Google Sign-In action`() {
        composeTestRule.setContent {
            MyApplicationTheme {
                AuthScreen(onAuthSuccess = {})
            }
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("google_sign_in_button").assertIsDisplayed()
    }

    @Test
    fun `HomeScreen supports copy paste keyboard and cloud library interactions`() {
        val fakeRepo = FakeStoryLibraryRepository()
        val vm = StoryViewModel(
            firestoreRepository = fakeRepo,
            currentUserId = "test_user_123"
        )
        var signedOut = false

        composeTestRule.setContent {
            MyApplicationTheme {
                HomeScreen(
                    viewModel = vm,
                    userEmail = "creator@example.com",
                    onSignOut = { signedOut = true },
                    onNavigateStoryboard = {},
                    onNavigatePlayer = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        val context = ApplicationProvider.getApplicationContext<Context>()
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("test", "Hello animated robot story"))

        composeTestRule.onNodeWithTag("paste_script_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("copy_script_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("open_keyboard_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("story_prompt_input").performTextInput(" extra text")
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("clear_script_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("sign_out_button").performClick()
        assertTrue(signedOut)
    }

    @Test
    fun `StoryViewModel selects movie, builds direct script, and edits scene cleanly`() {
        val fakeRepo = FakeStoryLibraryRepository()
        val vm = StoryViewModel(
            firestoreRepository = fakeRepo,
            currentUserId = "test_user_123"
        )
        val movie = StoryMovie(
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
                    title = "Scene Title $idx",
                    narration = "Narration line $idx",
                    visualDescription = "Glowing 3D crystal landscape $idx",
                    cameraMotion = "3D Orbit"
                )
            }
        )
        vm.selectStory(movie)
        vm.updateScene(
            sceneIndex = 0,
            title = "Updated Opening",
            cameraMotion = "Zoom In",
            visualDescription = "Updated visual",
            narration = "Updated narration"
        )
        assertEquals("Updated Opening", vm.currentStory.value?.scenes?.first()?.title)
        assertEquals("Updated narration", vm.currentStory.value?.scenes?.first()?.narration)

        val created = vm.buildDirectMovieFromScript(
            rawScript = "Scene one begins.\nScene two flies into space.",
            genre = StoryGenre.SCI_FI,
            artStyle = ArtStyle.PIXAR_3D,
            animationStyle = AnimationStyle.FLIP_3D
        )
        assertTrue(created)
        assertEquals(2, vm.currentStory.value?.scenes?.size)
    }
}
