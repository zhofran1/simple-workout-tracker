# LatihanKu

Aplikasi web pelacakan kebugaran pribadi **offline-first** untuk satu pengguna, dirancang dengan penyimpanan lokal penuh di browser (**IndexedDB** melalui **Dexie.js**) tanpa login, tanpa cloud, dan dapat dipasang sebagai Progressive Web App (PWA).

## Arsitektur & Modul Utama

- **`src/core/`**: Tipe data, validasi Zod, utilitas, dan logika bisnis murni:
  - `types.ts` — Model entitas, enumerasi status disiplin, dan tipe navigasi (`program | calendar | progress | settings`).
  - `dateKey.ts` — Parsing, validasi, dan rentang tanggal lokal (`YYYY-MM-DD`) bebas pergeseran UTC.
  - `discipline.ts` — Resolusi jadwal (override tanggal -> sesi tersimpan -> jadwal mingguan), evaluasi status harian, deduplikasi log latihan, dan kalkulasi streak.
  - `calculators.ts` — Kalkulasi BMI (kategori dewasa hanya untuk usia >= 18 tahun), volume latihan, dan pemformatan durasi.
  - `validation.ts` — Skema validasi formulir dan validasi ketat struktur backup JSON `latihanku-backup` (backupVersion 2, schemaVersion 2).
- **`src/data/`**:
  - `database/` — Skema Dexie v1–v3, migrasi non-destruktif (`migrations.ts`), serta inisialisasi `LatihanKuDatabase`.
  - `repository/` — `programRepository`, `workoutRepository`, `progressRepository`, `settingsRepository`, dan `backupRepository`.
  - `backup/` — `backupLogic.ts` untuk serialisasi, validasi integritas foreign key, pratinjau, dan penggabungan anti-duplikasi.
- **`src/features/`**:
  - `program/` — Manajemen split latihan, gerakan, variasi, target set/repetisi/beban, jadwal mingguan + hari istirahat, serta jadwal tanggal khusus (`dateScheduleOverrides`).
  - `calendar/` — Kalender aktivitas bulanan/mingguan, ringkasan streak, pelacak sesi latihan langsung (set, repetisi, beban, timer istirahat, catatan, rating 1–5), dan riwayat sesi lengkap.
  - `progress/` — Profil dasar, target tubuh opsional, catatan berat/tinggi/body fat/lingkar tubuh, BMI, dan grafik perkembangan berat badan.
  - `settings/` — Ekspor/impor JSON `latihanku-backup` v2 dengan pratinjau & transaksi atomik, preferensi aplikasi, info penyimpanan lokal, dan reset data aman.

## Menjalankan & Pengujian

```bash
# Pengembangan lokal (port 3000)
npm run dev

# Pemeriksaan tipe TypeScript
npm run lint

# Build produksi + aset PWA
npm run build

# Unit test logika inti & kompatibilitas backup JSON v2
npx --yes tsx --test src/core/*.test.ts src/data/backup/backupLogic.test.ts
```

## APK Android Lokal

Proyek Android dibungkus dengan Capacitor dan memuat aset web di dalam APK, jadi tidak memerlukan hosting atau server saat digunakan. Data latihan tetap tersimpan lokal di perangkat.

Dengan Android SDK Platform 37, Android Build Tools, dan Java 21 atau lebih baru yang tersedia, buat APK debug di Windows:

```bash
npm run android:apk
```

APK berada di `android/app/build/outputs/apk/debug/app-debug.apk`. APK debug dapat dipasang manual di Android; Android mungkin meminta izin memasang aplikasi dari sumber ini.

## Keamanan & Kompatibilitas Backup JSON

Seluruh data tersimpan secara lokal di IndexedDB browser perangkat ini. Fitur backup mempertahankan kompatibilitas penuh dengan format **`latihanku-backup`** (`backupVersion: 2`, `schemaVersion: 2`) beserta seluruh ID asli, relasi foreign key, timestamp, snapshot nama, variasi, status `isArchived`, status set selesai/belum selesai, catatan, dan nilai `null`.
