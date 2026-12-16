LYRICS MOTION — cara pakai

PASANG
1. Backup, lalu timpa plugins/downloader/lyricsmotion.js dengan file ini.
2. Di folder bot: npm install axios @napi-rs/canvas
3. Pastikan ffmpeg terpasang (cek: ffmpeg -version)
4. Restart bot.

COMMAND
.lyricsmotion <judul lagu> <mulai>-<selesai>
.lyricmotion  (alias)

CONTOH
.lyricsmotion about you 0:00-0:30
.lyricsmotion about you the 1975 1:00-1:30
.lyricsmotion about you          (otomatis 30 detik pertama lirik)

CATATAN
- Waktu pakai format mm:ss, klip 5 sampai 40 detik.
- Hanya satu video diproses dalam satu waktu.
- Lagu tanpa lirik tersinkron tidak bisa dibuat; coba tambahkan nama artis.
- Ganti "." sesuai prefix bot.
