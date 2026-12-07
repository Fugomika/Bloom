# Finance: Reset saldo

## Masalahnya

Permintaan Eve: rajin mencatat di awal bulan, lalu lupa. Di bulan berikutnya saldo di app sudah tidak cocok dengan kenyataan, dan mengisi semua yang terlewat satu per satu terlalu repot, jadi akhirnya berhenti memakai.

## Cara kerjanya

Finance → **🔄 Reset saldo**. Isi dua hal:

- **Reset per tanggal**: default hari terakhir bulan lalu.
- **Saldo jadi**: default 0. Bisa juga diisi saldo asli di rekening.

App menambahkan **satu transaksi penyesuaian** di tanggal itu, sebesar selisih antara saldo tercatat sampai tanggal tersebut dan angka tujuan. Bulan lama ditutup di angka tujuan, dan bulan baru mulai dari situ. Transaksi bulan ini yang sudah dicatat tetap terhitung di atasnya.

Tidak ada yang dihapus. Kalau salah, hapus entri "Reset saldo"-nya dan saldo kembali seperti semula.

Catatan entri itu otomatis berisi **"Catatan terakhir {tanggal}"**, yaitu tanggal transaksi terakhir sebelum reset. Dari situ kelihatan di hari ke berapa pencatatan biasanya berhenti.

## Kenapa pakai kategori sendiri (`adjust`)

Penyesuaian bukan belanja dan bukan pemasukan. Kalau dicatat sebagai pengeluaran biasa, "pengeluaran bulan ini", grafik kategori, dan budget akan melonjak sebesar saldo yang di-reset. Karena itu transaksi berkategori `adjust`:

- **ikut** dihitung di saldo total;
- **tidak ikut** di pemasukan/pengeluaran bulanan, kategori, dan budget (Finance dan Dashboard), dan tidak ikut di `/hariini` bot Telegram.

Tidak perlu migrasi database: kolom `category` adalah teks bebas. Kategori ini tidak muncul di pilihan saat menambah transaksi biasa.

## File

- `src/utils/constants.js`: `ADJUST_CATEGORY`
- `src/components/finance/FinanceView.vue`: modal dan `doReset()`
- `src/components/dashboard/DashboardView.vue`, `worker/telegram.js`: mengecualikan `adjust` dari angka pengeluaran
