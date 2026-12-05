# Redesign: langit dan ladang bunga matahari

## Ide utamanya
Satu elemen yang menonjol, yaitu background `src/components/layout/SkyBackground.vue`; sisanya dibuat tenang. Langit berganti menurut jam perangkat (pagi 05–11, siang 11–15, sore 15–18.30, malam), dan matahari atau bulan bergeser mengikuti waktu. Semua langit sengaja terang, jadi teks gelap selalu terbaca tanpa perlu skema warna kedua. Semuanya SVG dan CSS, tanpa file gambar.

## Token (`src/assets/global.css`)
- Warna: tinta daun `--text`/`--sidebar`, kuning kelopak `--sun`.
- Font: `--display` (Bricolage Grotesque) dan `--body` (Plus Jakarta Sans). Ganti font cukup di sini; komponen tidak lagi menulis nama font sendiri.

## Perubahan tampilan
- Sidebar, top bar, dan bottom nav melayang; kuning hanya menandai posisi aktif.
- Dashboard dibuka dengan daftar "Today" (centang tetap di tempat), lalu satu strip angka.
- Kartu statistik gradien (Finance, Wardrobe, Books) jadi panel putih dengan angka berwarna.
- Empty state punya panel sendiri supaya tidak menimpa pemandangan.
- Widget Mac dan Android memakai warna yang sama.

## Hal teknis
`SkyBackground` memakai `z-index:-1`. Jangan beri `z-index` pada `.main`, karena modal di dalamnya akan tertutup bottom nav.

## Lapisan stiker (iterasi kedua)
- Garis tinta tebal + bayangan padat, ditulis sekali di bagian bawah `global.css` dengan awalan `#app` supaya menang atas style scoped komponen. Hati-hati dengan nama class umum: `.field` dipakai form login **dan** SVG ladang, jadi selalu pakai `.login-form .field`.
- Karakter SVG ada di `public/art/`; versi Android berupa vector drawable `widgets/android/res/drawable/art_*.xml`.
- Icon Android sekarang adaptive icon, kelopaknya sengaja melewati mask supaya bentuk icon terisi penuh.
- Tombol download APK: `src/components/ui/ApkButton.vue`.
