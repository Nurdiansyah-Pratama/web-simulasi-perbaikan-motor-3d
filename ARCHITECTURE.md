# Arsitektur Sistem & Tech Stack — MotoTwin 3D (Simulasi Perbaikan Kendaraan 3D + Chatbot AI)

Dokumen ini merancang arsitektur sistem dari tahap **Prototipe/MVP** (yang langsung dijalankan di folder ini) hingga **Skala Produksi** (model 3D `.glb` dari Blender + LLM Tool Calling + RAG buku servis resmi).

---

## 1. Diagram Arsitektur Sistem

```mermaid
flowchart LR
    U["Pengguna (Web / Mobile Browser)"] --> UI["Frontend UI (React + TypeScript + Tailwind)"]
    UI <--> Chat["Chatbot Diagnostik UI"]
    UI <--> Viewer["3D Repair Engine (Three.js + OrbitControls + GLTFLoader)"]

    Chat --> Orch["AI Diagnostic Orchestrator (Prototype: Rule/Intent Engine | Prod: Gemini/OpenAI API)"]
    Orch --> RAG["Knowledge Base / RAG (Workshop Manual, Gejala, Torsi Baut, Estimasi Biaya)"]
    Orch -- "JSON Action Command (Tool Calling)" --> State["Repair State Store (Model Motor, Skenario, Step 0..N, X-Ray, Auto-Play)"]
    State --> Viewer

    Assets["3D Asset Storage (Prototype: Procedural PBR Parts | Prod: CDN + Blender .glb Draco)"] --> Viewer
```

### Alur Kerja Utama (Chatbot → 3D Engine)
1. **Identifikasi Kendaraan:** Pengguna memilih model motor di UI atau menyebutkannya langsung di chat (misal: *"Vario 160 saya gredek pas tarikan awal"*).
2. **Analisis Keluhan & Klarifikasi:** Orchestrator mencocokkan gejala dengan basis data servis. Jika gejala ambigu (misal *"motor brebet"*), chatbot dapat mengajukan pertanyaan lanjutan atau menampilkan kemungkinan penyebab utama.
3. **Structured Action Command (Tool Calling):** Selain balasan teks, chatbot menghasilkan payload JSON terstruktur:
   ```json
   {
     "action": "START_REPAIR_SCENARIO",
     "motorcycleId": "vario-160",
     "scenarioId": "cvt-gredek",
     "stepIndex": 1,
     "cameraFocus": "cvt-left",
     "highlightPartIds": ["cvt_cover", "cvt_clutch_shoe_old"],
     "autoPlay": false
   }
   ```
4. **Animasi 3D Bertahap:** 3D Repair Engine memindahkan kamera secara halus (*smooth lerp*), membuka baut/cover secara berurutan, menyorot part rusak (merah berdenyut), menarik keluar part rusak, memasukkan part baru (hijau metalik), lalu memasang seluruh komponen kembali hingga motor utuh.

---

## 2. Rekomendasi Tech Stack (Prototipe vs Produksi)

| Lapisan | Prototipe (Di Folder Ini) | Skala Produksi (Multi-Motor) |
| :--- | :--- | :--- |
| **Frontend & UI** | React 19 + TypeScript + Vite + Tailwind CSS v4 | Next.js (App Router) / React + PWA (bisa diinstal di HP) |
| **3D Engine** | **Three.js** (native PBR + OrbitControls + Raycasting) | Three.js / React Three Fiber + `GLTFLoader` + `DRACOLoader` + `KTX2Loader` |
| **Aset 3D & Animasi** | Model 3D prosedural multi-komponen (bisa langsung dibongkar-pasang per part) | **Blender** → ekspor `.glb` (terkompresi Draco) dengan arsitektur **Sub-Rakitan** (*Exterior* + modul *CVT*, *Rem*, *Mesin*, *Kelistrikan*) |
| **AI Chatbot** | Diagnostic Intent Engine lokal (mendukung bahasa alami Indonesia + JSON Action Inspector) | **Gemini API / OpenAI API** dengan *Function Calling* + **RAG** (Vector DB seperti pgvector / Qdrant) berisi buku pedoman reparasi (BPR) |
| **Backend & Database** | Client-side TypeScript data (`src/data/`) | Node.js / FastAPI + PostgreSQL (katalog motor, part, SOP, harga spare part) + Object Storage (Cloudflare R2 / GCS) untuk file `.glb` |

---

## 3. Strategi Aset 3D Produksi (Agar Ringan & Realistis)

Karena pembuatan model 3D detail seluruh motor adalah bagian paling mahal, gunakan pola **Modular Sub-Assembly**:

1. **Konvensi Penamaan Node di Blender (Wajib Konsisten):**
   Setiap objek di Blender diberi nama sesuai skema standar agar kode animasi & chatbot bisa mengendalikannya secara otomatis:
   - `body_fairing_front`, `body_seat_hinge`, `wheel_front_disc`
   - `cvt_bolt_01` s/d `cvt_bolt_06`, `cvt_cover`, `cvt_clutch_bell`, `cvt_clutch_shoe_old`, `cvt_clutch_shoe_new`
   - `brake_caliper_bolt_01`, `brake_caliper`, `brake_pad_old`, `brake_pad_new`
2. **Pemisahan File `.glb`:**
   - `vario160_base.glb` (~2–4 MB): Bodi luar, rangka, roda, jok — untuk navigasi umum.
   - `vario160_sub_cvt.glb` (~1–3 MB): Dimuat *lazy-load* saat skenario perbaikan CVT aktif.
   - `vario160_sub_brake.glb`, `vario160_sub_engine_top.glb`, `vario160_sub_battery.glb`.
3. **Animasi Berbasis Keyframe / State Vector:**
   Simpan vektor pergeseran (*explode offset*), rotasi baut, dan urutan langkah di metadata JSON, atau gunakan *AnimationClip* Blender per tahap sehingga mudah dikendalikan maju/mundur (*scrubbing*).

---

## 4. Roadmap Pengembangan Bertahap

1. **Fase 1 — Prototipe Interaktif (Selesai di Repo Ini):**
   - 3 pilihan model motor (Honda Vario 160, Yamaha NMAX 155, Honda BeAT 110).
   - 4 skenario lengkap bongkar → ganti part → pasang kembali utuh (CVT Gredek, Kampas Rem Depan, Busi/Pengapian, Aki 12V).
   - Chatbot diagnostik + JSON Action Inspector + Klik langsung part 3D + Mode X-Ray.
2. **Fase 2 — Integrasi Model Blender `.glb` + LLM Asli:**
   - Ganti geometri prosedural dengan file `.glb` nyata via `GLTFLoader`.
   - Sambungkan modul `diagnoseUserMessage()` ke backend API yang memanggil Gemini/LLM dengan *Function Calling* & RAG buku servis.
3. **Fase 3 — Katalog Multi-Kendaraan & Bengkel:**
   - Tambah fitur estimasi harga spare part + link katalog suku cadang, checklist alat & torsi baut, dan riwayat servis kendaraan pengguna.
