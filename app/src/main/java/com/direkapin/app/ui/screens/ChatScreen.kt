package com.direkapin.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import com.direkapin.app.ui.theme.*
import com.direkapin.app.ui.viewmodels.ChatViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatScreen(chatViewModel: ChatViewModel = viewModel()) {
    val messages by chatViewModel.messages.collectAsState()
    val isListening by chatViewModel.isListening.collectAsState()
    var inputText by remember { mutableStateOf("") }
    val context = LocalContext.current

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            if (isListening) chatViewModel.stopListening() else chatViewModel.startListening()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(RetroBg)
    ) {
        // Chat History Area
        if (messages.isEmpty()) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(16.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("Ceritain pengeluaranmu hari ini...", color = RetroText.copy(alpha = 0.5f))
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(16.dp),
                contentPadding = PaddingValues(bottom = 80.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                items(messages) { msg ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = if (msg.isUser) Arrangement.End else Arrangement.Start
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(0.8f)
                                .border(2.dp, RetroBorder, RoundedCornerShape(16.dp))
                                .background(if (msg.isUser) RetroPrimary else RetroCard, RoundedCornerShape(16.dp))
                                .padding(16.dp)
                        ) {
                            if (msg.isLoading) {
                                CircularProgressIndicator(color = RetroPrimary, modifier = Modifier.size(24.dp))
                            } else {
                                Text(
                                    text = msg.text,
                                    color = if (msg.isUser) RetroCard else RetroText
                                )
                            }
                        }
                    }
                }
            }
        }

        // Input Area
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(
                onClick = {
                    val hasPermission = ContextCompat.checkSelfPermission(
                        context,
                        Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                    if (hasPermission) {
                        if (isListening) chatViewModel.stopListening() else chatViewModel.startListening()
                    } else {
                        permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    }
                },
                modifier = Modifier
                    .size(48.dp)
                    .background(if (isListening) RetroRose else RetroCard, RoundedCornerShape(12.dp))
                    .border(2.dp, RetroBorder, RoundedCornerShape(12.dp))
            ) {
                Icon(
                    imageVector = if (isListening) Icons.Default.MicOff else Icons.Default.Mic,
                    contentDescription = "Voice Input",
                    tint = if (isListening) Color.White else RetroText
                )
            }

            Spacer(modifier = Modifier.width(8.dp))

            TextField(
                value = inputText,
                onValueChange = { inputText = it },
                modifier = Modifier
                    .weight(1f)
                    .border(2.dp, RetroBorder, RoundedCornerShape(16.dp)),
                placeholder = { Text("Ketik pesan...") },
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = RetroCard,
                    unfocusedContainerColor = RetroCard,
                    focusedIndicatorColor = Color.Transparent,
                    unfocusedIndicatorColor = Color.Transparent
                ),
                shape = RoundedCornerShape(16.dp)
            )

            Spacer(modifier = Modifier.width(8.dp))

            FloatingActionButton(
                onClick = {
                    chatViewModel.sendMessage(inputText)
                    inputText = ""
                },
                containerColor = RetroPrimary,
                contentColor = Color.White,
                modifier = Modifier
                    .size(48.dp)
                    .border(2.dp, RetroBorder, RoundedCornerShape(16.dp))
                    .shadow(4.dp, RoundedCornerShape(16.dp))
            ) {
                Icon(Icons.Default.Send, contentDescription = "Send")
            }
        }
    }
}
