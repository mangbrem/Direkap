package com.direkapin.app.data.model

data class ChatMessage(
    val id: String = "",
    val text: String = "",
    val isUser: Boolean = false,
    val isLoading: Boolean = false
)
