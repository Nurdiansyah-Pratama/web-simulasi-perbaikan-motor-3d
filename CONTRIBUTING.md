# Panduan Kontribusi — MotoTwin 3D

Terima kasih sudah tertarik berkontribusi pada **MotoTwin 3D**! Proyek ini bersifat *open-source* untuk membangun simulator perbaikan motor 3D interaktif yang relevan dengan motor-motor populer di Indonesia (Honda Vario, Yamaha NMAX, Honda BeAT, Honda PCX, Yamaha Aerox, dll.).

## Area Kontribusi yang Sangat Dibutuhkan

### 1. Model 3D Motor Indonesia & Sub-Rakitan (`.glb` / Blender)
- Model 3D eksterior dan sub-rakitan mekanis (CVT, rem cakram, area busi/silinder, kompartemen aki, rantai, suspensi).
- **Syarat Lisensi:** Pastikan model 3D yang Anda kontribusikan adalah karya orisinal atau memiliki lisensi terbuka yang kompatibel (CC0 / CC-BY / MIT) — **jangan** mengunggah aset berhak cipta tanpa izin.
- **Format & Optimasi:**
  - Ekspor dalam format **glTF 2.0 Binary (`.glb`)** dengan kompresi **Draco** jika ukuran mesh besar (target < 5 MB per sub-rakitan).
  - Gunakan penamaan node/mesh yang konsisten (mis. `cvt_cover`, `cvt_bolt_01`, `cvt_clutch_bell`, `brake_caliper`, `brake_pad_old`, `spark_plug_cap`) agar mudah dianimasikan di `src/engine/MotorcycleScene.ts`.
  - Anda bisa langsung mengetes file `.glb` Anda di web menggunakan tombol **Import .GLB**!

### 2. Data Diagnostik & SOP Perbaikan Otomotif
- Menambah skenario keluhan motor populer lainnya di `src/data/repairScenarios.ts` (mis. ganti oli mesin/gardan, roller CVT peyang, v-belt retak, filter udara kotor, rantai kendor, komstir oblak).
- Melengkapi daftar alat, urutan langkah bongkar-pasang yang aman, torsi baut (Nm), dan estimasi biaya pasar Indonesia.

### 3. Pengembangan Web, Three.js & Integrasi AI
- Menghubungkan `src/engine/diagnosticChatbot.ts` ke LLM API asli (mis. Gemini API / OpenAI API) dengan *Function Calling* dan RAG buku pedoman reparasi.
- Peningkatan animasi 3D, label 3D melayang (*3D callout*), dukungan mobile/PWA, atau pengayaan katalog motor di `src/data/motorcycles.ts`.

---

## Cara Berkontribusi (Pull Request)

1. **Fork** repositori ini ke akun GitHub Anda.
2. Buat branch fitur baru:
   ```bash
   git checkout -b feat/nama-fitur-atau-model
   ```
3. Jalankan proyek secara lokal:
   ```bash
   npm install
   npm run dev
   ```
4. Pastikan tidak ada error TypeScript maupun build sebelum commit:
   ```bash
   npm run build
   ```
5. Commit perubahan Anda dengan pesan yang jelas, *push* ke fork Anda, lalu buka **Pull Request** dengan deskripsi singkat (dan screenshot/video jika mengubah tampilan 3D).
