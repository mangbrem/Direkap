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
import java.text.NumberFormat
import java.util.Locale
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import com.direkapin.app.ui.viewmodels.DashboardViewModel
import com.direkapin.app.ui.theme.*

@Composable
fun DashboardScreen(
    dashboardViewModel: DashboardViewModel = viewModel()
) {
    val accounts by dashboardViewModel.accounts.collectAsState()
    val transactions by dashboardViewModel.transactions.collectAsState()
    val isLoading by dashboardViewModel.isLoading.collectAsState()
    val totalBalance = dashboardViewModel.totalBalance

    // Currency Formatter
    val formatter = NumberFormat.getCurrencyInstance(Locale("id", "ID"))
    formatter.maximumFractionDigits = 0

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        // Balance Card
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .height(150.dp)
                .border(2.dp, RetroBorder, RoundedCornerShape(16.dp))
                .shadow(6.dp, RoundedCornerShape(16.dp)),
            colors = CardDefaults.cardColors(containerColor = RetroSecondary),
            shape = RoundedCornerShape(16.dp)
        ) {
            Column(
                modifier = Modifier
                    .padding(20.dp)
                    .fillMaxSize(),
                verticalArrangement = Arrangement.Center
            ) {
                Text("Total Saldo", fontSize = 14.sp, color = RetroText)
                Spacer(modifier = Modifier.height(8.dp))
                if (isLoading) {
                    CircularProgressIndicator(color = RetroText, modifier = Modifier.size(24.dp))
                } else {
                    Text(formatter.format(totalBalance), fontSize = 32.sp, fontWeight = FontWeight.Black, color = RetroText)
                }
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        
        Text("Transaksi Terakhir", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = RetroText)
        
        Spacer(modifier = Modifier.height(16.dp))
        
        if (isLoading) {
             Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .border(2.dp, RetroBorder, RoundedCornerShape(16.dp))
                    .background(RetroCard, RoundedCornerShape(16.dp)),
                contentAlignment = Alignment.Center
            ) {
                CircularProgressIndicator(color = RetroPrimary)
            }
        } else if (transactions.isEmpty()) {
            // Empty State
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .border(2.dp, RetroBorder, RoundedCornerShape(16.dp))
                    .background(RetroCard, RoundedCornerShape(16.dp)),
                contentAlignment = Alignment.Center
            ) {
                Text("Belum ada transaksi.", color = RetroText.copy(alpha = 0.5f))
            }
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(bottom = 80.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(transactions) { tx ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(2.dp, RetroBorder, RoundedCornerShape(12.dp))
                            .shadow(2.dp, RoundedCornerShape(12.dp))
                            .background(RetroCard, RoundedCornerShape(12.dp))
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(tx.description, fontWeight = FontWeight.Bold, color = RetroText)
                            Text(tx.category, fontSize = 12.sp, color = RetroText.copy(alpha = 0.7f))
                        }
                        val color = if (tx.type == "expense") RetroRose else RetroEmerald
                        val prefix = if (tx.type == "expense") "-" else "+"
                        Text(
                            text = prefix + formatter.format(Math.abs(tx.amount)),
                            fontWeight = FontWeight.Bold,
                            color = color
                        )
                    }
                }
            }
        }
    }
}
