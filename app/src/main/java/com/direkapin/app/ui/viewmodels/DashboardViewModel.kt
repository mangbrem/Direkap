package com.direkapin.app.ui.viewmodels

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.direkapin.app.data.model.Account
import com.direkapin.app.data.model.Transaction
import com.direkapin.app.data.repository.FinanceRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class DashboardViewModel(
    private val repository: FinanceRepository = FinanceRepository()
) : ViewModel() {

    private val _transactions = MutableStateFlow<List<Transaction>>(emptyList())
    val transactions: StateFlow<List<Transaction>> = _transactions.asStateFlow()

    private val _accounts = MutableStateFlow<List<Account>>(emptyList())
    val accounts: StateFlow<List<Account>> = _accounts.asStateFlow()

    private val _isLoading = MutableStateFlow(true)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    init {
        // Observe accounts and transactions
        viewModelScope.launch {
            repository.getAccountsFlow().collect { accountList ->
                _accounts.value = accountList
                if (_transactions.value.isNotEmpty() || accountList.isNotEmpty()) {
                    _isLoading.value = false
                }
            }
        }
        viewModelScope.launch {
            repository.getTransactionsFlow().collect { transactionList ->
                _transactions.value = transactionList
                _isLoading.value = false
            }
        }
    }

    val totalBalance: Double
        get() = accounts.value.sumOf { it.balance }
}
