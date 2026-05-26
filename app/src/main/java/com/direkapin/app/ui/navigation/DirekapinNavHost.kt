package com.direkapin.app.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.direkapin.app.ui.screens.MainScreen
import com.direkapin.app.ui.screens.ChatScreen
import com.direkapin.app.ui.screens.DashboardScreen
import com.direkapin.app.ui.screens.LoginScreen
import com.direkapin.app.ui.viewmodels.AuthState
import com.direkapin.app.ui.viewmodels.AuthViewModel

object NavRoutes {
    const val LOGIN = "login"
    const val DASHBOARD = "dashboard"
    const val CHAT = "chat"
    const val SETTINGS = "settings"
}

@Composable
fun DirekapinNavHost(
    navController: NavHostController = rememberNavController(),
    authViewModel: AuthViewModel = viewModel()
) {
    val authState by authViewModel.authState.collectAsState()

    // Determine initial route
    val startDestination = if (authState is AuthState.Authenticated) {
        NavRoutes.DASHBOARD
    } else {
        NavRoutes.LOGIN
    }

    // Only render NavHost when auth state is resolved from Idle/Loading (even though it's quick)
    // For simplicity, we just use the current startDestination, but recompose on auth change.
    
    NavHost(
        navController = navController,
        startDestination = startDestination
    ) {
        composable(NavRoutes.LOGIN) {
            LoginScreen(authViewModel = authViewModel) {
                navController.navigate(NavRoutes.DASHBOARD) {
                    popUpTo(NavRoutes.LOGIN) { inclusive = true }
                }
            }
        }
        composable(NavRoutes.DASHBOARD) {
            MainScreen(navController = navController) {
                DashboardScreen()
            }
        }
        composable(NavRoutes.CHAT) {
            MainScreen(navController = navController) {
                ChatScreen()
            }
        }
        composable(NavRoutes.SETTINGS) {
            MainScreen(navController = navController) {
                com.direkapin.app.ui.screens.SettingsScreen(authViewModel = authViewModel)
            }
        }
    }
}

