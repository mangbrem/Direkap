package com.direkapin.app.data.model

data class Transaction(
    val id: String = "",
    val userId: String? = null,
    val date: String = "",
    val amount: Double = 0.0,
    val category: String = "",
    val description: String = "",
    val type: String = "expense", // 'income' | 'expense' | 'transfer'
    val accountId: String = "",
    val accountName: String? = null,
    val targetAccountId: String? = null,
    val targetAccountName: String? = null,
    val importStatus: String? = null,
    val matchReason: String? = null,
    val recurringId: String? = null,
    val lastModified: String? = null
)
