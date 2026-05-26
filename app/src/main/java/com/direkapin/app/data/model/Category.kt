package com.direkapin.app.data.model

data class Category(
    val id: String = "",
    val name: String = "",
    val type: String = "expense", // 'income' | 'expense' | 'transfer'
    val parentId: String? = null,
    val icon: String? = null,
    val coaCode: String? = null
)
