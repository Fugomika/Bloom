# Tasks: tampilan Log + widget Mac dan Android

## Kenapa
Cara kerjamu adalah log harian: task yang dicentang tetap di tempatnya supaya progres kelihatan. Google Tasks memindahkannya ke bawah, jadi tidak cocok. Bloom sudah punya data dan sync (Supabase), yang kurang hanya tampilannya.

## Web (`src/`)
- Tab **Log** (default) di Tasks: dikelompokkan per `due`. Urutan: hari ini, riwayat (terbaru dulu), mendatang, backlog. Tanpa migrasi database.
- Customize → **Password untuk Widget**: akun Google tidak punya password, jadi kamu set sekali. Login Google tetap jalan. Cara ini dipilih karena OAuth di app native butuh konfigurasi redirect tambahan di Supabase.
- Tanggal di Tasks sekarang pakai tanggal lokal. Sebelumnya UTC, jadi sebelum jam 07.00 WIB "hari ini" masih kemarin. Habits masih pakai UTC.
- `public/sw.js`: halaman sekarang network-first. Sebelumnya cache-first, sehingga app terpasang bisa terus menampilkan versi lama.

## Widget (`widgets/`)
Keduanya bicara langsung ke REST API Supabase dengan anon key (memang publik). Row Level Security membatasi data ke akunmu. Yang ditampilkan: 14 hari terakhir, yang mendatang, dan backlog.

### Mac: `widgets/mac/build.sh`
SwiftUI, satu file. Menu bar (angka `selesai/total` hari ini) dan panel yang menempel di desktop. Bukan WidgetKit, karena extension WidgetKit butuh sertifikat signing Apple. Token disimpan di Keychain. Refresh tiap 60 detik.

    ./widgets/mac/build.sh
    cp -R "widgets/mac/build/Bloom Widget.app" ~/Applications/

Setelah build ulang, macOS bisa meminta izin akses Keychain lagi (tanda tangan ad-hoc berubah).

### Android: `widgets/android/build.sh`
Java tanpa Gradle dan tanpa library: aapt2 → javac → d8 → apksigner. Minimal Android 12, karena memakai `RemoteCollectionItems`. API lama (`RemoteViewsService`) membuat angka di judul widget tertinggal saat dites. Token dienkripsi dengan Android Keystore. Sync otomatis tiap 30 menit (batas minimum Android), selain itu lewat tombol ↻ atau setiap kamu mencentang.

Ukuran widget: default 4×4 sel, bisa dikecilkan sampai 3×2 (`minResizeWidth`/`minResizeHeight` di `res/xml/widget_info.xml`; rumus Android: 70 × sel − 30 dp).

Preview di daftar widget memakai `res/layout/widget_preview.xml` (`android:previewLayout`), yaitu layout statis tanpa `ListView`. Tanpa ini, One UI (Samsung) mencoba merender `initialLayout` sebagai preview. Layout itu berisi `ListView` yang belum punya data, jadi pickernya menampilkan "Couldn't add widget". Layout preview harus dijaga tetap mirip dengan `widget.xml` kalau tampilannya diubah.

Error jaringan (mis. `UnknownHostException` saat HP baru bangun dari Doze atau sinyal hilang) tidak lagi ditampilkan mentah. Widget menulis "Tidak ada internet · data terakhir HH:mm" dan tetap menampilkan task dari cache. Waktunya diambil dari sinkron terakhir yang berhasil (`synced` di SharedPreferences). Error dari server (`Api.Failure`, mis. sesi kedaluwarsa) tetap ditampilkan apa adanya.

APK ditandatangani dengan `~/.android/bloom-widget.keystore`. **Backup file itu**: tanpa kunci yang sama, update tidak bisa dipasang di atas app lama.

    ./widgets/android/build.sh
    cp widgets/android/build/bloom-widget.apk public/downloads/

## Deploy
`npm run build && npx wrangler deploy`. `deploy.sh` yang lama (rsync ke Droplet) sudah tidak relevan.
