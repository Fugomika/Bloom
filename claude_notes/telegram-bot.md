# Bot Telegram: catat makan dan keuangan dari chat

## Apa yang dibuat

Bot **@blooming_sunflower_bot** ("Sunflower"). Kirim teks, foto makanan, foto struk, screenshot transfer, atau pesan suara, dan bot akan:

1. Mengubah suara jadi teks (Whisper di Cloudflare Workers AI).
2. Meminta Claude Haiku menentukan jenis pesannya: **makanan** (masuk Diet), **transaksi** (masuk Finance), **keduanya** (mis. "warteg 18rb nasi tahu tempe"), atau **lainnya** (dibalas saja).
3. Menyimpan entri. Foto makanan ikut diunggah ke Storage, jadi muncul di Diet.
4. Membalas dengan angka gizi, total hari itu dibanding target, dan nominal transaksinya.

Perintah:
- `/hariini`: rekap makan dan pengeluaran hari ini.
- `/batal`: hapus semua yang dicatat oleh pesan terakhir.

Kata waktu ikut dibaca. "Td malem …" yang dikirim siang masuk ke tanggal kemarin, dan "jam 10" yang dikirim jam 01.30 dianggap 22.00 kemarin.

## Tidak perlu VPS

Telegram mendorong setiap pesan ke `https://bloom.fugomika.dev/api/telegram/webhook` (mode **webhook**), jadi tidak perlu server yang terus menyala untuk *polling*. Worker yang sama dengan Bloom yang menerimanya.

Worker langsung membalas `200` ke Telegram, lalu memproses pesan di `ctx.waitUntil`. Panggilan AI butuh beberapa detik, dan Telegram akan mengirim ulang pesan kalau webhook lambat menjawab. Tanpa cara ini, satu pesan bisa tercatat dua kali.

## Menghubungkan akun

Bloom → Diet → **Hubungkan Telegram**:

1. App memanggil `/api/telegram/link` dengan token login. Worker memeriksa bahwa akunnya salah satu dari dua akun yang dipasangkan.
2. Worker membuat link `t.me/blooming_sunflower_bot?start=<kode>`. Kodenya berisi user id dan waktu kedaluwarsa (30 menit), ditandatangani HMAC. Kode ini tidak disimpan di mana pun; keasliannya dibuktikan oleh tanda tangannya.
3. Saat Start ditekan, bot memeriksa tanda tangan dan masa berlakunya, lalu menyimpan `telegram_links (tg_id → user_id)`.

Pesan dari akun Telegram yang belum terhubung langsung ditolak **sebelum** sampai ke AI, jadi orang asing yang menemukan bot tidak bisa menghabiskan kredit.

## Secret

| Secret | Dipakai untuk |
|---|---|
| `TELEGRAM_BOT_TOKEN` | memanggil API Telegram. Secret webhook dan kunci tanda tangan link **diturunkan** dari token ini (HMAC dengan label berbeda), jadi tidak perlu secret tambahan. |
| `SUPABASE_SERVICE_KEY` | menulis `meals`, `finance_transactions`, `telegram_links`, dan mengunggah foto. Bot tidak punya sesi login, jadi harus memakai key server. Key format baru (`sb_secret_…`) maupun JWT `service_role` lama sama-sama didukung. |
| `ANTHROPIC_API_KEY` | Claude, sama seperti tombol AI di Diet. |

Whisper memakai binding `AI` di `wrangler.jsonc`, jadi tidak perlu key.

**Mengganti token bot:** `/revoke` di BotFather → `npx wrangler secret put TELEGRAM_BOT_TOKEN` → klik **Hubungkan Telegram** sekali di Bloom. Endpoint link selalu mendaftarkan ulang webhook dengan secret dari token baru, jadi bot pulih sendiri. Endpoint ini hanya mendaftarkan webhook kalau dipanggil dari `https://`, supaya `wrangler dev` lokal tidak mengarahkan bot produksi ke localhost.

## Batasan

- **Album:** Telegram mengirim album sebagai satu pesan per foto, dan caption hanya menempel di salah satunya. Bot hanya membaca foto yang ber-caption, jadi satu kali makan tidak tercatat tiga kali. Album tanpa caption diabaikan. Kalau mau semua foto ikut dibaca, kirim satu per satu.
- **Pesan suara:** maksimal 3 menit.
- **Gambar:** maksimal sekitar 3,5 MB. Kirim sebagai foto, bukan file.
- **Finance per akun.** Berbeda dari Diet, transaksi Eve tidak terlihat dari akun Rush, dan sebaliknya.
- **Struk dan screenshot:** dibaca Claude dari gambar. Angka yang buram bisa salah, jadi cek balasan bot dan pakai `/batal` kalau perlu.

## File

- `worker/telegram.js`: webhook, link, setup, dan penanganan pesan
- `worker/ai.js`: prompt dan schema (untuk tombol AI di Diet dan untuk bot)
- `worker/supabase.js`: `authorize()` (memakai token pengguna) dan helper REST/Storage (memakai service key)
- `SUPABASE_MIGRATION_TELEGRAM.sql`: tabel `telegram_links` (pengguna hanya bisa membaca barisnya sendiri)
- `src/components/diet/DietView.vue`: tombol **Hubungkan Telegram** / **Telegram ✓**
