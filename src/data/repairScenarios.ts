import type {
  OnlineCadPreset,
  PartInspectInfo,
  RepairScenario,
  ScenarioId,
} from '../types/repair';

export const ONLINE_CAD_PRESETS: OnlineCadPreset[] = [
  {
    id: 'khronos-2cyl-engine',
    name: 'Mesin 2-Silinder CAD (2CylinderEngine)',
    source: 'Khronos Group glTF Sample Models (GitHub)',
    licenseNote: 'Public glTF Sample Asset (Okino Polytrans CAD Conversion)',
    description:
      'Model CAD teknik mesin 2-silinder nyata lengkap dengan blok silinder, piston, poros engkol, dan housing terpisah. Cocok diuji dengan slider Explode 0–100%!',
    sizeLabel: '1.8 MB · .GLB',
    glbUrl:
      'https://raw.githubusercontent.com/KhronosGroupArchives/glTF-Sample-Models/main/2.0/2CylinderEngine/glTF-Binary/2CylinderEngine.glb',
    tag: 'MESIN CAD',
  },
  {
    id: 'khronos-gearbox',
    name: 'Rakitan Girboks Mekanis CAD (GearboxAssy)',
    source: 'Khronos Group glTF Sample Models (GitHub)',
    licenseNote: 'Public glTF Sample Asset (Okino Polytrans CAD Conversion)',
    description:
      'Rakitan transmisi roda gigi CAD presisi dengan poros, gigi reduksi, dan casing terpisah. Geser slider Explode untuk membedah susunan gir di dalamnya.',
    sizeLabel: '4.9 MB · .GLB',
    glbUrl:
      'https://raw.githubusercontent.com/KhronosGroupArchives/glTF-Sample-Models/main/2.0/GearboxAssy/glTF-Binary/GearboxAssy.glb',
    tag: 'TRANSMISI CAD',
  },
];

export const COMMUNITY_3D_SOURCES = [
  {
    label: 'GrabCAD — Honda Vario / PCX / BeAT (CAD .STEP)',
    url: 'https://grabcad.com/library?query=honda%20vario',
    note: 'Komponen mekanis & CVT komunitas, ekspor ke .GLB lewat Blender',
  },
  {
    label: 'GrabCAD — Yamaha NMAX / Aerox (CAD .STEP)',
    url: 'https://grabcad.com/library?query=yamaha%20nmax',
    note: 'Rangka & bodi CAD buatan komunitas teknik',
  },
  {
    label: 'Sketchfab — Yamaha NMAX / Scooter (Filter Downloadable .GLB)',
    url: 'https://sketchfab.com/search?q=Yamaha+Nmax&type=models',
    note: 'Aktifkan filter Downloadable & cek lisensi CC-BY/CC0',
  },
  {
    label: 'Sketchfab — Honda CBR / CB150R / Beat (.GLB)',
    url: 'https://sketchfab.com/search?q=Honda+motorcycle+scooter&type=models',
    note: 'Cocok langsung diuji via tombol Import .GLB di web ini',
  },
];

export const REPAIR_SCENARIOS: RepairScenario[] = [
  {
    id: 'cvt-gredek',
    title: 'Perbaikan CVT Gredek — Ganti Kampas Ganda',
    shortTitle: 'CVT Gredek',
    compatibleChassis: ['scooter'],
    defaultMotorcycleId: 'vario-160',
    symptomSummary:
      'Motor matic bergetar hebat (gredek) di tarikan awal atau akselerasi terasa slip.',
    faultyComponent: 'Kampas Ganda (Clutch Shoe) Aus & Kotor',
    replacementPart: 'Kampas Ganda Set Baru (OEM)',
    difficulty: 'Sedang',
    estimatedTime: '35 – 45 menit',
    estimatedCostIdr: 'Rp145.000 – Rp220.000',
    toolsRequired: [
      'Kunci T8 (buka 6 baut cover CVT)',
      'Kunci Sok 19mm + Treker penahan mangkok kopling',
      'Kuas & cairan pembersih (brake cleaner)',
      'Kain lap bersih',
    ],
    keywords: [
      'gredek',
      'getar',
      'cvt',
      'tarikan awal',
      'slip',
      'kampas ganda',
      'kopling',
      'roller',
      'vbelt',
      'v-belt',
      'bunyi kasar di belakang',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Utuh (Siap Inspeksi)',
        phase: 'idle',
        description:
          'Motor dalam kondisi rakitan lengkap. Kita akan memfokuskan pemeriksaan pada rumah transmisi CVT di sisi kiri belakang.',
        mechanicTip:
          'Pastikan motor diparkir dengan standar tengah di permukaan rata dan mesin sudah dingin.',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Area Blok CVT (Sisi Kiri)',
        phase: 'diagnose',
        description:
          'Kamera mengarah ke blok CVT kiri. Gejala gredek saat tarikan awal umumnya bersumber dari penumpukan debu dan permukaan kampas ganda yang sudah mengeras/aus di dalam rumah kopling.',
        mechanicTip:
          'Siapkan kunci T8 dan wadah kecil agar baut cover CVT tidak tercecer.',
        cameraFocus: 'cvt-left',
        highlightedParts: ['cvt_cover'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Lepas 6 Baut Pengikat Cover CVT',
        phase: 'disassemble',
        description:
          'Kendurkan dan lepaskan ke-6 baut hex di sekeliling cover CVT secara menyilang agar tutup tidak melengkung.',
        mechanicTip:
          'Perhatikan panjang baut bila ada yang berbeda; susun sesuai posisi lubangnya.',
        cameraFocus: 'cvt-closeup',
        highlightedParts: ['cvt_bolts'],
        durationMs: 2800,
      },
      {
        index: 3,
        title: 'Buka Cover CVT — Inspeksi Pulley & V-Belt',
        phase: 'disassemble',
        description:
          'Tarik cover CVT lurus ke luar. Kini terlihat pulley depan (variator), V-belt, dan mangkok kopling belakang di dalam blok CVT.',
        mechanicTip:
          'Jangan memukul cover CVT dengan palu besi; gunakan palu karet perlahan jika terasa lengket.',
        cameraFocus: 'cvt-closeup',
        highlightedParts: ['cvt_cover', 'cvt_clutch_bell'],
        durationMs: 2800,
      },
      {
        index: 4,
        title: 'Buka Mangkok Kopling & Tarik Kampas Ganda Aus',
        phase: 'disassemble',
        description:
          'Lepas mur pengunci dan tarik mangkok kopling. Terlihat kampas ganda lama (disorot merah) sudah tipis, menghitam, dan permukaannya licin sehingga menimbulkan getaran gredek.',
        mechanicTip:
          'Bersihkan bagian dalam mangkok kopling dari debu kampas menggunakan kuas dan cleaner sebelum pemasangan baru.',
        cameraFocus: 'cvt-closeup',
        highlightedParts: ['cvt_clutch_bell', 'cvt_clutch_shoe_old'],
        faultParts: ['cvt_clutch_shoe_old'],
        durationMs: 3200,
      },
      {
        index: 5,
        title: 'Pasang Kampas Ganda Baru (OEM)',
        phase: 'replace',
        description:
          'Kampas ganda lama disingkirkan dan kampas ganda baru (disorot hijau) dipasang presisi ke poros kopling belakang. Permukaan gesek baru mencengkeram mangkok dengan mulus.',
        mechanicTip:
          'Pastikan per sentrifugal terpasang rapi dan permukaan kampas bebas dari oli atau gemuk.',
        cameraFocus: 'cvt-closeup',
        highlightedParts: ['cvt_clutch_shoe_new'],
        newParts: ['cvt_clutch_shoe_new'],
        durationMs: 3200,
      },
      {
        index: 6,
        title: 'Rakit Kembali Mangkok, Cover & Baut CVT — Utuh!',
        phase: 'complete',
        description:
          'Pasang kembali mangkok kopling beserta murnya, tutup cover CVT, lalu kencangkan ke-6 baut secara menyilang. Motor kembali utuh 100% dan siap diuji jalan tanpa gredek.',
        mechanicTip:
          'Kencangkan baut cover CVT secukupnya (~10–12 Nm) secara menyilang; hindari over-torque agar ulir crankcase awet.',
        cameraFocus: 'overview',
        highlightedParts: ['cvt_cover'],
        newParts: ['cvt_clutch_shoe_new'],
        durationMs: 2800,
      },
    ],
  },
  {
    id: 'rem-depan',
    title: 'Perbaikan Rem Depan — Ganti Kampas Rem Cakram',
    shortTitle: 'Rem Depan',
    compatibleChassis: ['scooter', 'sport'],
    symptomSummary:
      'Rem depan berbunyi decit logam, tuas terasa dalam, atau daya pengereman berkurang.',
    faultyComponent: 'Kampas Rem Depan (Brake Pad) Menipis',
    replacementPart: 'Kampas Rem Cakram Baru (OEM)',
    difficulty: 'Mudah',
    estimatedTime: '20 – 30 menit',
    estimatedCostIdr: 'Rp55.000 – Rp95.000',
    toolsRequired: [
      'Kunci L bintang / Kunci Ring 12mm (baut kaliper)',
      'Kunci L 5mm (pin pengunci kampas)',
      'Obeng minus / tracker pendorong piston kaliper',
      'Cairan pembersih rem (brake cleaner)',
    ],
    keywords: [
      'rem',
      'berdecit',
      'decit',
      'blong',
      'kurang pakem',
      'tidak pakem',
      'cakram',
      'kampas rem',
      'kaliper',
      'nyit',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Utuh (Siap Inspeksi)',
        phase: 'idle',
        description:
          'Motor dalam kondisi lengkap. Sistem pengereman cakram depan akan diperiksa untuk mengatasi bunyi berdecit dan berkurangnya daya cengkeram.',
        mechanicTip:
          'Gunakan standar tengah/paddock dan pastikan roda depan bisa diputar bebas.',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Area Kaliper & Cakram Depan',
        phase: 'diagnose',
        description:
          'Kamera mengarah ke kaliper rem di roda depan kiri. Bunyi berdecit tajam saat mengerem menandakan lapisan friksi kampas rem sudah mendekati pelat besi.',
        mechanicTip:
          'Periksa juga permukaan piringan cakram apakah masih rata atau mulai tergores dalam.',
        cameraFocus: 'brake-front',
        highlightedParts: ['brake_caliper', 'brake_disc'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Lepas 2 Baut Pengikat Kaliper',
        phase: 'disassemble',
        description:
          'Kendurkan dan lepaskan kedua baut mounting yang mengikat rumah kaliper ke tabung shock depan.',
        mechanicTip:
          'Jangan menekan tuas rem depan selama kaliper dilepas agar piston tidak keluar.',
        cameraFocus: 'brake-front',
        highlightedParts: ['brake_caliper_bolts'],
        durationMs: 2600,
      },
      {
        index: 3,
        title: 'Geser Kaliper Keluar dari Cakram',
        phase: 'disassemble',
        description:
          'Tarik rumah kaliper perlahan menjauhi piringan cakram untuk membuka akses ke sepasang kampas rem di dalamnya.',
        mechanicTip:
          'Gantung kaliper dengan tali sementara agar selang rem tidak tertarik tegang.',
        cameraFocus: 'brake-front',
        highlightedParts: ['brake_caliper'],
        durationMs: 2600,
      },
      {
        index: 4,
        title: 'Keluarkan Kampas Rem Lama yang Aus',
        phase: 'disassemble',
        description:
          'Lepas pin pengunci lalu tarik sepasang kampas rem lama (disorot merah) yang sudah tipis dan mengeras.',
        mechanicTip:
          'Bersihkan debu di sekitar piston kaliper sebelum menekan piston kembali masuk secara perlahan.',
        cameraFocus: 'brake-front',
        highlightedParts: ['brake_pad_old'],
        faultParts: ['brake_pad_old'],
        durationMs: 3000,
      },
      {
        index: 5,
        title: 'Pasang Sepasang Kampas Rem Baru',
        phase: 'replace',
        description:
          'Masukkan sepasang kampas rem baru (disorot hijau) ke dudukannya di dalam kaliper dan kunci kembali dengan pin pengaman.',
        mechanicTip:
          'Pastikan permukaan gesek kampas saling berhadapan menghadap celah piringan cakram.',
        cameraFocus: 'brake-front',
        highlightedParts: ['brake_pad_new'],
        newParts: ['brake_pad_new'],
        durationMs: 3000,
      },
      {
        index: 6,
        title: 'Pasang Kembali Kaliper & Kencangkan Baut — Utuh!',
        phase: 'complete',
        description:
          'Selipkan kaliper kembali ke piringan cakram dan kencangkan 2 baut pengikatnya. Pompa tuas rem 3–5 kali hingga terasa padat sebelum dipakai berkendara.',
        mechanicTip:
          'Lakukan pengereman lembut selama 50 km pertama (bedding-in) agar kampas baru menyesuaikan kontur cakram.',
        cameraFocus: 'overview',
        highlightedParts: ['brake_caliper'],
        newParts: ['brake_pad_new'],
        durationMs: 2800,
      },
    ],
  },
  {
    id: 'oli-mesin',
    title: 'Servis Berkala — Ganti Oli Mesin & Saringan Oli',
    shortTitle: 'Ganti Oli Mesin',
    compatibleChassis: ['scooter', 'sport'],
    symptomSummary:
      'Mesin terasa kasar, cepat panas (overheat), perpindahan terasa berat, atau oli sudah >2.500 km.',
    faultyComponent: 'Oli Mesin Hitam Encer & Saringan Kasa Kotor',
    replacementPart: 'Oli Mesin Baru (SAE 10W-30 / 10W-40) + Ring Drain Baru',
    difficulty: 'Mudah',
    estimatedTime: '15 – 20 menit',
    estimatedCostIdr: 'Rp65.000 – Rp125.000',
    toolsRequired: [
      'Kunci Ring / Sok 12mm (baut pembuangan oli bawah)',
      'Tang kombinasi (buka tutup dipstick pengisian oli)',
      'Bak penampung oli bekas & corong pengisian',
      'Ring aluminium/tembaga drain bolt baru + lap',
    ],
    keywords: [
      'oli',
      'ganti oli',
      'mesin panas',
      'overheat',
      'mesin kasar',
      'oli hitam',
      'pelumas',
      'oil',
      'drain',
      'servis rutin',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Utuh (Siap Kuras Oli)',
        phase: 'idle',
        description:
          'Motor dalam kondisi utuh di atas standar tengah. Kita akan menguras oli mesin lama dari crankcase bawah dan mengisinya dengan oli baru sesuai takaran.',
        mechanicTip:
          'Panaskan mesin 2 menit lalu matikan sebelum kuras agar oli sedikit hangat dan mengalir keluar lebih tuntas.',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Area Crankcase & Tutup Pengisian Oli',
        phase: 'diagnose',
        description:
          'Kamera mengarah ke sisi kanan bawah crankcase. Terlihat tutup dipstick pengisian oli di atas serta baut pembuangan (drain bolt) di bagian bawah bak mesin.',
        mechanicTip:
          'Siapkan bak penampung minimal berkapasitas 1,5 liter dan lap bersih sebelum membuka baut.',
        cameraFocus: 'oil-drain',
        highlightedParts: ['oil_dipstick', 'oil_drain_bolt'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Posisikan Bak Penampung & Buka Tutup Dipstick',
        phase: 'disassemble',
        description:
          'Geser bak penampung tepat di bawah baut kuras, lalu putar lepas tutup dipstick pengisian oli agar tekanan udara masuk dan oli keluar lancar.',
        mechanicTip:
          'Lap ujung dipstick dan periksa apakah ada gram logam halus pada oli lama.',
        cameraFocus: 'oil-drain',
        highlightedParts: ['oil_pan', 'oil_dipstick'],
        durationMs: 2800,
      },
      {
        index: 3,
        title: 'Buka Baut Drain Oli & Kuras Oli Lama Hitam',
        phase: 'disassemble',
        description:
          'Kendurkan baut pembuangan 12mm di bawah mesin. Oli mesin lama yang menghitam pekat (disorot merah) langsung mengalir turun ke bak penampung hingga tuntas.',
        mechanicTip:
          'Hati-hati bila mesin masih hangat; biarkan menetes 5 menit dan miringkan motor perlahan tanpa menyemprot kompresor bertekanan tinggi.',
        cameraFocus: 'oil-drain',
        highlightedParts: ['oil_drain_bolt', 'oil_stream_old'],
        faultParts: ['oil_stream_old'],
        durationMs: 3200,
      },
      {
        index: 4,
        title: 'Tarik & Periksa Saringan Kasa Oli Kotor',
        phase: 'disassemble',
        description:
          'Saringan kasa oli (oil strainer) lama (disorot merah) dikeluarkan dari bawah crankcase untuk dibersihkan dari kerak lumpur dan gram sisa pembakaran.',
        mechanicTip:
          'Bersihkan saringan kasa dengan bensin/cleaner dan cek kondisi o-ring karet agar tidak rembes.',
        cameraFocus: 'oil-drain',
        highlightedParts: ['oil_strainer_old'],
        faultParts: ['oil_strainer_old'],
        durationMs: 3000,
      },
      {
        index: 5,
        title: 'Pasang Saringan Bersih, Drain Bolt & Tuang Oli Baru Emas',
        phase: 'replace',
        description:
          'Saringan oli bersih (hijau) & baut drain terpasang kembali, lalu oli mesin baru berwarna emas jernih (hijau) dituangkan lewat lubang pengisian atas sesuai takaran (0.8L–1.0L).',
        mechanicTip:
          'Kencangkan drain bolt secukupnya (~20–24 Nm) menggunakan kunci pas/ring agar drat bak mesin tidak slek.',
        cameraFocus: 'oil-drain',
        highlightedParts: ['oil_strainer_new', 'oil_stream_new'],
        newParts: ['oil_strainer_new', 'oil_stream_new'],
        durationMs: 3200,
      },
      {
        index: 6,
        title: 'Tutup Dipstick & Keluarkan Bak Oli — Utuh & Prima!',
        phase: 'complete',
        description:
          'Pasang kembali tutup dipstick pengisian oli, singkirkan bak oli bekas, lalu nyalakan mesin 1 menit untuk sirkulasi pelumas baru. Motor utuh dan suara mesin kembali halus!',
        mechanicTip:
          'Cek bagian bawah baut drain setelah mesin dinyalakan untuk memastikan tidak ada tetesan rembesan oli.',
        cameraFocus: 'overview',
        highlightedParts: ['oil_dipstick'],
        newParts: ['oil_strainer_new'],
        durationMs: 2800,
      },
    ],
  },
  {
    id: 'filter-udara',
    title: 'Perbaikan Tarikan Berat — Ganti Filter Udara',
    shortTitle: 'Filter Udara',
    compatibleChassis: ['scooter'],
    defaultMotorcycleId: 'pcx-160',
    symptomSummary:
      'Tarikan terasa berat/ngempos, konsumsi BBM mendadak boros, atau bau bensin menyengat.',
    faultyComponent: 'Elemen Filter Udara Tersumbat Debu & Oli',
    replacementPart: 'Filter Udara Viscous Paper Baru (OEM)',
    difficulty: 'Mudah',
    estimatedTime: '10 – 15 menit',
    estimatedCostIdr: 'Rp45.000 – Rp85.000',
    toolsRequired: [
      'Obeng Plus (+) ukuran sedang (buka 5 sekrup boks filter)',
      'Kain lap bersih (bersihkan ruang dalam boks filter)',
    ],
    keywords: [
      'filter udara',
      'saringan udara',
      'air filter',
      'tarikan berat',
      'ngempos',
      'boros',
      'boros bensin',
      'boros bbm',
      'boks filter',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Utuh (Siap Inspeksi)',
        phase: 'idle',
        description:
          'Motor dalam kondisi lengkap. Kita akan memeriksa boks filter udara yang terletak di sisi kiri belakang tepat di atas blok CVT.',
        mechanicTip:
          'Filter udara tipe viscous paper dianjurkan diganti setiap 12.000 – 16.000 km (lebih cepat jika sering melewati jalan berdebu).',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Area Boks Filter Udara (Sisi Kiri)',
        phase: 'diagnose',
        description:
          'Kamera mengarah ke rumah filter udara. Filter yang tersumbat menghambat suplai oksigen ke throttle body sehingga campuran BBM terlalu kaya dan tarikan berat.',
        mechanicTip:
          'Jangan menyemprot filter tipe kertas basah (viscous) dengan angin kompresor karena merusak lapisan pelapis debunya.',
        cameraFocus: 'air-filter',
        highlightedParts: ['airbox_cover'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Lepas 5 Sekrup Penutup Boks Filter',
        phase: 'disassemble',
        description:
          'Putar keluar ke-5 sekrup pengikat tutup boks filter udara menggunakan obeng plus (+).',
        mechanicTip:
          'Pastikan ujung mata obeng pas agar kepala sekrup tidak aus/dol.',
        cameraFocus: 'air-filter',
        highlightedParts: ['airbox_bolts'],
        durationMs: 2600,
      },
      {
        index: 3,
        title: 'Buka Tutup Boks Filter Udara',
        phase: 'disassemble',
        description:
          'Tarik penutup boks filter lurus ke luar. Kini elemen filter udara bagian dalam yang sudah menghitam pekat oleh debu terlihat jelas.',
        mechanicTip:
          'Periksa bagian dalam tutup apakah ada rembesan oli dari selang pernapasan mesin (breather).',
        cameraFocus: 'air-filter',
        highlightedParts: ['airbox_cover', 'air_filter_old'],
        durationMs: 2800,
      },
      {
        index: 4,
        title: 'Tarik Keluar Elemen Filter Udara Kotor',
        phase: 'disassemble',
        description:
          'Lepas elemen filter udara lama (disorot merah) yang permukaannya tertutup debu tebal sehingga aliran udara terhambat.',
        mechanicTip:
          'Lap bagian dalam rumah filter udara menggunakan kain lembap bersih sebelum memasang filter baru.',
        cameraFocus: 'air-filter',
        highlightedParts: ['air_filter_old'],
        faultParts: ['air_filter_old'],
        durationMs: 3000,
      },
      {
        index: 5,
        title: 'Pasang Elemen Filter Udara Baru (OEM)',
        phase: 'replace',
        description:
          'Masukkan elemen filter udara baru (disorot hijau) hingga karet seal-nya duduk rapat di sekeliling dudukan boks filter.',
        mechanicTip:
          'Pastikan karet gasket filter tidak terlipat agar debu luar tidak masuk tanpa tersaring ke ruang bakar.',
        cameraFocus: 'air-filter',
        highlightedParts: ['air_filter_new'],
        newParts: ['air_filter_new'],
        durationMs: 3000,
      },
      {
        index: 6,
        title: 'Pasang Tutup & Kencangkan 5 Sekrup — Utuh!',
        phase: 'complete',
        description:
          'Tutup kembali cover boks filter udara dan kencangkan ke-5 sekrupnya secara merata. Suplai udara kembali lancar, tarikan enteng, dan BBM lebih irit!',
        mechanicTip:
          'Cek selang pembuangan air kecil di bawah boks filter dan buang air/oli jika terisi.',
        cameraFocus: 'overview',
        highlightedParts: ['airbox_cover'],
        newParts: ['air_filter_new'],
        durationMs: 2800,
      },
    ],
  },
  {
    id: 'rantai-gir',
    title: 'Perbaikan Transmisi Sport — Ganti Set Rantai & Gir Belakang',
    shortTitle: 'Rantai & Gir (Sport)',
    compatibleChassis: ['sport'],
    defaultMotorcycleId: 'cb150r',
    symptomSummary:
      'Rantai berisik kemrosak, cepat kendor, tersentak saat akselerasi, atau mata gir belakang sudah runcing.',
    faultyComponent: 'Rantai Aus/Berkarat & Gir Belakang Runcing',
    replacementPart: 'Gir Belakang Baja + Rantai O-Ring Gold Baru',
    difficulty: 'Sedang',
    estimatedTime: '40 – 55 menit',
    estimatedCostIdr: 'Rp260.000 – Rp420.000',
    toolsRequired: [
      'Kunci Ring / Sok 19mm & 14mm (mur as roda belakang)',
      'Kunci Ring 12mm (baut penyetel rantai & baut gir)',
      'Tang klip sambungan rantai (master link) / pemotong rantai',
      'Pelumas rantai (chain lube)',
    ],
    keywords: [
      'rantai',
      'rante',
      'gir',
      'gear',
      'sprocket',
      'berisik',
      'kemrosak',
      'kendor',
      'kendur',
      'chain',
      'loncat',
      'cb150r',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Sport Utuh (Siap Inspeksi)',
        phase: 'idle',
        description:
          'Motor sport dalam kondisi lengkap di atas standar paddock. Kita akan memeriksa sistem penggerak rantai dan gir belakang di sisi kiri.',
        mechanicTip:
          'Pastikan transmisi di posisi Netral (N) agar roda belakang bebas berputar.',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Area Rantai & Gir Belakang (Sisi Kiri)',
        phase: 'diagnose',
        description:
          'Kamera mengarah ke sistem penggerak rantai sisi kiri. Bunyi berisik kemrosak dan tarikan menyentak menandakan mata gir belakang mulai runcing dan mata rantai sudah mulur tidak rata.',
        mechanicTip:
          'Disarankan mengganti 1 set (rantai + gir depan + gir belakang) bersamaan agar keausan merata.',
        cameraFocus: 'chain-sprocket',
        highlightedParts: ['chain_guard', 'sprocket_rear_old'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Lepas Pelindung Rantai & 4 Baut Pengikat Gir',
        phase: 'disassemble',
        description:
          'Buka cover pelindung rantai atas dan kendurkan 4 baut pengikat gir belakang serta mur penyetel as roda.',
        mechanicTip:
          'Kendurkan baut gir sedikit saat rantai masih terpasang dan rem belakang ditahan agar lebih mudah.',
        cameraFocus: 'chain-sprocket',
        highlightedParts: ['chain_guard', 'sprocket_bolts'],
        durationMs: 2800,
      },
      {
        index: 3,
        title: 'Lepas Klip Sambungan & Tarik Rantai Lama Aus',
        phase: 'disassemble',
        description:
          'Lepas klip master-link lalu tarik keluar rantai lama yang sudah mulur dan berkarat (disorot merah) dari gir depan dan belakang.',
        mechanicTip:
          'Perhatikan arah pemasangan klip master link saat merakit nanti (ujung tertutup menghadap arah putaran rantai).',
        cameraFocus: 'chain-sprocket',
        highlightedParts: ['chain_old'],
        faultParts: ['chain_old'],
        durationMs: 3000,
      },
      {
        index: 4,
        title: 'Lepas Gir Belakang Lama yang Runcing',
        phase: 'disassemble',
        description:
          'Tarik keluar gir belakang lama (disorot merah) dari nap gear roda belakang. Terlihat ujung gigi sudah menipis/lancip seperti sirip hiu.',
        mechanicTip:
          'Sekalian periksa karet tromol (damper) di dalam nap gear—ganti jika sudah keras atau oblak.',
        cameraFocus: 'chain-sprocket',
        highlightedParts: ['sprocket_rear_old'],
        faultParts: ['sprocket_rear_old'],
        durationMs: 3000,
      },
      {
        index: 5,
        title: 'Pasang Gir Belakang Baru & Rantai O-Ring Emas Baru',
        phase: 'replace',
        description:
          'Gir belakang baja baru dan rantai O-Ring emas baru (disorot hijau) dipasang presisi melingkari gir depan dan belakang.',
        mechanicTip:
          'Pastikan tanda skala penyetel rantai kiri dan kanan di swingarm sejajar persis agar roda tidak miring.',
        cameraFocus: 'chain-sprocket',
        highlightedParts: ['sprocket_rear_new', 'chain_new'],
        newParts: ['sprocket_rear_new', 'chain_new'],
        durationMs: 3200,
      },
      {
        index: 6,
        title: 'Setel Jarak Main Rantai, Pasang Baut & Cover — Utuh!',
        phase: 'complete',
        description:
          'Setel jarak main rantai ke 25–35 mm, kencangkan 4 baut gir, pasang kembali pelindung rantai, lalu semprot chain lube. Motor sport kembali utuh dan senyap!',
        mechanicTip:
          'Periksa ulang kekencangan rantai setelah 200 km pertama karena rantai baru akan sedikit menyesuaikan panjang awalnya.',
        cameraFocus: 'overview',
        highlightedParts: ['chain_guard'],
        newParts: ['sprocket_rear_new', 'chain_new'],
        durationMs: 2800,
      },
    ],
  },
  {
    id: 'busi-pengapian',
    title: 'Perbaikan Pengapian — Ganti Busi (Spark Plug)',
    shortTitle: 'Busi / Brebet',
    compatibleChassis: ['scooter', 'sport'],
    symptomSummary:
      'Mesin brebet saat digas, susah dinyalakan pagi hari, atau langsam (idle) tidak stabil.',
    faultyComponent: 'Busi Berkerak Karbon & Elektroda Aus',
    replacementPart: 'Busi Baru (Standar / Iridium Sesuai Spek)',
    difficulty: 'Mudah',
    estimatedTime: '15 – 25 menit',
    estimatedCostIdr: 'Rp25.000 – Rp110.000',
    toolsRequired: [
      'Obeng Plus (+) untuk cover inspeksi mesin',
      'Kunci Busi 16mm bertangkai',
      'Feeler gauge (opsional, cek celah 0.8–0.9 mm)',
    ],
    keywords: [
      'brebet',
      'berebet',
      'busi',
      'pengapian',
      'susah hidup',
      'susah nyala',
      'mati mendadak',
      'langsam',
      'idle',
      'knalpot nembak',
      'mogok',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Utuh (Siap Inspeksi)',
        phase: 'idle',
        description:
          'Motor dalam kondisi lengkap. Kita akan mengakses ruang kepala silinder untuk memeriksa dan mengganti busi pengapian.',
        mechanicTip:
          'Tunggu mesin benar-benar dingin agar ulir busi pada blok aluminium tidak rusak saat dibuka.',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Area Mesin Tengah & Jok',
        phase: 'diagnose',
        description:
          'Kamera diarahkan ke area bawah jok & cover inspeksi mesin. Gejala brebet dan susah hidup sangat sering disebabkan percikan api busi yang melemah akibat kerak karbon.',
        mechanicTip:
          'Pastikan kunci kontak dalam posisi OFF sebelum menyentuh komponen pengapian.',
        cameraFocus: 'engine-seat',
        highlightedParts: ['seat_assembly', 'engine_side_panel'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Buka Jok & Lepas Panel Inspeksi Mesin',
        phase: 'disassemble',
        description:
          'Jok diangkat ke atas dan panel samping penutup mesin dilepas ke samping agar kepala silinder dan kop busi terbuka jelas.',
        mechanicTip:
          'Bersihkan pasir/debu di sekitar lubang busi sebelum melepas busi agar kotoran tidak jatuh ke ruang bakar.',
        cameraFocus: 'engine-seat',
        highlightedParts: ['seat_assembly', 'engine_side_panel'],
        durationMs: 2800,
      },
      {
        index: 3,
        title: 'Cabut Kop Karet Busi (Spark Plug Cap)',
        phase: 'disassemble',
        description:
          'Tarik kop karet busi lurus ke luar dari terminal busi hingga ujung keramik busi terlihat sepenuhnya.',
        mechanicTip:
          'Tarik bagian badan kop karetnya, jangan menarik kabel tegangannya agar sambungan dalam tidak putus.',
        cameraFocus: 'engine-seat',
        highlightedParts: ['spark_plug_cap'],
        durationMs: 2600,
      },
      {
        index: 4,
        title: 'Putar & Lepas Busi Lama yang Berkerak',
        phase: 'disassemble',
        description:
          'Gunakan kunci busi 16mm berlawanan arah jarum jam. Busi lama (disorot merah) terlepas dengan ujung elektroda menghitam dan celah melebar.',
        mechanicTip:
          'Warna ujung busi hitam pekat menandakan pembakaran kurang sempurna atau busi sudah melewati usia pakai (>8.000 km).',
        cameraFocus: 'engine-seat',
        highlightedParts: ['spark_plug_old'],
        faultParts: ['spark_plug_old'],
        durationMs: 3000,
      },
      {
        index: 5,
        title: 'Pasang Busi Baru dengan Presisi',
        phase: 'replace',
        description:
          'Masukkan busi baru (disorot hijau) menggunakan tangan terlebih dahulu hingga ulir masuk mulus, lalu kencangkan seperempat sampai setengah putaran dengan kunci busi.',
        mechanicTip:
          'Selalu mulai memutar busi dengan tangan dulu untuk mencegah drat miring (cross-threading).',
        cameraFocus: 'engine-seat',
        highlightedParts: ['spark_plug_new'],
        newParts: ['spark_plug_new'],
        durationMs: 3000,
      },
      {
        index: 6,
        title: 'Pasang Kop Busi, Panel & Tutup Jok — Utuh!',
        phase: 'complete',
        description:
          'Tekan kop busi hingga terdengar bunyi "klik", pasang kembali panel samping, lalu tutup jok. Mesin kembali utuh dan pengapian normal kembali.',
        mechanicTip:
          'Nyalakan mesin dan biarkan langsam 1 menit untuk memastikan putaran mesin halus tanpa brebet.',
        cameraFocus: 'overview',
        highlightedParts: ['seat_assembly', 'engine_side_panel'],
        newParts: ['spark_plug_new'],
        durationMs: 2800,
      },
    ],
  },
  {
    id: 'aki-tekor',
    title: 'Perbaikan Kelistrikan — Ganti Aki 12V (Battery)',
    shortTitle: 'Aki Tekor',
    compatibleChassis: ['scooter', 'sport'],
    symptomSummary:
      'Electric starter tidak merespons, klakson lemah, speedometer redup, atau tegangan < 12.2V.',
    faultyComponent: 'Aki 12V Soak / Drop Tegangan',
    replacementPart: 'Aki MF (Maintenance Free) 12V 5Ah Baru',
    difficulty: 'Mudah',
    estimatedTime: '15 – 20 menit',
    estimatedCostIdr: 'Rp210.000 – Rp320.000',
    toolsRequired: [
      'Obeng Plus (+) ukuran sedang',
      'Kunci Pas 8mm / 10mm (opsional untuk baut terminal)',
      'Multimeter (opsional untuk cek tegangan ~12.6V)',
    ],
    keywords: [
      'aki',
      'accu',
      'tekor',
      'starter mati',
      'stater mati',
      'tidak bisa distarter',
      'klakson lemah',
      'lampu redup',
      'kelistrikan',
      'speedometer mati',
      'drop',
    ],
    steps: [
      {
        index: 0,
        title: 'Kondisi Motor Utuh (Siap Inspeksi)',
        phase: 'idle',
        description:
          'Motor dalam kondisi lengkap. Kita akan memeriksa kompartemen aki 12V di area dek pijakan tengah.',
        mechanicTip:
          'Pastikan kunci kontak OFF dan cabut kunci sebelum membuka kompartemen aki.',
        cameraFocus: 'overview',
        highlightedParts: [],
        durationMs: 2200,
      },
      {
        index: 1,
        title: 'Fokus Kompartemen Aki 12V',
        phase: 'diagnose',
        description:
          'Kamera mengarah ke tutup kompartemen aki. Starter mati dan klakson lemah umumnya menandakan sel aki 12V sudah drop.',
        mechanicTip:
          'Aki sehat saat mesin mati berada di 12.4V – 12.8V; di bawah 12.0V umumnya sudah soak.',
        cameraFocus: 'battery-bay',
        highlightedParts: ['battery_cover'],
        durationMs: 2600,
      },
      {
        index: 2,
        title: 'Buka Baut & Tutup Kompartemen Aki',
        phase: 'disassemble',
        description:
          'Lepaskan baut pengunci lalu angkat tutup kompartemen aki hingga kotak aki 12V beserta terminal merah (+) dan hitam (-) terlihat.',
        mechanicTip:
          'Simpan sekrup penutup di tempat aman agar tidak masuk ke sela rangka.',
        cameraFocus: 'battery-bay',
        highlightedParts: ['battery_cover_bolts', 'battery_cover'],
        durationMs: 2800,
      },
      {
        index: 3,
        title: 'Lepas Terminal Negatif (-), Positif (+) & Bracket',
        phase: 'disassemble',
        description:
          'Sesuai prosedur keselamatan kelistrikan: lepas kabel hitam negatif (-) terlebih dahulu, lalu kabel merah positif (+), kemudian lepas bracket penahan aki.',
        mechanicTip:
          'WAJIB lepas terminal NEGATIF (-) dulu untuk menghindari percikan korsleting jika obeng menyentuh rangka.',
        cameraFocus: 'battery-bay',
        highlightedParts: [
          'battery_cable_neg',
          'battery_cable_pos',
          'battery_bracket',
        ],
        durationMs: 3000,
      },
      {
        index: 4,
        title: 'Angkat Keluar Aki Lama yang Tekor',
        phase: 'disassemble',
        description:
          'Tarik aki lama (disorot merah) lurus ke atas keluar dari kompartemen aki.',
        mechanicTip:
          'Jangan membuang aki bekas sembarangan karena mengandung timbal; tukar tambah di toko aki atau bengkel.',
        cameraFocus: 'battery-bay',
        highlightedParts: ['battery_old'],
        faultParts: ['battery_old'],
        durationMs: 2800,
      },
      {
        index: 5,
        title: 'Masukkan Aki MF 12V Baru',
        phase: 'replace',
        description:
          'Turunkan aki 12V baru (disorot hijau) ke dalam dudukan kompartemen dengan posisi kutub (+) dan (-) sesuai arah kabel motor.',
        mechanicTip:
          'Periksa kembali tanda (+) merah dan (-) hitam sebelum menghubungkan kabel agar tidak terbalik polaritas.',
        cameraFocus: 'battery-bay',
        highlightedParts: ['battery_new'],
        newParts: ['battery_new'],
        durationMs: 3000,
      },
      {
        index: 6,
        title: 'Pasang Terminal (+ dulu lalu -), Bracket & Tutup — Utuh!',
        phase: 'complete',
        description:
          'Saat pemasangan, pasang kabel POSITIF (+) dulu lalu NEGATIF (-), kunci bracket, tutup kembali kompartemen aki dan bautnya. Kelistrikan & starter kembali normal!',
        mechanicTip:
          'Putar kontak ke ON, cek nyala speedometer, klakson, dan coba starter elektrik.',
        cameraFocus: 'overview',
        highlightedParts: ['battery_cover'],
        newParts: ['battery_new'],
        durationMs: 2800,
      },
    ],
  },
];

export const SCENARIO_MAP: Record<ScenarioId, RepairScenario> = {
  'cvt-gredek': REPAIR_SCENARIOS[0],
  'rem-depan': REPAIR_SCENARIOS[1],
  'oli-mesin': REPAIR_SCENARIOS[2],
  'filter-udara': REPAIR_SCENARIOS[3],
  'rantai-gir': REPAIR_SCENARIOS[4],
  'busi-pengapian': REPAIR_SCENARIOS[5],
  'aki-tekor': REPAIR_SCENARIOS[6],
};

export const PART_INSPECT_CATALOG: Record<string, PartInspectInfo> = {
  cvt_cover: {
    id: 'cvt_cover',
    name: 'Cover Blok CVT (Kiri)',
    category: 'Transmisi Otomatis',
    description:
      'Pelindung aluminium untuk sistem pulley depan, V-belt, dan kopling sentrifugal belakang.',
    relatedScenarioId: 'cvt-gredek',
  },
  cvt_clutch_bell: {
    id: 'cvt_clutch_bell',
    name: 'Mangkok Kopling (Clutch Bell)',
    category: 'Transmisi Otomatis',
    description:
      'Rumah baja yang dicengkeram kampas ganda saat putaran mesin naik untuk menyalurkan tenaga ke roda belakang.',
    relatedScenarioId: 'cvt-gredek',
  },
  cvt_clutch_shoe_old: {
    id: 'cvt_clutch_shoe_old',
    name: 'Kampas Ganda (Aus)',
    category: 'Komponen Bermasalah',
    description:
      'Permukaan friksi sudah menipis & berdebu sehingga menyebabkan gejala gredek/getar saat tarikan awal.',
    relatedScenarioId: 'cvt-gredek',
  },
  cvt_clutch_shoe_new: {
    id: 'cvt_clutch_shoe_new',
    name: 'Kampas Ganda Baru (OEM)',
    category: 'Suku Cadang Pengganti',
    description: 'Kampas sentrifugal baru dengan daya cengkeram merata dan halus.',
    relatedScenarioId: 'cvt-gredek',
  },
  airbox_cover: {
    id: 'airbox_cover',
    name: 'Boks Filter Udara (Air Cleaner)',
    category: 'Sistem Pemasukan Udara',
    description:
      'Rumah penyaring udara yang menyuplai udara bersih menuju throttle body dan ruang bakar.',
    relatedScenarioId: 'filter-udara',
  },
  air_filter_old: {
    id: 'air_filter_old',
    name: 'Filter Udara Lama (Tersumbat)',
    category: 'Komponen Bermasalah',
    description:
      'Elemen kertas viscous tertutup debu pekat sehingga tarikan motor berat dan BBM boros.',
    relatedScenarioId: 'filter-udara',
  },
  air_filter_new: {
    id: 'air_filter_new',
    name: 'Filter Udara Baru (OEM)',
    category: 'Suku Cadang Pengganti',
    description:
      'Elemen filter udara bersih dengan aliran oksigen optimal untuk pembakaran efisien.',
    relatedScenarioId: 'filter-udara',
  },
  oil_dipstick: {
    id: 'oil_dipstick',
    name: 'Tutup Pengisian Oli (Dipstick)',
    category: 'Sistem Pelumasan Mesin',
    description:
      'Lubang pengisian sekaligus tongkat pengukur ketinggian level oli mesin pada sisi kanan crankcase.',
    relatedScenarioId: 'oli-mesin',
  },
  oil_drain_bolt: {
    id: 'oil_drain_bolt',
    name: 'Baut Pembuangan Oli (Drain Bolt 12mm)',
    category: 'Sistem Pelumasan Mesin',
    description:
      'Baut penguras oli mesin lama di bagian bawah crankcase dilengkapi ring penyegel.',
    relatedScenarioId: 'oli-mesin',
  },
  chain_guard: {
    id: 'chain_guard',
    name: 'Pelindung Rantai (Chain Guard)',
    category: 'Penggerak Motor Sport',
    description:
      'Pelindung di atas swingarm untuk menahan cipratan pelumas rantai dan menjaga keselamatan.',
    relatedScenarioId: 'rantai-gir',
  },
  sprocket_rear_old: {
    id: 'sprocket_rear_old',
    name: 'Gir Belakang Lama (Aus/Runcing)',
    category: 'Komponen Bermasalah',
    description:
      'Mata gir sudah menipis tidak simetris sehingga memicu suara berisik dan rantai cepat kendor.',
    relatedScenarioId: 'rantai-gir',
  },
  sprocket_rear_new: {
    id: 'sprocket_rear_new',
    name: 'Gir Belakang Baja Baru',
    category: 'Suku Cadang Pengganti',
    description:
      'Gir belakang baja presisi dengan profil gigi utuh untuk penyaluran torsi mulus.',
    relatedScenarioId: 'rantai-gir',
  },
  chain_old: {
    id: 'chain_old',
    name: 'Rantai Penggerak Lama (Mulur)',
    category: 'Komponen Bermasalah',
    description:
      'Rantai sudah mulur tidak merata dan berkarat sehingga berbunyi kemrosak saat akselerasi.',
    relatedScenarioId: 'rantai-gir',
  },
  chain_new: {
    id: 'chain_new',
    name: 'Rantai O-Ring Gold Baru',
    category: 'Suku Cadang Pengganti',
    description:
      'Rantai O-Ring baja berlapis emas tahan regangan dengan seal pelumas internal.',
    relatedScenarioId: 'rantai-gir',
  },
  brake_caliper: {
    id: 'brake_caliper',
    name: 'Kaliper Rem Cakram Depan',
    category: 'Sistem Pengereman',
    description:
      'Rumah piston hidrolik yang menekan sepasang kampas rem ke piringan cakram.',
    relatedScenarioId: 'rem-depan',
  },
  brake_disc: {
    id: 'brake_disc',
    name: 'Piringan Cakram Depan (Disc Rotor)',
    category: 'Sistem Pengereman',
    description:
      'Cakram baja berventilasi yang berfungsi menyerap energi gesekan saat pengereman.',
    relatedScenarioId: 'rem-depan',
  },
  brake_pad_old: {
    id: 'brake_pad_old',
    name: 'Kampas Rem Depan (Aus)',
    category: 'Komponen Bermasalah',
    description:
      'Ketebalan kampas sudah menipis mendekati pelat besi, memicu bunyi decit dan jarak rem memanjang.',
    relatedScenarioId: 'rem-depan',
  },
  brake_pad_new: {
    id: 'brake_pad_new',
    name: 'Kampas Rem Depan Baru',
    category: 'Suku Cadang Pengganti',
    description:
      'Kampas rem cakram baru dengan bahan friksi tebal dan pengereman pakem.',
    relatedScenarioId: 'rem-depan',
  },
  seat_assembly: {
    id: 'seat_assembly',
    name: 'Jok Motor & Akses Mesin',
    category: 'Bodi & Akses Servis',
    description:
      'Jok berengsel depan yang membuka akses bagasi dan area inspeksi ruang mesin atas.',
    relatedScenarioId: 'busi-pengapian',
  },
  engine_side_panel: {
    id: 'engine_side_panel',
    name: 'Panel Inspeksi Mesin',
    category: 'Bodi & Akses Servis',
    description:
      'Tutup servis untuk menjangkau kop busi dan kepala silinder tanpa membongkar seluruh bodi.',
    relatedScenarioId: 'busi-pengapian',
  },
  spark_plug_old: {
    id: 'spark_plug_old',
    name: 'Busi Lama (Berkerak)',
    category: 'Komponen Bermasalah',
    description:
      'Elektroda tertutup kerak karbon sehingga percikan api melemah dan mesin menjadi brebet.',
    relatedScenarioId: 'busi-pengapian',
  },
  spark_plug_new: {
    id: 'spark_plug_new',
    name: 'Busi Baru (Iridium)',
    category: 'Suku Cadang Pengganti',
    description:
      'Busi baru dengan percikan api terfokus untuk pembakaran optimal dan starter mudah.',
    relatedScenarioId: 'busi-pengapian',
  },
  battery_cover: {
    id: 'battery_cover',
    name: 'Tutup Kompartemen Aki',
    category: 'Sistem Kelistrikan',
    description: 'Penutup pelindung kompartemen aki 12V di area pijakan/tengah.',
    relatedScenarioId: 'aki-tekor',
  },
  battery_old: {
    id: 'battery_old',
    name: 'Aki 12V Lama (Tekor)',
    category: 'Komponen Bermasalah',
    description:
      'Tegangan sel menurun di bawah 12.0V sehingga tidak kuat memutar dinamo starter.',
    relatedScenarioId: 'aki-tekor',
  },
  battery_new: {
    id: 'battery_new',
    name: 'Aki MF 12V 5Ah Baru',
    category: 'Suku Cadang Pengganti',
    description:
      'Aki kering bebas perawatan bertegangan penuh (~12.7V) untuk kelistrikan dan starter prima.',
    relatedScenarioId: 'aki-tekor',
  },
  body_front: {
    id: 'body_front',
    name: 'Bodi Depan / Tangki & Lampu LED',
    category: 'Eksterior Bodi',
    description:
      'Fairing/tangki depan aerodinamis dengan lampu utama LED. Aktifkan mode X-Ray untuk melihat rangka & mesin.',
  },
  exhaust_muffler: {
    id: 'exhaust_muffler',
    name: 'Knalpot & Pelindung Panas',
    category: 'Sistem Pembuangan',
    description:
      'Silencer knalpot di sisi kanan belakang lengkap dengan pelindung panas (heat shield).',
  },
};
