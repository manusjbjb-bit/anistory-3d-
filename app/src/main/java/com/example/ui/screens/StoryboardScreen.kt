package com.example.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.model.SceneItem
import com.example.ui.StoryViewModel
import com.example.util.ClipboardHelper
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoryboardScreen(
    viewModel: StoryViewModel,
    onBack: () -> Unit,
    onPlayMovie: () -> Unit
) {
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()
    val currentStory by viewModel.currentStory.collectAsStateWithLifecycle()

    var editingSceneIndex by remember { mutableStateOf<Int?>(null) }

    Scaffold(
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            TopAppBar(
                title = { Text("Movie Storyboard") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    val movie = currentStory
                    if (movie != null) {
                        IconButton(
                            onClick = {
                                val fullScript = ClipboardHelper.formatFullMovieScript(movie)
                                if (ClipboardHelper.copyText(context, movie.title, fullScript)) {
                                    coroutineScope.launch {
                                        snackbarHostState.showSnackbar("Full movie script copied!")
                                    }
                                }
                            },
                            modifier = Modifier.testTag("copy_full_script_button")
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = "Copy Full Script")
                        }
                        IconButton(
                            onClick = {
                                val fullScript = ClipboardHelper.formatFullMovieScript(movie)
                                val shared = ClipboardHelper.shareText(context, movie.title, fullScript)
                                if (!shared) {
                                    coroutineScope.launch {
                                        snackbarHostState.showSnackbar("Unable to open share menu on this device")
                                    }
                                }
                            },
                            modifier = Modifier.testTag("share_full_script_button")
                        ) {
                            Icon(Icons.Default.Share, contentDescription = "Share Script")
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                )
            )
        },
        bottomBar = {
            if (currentStory != null) {
                Surface(
                    tonalElevation = 8.dp,
                    color = MaterialTheme.colorScheme.surface
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(16.dp)
                    ) {
                        Button(
                            onClick = onPlayMovie,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp)
                                .testTag("play_movie_button"),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                "Play 3D / 2D Movie Player",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        val movie = currentStory
        if (movie == null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentAlignment = Alignment.Center
            ) {
                Text("No story selected. Please generate one first.")
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .padding(horizontal = 16.dp)
                    .testTag("storyboard_list"),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                item {
                    Spacer(modifier = Modifier.height(4.dp))
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.primaryContainer
                        )
                    ) {
                        Column(modifier = Modifier.padding(20.dp)) {
                            SelectionContainer {
                                Column {
                                    Text(
                                        movie.title,
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onPrimaryContainer
                                    )
                                    Spacer(modifier = Modifier.height(8.dp))
                                    Text(
                                        movie.summary,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.85f)
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(12.dp))
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                AssistChip(onClick = {}, label = { Text(movie.genre) })
                                AssistChip(onClick = {}, label = { Text(movie.artStyle) })
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilledTonalButton(
                                    onClick = {
                                        val fullScript = ClipboardHelper.formatFullMovieScript(movie)
                                        if (ClipboardHelper.copyText(context, movie.title, fullScript)) {
                                            coroutineScope.launch {
                                                snackbarHostState.showSnackbar("Full script copied to clipboard!")
                                            }
                                        }
                                    },
                                    modifier = Modifier
                                        .defaultMinSize(minHeight = 48.dp)
                                        .testTag("card_copy_full_script_button")
                                ) {
                                    Icon(
                                        Icons.Default.ContentCopy,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Copy Full Script")
                                }
                            }
                        }
                    }
                }

                item {
                    Text(
                        "Cinematic Scenes Timeline (${movie.scenes.size} Scenes)",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                }

                itemsIndexed(movie.scenes) { index, scene ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                        )
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "Scene ${scene.sceneNumber}: ${scene.title}",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.weight(1f)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = MaterialTheme.colorScheme.secondaryContainer
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(
                                            Icons.Default.Videocam,
                                            contentDescription = null,
                                            modifier = Modifier.size(14.dp),
                                            tint = MaterialTheme.colorScheme.onSecondaryContainer
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            scene.cameraMotion,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSecondaryContainer
                                        )
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            SelectionContainer {
                                Text(
                                    "Visual: ${scene.visualDescription}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.surface
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text(
                                        "Narration Script:",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    SelectionContainer {
                                        Text(
                                            "\"${scene.narration}\"",
                                            style = MaterialTheme.typography.bodySmall,
                                            fontStyle = FontStyle.Italic
                                        )
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                TextButton(
                                    onClick = {
                                        val sceneText = ClipboardHelper.formatSceneScript(scene)
                                        if (ClipboardHelper.copyText(
                                                context,
                                                "Scene ${scene.sceneNumber}",
                                                sceneText
                                            )
                                        ) {
                                            coroutineScope.launch {
                                                snackbarHostState.showSnackbar("Scene ${scene.sceneNumber} copied!")
                                            }
                                        }
                                    },
                                    modifier = Modifier
                                        .defaultMinSize(minHeight = 48.dp)
                                        .testTag("copy_scene_${index}_button")
                                ) {
                                    Icon(
                                        Icons.Default.ContentCopy,
                                        contentDescription = "Copy scene script",
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Copy Scene")
                                }
                                Spacer(modifier = Modifier.width(4.dp))
                                TextButton(
                                    onClick = { editingSceneIndex = index },
                                    modifier = Modifier
                                        .defaultMinSize(minHeight = 48.dp)
                                        .testTag("edit_scene_${index}_button")
                                ) {
                                    Icon(
                                        Icons.Default.Edit,
                                        contentDescription = "Edit or paste scene script",
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Edit / Paste")
                                }
                            }
                        }
                    }
                }

                item {
                    Spacer(modifier = Modifier.height(32.dp))
                }
            }

            val targetIndex = editingSceneIndex
            val sceneToEdit = targetIndex?.let { movie.scenes.getOrNull(it) }
            if (targetIndex != null && sceneToEdit != null) {
                EditSceneDialog(
                    scene = sceneToEdit,
                    onDismiss = { editingSceneIndex = null },
                    onSave = { newTitle, newMotion, newVisual, newNarration ->
                        viewModel.updateScene(
                            sceneIndex = targetIndex,
                            title = newTitle,
                            cameraMotion = newMotion,
                            visualDescription = newVisual,
                            narration = newNarration
                        )
                        editingSceneIndex = null
                        coroutineScope.launch {
                            snackbarHostState.showSnackbar("Scene ${sceneToEdit.sceneNumber} updated!")
                        }
                    }
                )
            }
        }
    }
}

@Composable
private fun EditSceneDialog(
    scene: SceneItem,
    onDismiss: () -> Unit,
    onSave: (title: String, cameraMotion: String, visualDescription: String, narration: String) -> Unit
) {
    val context = LocalContext.current
    var title by remember(scene) { mutableStateOf(scene.title) }
    var cameraMotion by remember(scene) { mutableStateOf(scene.cameraMotion) }
    var visualDescription by remember(scene) { mutableStateOf(scene.visualDescription) }
    var narration by remember(scene) { mutableStateOf(scene.narration) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit Scene ${scene.sceneNumber} Script") },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Scene Title") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Text,
                        capitalization = KeyboardCapitalization.Sentences
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = cameraMotion,
                    onValueChange = { cameraMotion = it },
                    label = { Text("Camera Motion") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = visualDescription,
                    onValueChange = { visualDescription = it },
                    label = { Text("Visual Description") },
                    minLines = 3,
                    maxLines = 6,
                    trailingIcon = {
                        IconButton(onClick = {
                            ClipboardHelper.pasteText(context)?.let { pasted ->
                                visualDescription = pasted
                            }
                        }) {
                            Icon(Icons.Default.ContentPaste, contentDescription = "Paste visual description")
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = narration,
                    onValueChange = { narration = it },
                    label = { Text("Narration Script") },
                    minLines = 3,
                    maxLines = 6,
                    trailingIcon = {
                        IconButton(onClick = {
                            ClipboardHelper.pasteText(context)?.let { pasted ->
                                narration = pasted
                            }
                        }) {
                            Icon(Icons.Default.ContentPaste, contentDescription = "Paste narration script")
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(title, cameraMotion, visualDescription, narration) },
                modifier = Modifier.testTag("save_scene_dialog_button")
            ) {
                Text("Save")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}
