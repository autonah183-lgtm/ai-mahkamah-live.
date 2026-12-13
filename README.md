# AI Mahkamah Live — Fasa 1–8: Mahkamah 3D, Avatar, Suara, Otak AI, TikTok LIVE, Peranan, Perbicaraan, Pengurus LIVE & Ujian Sistem

Mahkamah jenayah moden Malaysia dalam 3D masa nyata (Three.js + WebGL), dibina untuk siaran **TikTok LIVE menegak 9:16**, dengan paparan desktop untuk pembangunan. Fasa 1 ialah persekitaran 3D: kamera, bilik dan semua perabot.

## Struktur fail

```
ai-mahkamah-live/
├── manifest.json            PWA: nama, ikon, display standalone (tanpa bar alamat)
├── sw.js                    PWA: service worker (cache luar talian; /api/ tidak disentuh)
├── icons/                   Ikon aplikasi 192, 512, maskable, apple-touch
├── index.html               Struktur halaman, import map Three.js, panel pembangunan
├── css/
│   ├── style.css            Susun atur 9:16 / desktop, lencana, zon TikTok, panel
│   ├── avatars.css          Gaya panel ujian avatar (Fasa 2)
│   ├── nametags.css         Gaya nama terapung
│   ├── speech.css           Gaya belon percakapan & panel suara
│   ├── brain.css            Gaya panel otak AI
│   ├── live.css             Gaya panel LIVE & animasi hadiah
│   └── trial.css            Gaya paparan & panel perbicaraan
├── js/
│   ├── pwa.js           Daftar service worker, butang Pasang aplikasi & Skrin penuh
│   ├── boot.js              Semakan WebGL & mesej ralat jika Three.js gagal dimuat
│   ├── main.js              Titik masuk: renderer, gelung render, kualiti & resolusi adaptif
│   ├── config.js            Ukuran bilik & SEMUA koordinat kerusi/meja (untuk Fasa 2)
│   ├── textures.js          Tekstur prosedural: kayu, panel, marmar, kulit, permaidani, baldu, jam, skrin, atlas papan tanda
│   ├── materials.js         Bahan PBR (kayu, kulit, marmar, logam emas/keluli, kristal)
│   ├── builder.js           Penggabung geometri statik (ribuan bahagian → ~45 draw call)
│   ├── lighting.js          Cahaya kunci berbayang, chandelier, cahaya sorot
│   ├── camera.js            Kamera utama tetap (komposisi menegak & mendatar)
│   ├── ui.js                Panel: paparan, kualiti, kecerahan, zon TikTok, statistik
│   ├── avatars/             ── FASA 2 ──
│   │   ├── rig.js           Rangka 19 tulang + SkinnedMesh avatar (dibina dalam kod)
│   │   ├── appearance.js    Rupa: Ketua Hakim, hakim jemputan, peguam L/P, orang awam rawak
│   │   ├── clips.js         Klip AnimationClip: idle, walk, duduk, bangun + lapisan additive
│   │   ├── controller.js    Animation controller setiap avatar (AnimationMixer, baris gilir)
│   │   ├── places.js        Tempat duduk, laluan pintu → kerusi, ketinggian lantai
│   │   ├── manager.js       Spawn, orang ramai, tukul hakim, bunyi, prop kerusi Ketua Hakim
│   │   ├── nametags.js      Nama terapung di atas kepala (billboard, elak bertindih)
│   │   └── testpanel.js     Panel ujian sementara
│   ├── speech/              ── FASA 3 ──
│   │   ├── voice.js         SpeechSynthesis: cari suara Melayu, suara lelaki, volume, kelajuan
│   │   ├── bubbles.js       Teks percakapan terapung di atas kepala penutur
│   │   ├── director.js      Giliran audio: satu penutur pada satu masa, teks serentak dengan suara
│   │   ├── speechpanel.js   Panel ujian: PLAY, STOP, kotak teks, demo sidang
│   │   └── chieftest.js     Fasa 3A: ujian suara Ketua Hakim
│   ├── brain/               ── FASA 3B: otak Ketua Hakim (tiada kod 3D) ──
│   │   ├── brain.js         Orkestrator: terima komen/viewer/arahan, giliran, pilih AI atau simulasi
│   │   ├── memory.js        Memori sesi LIVE (penonton, cadangan kes, kes semasa, transkrip)
│   │   ├── simulator.js     MOD SIMULASI: pengesan niat + templat ayat tanpa ulangan
│   │   ├── remote.js        Pelanggan backend AI (tiada kunci API di frontend)
│   │   ├── bridge.js        Sambung otak → belon teks, suara, gerak isyarat, skrin mahkamah
│   │   └── brainpanel.js    Panel ujian komen manual
│   ├── trial/               ── FASA 6: perbicaraan automatik ──
│   │   ├── engine.js        Urutan 8 sesi, giliran watak, jeda, undian juri, keputusan
│   │   ├── writer.js        Skrip simulasi: gaya setiap watak, premis hipotesis
│   │   ├── hud.js           Bar tajuk + SIMULASI, kemajuan sesi, cadangan, undian, keputusan
│   │   ├── trialpanel.js    Panel kawalan perbicaraan
│   │   └── trialtest.js     Ujian perbicaraan penuh (panel & npm test)
│   ├── manager/             ── FASA 7: pengurus LIVE automatik ──
│   │   ├── livemanager.js   Mesin keadaan sesi: buka, pilih kes, bicara, komen, tukar kes, pulih, tutup
│   │   ├── rotation.js      Giliran kes: cadangan penonton dulu, senarai admin, tempoh bertenang
│   │   ├── report.js        Laporan sesi (hanya data yang diterima, tiada pendapatan)
│   │   ├── managerhud.js    Cip status LIVE di skrin
│   │   ├── managerpanel.js  AUTO ON/OFF, PAUSE, RESUME, END SESSION, tetapan, laporan
│   │   └── managertest.js   Ujian senario penuh (panel & npm test)
│   ├── live/                ── FASA 4: TikTok LIVE ──
│   │   ├── normalize.js     Format acara seragam (dikongsi backend & pelayar) + penapis pendua
│   │   ├── sources.js       BackendSource (SSE) & BrowserSimSource (simulasi pelayar)
│   │   ├── pipeline.js      Pendua, streak hadiah, penapisan komen, had kadar AI, peranan, avatar
│   │   ├── roles.js         Konfigurasi ambang coin & katalog hadiah (tiada nilai lalai)
│   │   ├── giftfx.js        Animasi hadiah (kad streak + letupan di atas avatar)
│   │   ├── rolefx.js        Fasa 5: animasi khas peranan (tiang cahaya, gelang, sepanduk)
│   │   ├── autotest.js      Fasa 5: ujian automatik (panel & npm test)
│   │   ├── livepanel.js     Panel kawalan LIVE
│   │   └── viewers.js       Nama viewer dummy (Fasa 2)
│   └── courtroom/
│       ├── index.js         Menghimpun mahkamah + halo mentol + habuk dalam cahaya
│       ├── kit.js           Perabot: kerusi kulit, kerusi teater, bangku, meja, mikrofon, lampu
│       ├── structure.js     Lantai marmar, dinding kayu & plaster, tiang, tingkap, siling berpetak
│       ├── dais.js          Pentas tinggi, meja & 4 kerusi hakim, ruang Ketua Hakim, hakim jemputan, pendaftar, tukul
│       ├── floor.js         Meja peguam kiri/kanan, kandang saksi & tertuduh, juri 60 kerusi, penghadang, galeri
│       └── decor.js         Lambang keadilan, latar baldu, rak buku, pintu, jam dinding, skrin, chandelier, lampu dinding, pokok
├── server/                  ── FASA 3B: backend ──
│   ├── server.js            Hidang aplikasi + /api/health + /api/chief (Node.js 18+, tiada pakej)
│   ├── persona.js           Personaliti & arahan sistem Ketua Hakim AI
│   ├── live/
│   │   ├── connector.js     Penyambung TikTok LIVE read-only (auto sambung semula, pendua)
│   │   ├── simconnection.js Sambungan tiruan untuk username "simulasi"
│   │   └── selftest.js      Ujian kendiri penyambung (npm test)
│   └── .env.example         Contoh konfigurasi kunci API (salin ke server/.env)
├── tests/                   Ujian Node.js (npm test):
│   ├── roles.test.js        F5 hadiah & peranan
│   ├── trial.test.js        F6 perbicaraan
│   ├── manager.test.js      F7 pengurus LIVE
│   ├── view.test.js         F8 geometri kamera 9:16 (kerusi & nama dalam bingkai)
│   ├── security.test.js     F8 keselamatan & ketahanan backend
│   ├── e2e.test.js          F8 sesi LIVE penuh melalui backend sebenar (sambungan simulasi)
│   └── stress.test.js       F8 beban: 14,000 acara
├── package.json             npm start · npm test
└── README.md
```

## Cara menjalankan

Projek menggunakan modul ES, jadi **ia mesti dibuka melalui pelayan web**, bukan dengan klik dua kali fail (`file://`). Internet diperlukan untuk memuat Three.js r169 dari CDN jsDelivr.

**Pilihan utama: backend Node.js (aplikasi + otak AI)**

```bash
cd ai-mahkamah-live
node server/server.js      # atau: npm start
```

Buka `http://localhost:8080`. Tanpa kunci API, otak Ketua Hakim berjalan dalam MOD SIMULASI.

**Pilihan A: Python (paling mudah, simulasi sahaja)**

```bash
cd ai-mahkamah-live
python3 -m http.server 8080
```

Buka `http://localhost:8080` di Chrome.

**Pilihan B: Node.js**

```bash
cd ai-mahkamah-live
npx serve .
```

**Uji di telefon Android:** sambung telefon dan komputer ke Wi-Fi yang sama, jalankan pelayan seperti di atas, cari alamat IP komputer (`ipconfig` / `ifconfig`), kemudian buka `http://IP-KOMPUTER:8080` di Chrome Android.

## Cara menguji

1. Tunggu skrin "AI Mahkamah Live" selesai memuat. Mahkamah 3D akan dipaparkan dari kamera tetap.
2. **Paparan**: tekan *TikTok Live 9:16* atau *Desktop* (kekunci `L` / `D`). Telefon bermula dalam mod 9:16.
3. **Kualiti**: *Rendah / Sederhana / Tinggi* (kekunci `1` `2` `3`). Kualiti dipilih automatik mengikut peranti.
4. **Kecerahan**: gelangsar dedahan (exposure) 0.6–1.8.
5. **Zon UI TikTok** (kekunci `S`): tunjuk kawasan yang akan ditutup oleh komen, butang dan info hos TikTok, untuk semak komposisi.
6. **Sorok panel** (kekunci `H`): untuk rakaman bersih. Pada telefon, **ketik pentas 3 kali** untuk memaparkan panel semula.
7. Semak **Prestasi**: FPS, draw call, segi tiga dan resolusi. Konsol pelayar juga melaporkan bilangan bahagian 3D yang digabung.

Kamera adalah tetap: tiada pusingan, zum atau third-person.

## Fasa 2: avatar & animasi

**Apa yang ada semasa dibuka:** Ketua Hakim berdiri di ruang tengah, seorang peguam di setiap meja, 30 juri, dan penonton di galeri (18 / 36 / 54 mengikut kualiti).

**Panel "Ujian avatar":**

- *Spawn*: Ketua Hakim, Hakim Jemputan, Peguam lelaki/perempuan, Juri +1, Isi semua juri. Tandakan *Masuk dengan berjalan* supaya watak keluar dari pintu dan berjalan ke tempatnya.
- *Kerusi hakim jemputan*: tempat khas, atau Hakim I–IV di atas pentas (naik tangga sisi).
- *Kawal avatar*: pilih watak, kemudian Idle, Berjalan, Masuk, Duduk, Berdiri, Bercakap (tekan lagi untuk berhenti), Angkat tangan, Minta diam, Tunjuk, Angguk, Reaksi, Berhujah (peguam: berdiri → bercakap → duduk).
- *Ketuk tukul (G)*: Ketua Hakim mengetuk tukul tiga kali, dengan bunyi dan tukul Fasa 1 bergerak.
- *Hentikan* menghentikan animasi lapisan dan kembali idle; *Jeda* membekukan avatar.
- *Juri & penonton*: angkat tangan, bereaksi, bertepuk. Setiap orang bermula pada masa dan kelajuan berbeza.

**Teknikal:**

- Setiap avatar ialah `THREE.SkinnedMesh` dengan `THREE.Skeleton` 19 tulang (pinggul, tulang belakang, dada, leher, kepala, rahang, lengan, tangan, paha, betis, kaki).
- Animasi dimainkan oleh `THREE.AnimationMixer`. Klip asas (idle, walk, sitDown, standUp, idleSit) bertukar dengan *crossfade*. Klip *additive* (talk, raise, silence, point, nod, shake, clap, shock, gavel) ditindih di atas postur berdiri atau duduk.
- Animation controller: `AIMahkamah.avatars.play(avatar, 'idle' | 'walk' | 'enter' | 'sit' | 'stand' | 'talk' | 'gesture' | 'react' | 'gavel')`.
- Kaki tidak menembusi lantai: ketinggian lantai dikira untuk pentas, tangga, platform Ketua Hakim dan platform hakim jemputan. Kitaran jalan direka supaya kaki sentiasa di atas y = 0.
- Android: semua avatar berkongsi dua bahan sahaja (warna verteks), orang ramai menggunakan bahan Lambert yang lebih ringan dan geometri lebih ringkas, dan mixer orang ramai dikemas kini setiap 2–3 bingkai pada kualiti Sederhana/Rendah. Avatar tidak membuang bayang ke peta bayang statik; watak utama menggunakan bayang bulat di kaki.
- Tambahan Fasa 2 pada babak: kerusi Ketua Hakim di belakang ruang berdiri (untuk animasi duduk). Tiada objek Fasa 1 diubah atau dialihkan.

**Tentang model:** avatar sekarang ialah *placeholder* bertulang yang dibina sepenuhnya dalam kod, jadi tiada lesen aset diperlukan dan ia berfungsi tanpa muat turun. Model GLB sebenar (contohnya daripada Quaternius atau Kenney, lesen CC0) boleh menggantikannya kemudian. Tulang model itu perlu dipetakan kepada nama tulang dalam `avatars/rig.js`, atau animasi model itu sendiri digunakan.

### Nama terapung (username)

- Setiap avatar mempunyai `avatar.username`. Ketua Hakim memaparkan **KETUA HAKIM**, hakim jemputan **HAKIM JEMPUTAN + @nama**, peguam **PEGUAM + @nama**, juri dan penonton **@nama**.
- Label diikat pada tulang kepala (3D anchor), diunjurkan ke skrin setiap bingkai, jadi ia mengikut kepala ketika berjalan, duduk atau mengangguk, dan sentiasa menghadap kamera.
- Latar separa telus dan garis luar pada teks memastikan nama jelas dibaca.
- Elak bertindih: label disusun ikut keutamaan (Ketua Hakim, hakim jemputan, peguam, avatar dipilih, viewer baru, juri, penonton). Label yang bertembung dianjak ke atas dengan garis penunjuk; jika masih bertembung, ia disorok sementara. Mod *Bergilir* menukar nama orang ramai yang dipaparkan setiap 6 saat; viewer baru dipaparkan selama 9 saat.
- Nama muncul dan hilang sendiri apabila avatar masuk, keluar dari dinding pintu, atau dibuang.
- Data dummy: `js/live/viewers.js` menjana username gaya TikTok Malaysia. Panel: isi *Username viewer* sebelum spawn, *Tukar nama terpilih*, *Viewer masuk / keluar*, dan *Mula simulasi LIVE* (viewer masuk dan keluar secara rawak setiap 2–4 saat).
- Sambungan TikTok kelak: panggil `AIMahkamah.avatars.viewerJoin(uniqueId)` apabila viewer masuk, `viewerLeave(avatar)` apabila keluar, dan `setUsername(avatar, uniqueId)` untuk menukar nama. Semua `spawn…()` menerima `{ username }`.

## Fasa 3: kamera, suara & teks percakapan

**Kamera (zum keluar):** kamera tetap kini berada di belakang dinding belakang mahkamah. Satah dekat (near plane) dikira supaya dinding belakang dan pintu utama dipotong keluar dari pandangan. Dalam 9:16: siling di ~10% atas (kawasan info hos TikTok), lambang dan pentas di bahagian atas, Ketua Hakim, peguam dan juri di tengah, galeri di bahagian bawah. Kamera tetap tidak boleh diputar.

**Percakapan:** mulut avatar tidak lagi dianimasikan (tiada lip-sync). Semasa watak bercakap, belon teks muncul di atas kepalanya dengan nama dan peranan (KETUA HAKIM, HAKIM JEMPUTAN · @nama, PEGUAM · @nama, JURI · @nama). Belon muncul apabila audio bermula, perkataan diserlahkan mengikut suara, dan belon naik lalu pudar apabila audio selesai. Watak juga menggerakkan kepala dan tangan semasa bercakap.

**Suara AI:** `SpeechSynthesis` pelayar (percuma, tiada API key, tiada ElevenLabs).

- Suara Bahasa Melayu (`ms-MY`) dicari dahulu; jika tiada, suara Indonesia; jika tiada, suara lalai.
- Pilihan *Gunakan suara lelaki*: guna suara lelaki jika ada; jika peranti hanya ada suara wanita, nada direndahkan.
- Watak lelaki (Ketua Hakim, peguam lelaki) mendapat nada lebih rendah secara automatik.
- Kawalan kelantangan & kelajuan disimpan dalam pelayar.
- Giliran audio: ayat baru menunggu sehingga ayat semasa tamat, jadi suara tidak pernah bertindih. Ayat panjang dipecah supaya Chrome tidak terhenti.
- Jika pelayar tiada `SpeechSynthesis`, teks tetap dipaparkan mengikut anggaran masa.

**Android Chrome:** suara Melayu bergantung pada enjin Text-to-speech telefon. Jika status panel berkata tiada suara Melayu: *Tetapan → Pengurusan am / Kebolehcapaian → Output teks-ke-pertuturan → Google → Pasang data suara → Bahasa Melayu*, kemudian muat semula halaman. Ketik PLAY sekali dahulu, kerana pelayar hanya membenarkan audio selepas sentuhan pengguna.

**Ujian:** panel *Suara & percakapan*: pilih penutur, taip ayat, tekan **PLAY** (tekan berulang kali untuk menambah ke giliran) atau **STOP** (hentikan dan kosongkan giliran). *Demo sidang* memainkan beberapa watak bercakap bergilir-gilir dengan tukul, isyarat dan reaksi juri.

**API untuk fasa seterusnya:** `AIMahkamah.speech.say(avatar, 'teks')` (kembalikan Promise apabila selesai), `AIMahkamah.speech.stopAll()`.

## Fasa 3A: ujian suara Ketua Hakim

Bahagian paling atas panel: **UJI SUARA KETUA HAKIM**, **HENTIKAN SUARA**, **UJI SEMULA**. Ayat ujian:

> Selamat datang ke AI Mahkamah Live. Mahkamah kini bersidang. Semua penonton dipersilakan mengambil tempat. Kita akan membincangkan satu kes yang bakal membuka persoalan.

- Suara dipilih daripada `speechSynthesis.getVoices()`: Bahasa Melayu Malaysia (`ms-MY`) diutamakan, kemudian suara Melayu lain. Suara yang anda pilih dalam senarai *Suara* digunakan jika ia suara Melayu.
- Gaya Ketua Hakim: kelajuan 0.85 (sederhana perlahan) dan nada rendah, untuk gaya narator dokumentari yang serius.
- Panel memaparkan nama suara, bahasa, jenis (tempatan atau rangkaian), dan sama ada ia suara lelaki. Pelayar tidak memberitahu jantina suara, jadi "lelaki" hanya disahkan jika nama suara menyatakannya (contohnya *Microsoft Osman* pada Edge). Jika tidak, panel berkata ia tidak dapat dipastikan, dan nada direndahkan ke 0.70 dengan nota bahawa ini bukan suara garau sebenar.
- Jika tiada suara Bahasa Melayu, panel memaparkan bahawa suara yang sesuai belum tersedia, dan belon teks dipaparkan tanpa suara.
- Suara lama sentiasa dihentikan sebelum suara baharu dimainkan. *Senarai suara pada peranti ini* menunjukkan semua suara yang dilaporkan oleh pelayar.

**Ujian di telefon Android:** buka projek dalam Chrome, ketik **UJI SUARA KETUA HAKIM**, kemudian baca baris *Suara dipilih* dan *Bahasa* dalam panel.

## Fasa 3B: otak AI Ketua Hakim

Panel paling atas: **Otak AI Ketua Hakim**.

**Mod semasa dipaparkan dengan jelas:**

- **MOD SIMULASI: bukan AI sebenar.** Ini lalai. Otak mengesan niat komen (salam, soalan kes, cadangan, soalan kenapa, kata kesat, isu undang-undang sebenar…) dan memilih ayat daripada himpunan templat Bahasa Melayu tanpa mengulang ayat yang baru digunakan. Percuma, tanpa internet.
- **AI SEBENAR aktif.** Hanya apabila `server/server.js` berjalan DAN `server/.env` mempunyai kunci API serta `AI_MODEL`. Jika panggilan AI gagal, ayat itu dijana oleh simulasi dan log menandakannya.

**Apa yang otak buat:** jawab komen (menyebut @nama), umumkan penonton baru (dikumpul setiap 5 saat), kendalikan sidang (Buka sidang → Minta cadangan kes → Pilih kes → Ulas kes → Tangguh), terima cadangan `kes: tajuk` dan undi nombor, ingat konteks sesi (siapa sudah memberi salam, amaran kata kesat, kes semasa, cadangan, transkrip). Skrin dalam mahkamah memaparkan fasa dan kes semasa.

**Tiada pertindihan:** otak memproses satu acara pada satu masa dan menunggu suara + belon selesai. Jika komen membanjiri, hanya 4 terkini disimpan (cadangan, undi, soalan dan isu undang-undang diutamakan).

**Ujian manual (tanpa TikTok):** taip nama pengguna & komen, kemudian *HANTAR KOMEN KEPADA AI*, atau tekan komen ujian siap. *Komen automatik* membuat penonton dummy menghantar komen setiap 7–15 saat. Log perbualan menunjukkan setiap jawapan dan sumbernya (AI atau simulasi).

**Mengaktifkan AI sebenar (berbayar, pilihan):**

1. Salin `server/.env.example` kepada `server/.env`.
2. Isi `AI_PROVIDER` (`anthropic` atau `openai`), kunci API yang sepadan, dan `AI_MODEL` (nama model daripada dokumentasi penyedia).
3. Jalankan `node server/server.js`. Terminal akan memaparkan `Otak AI: AKTIF`.
4. Tekan *Semak semula backend AI* dalam panel.

Kunci API hanya dibaca oleh pelayan dan tidak pernah dihantar ke pelayar. `server/.env` disenaraikan dalam `.gitignore`. Pelayan juga menghadkan permintaan AI (lalai 30 seminit) untuk kawalan kos.

**API untuk sambungan TikTok kelak:** `AIMahkamah.brain.comment(username, teks)`, `AIMahkamah.brain.viewerJoined(username)`, `AIMahkamah.brain.command('open' | 'askCases' | 'pickCase' | 'hearing' | 'adjourn' | 'idle')`.

## Fasa 4: integrasi TikTok LIVE (read-only)

### Keperluan backend & hosting

- **Backend Node.js wajib** untuk LIVE sebenar. Pelayar tidak boleh menyambung terus ke TikTok.
- **Pilihan disyorkan (percuma):** jalankan backend pada komputer yang sama dengan TikTok LIVE Studio, atau komputer dalam Wi-Fi yang sama dengan telefon. Buka aplikasi melalui alamat pelayan itu.
- **GitHub Pages tidak boleh menjalankan backend Node.js.** Ia hanya menghidangkan fail statik, jadi di sana aplikasi hanya boleh berjalan dalam mod simulasi.
- **Hosting dalam talian (pilihan, mungkin berbayar):** VPS atau platform Node.js yang berjalan berterusan. Pelan percuma kebanyakan platform "tidur" apabila tidak aktif dan memutuskan sambungan LIVE. Tiada langganan dibuat oleh projek ini; nilai kos sendiri dahulu.
- **Pelayan tandatangan Euler Stream:** `tiktok-live-connector` menggunakan pelayan pihak ketiga ini untuk menandatangani sambungan. Had kadar komuniti adalah percuma; kunci API Euler (`EULER_API_KEY`, pilihan, mungkin berbayar) menaikkan had itu.
- **Risiko:** `tiktok-live-connector` ialah projek tidak rasmi (reverse engineering), tiada kaitan dengan TikTok, dan boleh berhenti berfungsi apabila TikTok berubah. Gunakan atas tanggungan sendiri dan semak terma TikTok.

### Pemasangan

```bash
cd ai-mahkamah-live
npm install          # memasang tiktok-live-connector
npm test             # ujian kendiri penyambung (tanpa internet)
npm start            # http://localhost:8080
```

### Cara guna

1. Panel **TikTok LIVE · Fasa 4** → pilih **TikTok sebenar (backend)**.
2. Taip username TikTok **pemilik LIVE** (tanpa login, tanpa kata laluan). Mulakan LIVE di TikTok dahulu.
3. Tekan **CONNECT**. Status bertukar kepada *Bersambung · LIVE SEBENAR* hanya selepas TikTok menerima sambungan.
4. **DISCONNECT** memutuskan sambungan dan menghentikan sambung semula automatik.

Taip `simulasi` sebagai username untuk menguji keseluruhan rantaian backend → pelayar tanpa LIVE. Pilihan **Simulasi pelayar** pula berfungsi tanpa backend langsung.

### Apa yang berlaku apabila acara masuk

- **Komen:** username + teks dipaparkan dalam panel. Komen ditapis dahulu: pautan, emoji sahaja, spam huruf, ulangan, terlalu panjang. Kata kesat dihantar bertopeng supaya Ketua Hakim memberi amaran. Kemudian komen dihantar ke otak AI Fasa 3B, yang menjawab melalui belon teks + suara sedia ada. Had kadar: satu komen ke AI setiap 3.5 s, 15 s setiap pengguna, dan tidak lebih 3 dalam giliran. Komen lain tetap dipaparkan. Cadangan `kes:` dan undi sentiasa direkod.
- **Hadiah:** pemberi, nama hadiah, bilangan dan nilai coin dibaca (coin hanya jika data TikTok menyediakannya; tidak pernah diteka). Hadiah streak dipapar sebagai kiraan langsung dan hanya dikira apabila streak tamat (`repeatEnd`), dengan tamat masa keselamatan 15 s. Animasi kad hadiah + letupan di atas avatar, dan Ketua Hakim mengucapkan terima kasih.
- **Peranan:** penonton biasa → juri rakyat → peguam → hakim jemputan, berdasarkan jumlah coin sesi atau nama hadiah tertentu. **Semua ambang bermula kosong.** Tetapkan dalam panel; selagi kosong, hadiah tidak menukar peranan. Butang *Isi contoh nilai ujian* hanya mengisi borang untuk ujian.
- **Avatar:** penonton yang masuk/komen duduk di galeri; juri di ruang juri; peguam berjalan ke meja peguam; hakim jemputan ke tempat khas kemudian kerusi Hakim I–IV (5 tempat). Satu avatar setiap username (tiada berganda). Kerusi penuh: lihat senarai menunggu (Fasa 5).
- **Like & penonton:** jumlah dipaparkan; Ketua Hakim mengucapkan terima kasih setiap 1,000 like.

### Ketahanan

- Auto sambung semula dengan backoff 5 → 10 → 20 → 40 → 60 s; berhenti jika LIVE tamat atau DISCONNECT ditekan. Acara daripada sambungan lama diabaikan.
- Pendua ditapis dua kali: di backend (ID mesej) dan di pelayar.
- Tiada kunci atau token dihantar ke pelayar; backend hanya menghantar acara & status.
- Nota keselamatan rangkaian: sesiapa dalam Wi-Fi yang sama boleh membuka panel dan menekan CONNECT/DISCONNECT. Jalankan di rangkaian yang dipercayai.

## Fasa 5: hadiah & peranan automatik

Sekali admin menetapkan konfigurasi, semua pelantikan berjalan sendiri tanpa admin memilih pengguna.

**Konfigurasi admin (panel LIVE → Admin):**

- **Ambang coin terkumpul** untuk juri, peguam dan hakim jemputan. Kosong = belum ditetapkan.
- **Katalog hadiah:** setiap hadiah yang diterima semasa LIVE disenaraikan secara automatik (boleh juga ditambah manual sebelum LIVE). Untuk setiap hadiah:
  - *Coin data*: nilai daripada TikTok. Sentiasa diutamakan.
  - *Coin admin*: nilai anda sendiri, hanya digunakan jika TikTok tidak memberi nilai.
  - *Kategori*: hadiah itu terus melantik peranan tertentu (contohnya hadiah X → hakim jemputan).
  - Hadiah tanpa nilai data dan tanpa nilai admin tidak dikira. Tiada hadiah dianggap sama nilai.
- **Lepaskan kerusi tidak aktif** (pilihan, minit): kerusi pengguna yang tidak berkomen/like/hadiah diberi kepada senarai menunggu.

**Peraturan automatik:**

- Peranan disimpan sepanjang LIVE dan hanya naik taraf (penonton → juri → peguam → hakim jemputan).
- Kapasiti: galeri 110, juri 60, peguam 4, hakim jemputan 5. Kerusi kosong atau kerusi avatar dummy diguna dahulu.
- **Kerusi penuh → senarai menunggu.** Tiada pengguna LIVE ditolak keluar. Sementara menunggu, pengguna duduk di tahap lebih rendah yang ada ruang.
- Apabila kerusi kosong (contohnya peguam naik taraf ke hakim), pengguna menunggu dengan coin tertinggi (kemudian paling awal) didudukkan secara automatik, dan Ketua Hakim memanggil namanya.
- Ketua Hakim menyebut nama pemberi, berterima kasih, dan mengumumkan peranan baharu atau giliran menunggu. Semua melalui giliran suara yang sama (tiada pertindihan).
- **Animasi khas:** penonton melambai; juri mengangkat tangan dan mengangguk; peguam dan hakim jemputan berjalan dari pintu ke kerusi. Tiang cahaya dan gelang berwarna di kerusi baharu, sepanduk "JURI RAKYAT / PEGUAM DILANTIK / HAKIM JEMPUTAN", dan Ketua Hakim mengetuk tukul untuk hakim jemputan baharu.
- **LIVE tamat** (atau butang *Tamatkan sesi LIVE*): avatar LIVE dibuang, peranan/coin/senarai menunggu/memori otak dikosongkan untuk LIVE seterusnya. Jika halaman dimuat semula semasa LIVE sebenar yang sama, peranan dipulihkan.

**Ujian automatik:** butang *Jalankan ujian automatik* (panel) atau `npm test`. 12 semakan: pendua, streak, naik taraf, hadiah tanpa nilai, kategori hadiah, kerusi peguam & hakim penuh, senarai menunggu diisi automatik, tiada avatar berganda, dan pengosongan sesi. Ujian menggunakan data simulasi; ia tidak membuktikan hadiah TikTok sebenar.

## Fasa 6: perbicaraan automatik

Panel paling atas: **Perbicaraan automatik**. Tekan **MULA PERBICARAAN**; selebihnya berjalan sendiri.

**Urutan:** pemilihan kes → 1 Pembukaan kes → 2 Latar belakang → 3 Hujah pendakwaan → 4 Hujah pembelaan → 5 Soal jawab → 6 Pandangan hakim jemputan → 7 Undian juri rakyat → 8 Rumusan Ketua Hakim. Antara sesi ada sepanduk "Sesi seterusnya" dan jeda pendek.

**Pemilihan kes:** jika tajuk tidak diisi, Ketua Hakim meminta cadangan (`kes: tajuk`) selama tempoh yang ditetapkan. Cadangan disimpan bersama username, tajuk sama dikira sebagai sokongan (bukan pendua), dan penonton menyokong dengan menaip nombor cadangan. Cadangan paling banyak sokongan dipilih; tajuk yang sudah dibicarakan tidak diulang. Tiada cadangan → mahkamah memilih tajuk rekaan sendiri.

**Watak (semua AI SIMULASI, setiap satu dengan gaya & suara sendiri):** Ketua Hakim (tegas, mengawal prosiding), Pendakwa Raya AI (laju, menekan), Peguam Bela AI (tenang, keraguan munasabah), Hakim Jemputan AI (pandangan bebas), Juri rakyat. Belon teks menunjukkan nama watak + "AI", supaya avatar viewer yang duduk di kerusi itu tidak disalah anggap bercakap. Peguam berdiri ketika berhujah dan duduk semula; Ketua Hakim mengetuk tukul pada pembukaan, undian dan keputusan.

**Interaktif:** semasa perbicaraan, otak Fasa 3B dijeda. Komen dan hadiah disimpan, kemudian pada setiap jeda antara sesi Ketua Hakim menjawab satu komen paling relevan dan hadiah yang tertunda. Soalan galeri disimpan untuk sesi soal jawab. Jika tiada komen, perbicaraan tetap berjalan.

**Undian juri:** taip `1` / `bersalah` atau `2` / `tidak bersalah` (undi terakhir setiap pengguna dikira). Undian **juri rakyat** (peranan Fasa 5) menentukan keputusan; juri dummy boleh turut mengundi (dilabel undi juri simulasi); undian galeri dipapar berasingan dan tidak dikira. Seri → memihak tidak bersalah.

**Keselamatan fakta:**

- Semua hujah ditulis sebagai hipotesis ("dalam simulasi ini…"). Tiada bukti, saksi, nama atau keputusan mahkamah sebenar direka. Label **SIMULASI** pada bar atas dan setiap belon hujah.
- Tajuk yang mungkin merujuk perkara sebenar dikesan dan diberi amaran. Tandakan **kes sebenar** untuk penafian khas; hanya fakta yang admin masukkan dengan sumber (`fakta | sumber`) disebut, dengan label **FAKTA · sumber**.
- Aplikasi tidak mencari fakta di internet; sumber dipilih dan disemak oleh admin.
- Jika AI sebenar dikonfigurasi (Fasa 3B), hujah dijana melalui `/api/trial` dengan peraturan fakta yang sama; jika gagal, templat simulasi digunakan.

**Ujian:** butang *Uji perbicaraan penuh* (panel) atau `npm test`: pemilihan kes ikut sokongan, 8 sesi mengikut urutan, setiap watak bercakap, label SIMULASI, tiada dialog bertindih, soalan galeri dijawab, hadiah ditangguh, undian juri LIVE vs galeri, keputusan selaras undian, kes sebenar dengan fakta bersumber, dan HENTIKAN.

## Fasa 7: pengurus LIVE automatik

Panel paling atas: **Pengurus LIVE automatik**. Hidupkan **AUTO MODE ON**, kemudian sambung ke LIVE dalam panel TikTok LIVE. Selepas itu aplikasi mengendalikan sesi sendiri.

**Penting:** aplikasi **tidak** memulakan atau menamatkan TikTok LIVE. Anda masih menekan *Go LIVE* / *End* dalam TikTok seperti biasa; aplikasi hanya *mengesan* sambungan read-only dan bertindak balas.

**Keadaan sesi (cip di skrin):** mati → menunggu sambungan → menunggu penonton → pembukaan → pemilihan kes → perbicaraan → undian juri → keputusan → sesi komen → pertukaran kes → … → penutupan → tamat. Juga *terputus sementara* bila sambungan hilang.

| Peralihan | Syarat masuk / keluar |
|---|---|
| menunggu sambungan → menunggu penonton | Backend melaporkan sambungan LIVE berjaya |
| menunggu penonton → pembukaan | Cukup penonton (tetapan minimum) **atau** tempoh menunggu maksimum tamat |
| pembukaan → pemilihan kes | Ketua Hakim selesai salam pembukaan (penonton baharu disambut sekali gus) |
| pemilihan kes → perbicaraan | Kes dipilih daripada cadangan penonton; jika tiada, senarai admin; jika tiada, tajuk simulasi |
| perbicaraan → undian → keputusan | Ikut 8 sesi Fasa 6 |
| keputusan → sesi komen | Keputusan diumumkan; Ketua Hakim menjawab komen selama tempoh ditetapkan |
| sesi komen → pertukaran kes | Masa tamat; jika had kes sesi dicapai → penutupan |
| mana-mana → terputus sementara | Sambungan terputus; perbicaraan **dijeda**, tiada dialog baharu |
| terputus → keadaan asal | Sambungan pulih; perbicaraan **disambung dari sesi yang sama**, tidak bermula semula |
| terputus → penutupan | Tidak pulih dalam masa pemulihan (lalai 180 s) |
| mana-mana → penutupan → tamat | TikTok melaporkan LIVE tamat, atau admin tekan END SESSION |

**Giliran kes:** cadangan penonton dengan sokongan diutamakan; tajuk yang baru dibicarakan diberi tempoh bertenang (4 kes / 60 minit) supaya tidak berulang. Senarai admin boleh diedit dalam panel.

**Penonton:** sambutan dikumpulkan (bukan seorang demi seorang), komen lama dibuang selepas perbicaraan, peranan dan avatar LIVE dikosongkan selepas sesi tamat supaya LIVE seterusnya bermula bersih.

**Pemulihan:** jika halaman dimuat semula ketika AUTO aktif (dalam 2 jam), mod auto dihidupkan semula dan menunggu sambungan.

**Laporan sesi:** masa mula/tamat, tempoh bersambung & terputus, komen, hadiah, coin (hanya nilai dalam katalog anda), like, kes (selesai / tidak lengkap + keputusan + undian), ralat. Jumlah penonton hanya dipapar jika TikTok menghantarnya. **Pendapatan tidak dikira** dan tiada angka direka. Laporan boleh disalin; 5 laporan terakhir disimpan dalam pelayar.

**Kawalan admin:** AUTO MODE ON/OFF, PAUSE (jeda perbicaraan & ucapan), RESUME, END SESSION (penutupan dengan sopan; tidak menamatkan LIVE TikTok).

**Ujian:** butang *Uji pengurus LIVE* (disekat semasa LIVE sebenar) atau `npm test`: LIVE bermula, penonton masuk, dua perbicaraan berturut, pertukaran kes, sambungan terputus & pulih, PAUSE/RESUME, LIVE tamat, laporan, dan masa pemulihan tamat. Semua menggunakan **sumber simulasi** — belum diuji dengan TikTok LIVE sebenar.

## Fasa 8: ujian sistem & pengoptimuman

`npm test` kini menjalankan 9 set ujian (tanpa internet, tanpa TikTok sebenar):

| Set | Apa yang diuji | Keputusan |
|---|---|---|
| selftest | Penyambung LIVE: acara, pendua, sambung semula | 9/9 |
| roles | Hadiah, coin, peranan, kerusi, senarai menunggu | 12/12 |
| trial | 8 sesi perbicaraan, undian, keselamatan fakta | 19/19 |
| manager | Aliran pengurus LIVE, terputus, PAUSE, laporan | 36/36 |
| view | Kamera 9:16 pada 5 saiz skrin: semua kerusi utama & nama dalam bingkai | 15/15 |
| security | URL rosak, fail sulit, CSRF, input, tiada kunci di frontend | 33/33 |
| e2e | Satu sesi LIVE penuh: backend → SSE → mahkamah → laporan, termasuk backend dimatikan & dimulakan semula | 40/40 |
| pwa | Manifest standalone, ikon, senarai cache, pelayan hidangkan fail PWA | 21/21 |
| stress | 6,000 penonton, 14,000 acara | 8/8 |

**Ralat yang dibaiki dalam Fasa 8**

- **Backend boleh mati dengan satu URL rosak** (contoh `/%E0%A4%A`). Kini dikembalikan 400, dan ralat tidak dijangka tidak lagi menamatkan proses.
- **Backend dimulakan semula = sesi mahkamah ditutup & data penonton hilang.** Pelayar kini mengesan backend kembali dan menyambung semula ke LIVE secara automatik; perbicaraan disambung dari sesi yang sama.
- **Pelayan menghidangkan fail yang tidak perlu** (`package.json`, `tests/`, `node_modules/`). Kini hanya `index.html`, `css/`, `js/` dan README.
- **Laman web lain boleh memanggil API backend** (sambung/putus LIVE, guna kuota AI) melalui pelayar yang sama. Kini permintaan POST dari asal lain ditolak (403).
- **Kerusi galeri hujung terkeluar dari bingkai 9:16** (baris hadapan galeri lebih lebar daripada skrin). Penonton kini diletakkan di kerusi yang kelihatan dahulu: 44–48 kerusi galeri kelihatan dalam 9:16.
- **Nama penonton terlalu kecil pada telefon kecil** (≈8 px). Saiz minimum kini 9.5 px (galeri) / 10 px (juri).
- **Konflik kawalan manual & AUTO MODE:** butang *MULA PERBICARAAN*, ujian panel, *Tamatkan sesi LIVE*, *Kosongkan data*, *Reset memori* dan arahan sidang manual dikunci semasa AUTO MODE (tidak dipadam).
- **Input komen:** aksara kawalan & halimunan dibuang, panjang dihadkan, username hanya huruf/nombor/titik/garis bawah, nilai coin negatif atau tidak sah tidak diterima.
- Peluncur (slider) panel dibesarkan kepada 40 px untuk skrin sentuh; medan tetapan pengurus sejajar.

**Pemboleh ubah baharu:** `HOST` dalam `server/.env` (lalai `0.0.0.0` untuk telefon dalam Wi-Fi sama; `127.0.0.1` untuk komputer ini sahaja).

**Belum diuji (perlu dibuat oleh anda):** paparan 3D sebenar pada telefon Android, suara Bahasa Melayu pada peranti anda, sambungan TikTok LIVE sebenar, otak AI dengan kunci API sebenar. Lihat senarai semak di bawah.

### Senarai semak sebelum LIVE sebenar

1. `npm install`, kemudian `npm test` (semua mesti lulus).
2. `npm start`, buka aplikasi di Chrome telefon/PC. Semak mahkamah 3D, FPS (panel *Statistik*) dan nama penonton boleh dibaca.
3. Tekan *UJI SUARA KETUA HAKIM*: pastikan suara Melayu tersedia pada peranti.
4. Uji dengan username `simulasi` (backend) dan jalankan *Uji pengurus LIVE*.
5. Buat **LIVE percubaan pendek** (akaun sendiri, penonton sedikit). Sambung, semak komen, hadiah (nama & nilai coin), like, penonton masuk, kemudian tamatkan LIVE. Semak laporan sesi.
6. Isi katalog hadiah & ambang coin anda sendiri (semua kosong secara lalai).
7. Hanya selepas langkah 5 berjaya, hidupkan AUTO MODE untuk LIVE sebenar.

## Pasang sebagai aplikasi Android (PWA, tanpa bar alamat)

Apabila AI Mahkamah Live dipasang ke skrin utama dan dibuka dari ikonnya, Chrome memaparkannya dalam mod **standalone**: tiada bar alamat dan tiada toolbar Chrome. Semua fungsi kekal sama (Three.js, suara, hadiah, animasi, TikTok LIVE). Service worker menyimpan fail aplikasi & Three.js untuk dibuka pantas, tetapi **tidak pernah** menyimpan `/api/` (AI, LIVE, SSE).

**Syarat Chrome:** pemasangan PWA hanya dibenarkan melalui **HTTPS** atau **localhost**. Alamat seperti `http://192.168.1.5:8080` (IP komputer dalam Wi-Fi) **tidak** boleh dipasang sebagai aplikasi. Pilih satu cara:

| Cara | Kos | Langkah |
|---|---|---|
| **A. Kabel USB + `adb reverse`** (disyorkan) | Percuma | Pasang *Android platform-tools* pada PC, hidupkan *USB debugging* di telefon, sambung kabel, jalankan `adb reverse tcp:8080 tcp:8080`, kemudian buka `http://localhost:8080` dalam Chrome telefon. |
| **B. Bendera Chrome** (untuk ujian) | Percuma | Di telefon buka `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, masukkan `http://IP-KOMPUTER:8080`, pilih *Enabled*, mulakan semula Chrome. Ini melemahkan keselamatan untuk alamat itu sahaja. |
| **C. Hosting HTTPS** | GitHub Pages percuma (mod simulasi sahaja, tiada backend); hosting Node.js + HTTPS mungkin berbayar | Tiada langganan dibuat. Nilai kos dahulu (lihat Fasa 4). |

**Memasang:** buka alamat aplikasi dalam Chrome Android → menu **⋮** → **Pasang aplikasi** / **Tambahkan ke skrin utama** (atau butang **Pasang aplikasi** dalam panel *Paparan* jika muncul) → buka dari ikon **Mahkamah Live**. Panel *Paparan* menunjukkan "Berjalan sebagai aplikasi" apabila mod standalone aktif. Backend (`npm start`) mesti berjalan pada alamat yang sama seperti semasa memasang.

**Tanpa memasang:** butang **Skrin penuh (sorok bar alamat)** dalam panel *Paparan* menggunakan mod skrin penuh Chrome. Ia berfungsi juga melalui `http://IP-komputer`, tetapi tamat jika anda keluar dari skrin penuh. Dalam aplikasi terpasang, butang yang sama turut menyorok bar status Android.

**Selepas mengemas kini kod:** fail diambil dari rangkaian dahulu, jadi versi terkini digunakan apabila backend berjalan. Jika anda menambah fail baharu, tambah namanya dalam senarai `CORE` dalam `sw.js` dan naikkan `VERSION`.

## Menggunakan dengan TikTok LIVE

- **TikTok LIVE Studio (PC):** buka projek dalam mod *TikTok Live 9:16*, sorok panel (`H`), kemudian tambah sumber *Window Capture* (tetingkap Chrome) dan potong (crop) kepada bingkai 9:16.
- **Telefon:** buka dalam Chrome (mod 9:16 automatik), sorok panel, kemudian gunakan siaran skrin telefon.
- Komposisi menegak meletakkan siling di bahagian atas (kawasan info hos), pentas hakim, Ketua Hakim, peguam dan juri di tengah, dan galeri di bahagian bawah (kawasan komen).

## Prestasi untuk Android

- Semua bahagian statik digabung mengikut bahan, jadi lebih 2,400 bahagian 3D dilukis dengan kira-kira 45 draw call sahaja.
- Bayang-bayang dikira **sekali sahaja** (`shadowMap.autoUpdate = false`) kerana babak statik.
- Tekstur prosedural bersaiz kecil (512–1024 px), tanpa fail imej.
- **Resolusi automatik** merendahkan nisbah piksel jika FPS di bawah 45 dan menaikkannya semula bila stabil.
- Kualiti *Rendah* mematikan bayang, menggunakan satu lampu chandelier dan resolusi 1x.
- Pantulan menggunakan peta persekitaran PMREM (RoomEnvironment), bukan pantulan masa nyata yang berat.

## Untuk fasa seterusnya (interaksi penonton)

- `js/config.js` mengeksport koordinat setiap tempat duduk: `JUDGE_SEATS` (4), `GUEST_SEAT`, `CHIEF`, `LAWYER_SEATS` (4), `JURY_SEATS` (60), `GALLERY_SEATS` (110) dan `DOORS`.
- Objek dinamik sedia ada: tukul hakim (`court.gavel`, `court.gavelHammer`), jam dinding, dan skrin maklumat (`court.screen.draw(tajuk, subtajuk)`).
- Dalam konsol pelayar: `AIMahkamah.court.screen.draw('KES 001', 'Sidang bermula')` untuk menguji skrin.
- `window.AIMahkamah` memberi akses kepada `scene`, `camera`, `renderer`, `court` dan `config`.
- Selepas menambah objek yang membuang bayang, panggil `AIMahkamah.renderer.shadowMap.needsUpdate = true`.

## Lesen & aset

- Tiada API berbayar, tiada API key, tiada sambungan TikTok.
- Semua model 3D dibina daripada geometri asas Three.js dalam kod; semua tekstur dijana oleh kod. Lambang keadilan ialah reka bentuk asli (neraca), bukan jata rasmi.
- Three.js (lesen MIT) dimuat dari jsDelivr. Fon Cinzel dan Inter (SIL Open Font License) dari Google Fonts.
- **Luar talian:** muat turun `three.module.js` dan folder `examples/jsm` (r169) ke `vendor/three/`, kemudian tukar alamat dalam import map di `index.html`.
