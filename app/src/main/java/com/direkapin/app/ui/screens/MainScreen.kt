package com.direkapin.app.ui.screens

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.direkapin.app.ui.navigation.NavRoutes
import com.direkapin.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainScreen(
    navController: NavController,
    content: @Composable () -> Unit
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("direkapin", fontWeight = FontWeight.Bold, color = RetroText) },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = RetroBg),
                actions = {
                    IconButton(onClick = { navController.navigate(NavRoutes.SETTINGS) }) {
                        Icon(Icons.Default.Settings, contentDescription = "Settings", tint = RetroText)
                    }
                }
            )
        },
        bottomBar = {
            BottomAppBar(
                containerColor = RetroBg,
                contentColor = RetroText,
                modifier = Modifier.border(top = 2.dp, color = RetroBorder)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    IconButton(onClick = { navController.navigate(NavRoutes.DASHBOARD) }) {
                        Icon(Icons.Default.Home, contentDescription = "Home")
                    }
                    FloatingActionButton(
                        onClick = { navController.navigate(NavRoutes.CHAT) },
                        containerColor = RetroPrimary,
                        contentColor = Color.White,
                        modifier = Modifier
                            .offset(y = (-20).dp)
                            .size(56.dp)
                            .border(2.dp, RetroBorder, RoundedCornerShape(16.dp))
                            .shadow(4.dp, RoundedCornerShape(16.dp))
                    ) {
                        Icon(Icons.Default.Chat, contentDescription = "Chat")
                    }
                    IconButton(onClick = { /* TODO */ }) {
                        Icon(Icons.Default.Add, contentDescription = "Menu")
                    }
                }
            }
        },
        containerColor = RetroBg
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            content()
        }
    }
}
