# MotoTwin 3D — Simulasi Perbaikan Motor 3D & Chatbot Diagnostik (v0.2)

Prototipe web interaktif *open-source* yang menggabungkan **viewer 3D Three.js** dengan **asisten chatbot diagnostik kendaraan**. Pengguna memilih model motor (Skutik Matic maupun Naked Sport), menyampaikan keluhan, dan chatbot secara otomatis mengarahkan kamera 3D serta menjalankan animasi **bongkar komponen → ganti part rusak dengan part baru → pasang kembali hingga motor utuh**.

## Fitur Utama (v0.2)
- **6 Model Motor Populer Indonesia (Arsitektur Dual-Chassis):**
  - **Skutik Matic (Transmisi CVT & Boks Filter Udara):** Honda Vario 160, Yamaha NMAX 155, Honda BeAT 110, **Honda PCX 160**, dan **Yamaha Aerox 155**.
  - **Naked Sport (Tangki Depan, Trellis Frame, Monoshock, Rantai & Gir):** **Honda CB150R Streetfire**.
- **7 Mekanisme Bongkar–Ganti–Pasang 3D Lengkap:**
  1. **CVT Gredek / Getar Tarikan Awal** *(Matic)* — lepas 6 baut cover CVT → buka cover & mangkok kopling → tarik kampas ganda aus (merah) → pasang kampas ganda baru (hijau) → rakit kembali utuh.
  2. **Rem Depan Berdecit / Kurang Pakem** — lepas baut kaliper → geser kaliper → ganti sepasang kampas rem cakram → pasang balik utuh.
  3. **Ganti Oli Mesin & Saringan Oli** — geser bak penampung oli → buka dipstick & baut drain 12mm → animasi kuras oli hitam pekat → ganti saringan kasa → tuang oli mesin baru warna emas → tutup kembali utuh.
  4. **Filter Udara Kotor / Tarikan Berat** *(Matic)* — lepas 5 sekrup boks filter → buka tutup → tarik elemen filter kertas kotor → pasang filter udara baru → tutup kembali utuh.
  5. **Rantai Berisik / Kendor & Gir Belakang Aus** *(Sport — CB150R)* — lepas pelindung rantai & 4 baut gir → tarik rantai & gir belakang aus → pasang gir baja & rantai O-Ring emas baru → setel & tutup kembali utuh.
  6. **Mesin Brebet / Susah Hidup (Pengapian)** — buka jok berengsel & panel samping → cabut kop busi → putar lepas busi berkerak → pasang busi iridium baru → tutup kembali utuh.
  7. **Aki Tekor / Starter Mati Total** — buka tutup kompartemen aki → lepas kabel negatif (`-`) dulu lalu positif (`+`) & bracket → ganti aki 12V MF baru → pasang kembali utuh.
- **Katalog Model 3D CAD Online (1-Klik Muat):** Muat langsung model CAD mekanis nyata open-source dari **Khronos Group GitHub** (`2CylinderEngine.glb` & `GearboxAssy.glb`) ke studio 3D, lengkap dengan **slider Bongkar / Explode (0%–100%)** dan inspeksi/lepas per-mesh.
- **Import Model `.GLB` / `.GLTF` Lokal (+ Draco):** Unggah file 3D motor buatan Blender, GrabCAD, atau Sketchfab langsung ke studio 3D.
- **Chatbot Diagnostik + AI Action JSON Inspector:** Menerima keluhan bahasa Indonesia bebas, otomatis menyesuaikan tipe motor/rangka yang kompatibel, menampilkan alat & estimasi biaya, serta memperlihatkan payload JSON *tool-calling*.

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

## Menjalankan dengan Docker
Langsung jalankan dari Docker Hub tanpa perlu install Node.js:
```bash
docker run -d -p 8080:80 --name mototwin-3d nurdiansyah456/web-simulasi-perbaikan-motor-3d:latest
```
Atau menggunakan Docker Compose dari source repo:
```bash
docker compose up -d --build
```
Lalu buka http://localhost:8080 di browser.

## Dokumentasi & Kontribusi
- Lihat [ARCHITECTURE.md](./ARCHITECTURE.md) untuk diagram arsitektur sistem, tech stack produksi, dan strategi aset 3D Blender `.glb`.
- Ingin menyumbang model 3D `.glb` motor Indonesia, skenario perbaikan baru, atau integrasi AI? Baca [CONTRIBUTING.md](./CONTRIBUTING.md)!

## Lisensi
Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
