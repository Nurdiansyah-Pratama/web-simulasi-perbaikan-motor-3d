# MotoTwin 3D — Simulasi Perbaikan Motor 3D & Chatbot Diagnostik

Prototipe web interaktif *open-source* yang menggabungkan **viewer 3D Three.js** dengan **asisten chatbot diagnostik kendaraan**. Pengguna memilih model motor, menyampaikan keluhan, dan chatbot secara otomatis mengarahkan kamera 3D serta menjalankan animasi **bongkar komponen → ganti part rusak dengan part baru → pasang kembali hingga motor utuh**.

## Fitur Utama
- **3 Pilihan Model Motor Populer Indonesia:** Honda Vario 160, Yamaha NMAX 155, dan Honda BeAT 110 (livery, proporsi, velg, visor, dan spesifikasi berbeda).
- **4 Skenario Bongkar–Ganti–Pasang 3D Lengkap:**
  1. **CVT Gredek / Getar Tarikan Awal** — lepas 6 baut cover CVT → buka cover CVT → lepas mangkok kopling → tarik kampas ganda aus (merah) → pasang kampas ganda baru (hijau) → rakit kembali hingga utuh.
  2. **Rem Depan Berdecit / Kurang Pakem** — lepas baut kaliper → geser kaliper → keluarkan kampas rem aus → pasang kampas rem baru → pasang balik kaliper & baut.
  3. **Motor Brebet / Susah Distarter (Pengapian)** — buka jok & panel samping → cabut kop busi → lepas busi berkerak → pasang busi iridium baru → tutup kembali.
  4. **Aki Tekor / Starter Mati Total** — buka penutup kompartemen aki → lepas kabel terminal (`-` dulu lalu `+`) & bracket → angkat aki tekor → masukkan aki 12V baru → pasang terminal & tutup kembali.
- **Chatbot Diagnostik + AI Action JSON Inspector:** Menerima keluhan bahasa Indonesia bebas, otomatis mengganti motor bila disebut di chat, menampilkan alat & estimasi biaya, serta memperlihatkan payload JSON *tool-calling* yang dikirim ke 3D engine.
- **Import Model 3D Eksternal (`.GLB` / `.GLTF` + Draco):** Klik tombol **Import .GLB** di bar atas untuk memuat model 3D motor buatan Blender/Sketchfab, lengkap dengan **slider Bongkar / Explode (0%–100%)** dan **klik part untuk menyembunyikan bodi/mesh** satu per satu.
- **Kontrol 3D Lengkap:** Auto-Play langkah demi langkah, stepper manual (Next/Prev/Jump), klik langsung komponen 3D untuk inspeksi, mode **X-Ray Transparan**, dan orbit/zoom bebas.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **3D Engine:** Three.js (`OrbitControls`, `GLTFLoader`, `DRACOLoader`, Raycasting PBR)

## Cara Menjalankan Lokal
```bash
npm install
npm run dev
```
Lalu buka URL lokal yang ditampilkan (umumnya `http://localhost:5173`).

Untuk mengecek kompilasi TypeScript & *production build*:
```bash
npm run build
```

## Dokumentasi & Kontribusi
- Lihat [ARCHITECTURE.md](./ARCHITECTURE.md) untuk diagram arsitektur sistem, tech stack produksi, dan strategi aset 3D Blender `.glb`.
- Ingin menyumbang model 3D `.glb` motor Indonesia, skenario perbaikan baru, atau integrasi AI? Baca [CONTRIBUTING.md](./CONTRIBUTING.md)!

## Lisensi
Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
