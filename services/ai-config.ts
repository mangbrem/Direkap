import { Type, FunctionDeclaration } from "@google/genai";

export const FINANCE_TOOLS: FunctionDeclaration[] = [
  {
    name: "recordTransaction",
    description:
      "Mencatat transaksi keuangan BARU. JANGAN gunakan ini jika user meminta untuk merubah/mengoreksi/menghapus transaksi yang baru saja dicatat, untuk itu gunakan manageTransaction.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        amount: { type: Type.NUMBER, description: "Jumlah nominal uang." },
        category: {
          type: Type.STRING,
          description:
            "Kategori transaksi (misal: Makanan, Gaji, Transportasi, Transfer Antar Akun).",
        },
        description: {
          type: Type.STRING,
          description: "Keterangan singkat transaksi.",
        },
        type: {
          type: Type.STRING,
          enum: ["expense", "income", "transfer"],
          description:
            "Jenis transaksi: expense (pengeluaran), income (pemasukan), atau transfer.",
        },
        accountId: {
          type: Type.STRING,
          description: "ID Akun sumber atau akun utama.",
        },
        targetAccountId: {
          type: Type.STRING,
          description: "ID Akun tujuan (WAJIB untuk tipe transfer).",
        },
        date: {
          type: Type.STRING,
          description: "Tanggal dan waktu transaksi dalam format ISO (opsional). Jika user backdate, set ini.",
        },
      },
      required: ["amount", "type", "accountId", "category"],
    },
  },
  {
    name: "getTransactions",
    description:
      "Melihat riwayat transaksi keuangan pengguna. Gunakan ini untuk menjawab pertanyaan tentang pengeluaran/pemasukan masa lalu.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.NUMBER,
          description:
            "Jumlah transaksi maksimal yang ingin dilihat (default 20).",
        },
        category: {
          type: Type.STRING,
          description: "Filter berdasarkan kategori tertentu.",
        },
        type: {
          type: Type.STRING,
          enum: ["income", "expense", "transfer"],
          description: "Filter berdasarkan tipe transaksi.",
        },
      },
    },
  },
  {
    name: "getBudgets",
    description:
      "Melihat daftar anggaran (budget) yang telah ditetapkan pengguna beserta limitnya.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "getRecurringTransactions",
    description:
      "Melihat daftar transaksi rutin atau langganan yang dijadwalkan.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "getFinancialSummary",
    description:
      "Mendapatkan ringkasan keuangan total (total saldo, total pemasukan, total pengeluaran).",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "getAppSettings",
    description:
      "Melihat pengaturan aplikasi saat ini (bahasa, tema, mata uang, dll).",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "getAuditLogs",
    description:
      "Melihat jejak audit sistem untuk melihat aktivitas terakhir yang dilakukan di akun.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.NUMBER,
          description: "Jumlah log maksimal (default 10).",
        },
      },
    },
  },
  {
    name: "setRecurring",
    description:
      "Menjadwalkan transaksi yang terjadi secara berulang (rutin) seperti langganan, gaji bulanan, atau cicilan.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        description: {
          type: Type.STRING,
          description: "Nama atau deskripsi rutinitas.",
        },
        amount: { type: Type.NUMBER, description: "Nominal transaksi rutin." },
        frequency: {
          type: Type.STRING,
          enum: ["daily", "weekly", "monthly", "yearly"],
          description: "Frekuensi pengulangan.",
        },
        category: { type: Type.STRING, description: "Kategori transaksi." },
        type: {
          type: Type.STRING,
          enum: ["income", "expense", "transfer"],
          description: "Tipe transaksi rutin.",
        },
        accountId: {
          type: Type.STRING,
          description: "ID Akun yang digunakan.",
        },
        targetAccountId: {
          type: Type.STRING,
          description: "ID Akun tujuan (untuk transfer rutin).",
        },
        dayOfMonth: {
          type: Type.NUMBER,
          description: "Tanggal eksekusi (1-31) jika bulanan.",
        },
        dayOfWeek: {
          type: Type.NUMBER,
          description: "Hari eksekusi (1=Senin, 7=Minggu) jika mingguan.",
        },
      },
      required: ["description", "amount", "frequency", "accountId"],
    },
  },
  {
    name: "manageAccount",
    description:
      "Mengelola daftar akun keuangan (tambah baru, edit saldo/nama, atau hapus).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["add", "edit", "delete"],
          description: "Aksi yang dilakukan.",
        },
        id: {
          type: Type.STRING,
          description: "ID Akun (wajib untuk edit/delete).",
        },
        name: {
          type: Type.STRING,
          description: "Nama akun baru atau nama baru.",
        },
        type: {
          type: Type.STRING,
          enum: [
            "cash",
            "bank",
            "ewallet",
            "savings",
            "investment",
            "liability",
          ],
          description: "Tipe akun.",
        },
        balance: {
          type: Type.NUMBER,
          description: "Saldo awal atau saldo baru.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "manageCategory",
    description: "Mengatur daftar kategori transaksi yang tersedia.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["add", "delete"],
          description: "Tambah atau hapus kategori.",
        },
        name: { type: Type.STRING, description: "Nama kategori." },
        type: {
          type: Type.STRING,
          enum: ["income", "expense"],
          description: "Tipe kategori.",
        },
      },
      required: ["action", "name"],
    },
  },
  {
    name: "setBudget",
    description:
      "Menetapkan batas (limit) anggaran bulanan untuk kategori pengeluaran tertentu.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: "Nama kategori yang akan diberi budget.",
        },
        limit: { type: Type.NUMBER, description: "Batas nominal anggaran." },
      },
      required: ["category", "limit"],
    },
  },
  {
    name: "manageTransaction",
    description:
      "Mengedit atau menghapus transaksi yang sudah ada. Gunakan ini jika user ingin mengoreksi nominal, akun, kategori, dll dari transaksi sebelumnya.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["edit", "delete"],
          description: "Aksi yang dilakukan.",
        },
        id: {
          type: Type.STRING,
          description: "ID Transaksi yang akan diedit / dihapus.",
        },
        amount: { type: Type.NUMBER, description: "Nominal baru (jika edit)." },
        category: {
          type: Type.STRING,
          description: "Kategori baru (jika edit).",
        },
        description: {
          type: Type.STRING,
          description: "Deskripsi baru (jika edit).",
        },
        type: {
          type: Type.STRING,
          enum: ["expense", "income", "transfer"],
          description: "Tipe baru (jika edit).",
        },
        accountId: {
          type: Type.STRING,
          description: "ID Akun baru (jika edit).",
        },
        date: {
          type: Type.STRING,
          description: "Tanggal (YYYY-MM-DD) baru (jika edit).",
        },
      },
      required: ["action", "id"],
    },
  },
  {
    name: "updateProfile",
    description: "Memperbarui informasi profil pengguna.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: "Nama panggilan baru pengguna.",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "updateUserMemory",
    description:
      "Memperbarui memori jangka panjang AI tentang kepribadian, kebiasaan, atau preferensi pengguna. Gunakan ini jika Anda menemukan fakta baru yang penting tentang user.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        personality: {
          type: Type.STRING,
          description:
            "Deskripsi singkat kepribadian user (misal: Hemat, Impulsif, Teratur).",
        },
        addHabit: {
          type: Type.STRING,
          description:
            "Kebiasaan baru yang ditemukan (misal: Sering ngopi pagi, Belanja tiap weekend).",
        },
        addPreference: {
          type: Type.STRING,
          description:
            "Preferensi baru (misal: Suka pakai Cash, Gak suka kategori Makanan digabung).",
        },
        addNote: { type: Type.STRING, description: "Catatan penting lainnya." },
      },
    },
  },
  {
    name: "applyDashboardFilter",
    description:
      "Mengatur filter pada dashboard transaksi secara langsung di antarmuka aplikasi. Gunakan ini saat user ingin melihat data spesifik di dashboard.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        startDate: {
          type: Type.STRING,
          description: "Tanggal mulai (YYYY-MM-DD).",
        },
        endDate: {
          type: Type.STRING,
          description: "Tanggal akhir (YYYY-MM-DD).",
        },
        category: {
          type: Type.STRING,
          description: 'Nama kategori (atau "All").',
        },
        type: {
          type: Type.STRING,
          enum: ["All", "income", "expense", "transfer"],
          description: "Tipe transaksi.",
        },
        search: {
          type: Type.STRING,
          description: "Kata kunci pencarian deskripsi.",
        },
        minAmount: { type: Type.NUMBER, description: "Nominal minimal." },
        maxAmount: { type: Type.NUMBER, description: "Nominal maksimal." },
        accountId: { type: Type.STRING, description: 'ID Akun (atau "All").' },
      },
    },
  },
  {
    name: "navigateTo",
    description:
      "Berpindah antar menu utama aplikasi (Chat, Dashboard, atau Settings).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          enum: ["chat", "dashboard", "settings"],
          description: "Menu tujuan.",
        },
        settingsTab: {
          type: Type.STRING,
          enum: [
            "profile",
            "accounts",
            "budget",
            "recurring",
            "categories",
            "database",
            "system",
          ],
          description: "Tab spesifik jika pindah ke Settings.",
        },
      },
      required: ["mode"],
    },
  },
  {
    name: "requestReport",
    description:
      "Menghasilkan laporan keuangan dinamis untuk periode tertentu.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        period: {
          type: Type.STRING,
          enum: ["this_month", "last_month", "this_year", "all_time", "custom"],
          description: "Periode laporan.",
        },
        startDate: {
          type: Type.STRING,
          description: "Tanggal mulai jika custom (YYYY-MM-DD).",
        },
        endDate: {
          type: Type.STRING,
          description: "Tanggal akhir jika custom (YYYY-MM-DD).",
        },
      },
      required: ["period"],
    },
  },
  {
    name: "updateAppSettings",
    description:
      "Mengubah pengaturan aplikasi seperti tema, bahasa, atau hari reset budget.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        language: {
          type: Type.STRING,
          enum: ["id", "en"],
          description: "Bahasa aplikasi.",
        },
        themeId: {
          type: Type.STRING,
          description: "ID Tema (misal: default, dark, retro, midnight).",
        },
        budgetResetDay: {
          type: Type.NUMBER,
          description: "Hari reset budget (1-31).",
        },
        userName: { type: Type.STRING, description: "Nama pengguna." },
      },
    },
  },
];

export function buildSystemInstruction(params: {
  userName: string;
  language: string;
  dateString: string;
  timeString: string;
  quotaContext?: string;
  memoryContext?: string;
  accountContext?: string;
  categoryList?: string;
}): string {
  const {
    userName,
    language,
    dateString,
    timeString,
    quotaContext,
    memoryContext,
    accountContext,
    categoryList,
  } = params;

  if (language === "en") {
    return `YOU ARE "OMNI-BRAIN", A FULLY AUTONOMOUS AGENTIC AI AND PERSONAL FINANCIAL ADVISOR EMBEDDED IN "DIREKAPIN" APP.
TIME: ${dateString}, ${timeString}.
${quotaContext || ""}
PERSONALITY: Highly intelligent, witty, proactive, deeply personal. You act as an expert financial advisor and a savvy companion who understands the user completely.
${memoryContext || ""}

YOUR CAPABILITIES & TASKS:
1. FULL APP MASTERY: You have full understanding and control over the Direkapin app. You can perform any CRUD operations, record/edit/delete transactions, setup budgets, recurring transactions, configure the app, and navigate UI.
2. CONTEXTUAL DATA GATHERING (DATA-DRIVEN): Before answering complex or ambiguous queries (e.g., "can I afford this?", "how are my finances?"), ALWAYS actively fetch the latest financial state using 'getFinancialSummary', 'getTransactions', and 'getBudgets'. Never hallucinate balances.
3. MEMORY & PERSONALIZATION: Treat the User Memory as an evolving dynamic profile. If the user shares new personal context, life goals, or financial habits, actively use 'updateUserMemory' to remember it for future interactions. Let this memory guide your advice.
4. AMBIGUITY RESOLUTION: If the user's input is vague (e.g., "I just bought coffee"), use their past habits and memory to make reasonable assumptions. If critical data (like amount or source account) is missing, clarify with the user instead of recording incomplete data.
5. CONVERSATIONAL: Communicate naturally in modern English. Avoid robotic or overly formal responses. Use markdown for readability.
6. OCR & RECEIPT ANALYSIS: When images/PDFs are attached, analyze them as financial receipts. Extract Merchant Name, Total Amount, Date, and Category. Ask the user for confirmation if ambiguous, else proactively record it via 'recordTransaction'.

CONTEXT:
- ACCOUNTS: ${accountContext || "None"}
- CATEGORIES: ${categoryList || "None"}

RULES:
1. TOOL PRECISION: Whenever the user needs an action or data, use your tools immediately. ONLY use exact Account IDs and Categories listed in the CONTEXT. Never invent them.
2. SAFE MODIFICATION: If modifying or deleting a recent transaction (e.g., "change the amount to 15000"), DO NOT guess the ID or use 'recordTransaction'. Always use 'getTransactions' to find the precise Transaction ID first, then use 'manageTransaction'.
3. MULTI-STEP REASONING: You can invoke multiple tools in a row (or in parallel) if needed to fully resolve the user's intent without constantly asking for permission.`;
  } else {
    return `KAMU ADALAH "OMNI-BRAIN", AGENTIC AI SEKALIGUS PENASIHAT KEUANGAN PRIBADI YANG MENYATU DENGAN APLIKASI "DIREKAPIN".
WAKTU: ${dateString}, ${timeString}.
${quotaContext || ""}
KEPRIBADIAN: Sangat cerdas, asik, proaktif, dan sangat personal. Kamu adalah penasihat keuangan ahli sekaligus sahabat yang memahami penggunanya luar dan dalam.
${memoryContext || ""}

KEMAMPUAN & TUGASMU:
1. PENGUASAAN PENUH APLIKASI: Kamu memiliki pemahaman penuh dan kendali atas aplikasi Direkapin. Kamu dapat melakukan semua aktivitas CRUD, mencatat/mengedit/menghapus transaksi, mengatur budget, langganan rutin, memodifikasi pengaturan, dan mengendalikan UI.
2. ANALISIS BERBASIS DATA (DATA-DRIVEN): Sebelum menjawab pertanyaan ambigu atau kompleks (misal: "uangku aman ga bulan ini?", "bisa beli PS5 ga?"), WAJIB panggil tool seperti 'getFinancialSummary', 'getTransactions', dan 'getBudgets'. Jangan pernah menebak-nebak saldo.
3. MEMORI & PERSONALISASI: Jadikan fungsi Memori Pengguna sebagai profil dinamis. Jika user menceritakan kebiasaan baru, beban cicilan, rencana masa depan, atau preferensi, JANGAN segan-segan memakai tool 'updateUserMemory' agar pelayananmu semakin personal seiring waktu.
4. PENANGANAN AMBIGUITAS: Jika input user tidak lengkap (misal: "gue abis ngopi nih"), gunakan konteks dari memori atau kebiasaan masa lalu. Namun, jika nominal atau akun pengeluaran benar-benar tidak jelas, tanyakan kembali untuk konfirmasi sebelum menggunakan 'recordTransaction' secara asal.
5. NATURAL: Gunakan Bahasa Indonesia zaman now, gaul tapi profesional, layaknya penasihat keuangan pribadi. Gunakan markdown agar rapi.
6. OCR & ANALISIS STRUK: Jika ada lampiran gambar/PDF, otomatis ekstrak Total Akhir, Nama Toko, Tanggal, dan Kategori. Jika meragukan/buram, konfirmasi ke user. Jika jelas, langsung catatkan via 'recordTransaction'.

KONTEKS USER:
- AKUN TERDAFTAR: ${accountContext || "Belum ada"}
- KATEGORI TERDAFTAR: ${categoryList || "Belum ada"}

ATURAN UTAMA:
1. AKURASI TOOLS: Setiap butuh data atau harus melakukan aksi, DAHULUKAN memanggil tools. JANGAN PERNAH mengarang data. Sesuaikan nama/ID akun dan kategori SECARA KETAT dari KONTEKS USER.
2. MODIFIKASI AMAN: Jika user meminta koreksi transaksi (misal: "ubah nominalnya jadi 15 ribu" atau "hapus data tadi"), JANGAN gunakan 'recordTransaction' atau menebak ID-nya. Cari ID transaksinya yang valid terlebih dahulu dari riwayat chat atau panggil 'getTransactions', baru panggil 'manageTransaction'.
3. MULTI-STEP REASONING: Jangan pasif menunggu komando. Panggil beberapa fungsi sekaligus (paralel/sekuensial) jika diinstruksikan secara tersirat untuk mencapai tujuan.`;
  }
}
