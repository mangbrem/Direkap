package com.direkapin.app.data.repository

import android.util.Log
import com.direkapin.app.data.model.Account
import com.direkapin.app.data.model.Transaction
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class FinanceRepository {
    private val firestore = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()

    fun getTransactionsFlow(): Flow<List<Transaction>> = callbackFlow {
        val uid = auth.uid
        if (uid == null) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val listener = firestore.collection("transactions")
            .whereEqualTo("userId", uid) // Changed from user_id to match original js logic if needed or stay user_id based on ts interfaces
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("FinanceRepository", "Error getting transactions", error)
                    trySend(emptyList())
                    return@addSnapshotListener
                }

                if (snapshot != null) {
                    val transactions = snapshot.documents.mapNotNull { doc ->
                        try {
                            doc.toObject(Transaction::class.java)?.copy(id = doc.id)
                        } catch (e: Exception) {
                            Log.e("FinanceRepository", "Failed to parsing transaction ${doc.id}", e)
                            null
                        }
                    }.sortedByDescending { it.date } // sort descending
                    
                    trySend(transactions)
                }
            }

        awaitClose {
            listener.remove()
        }
    }

    fun getAccountsFlow(): Flow<List<Account>> = callbackFlow {
        val uid = auth.uid
        if (uid == null) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val listener = firestore.collection("accounts")
            .whereEqualTo("userId", uid) // Ensure matches Firestore structure
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("FinanceRepository", "Error getting accounts", error)
                    trySend(emptyList())
                    return@addSnapshotListener
                }

                if (snapshot != null) {
                    val accounts = snapshot.documents.mapNotNull { doc ->
                        try {
                            doc.toObject(Account::class.java)?.copy(id = doc.id)
                        } catch (e: Exception) {
                            Log.e("FinanceRepository", "Failed to parsing account ${doc.id}", e)
                            null
                        }
                    }
                    trySend(accounts)
                }
            }

        awaitClose {
            listener.remove()
        }
    }
}
