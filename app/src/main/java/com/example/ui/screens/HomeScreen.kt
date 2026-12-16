package com.example.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Animation
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Keyboard
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.model.AnimationStyle
import com.example.model.ArtStyle
import com.example.model.StoriesLibraryState
import com.example.model.StoryGenre
import com.example.model.StoryUiState
import com.example.ui.StoryViewModel
import com.example.util.ClipboardHelper
import kotlinx.coroutines.launch

private data class SampleScript(val label: String, val content: String)

private val SAMPLE_SCRIPTS = listOf(
    SampleScript(
        label = "Space Crystal",
        content = "A young astronaut crash-lands on a glowing crystal planet where floating whales sing light across the sky, guiding her home."
    ),
    SampleScript(
        label = "Cyber Cat",
        content = "In a rainy neon megacity, a streetwise robot cat hacks a flying billboard to rescue a lost child before midnight."
    ),
    SampleScript(
        label = "Magic Forest",
        content = "An apprentice lantern-maker enters an enchanted forest where ancient fireflies awaken a sleeping stone guardian."
    ),
    SampleScript(
        label = "រឿងនិទានខ្មែរ (Khmer)",
        content = "ក្មេងប្រុសម្នាក់រកឃើញប្រអប់ភ្លឺចែងចាំងនៅក្នុងព្រៃវេទមន្ត ដែលនាំគាត់ទៅជួបនាគមាស និងដំណើរផ្សងព្រេងដ៏អស្ចារ្យ។"
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    viewModel: StoryViewModel,
    userEmail: String? = null,
    onSignOut: () -> Unit = {},
    onNavigateStoryboard: () -> Unit,
    onNavigatePlayer: () -> Unit
) {
    val context = LocalContext.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val focusRequester = remember { FocusRequester() }
    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    val savedPrompt by viewModel.scriptInput.collectAsStateWithLifecycle()
    var scriptFieldValue by remember {
        mutableStateOf(TextFieldValue(text = savedPrompt, selection = TextRange(savedPrompt.length)))
    }

    // Keep TextFieldValue synced if ViewModel changes externally
    LaunchedEffect(savedPrompt) {
        if (savedPrompt != scriptFieldValue.text) {
            scriptFieldValue = TextFieldValue(
                text = savedPrompt,
                selection = TextRange(savedPrompt.length)
            )
        }
    }

    var selectedGenre by remember { mutableStateOf(StoryGenre.SCI_FI) }
    var selectedArt by remember { mutableStateOf(ArtStyle.PIXAR_3D) }
    var selectedAnim by remember { mutableStateOf(AnimationStyle.FLIP_3D) }

    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val savedStoriesState by viewModel.savedStoriesState.collectAsStateWithLifecycle()
    val syncMessage by viewModel.syncMessage.collectAsStateWithLifecycle()

    LaunchedEffect(syncMessage) {
        val message = syncMessage
        if (message != null) {
            snackbarHostState.showSnackbar(message)
            viewModel.consumeSyncMessage()
        }
    }

    fun updateScriptText(newValue: TextFieldValue) {
        scriptFieldValue = newValue
        viewModel.updateScriptInput(newValue.text)
    }

    fun pasteFromClipboard() {
        val pasted = ClipboardHelper.pasteText(context)
        if (pasted != null) {
            val currentText = scriptFieldValue.text
            val start = scriptFieldValue.selection.min.coerceIn(0, currentText.length)
            val end = scriptFieldValue.selection.max.coerceIn(0, currentText.length)
            val updatedText = currentText.substring(0, start) + pasted + currentText.substring(end)
            val newCursor = start + pasted.length
            updateScriptText(
                TextFieldValue(
                    text = updatedText,
                    selection = TextRange(newCursor)
                )
            )
            coroutineScope.launch {
                snackbarHostState.showSnackbar("Script pasted from clipboard")
            }
        } else {
            coroutineScope.launch {
                snackbarHostState.showSnackbar("Clipboard is empty")
            }
        }
    }

    fun copyToClipboard() {
        val selection = scriptFieldValue.selection
        val textToCopy = if (!selection.collapsed) {
            scriptFieldValue.text.substring(
                selection.min.coerceIn(0, scriptFieldValue.text.length),
                selection.max.coerceIn(0, scriptFieldValue.text.length)
            )
        } else {
            scriptFieldValue.text
        }
        if (ClipboardHelper.copyText(context, "Story Script", textToCopy)) {
            coroutineScope.launch {
                snackbarHostState.showSnackbar("Script copied to clipboard")
            }
        } else {
            coroutineScope.launch {
                snackbarHostState.showSnackbar("Nothing to copy")
            }
        }
    }

    // Zero-permission SAF file picker for importing .txt scripts
    val importScriptLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            coroutineScope.launch {
                try {
                    val text = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { reader ->
                            val buffer = CharArray(8000)
                            val count = reader.read(buffer)
                            if (count > 0) String(buffer, 0, count) else ""
                        }
                    }
                    if (!text.isNullOrBlank()) {
                        updateScriptText(
                            TextFieldValue(
                                text = text,
                                selection = TextRange(text.length)
                            )
                        )
                        snackbarHostState.showSnackbar("Script imported successfully")
                    } else {
                        snackbarHostState.showSnackbar("Selected file is empty")
                    }
                } catch (e: Exception) {
                    snackbarHostState.showSnackbar("Could not read file: ${e.localizedMessage ?: "Error"}")
                }
            }
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Movie,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(28.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(
                                "AniStory 3D",
                                fontWeight = FontWeight.Bold,
                                fontSize = 20.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (!userEmail.isNullOrBlank()) {
                                Text(
                                    text = userEmail,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                },
                actions = {
                    IconButton(
                        onClick = onSignOut,
                        modifier = Modifier.testTag("sign_out_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Logout,
                            contentDescription = "Sign out"
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                )
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .imePadding()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item {
                Spacer(modifier = Modifier.height(4.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(24.dp))
                        .background(
                            Brush.linearGradient(
                                colors = listOf(
                                    MaterialTheme.colorScheme.primaryContainer,
                                    MaterialTheme.colorScheme.tertiaryContainer
                                )
                            )
                        )
                        .padding(20.dp)
                ) {
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.AutoAwesome,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                "AI Story Movie & 3D Animation Studio",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            "Type, paste, or import any story script (English, Khmer, or any language) to generate 2D/3D slide animations and voice narration.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.85f)
                        )
                    }
                }
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "1. Story Idea or Full Script",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "${scriptFieldValue.text.length} chars",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    // Script Action Toolbar (Paste, Copy, Import, Keyboard, Clear)
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        item {
                            FilledTonalButton(
                                onClick = { pasteFromClipboard() },
                                modifier = Modifier
                                    .defaultMinSize(minHeight = 48.dp)
                                    .testTag("paste_script_button"),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(
                                    Icons.Default.ContentPaste,
                                    contentDescription = "Paste script",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Paste")
                            }
                        }
                        item {
                            OutlinedButton(
                                onClick = { copyToClipboard() },
                                enabled = scriptFieldValue.text.isNotEmpty(),
                                modifier = Modifier
                                    .defaultMinSize(minHeight = 48.dp)
                                    .testTag("copy_script_button"),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(
                                    Icons.Default.ContentCopy,
                                    contentDescription = "Copy script",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Copy")
                            }
                        }
                        item {
                            OutlinedButton(
                                onClick = {
                                    try {
                                        importScriptLauncher.launch(arrayOf("text/plain", "text/*"))
                                    } catch (e: Exception) {
                                        coroutineScope.launch {
                                            snackbarHostState.showSnackbar("File picker is not available on this device")
                                        }
                                    }
                                },
                                modifier = Modifier
                                    .defaultMinSize(minHeight = 48.dp)
                                    .testTag("import_script_button"),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(
                                    Icons.Default.UploadFile,
                                    contentDescription = "Import text script",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Import .txt")
                            }
                        }
                        item {
                            OutlinedButton(
                                onClick = {
                                    try {
                                        focusRequester.requestFocus()
                                    } catch (_: Exception) {
                                        // FocusRequester may not be attached if scrolled out of view
                                    }
                                    keyboardController?.show()
                                },
                                modifier = Modifier
                                    .defaultMinSize(minHeight = 48.dp)
                                    .testTag("open_keyboard_button"),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(
                                    Icons.Default.Keyboard,
                                    contentDescription = "Show keyboard",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Keyboard")
                            }
                        }
                        if (scriptFieldValue.text.isNotEmpty()) {
                            item {
                                OutlinedButton(
                                    onClick = {
                                        updateScriptText(TextFieldValue(""))
                                        viewModel.clearScriptInput()
                                    },
                                    modifier = Modifier
                                        .defaultMinSize(minHeight = 48.dp)
                                        .testTag("clear_script_button"),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Icon(
                                        Icons.Default.DeleteOutline,
                                        contentDescription = "Clear script",
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Clear")
                                }
                            }
                        }
                    }

                    OutlinedTextField(
                        value = scriptFieldValue,
                        onValueChange = { updateScriptText(it) },
                        placeholder = {
                            Text("Type or paste your story script here (supports multi-line scripts, English, Khmer, etc.)...")
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .focusRequester(focusRequester)
                            .onPreviewKeyEvent { keyEvent ->
                                if (keyEvent.type == KeyEventType.KeyDown &&
                                    (keyEvent.isCtrlPressed || keyEvent.isMetaPressed)
                                ) {
                                    when (keyEvent.key) {
                                        Key.V -> {
                                            pasteFromClipboard()
                                            true
                                        }
                                        Key.C -> {
                                            copyToClipboard()
                                            true
                                        }
                                        Key.A -> {
                                            scriptFieldValue = scriptFieldValue.copy(
                                                selection = TextRange(0, scriptFieldValue.text.length)
                                            )
                                            true
                                        }
                                        else -> false
                                    }
                                } else {
                                    false
                                }
                            }
                            .testTag("story_prompt_input"),
                        minLines = 4,
                        maxLines = 10,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Text,
                            capitalization = KeyboardCapitalization.Sentences,
                            autoCorrectEnabled = true,
                            imeAction = ImeAction.Default
                        ),
                        shape = RoundedCornerShape(16.dp)
                    )

                    // Quick starter scripts for one-tap testing without typing
                    Text(
                        "Quick Sample Scripts:",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(SAMPLE_SCRIPTS) { sample ->
                            AssistChip(
                                onClick = {
                                    updateScriptText(
                                        TextFieldValue(
                                            text = sample.content,
                                            selection = TextRange(sample.content.length)
                                        )
                                    )
                                },
                                label = { Text(sample.label) }
                            )
                        }
                    }
                }
            }

            item {
                Text(
                    "2. Choose Genre",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(StoryGenre.entries) { genre ->
                        FilterChip(
                            selected = selectedGenre == genre,
                            onClick = { selectedGenre = genre },
                            label = { Text(genre.displayName) },
                            modifier = Modifier.testTag("genre_chip_${genre.name}")
                        )
                    }
                }
            }

            item {
                Text(
                    "3. Select Art Style",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(ArtStyle.entries) { art ->
                        FilterChip(
                            selected = selectedArt == art,
                            onClick = { selectedArt = art },
                            label = { Text(art.displayName) },
                            leadingIcon = {
                                Icon(
                                    Icons.Default.Palette,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        )
                    }
                }
            }

            item {
                Text(
                    "4. Animation Motion Style",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(AnimationStyle.entries) { anim ->
                        FilterChip(
                            selected = selectedAnim == anim,
                            onClick = { selectedAnim = anim },
                            label = { Text(anim.displayName) },
                            leadingIcon = {
                                Icon(
                                    Icons.Default.Animation,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        )
                    }
                }
            }

            item {
                Spacer(modifier = Modifier.height(4.dp))
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            keyboardController?.hide()
                            viewModel.generateStory(
                                scriptFieldValue.text,
                                selectedGenre,
                                selectedArt,
                                selectedAnim
                            )
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(56.dp)
                            .testTag("generate_button"),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Icon(Icons.Default.AutoAwesome, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Generate AI Story Movie", fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    }

                    OutlinedButton(
                        onClick = {
                            keyboardController?.hide()
                            val created = viewModel.buildDirectMovieFromScript(
                                rawScript = scriptFieldValue.text,
                                genre = selectedGenre,
                                artStyle = selectedArt,
                                animationStyle = selectedAnim
                            )
                            if (created) {
                                onNavigateStoryboard()
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("direct_animate_button"),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Icon(Icons.Default.Movie, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Animate My Script Directly (No AI)", fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            when (val state = uiState) {
                is StoryUiState.Loading, is StoryUiState.Streaming -> {
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                CircularProgressIndicator()
                                Spacer(modifier = Modifier.height(12.dp))
                                Text(
                                    if (state is StoryUiState.Loading) "AI is directing your story movie..."
                                    else "Directing scenes & animations...",
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.Medium
                                )
                                if (state is StoryUiState.Streaming) {
                                    Spacer(modifier = Modifier.height(8.dp))
                                    Text(
                                        state.partialText.takeLast(180) + "...",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f)
                                    )
                                }
                            }
                        }
                    }
                }
                is StoryUiState.Success -> {
                    item {
                        Button(
                            onClick = { onNavigateStoryboard() },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("view_storyboard_button"),
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.tertiary),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("View Storyboard & Play Movie", fontWeight = FontWeight.Bold)
                        }
                    }
                }
                is StoryUiState.Error -> {
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Text(
                                    text = if (state.billingUrl != null) {
                                        "AI Generation Requires Billing on This Project"
                                    } else {
                                        "Generation Error"
                                    },
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onErrorContainer
                                )
                                Text(
                                    text = state.message,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onErrorContainer
                                )
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    val url = state.billingUrl
                                    if (url != null) {
                                        Button(
                                            onClick = {
                                                try {
                                                    val intent = android.content.Intent(
                                                        android.content.Intent.ACTION_VIEW,
                                                        android.net.Uri.parse(url)
                                                    )
                                                    context.startActivity(intent)
                                                } catch (_: Exception) {
                                                    ClipboardHelper.copyText(context, "Billing URL", url)
                                                    coroutineScope.launch {
                                                        snackbarHostState.showSnackbar("Billing link copied: $url")
                                                    }
                                                }
                                            },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = MaterialTheme.colorScheme.error,
                                                contentColor = MaterialTheme.colorScheme.onError
                                            ),
                                            modifier = Modifier.defaultMinSize(minHeight = 48.dp)
                                        ) {
                                            Text("Set Up Billing")
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            viewModel.generateStory(
                                                scriptFieldValue.text,
                                                selectedGenre,
                                                selectedArt,
                                                selectedAnim
                                            )
                                        },
                                        modifier = Modifier.defaultMinSize(minHeight = 48.dp)
                                    ) {
                                        Text("Retry AI")
                                    }
                                }
                            }
                        }
                    }
                }
                else -> {}
            }

            item {
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        "Your Cloud Story Library",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Icon(
                        imageVector = Icons.Default.CloudDone,
                        contentDescription = "Synced with Firebase Cloud",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            when (val libraryState = savedStoriesState) {
                is StoriesLibraryState.Loading -> {
                    item {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("library_loading_card"),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                            )
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    strokeWidth = 2.dp
                                )
                                Text(
                                    text = "Syncing your stories from Firebase...",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
                is StoriesLibraryState.Error -> {
                    item {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("library_error_card"),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.errorContainer
                            )
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.CloudOff,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onErrorContainer
                                )
                                Text(
                                    text = libraryState.message,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onErrorContainer
                                )
                            }
                        }
                    }
                }
                is StoriesLibraryState.Success -> {
                    val savedStories = libraryState.stories
                    if (savedStories.isEmpty()) {
                        item {
                            Card(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("library_empty_card"),
                                shape = RoundedCornerShape(16.dp),
                                colors = CardDefaults.cardColors(
                                    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
                                )
                            ) {
                                Text(
                                    text = "No cloud-synced stories yet. Generate with AI or animate your script directly to save it to Firebase.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(16.dp)
                                )
                            }
                        }
                    } else {
                        items(
                            items = savedStories,
                            key = { it.id.ifBlank { "${it.title}_${it.scenes.size}" } }
                        ) { movie ->
                            Card(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        viewModel.selectStory(movie)
                                        onNavigateStoryboard()
                                    }
                                    .testTag("story_card_${movie.id}"),
                                shape = RoundedCornerShape(16.dp),
                                colors = CardDefaults.cardColors(
                                    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f)
                                )
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(16.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(48.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(MaterialTheme.colorScheme.primaryContainer),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            Icons.Default.Movie,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(16.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            movie.title,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            "${movie.genre} • ${movie.scenes.size} Scenes",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    IconButton(
                                        onClick = {
                                            viewModel.selectStory(movie)
                                            onNavigatePlayer()
                                        },
                                        modifier = Modifier.testTag("play_story_${movie.id}")
                                    ) {
                                        Icon(
                                            Icons.Default.PlayArrow,
                                            contentDescription = "Play story",
                                            tint = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                    if (movie.id.isNotBlank()) {
                                        IconButton(
                                            onClick = { viewModel.deleteStory(movie.id) },
                                            modifier = Modifier.testTag("delete_story_${movie.id}")
                                        ) {
                                            Icon(
                                                Icons.Default.DeleteOutline,
                                                contentDescription = "Delete story",
                                                tint = MaterialTheme.colorScheme.error
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            item {
                Spacer(modifier = Modifier.height(24.dp))
                Spacer(modifier = Modifier.navigationBarsPadding())
            }
        }
    }
}
