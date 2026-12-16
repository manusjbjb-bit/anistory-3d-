package com.example.data

import android.content.Context
import com.example.R
import com.example.model.SceneItem
import com.example.model.StoryMovie
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await

interface StoryLibraryRepository {
    fun observeStories(userId: String): Flow<List<StoryMovie>>
    suspend fun saveStory(movie: StoryMovie): Result<StoryMovie>
    suspend fun updateStoryScenes(storyId: String, scenes: List<SceneItem>): Result<Unit>
    suspend fun deleteStory(storyId: String): Result<Unit>
}

class StoryFirestoreRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) : StoryLibraryRepository {

    // CRITICAL: Always initialize with R.string.firestore_database_id (never parameterless getInstance())
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String {
        val uid = auth.currentUser?.uid
        if (uid.isNullOrBlank()) {
            throw IllegalStateException("User must be signed in with Google before accessing Firestore.")
        }
        return uid
    }

    private fun SceneItem.toFirestoreMap(): Map<String, Any> = mapOf(
        "sceneNumber" to sceneNumber,
        "title" to title.trim().ifBlank { "Scene $sceneNumber" }.take(120),
        "narration" to narration.trim().take(2000),
        "visualDescription" to visualDescription.trim().take(2000),
        "cameraMotion" to cameraMotion.trim().ifBlank { "Zoom In" }.take(80)
    )

    override fun observeStories(userId: String): Flow<List<StoryMovie>> = flow {
        if (userId.isBlank()) {
            emit(emptyList())
            return@flow
        }
        val path = "users/$userId/stories"
        emitAll(
            db.collection("users")
                .document(userId)
                .collection("stories")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        StoryMovie::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    )
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    override suspend fun saveStory(movie: StoryMovie): Result<StoryMovie> {
        var docPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/stories"
        return try {
            val uid = requireUserId()
            val boundedScenes = movie.scenes.take(20).ifEmpty {
                listOf(
                    SceneItem(
                        sceneNumber = 1,
                        title = "Scene 1",
                        narration = movie.summary.ifBlank { movie.title },
                        visualDescription = movie.artStyle.ifBlank { "Cinematic Scene" },
                        cameraMotion = movie.animationStyle.ifBlank { "Zoom In" }
                    )
                )
            }
            val safeTitle = movie.title.trim().ifBlank { "Untitled Story" }.take(150)
            val safeGenre = movie.genre.trim().ifBlank { "Story" }.take(80)
            val safeArt = movie.artStyle.trim().ifBlank { "3D Cinematic" }.take(80)
            val safeAnim = movie.animationStyle.trim().ifBlank { "3D Card Flip" }.take(80)
            val safeSummary = movie.summary.trim().take(1000)

            val docRef = db.collection("users")
                .document(uid)
                .collection("stories")
                .document()
            docPath = docRef.path

            // Explicit write map matching firestore.rules (NO 'id' key, server timestamps only)
            val payload = mapOf(
                "userId" to uid,
                "title" to safeTitle,
                "genre" to safeGenre,
                "artStyle" to safeArt,
                "animationStyle" to safeAnim,
                "summary" to safeSummary,
                "scenes" to boundedScenes.map { it.toFirestoreMap() },
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )

            docRef.set(payload).await()
            Result.success(
                movie.copy(
                    id = docRef.id,
                    userId = uid,
                    title = safeTitle,
                    genre = safeGenre,
                    artStyle = safeArt,
                    animationStyle = safeAnim,
                    summary = safeSummary,
                    scenes = boundedScenes
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    override suspend fun updateStoryScenes(
        storyId: String,
        scenes: List<SceneItem>
    ): Result<Unit> {
        var docPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/stories/$storyId"
        return try {
            val uid = requireUserId()
            require(storyId.isNotBlank()) { "Story ID must not be blank for update" }
            val boundedScenes = scenes.take(20)
            require(boundedScenes.isNotEmpty()) { "Story must contain at least one scene" }

            val docRef = db.collection("users")
                .document(uid)
                .collection("stories")
                .document(storyId)
            docPath = docRef.path

            // Partial update preserving immutable userId and createdAt
            docRef.update(
                mapOf(
                    "scenes" to boundedScenes.map { it.toFirestoreMap() },
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    override suspend fun deleteStory(storyId: String): Result<Unit> {
        var docPath = "users/${auth.currentUser?.uid ?: "unauthenticated"}/stories/$storyId"
        return try {
            val uid = requireUserId()
            require(storyId.isNotBlank()) { "Story ID must not be blank for delete" }

            val docRef = db.collection("users")
                .document(uid)
                .collection("stories")
                .document(storyId)
            docPath = docRef.path

            docRef.delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }
}
