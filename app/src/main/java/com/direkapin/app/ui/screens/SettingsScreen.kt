package com.direkapin.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.direkapin.app.ui.theme.*
import com.direkapin.app.ui.viewmodels.AuthViewModel

@Composable
fun SettingsScreen(authViewModel: AuthViewModel = viewModel()) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(RetroBg)
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "Pengaturan",
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            color = RetroText,
            modifier = Modifier.padding(bottom = 32.dp)
        )
        
        Button(
            onClick = { authViewModel.signOut() },
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
                .border(2.dp, RetroBorder, RoundedCornerShape(12.dp))
                .shadow(4.dp, RoundedCornerShape(12.dp)),
            colors = ButtonDefaults.buttonColors(containerColor = RetroRose),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text("Logout", color = RetroCard, fontWeight = FontWeight.Bold)
        }
    }
}
