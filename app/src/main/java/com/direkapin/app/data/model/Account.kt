package com.direkapin.app.data.model

data class Account(
    val id: String = "",
    val userId: String? = null,
    val name: String = "",
    val type: String = "cash", // 'cash' | 'bank' | 'ewallet' | 'savings' | 'investment' | 'liability'
    val balance: Double = 0.0,
    val color: String? = null,
    val coaCode: String? = null
)
