import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type {
  CameraFocusId,
  MotorcycleModel,
  ScenarioId,
} from '../types/repair';

interface CustomMeshEntry {
  name: string;
  mesh: THREE.Mesh;
  homePos: THREE.Vector3;
  explodeDir: THREE.Vector3;
  visible: boolean;
}

interface AnimatedPartState {
  object: THREE.Object3D;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  targetScale: number;
  targetOpacity: number;
  visible: boolean;
  spinAxis?: 'x' | 'y' | 'z';
  spinSpeed?: number;
  isDisplaced?: boolean;
}

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraFocusId, CameraPreset> = {
  overview: {
    position: new THREE.Vector3(2.45, 1.65, -2.55),
    target: new THREE.Vector3(0.0, 0.72, 0.0),
  },
  'cvt-left': {
    position: new THREE.Vector3(-0.95, 0.92, -2.05),
    target: new THREE.Vector3(-0.72, 0.46, -0.25),
  },
  'cvt-closeup': {
    position: new THREE.Vector3(-0.84, 0.82, -1.82),
    target: new THREE.Vector3(-0.72, 0.42, -0.32),
  },
  'brake-front': {
    position: new THREE.Vector3(1.38, 0.76, -1.48),
    target: new THREE.Vector3(0.92, 0.48, -0.2),
  },
  'engine-seat': {
    position: new THREE.Vector3(0.18, 1.38, 1.72),
    target: new THREE.Vector3(-0.18, 0.72, 0.12),
  },
  'battery-bay': {
    position: new THREE.Vector3(0.62, 1.48, -1.28),
    target: new THREE.Vector3(0.12, 0.48, 0.0),
  },
};

export interface SceneCallbacks {
  onPartSelected?: (partId: string) => void;
  onPartHover?: (partId: string | null) => void;
  onCustomMeshSelected?: (meshName: string) => void;
}

export class MotorcycleScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private callbacks: SceneCallbacks;

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private elapsed = 0;

  // Root & dynamic refs
  private bikeRoot = new THREE.Group();
  private customModelRoot: THREE.Group | null = null;
  private customMeshes: CustomMeshEntry[] = [];
  private customExplodeAmount = 0;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private parts = new Map<string, AnimatedPartState>();
  private bodyPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private accentPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private wheelPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private caliperPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private xrayMaterials: THREE.MeshStandardMaterial[] = [];
  private visorMesh: THREE.Mesh | null = null;
  private frontPulleyGroup: THREE.Group | null = null;
  private floorRingMesh: THREE.Mesh | null = null;

  // Interactive highlight & camera lerp state
  private highlightedIds = new Set<string>();
  private faultIds = new Set<string>();
  private newPartIds = new Set<string>();
  private xrayEnabled = false;

  private isCameraTransitioning = false;
  private desiredCamPos = CAMERA_PRESETS.overview.position.clone();
  private desiredCamTarget = CAMERA_PRESETS.overview.target.clone();

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private hoveredPartId: string | null = null;

  // Bound event listeners for cleanup
  private handleResizeBound: () => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;

  constructor(
    container: HTMLElement,
    initialModel: MotorcycleModel,
    callbacks: SceneCallbacks = {}
  ) {
    this.container = container;
    this.callbacks = callbacks;

    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.068);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 60);
    this.camera.position.copy(CAMERA_PRESETS.overview.position);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 7.5;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;

    // Cancel camera auto-transition when user drags manually
    this.controls.addEventListener('start', () => {
      this.isCameraTransitioning = false;
    });

    this.setupLightingAndStudio();
    this.buildMotorcycle(initialModel);
    this.scene.add(this.bikeRoot);
    this.applyMotorcycleStyle(initialModel);

    // Initialize GLTF + Draco loader for external Blender/Sketchfab .glb files
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
    );
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    // Bind events
    this.handleResizeBound = this.handleResize.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);

    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMoveBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUpBound);

    this.animate();
  }

  private setupLightingAndStudio() {
    // Soft ambient + hemisphere fill
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.25);
    this.scene.add(hemi);

    // Key studio directional light
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(4.0, 6.2, -4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    // Left workshop fill light (illuminates CVT & front brake caliper clearly)
    const leftFill = new THREE.DirectionalLight(0xe0f2fe, 1.15);
    leftFill.position.set(-3.0, 2.2, -4.2);
    this.scene.add(leftFill);

    // Right fill light (for spark plug / right side visibility)
    const rightFill = new THREE.DirectionalLight(0x93c5fd, 1.55);
    rightFill.position.set(-2.5, 3.8, 4.8);
    this.scene.add(rightFill);

    // Subtle warm rim light from rear
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-4.5, 2.5, -2.5);
    this.scene.add(rimLight);

    // Workshop studio floor
    const floorGeo = new THREE.CircleGeometry(14, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.72,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Technical garage grid
    const grid = new THREE.GridHelper(16, 32, 0x1e3a5f, 0x111c30);
    grid.position.y = 0.002;
    this.scene.add(grid);

    // Glowing platform ring underneath motorcycle
    const ringGeo = new THREE.RingGeometry(1.68, 1.75, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
    });
    this.floorRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.floorRingMesh.rotation.x = -Math.PI / 2;
    this.floorRingMesh.position.y = 0.005;
    this.scene.add(this.floorRingMesh);
  }

  private registerPart(
    id: string,
    object: THREE.Object3D,
    options?: {
      visible?: boolean;
      spinAxis?: 'x' | 'y' | 'z';
      spinSpeed?: number;
      tagClickable?: boolean;
    }
  ) {
    object.name = id;
    if (options?.tagClickable !== false) {
      object.traverse((child) => {
        child.userData.partId = id;
      });
    }
    this.parts.set(id, {
      object,
      homePos: object.position.clone(),
      homeRot: object.rotation.clone(),
      targetPos: object.position.clone(),
      targetRot: object.rotation.clone(),
      targetScale: 1,
      targetOpacity: 1,
      visible: options?.visible ?? true,
      spinAxis: options?.spinAxis,
      spinSpeed: options?.spinSpeed ?? 7,
      isDisplaced: false,
    });
    object.visible = options?.visible ?? true;
  }

  private makeBodyMat(color: number, roughness = 0.34, metalness = 0.42) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      transparent: true,
      opacity: 1,
    });
    this.bodyPaintMaterials.push(mat);
    this.xrayMaterials.push(mat);
    return mat;
  }

  private makeAccentMat(color: number) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.28,
      metalness: 0.5,
      transparent: true,
      opacity: 1,
    });
    this.accentPaintMaterials.push(mat);
    this.xrayMaterials.push(mat);
    return mat;
  }

  private makeWheelMat(color: number) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.72,
    });
    this.wheelPaintMaterials.push(mat);
    return mat;
  }

  private makeCaliperMat(color: number) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.28,
      metalness: 0.78,
      transparent: true,
      opacity: 1,
    });
    this.caliperPaintMaterials.push(mat);
    return mat;
  }

  private createWheel(
    radius: number,
    tireTube: number,
    wheelMat: THREE.MeshStandardMaterial
  ): THREE.Group {
    const group = new THREE.Group();

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.88,
      metalness: 0.08,
    });
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tireTube, tireTube, 20, 44),
      tireMat
    );
    tire.castShadow = true;
    tire.receiveShadow = true;
    group.add(tire);

    // Outer rim ring
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tireTube * 1.75, 0.028, 12, 36),
      wheelMat
    );
    group.add(rimRing);

    // Hub
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.14, 20),
      wheelMat
    );
    hub.rotation.x = Math.PI / 2;
    group.add(hub);

    // 6 Y-style spokes
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, (radius - tireTube * 1.7) * 1.85, 0.036),
        wheelMat
      );
      spoke.rotation.z = angle;
      spoke.castShadow = true;
      group.add(spoke);
    }

    return group;
  }

  private createCoilSpring(
    height: number,
    radius: number,
    turns: number,
    color: number
  ): THREE.Mesh {
    const points: THREE.Vector3[] = [];
    const totalSteps = turns * 18;
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const angle = t * turns * Math.PI * 2;
      points.push(
        new THREE.Vector3(Math.cos(angle) * radius, t * height, Math.sin(angle) * radius)
      );
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, totalSteps, 0.014, 8, false);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.3,
      metalness: 0.7,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  private createHexBolt(length = 0.075, headRadius = 0.018): THREE.Group {
    const g = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      roughness: 0.25,
      metalness: 0.88,
      transparent: true,
      opacity: 1,
    });
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(headRadius, headRadius, 0.018, 6),
      steelMat
    );
    head.rotation.x = Math.PI / 2;
    g.add(head);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(headRadius * 0.52, headRadius * 0.52, length, 10),
      steelMat
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = length / 2;
    g.add(shaft);
    return g;
  }

  private buildMotorcycle(model: MotorcycleModel) {
    const bodyMat = this.makeBodyMat(model.bodyColor);
    const accentMat = this.makeAccentMat(model.accentColor);
    const wheelMat = this.makeWheelMat(model.wheelColor);
    const caliperMat = this.makeCaliperMat(model.caliperColor);

    const darkPlasticMat = new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.72,
      metalness: 0.2,
      transparent: true,
      opacity: 1,
    });
    this.xrayMaterials.push(darkPlasticMat);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.75,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.94,
    });

    // =========================================================================
    // 1. WHEELS, FRAME, FORKS, SHOCKS & EXHAUST
    // =========================================================================
    const rearWheel = this.createWheel(0.41, 0.12, wheelMat);
    rearWheel.position.set(-0.95, 0.41, 0);
    this.bikeRoot.add(rearWheel);

    const frontWheel = this.createWheel(0.42, 0.105, wheelMat);
    frontWheel.position.set(1.06, 0.42, 0);
    this.bikeRoot.add(frontWheel);

    // Center stand (resting neatly on studio floor)
    const standGroup = new THREE.Group();
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.75,
    });
    for (const side of [-0.15, 0.15]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.4, 10),
        standMat
      );
      leg.position.set(-0.42, 0.19, side);
      leg.rotation.z = 0.25;
      standGroup.add(leg);
    }
    const standBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10),
      standMat
    );
    standBar.rotation.x = Math.PI / 2;
    standBar.position.set(-0.47, 0.02, 0);
    standGroup.add(standBar);
    this.bikeRoot.add(standGroup);

    // Tubular Chassis Frame (stays visible during X-Ray!)
    const chassisGroup = new THREE.Group();
    const lowerRailL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 1.38, 12),
      frameMat
    );
    lowerRailL.rotation.z = Math.PI / 2;
    lowerRailL.position.set(0.05, 0.36, -0.13);
    chassisGroup.add(lowerRailL);

    const lowerRailR = lowerRailL.clone();
    lowerRailR.position.z = 0.13;
    chassisGroup.add(lowerRailR);

    const downTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.92, 12),
      frameMat
    );
    downTube.position.set(0.62, 0.8, 0);
    downTube.rotation.z = 0.28;
    chassisGroup.add(downTube);

    const rearSubframeL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.1, 10),
      frameMat
    );
    rearSubframeL.rotation.z = Math.PI / 2 - 0.16;
    rearSubframeL.position.set(-0.62, 0.84, -0.14);
    chassisGroup.add(rearSubframeL);

    const rearSubframeR = rearSubframeL.clone();
    rearSubframeR.position.z = 0.14;
    chassisGroup.add(rearSubframeR);
    this.bikeRoot.add(chassisGroup);

    // Front Telescopic Forks
    const forkGroup = new THREE.Group();
    for (const side of [-0.11, 0.11]) {
      const lowerLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.028, 0.44, 14),
        frameMat
      );
      lowerLeg.position.set(0.96, 0.62, side);
      lowerLeg.rotation.z = 0.36;
      lowerLeg.castShadow = true;
      forkGroup.add(lowerLeg);

      const stanchion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.56, 14),
        chromeMat
      );
      stanchion.position.set(0.8, 0.99, side);
      stanchion.rotation.z = 0.36;
      forkGroup.add(stanchion);
    }

    // Front Fender
    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.18, 24, 1, true, -0.75, 1.45),
      bodyMat
    );
    frontFender.rotation.x = Math.PI / 2;
    frontFender.rotation.z = -0.25;
    frontFender.position.set(1.06, 0.45, 0);
    frontFender.castShadow = true;
    forkGroup.add(frontFender);
    this.bikeRoot.add(forkGroup);

    // Rear Shock Absorbers (coil springs!)
    for (const side of [-0.18, 0.18]) {
      const shockGroup = new THREE.Group();
      shockGroup.position.set(-0.98, 0.48, side);
      shockGroup.rotation.z = -0.22;

      const damperRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.44, 10),
        chromeMat
      );
      damperRod.position.y = 0.22;
      shockGroup.add(damperRod);

      const spring = this.createCoilSpring(0.36, 0.038, 7, 0xef4444);
      spring.position.y = 0.04;
      shockGroup.add(spring);

      this.bikeRoot.add(shockGroup);
    }

    // Right-Side Sport Exhaust Muffler (+Z)
    const exhaustGroup = new THREE.Group();
    const mufflerBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.062, 0.66, 18),
      new THREE.MeshStandardMaterial({
        color: 0x1e2430,
        roughness: 0.4,
        metalness: 0.72,
      })
    );
    mufflerBody.rotation.z = Math.PI / 2 - 0.22;
    mufflerBody.position.set(-0.88, 0.47, 0.26);
    mufflerBody.castShadow = true;
    exhaustGroup.add(mufflerBody);

    const heatShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.095, 0.024),
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.3,
        metalness: 0.85,
      })
    );
    heatShield.rotation.z = -0.22;
    heatShield.position.set(-0.88, 0.48, 0.335);
    exhaustGroup.add(heatShield);

    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.068, 0.09, 16),
      chromeMat
    );
    endCap.rotation.z = Math.PI / 2 - 0.22;
    endCap.position.set(-1.22, 0.55, 0.26);
    exhaustGroup.add(endCap);

    const headerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.48, 12),
      new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.5, metalness: 0.7 })
    );
    headerPipe.rotation.z = Math.PI / 2 + 0.18;
    headerPipe.position.set(-0.4, 0.38, 0.22);
    exhaustGroup.add(headerPipe);

    this.bikeRoot.add(exhaustGroup);
    this.registerPart('exhaust_muffler', exhaustGroup);

    // =========================================================================
    // 2. EXTERIOR BODY FAIRINGS, HEADLIGHT, HANDLEBARS & TAILLIGHT
    // =========================================================================
    const frontBodyGroup = new THREE.Group();

    // Front aerodynamic nose fairing
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.44), bodyMat);
    nose.position.set(0.75, 0.94, 0);
    nose.rotation.z = 0.28;
    nose.castShadow = true;
    frontBodyGroup.add(nose);

    // Inner leg shield
    const legShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.66, 0.42),
      darkPlasticMat
    );
    legShield.position.set(0.54, 0.88, 0);
    legShield.rotation.z = 0.26;
    frontBodyGroup.add(legShield);

    // Racing accent stripes on front fairing
    for (const side of [-0.225, 0.225]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.065, 0.015),
        accentMat
      );
      stripe.position.set(0.76, 0.98, side);
      stripe.rotation.z = 0.28;
      frontBodyGroup.add(stripe);
    }

    // Dual sharp LED headlights
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });
    for (const side of [-0.12, 0.12]) {
      const headlamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.09, 0.15),
        ledMat
      );
      headlamp.position.set(0.97, 0.95, side);
      headlamp.rotation.z = 0.32;
      headlamp.rotation.y = side > 0 ? -0.18 : 0.18;
      frontBodyGroup.add(headlamp);
    }

    // Smoked windshield / visor (height adapts to model)
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.68,
    });
    this.visorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.26, 0.3),
      visorMat
    );
    this.visorMesh.position.set(0.74, 1.38, 0);
    this.visorMesh.rotation.z = 0.48;
    frontBodyGroup.add(this.visorMesh);

    // Handlebar cowling & glowing digital instrument panel
    const barCowl = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.15, 0.34),
      bodyMat
    );
    barCowl.position.set(0.61, 1.33, 0);
    barCowl.rotation.z = 0.25;
    frontBodyGroup.add(barCowl);

    const dashScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    dashScreen.position.set(0.54, 1.39, 0);
    dashScreen.rotation.y = -Math.PI / 2;
    dashScreen.rotation.order = 'YXZ';
    dashScreen.rotation.x = -0.85;
    frontBodyGroup.add(dashScreen);

    // Handlebar tube, rubber grips, levers & mirrors
    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.78, 12),
      chromeMat
    );
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(0.56, 1.33, 0);
    frontBodyGroup.add(handleBar);

    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.9,
    });
    for (const side of [-0.35, 0.35]) {
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.023, 0.16, 14),
        gripMat
      );
      grip.rotation.x = Math.PI / 2;
      grip.position.set(0.56, 1.33, side);
      frontBodyGroup.add(grip);

      // Brake lever
      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.014, 0.14),
        chromeMat
      );
      lever.position.set(0.62, 1.32, side * 0.85);
      frontBodyGroup.add(lever);

      // Mirror stalk & mirror head
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8),
        frameMat
      );
      stalk.position.set(0.58, 1.46, side * 0.75);
      stalk.rotation.x = side > 0 ? 0.35 : -0.35;
      frontBodyGroup.add(stalk);

      const mirrorHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.08, 0.13),
        darkPlasticMat
      );
      mirrorHead.position.set(0.57, 1.56, side * 0.92);
      frontBodyGroup.add(mirrorHead);
    }

    this.bikeRoot.add(frontBodyGroup);
    this.registerPart('body_front', frontBodyGroup);

    // Floorboard deck framing (split left/right/front/rear around the center Battery Bay!)
    const deckGroup = new THREE.Group();
    const deckLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.08, 0.13),
      darkPlasticMat
    );
    deckLeft.position.set(0.16, 0.42, -0.19);
    deckLeft.receiveShadow = true;
    deckGroup.add(deckLeft);

    const deckRight = deckLeft.clone();
    deckRight.position.z = 0.19;
    deckGroup.add(deckRight);

    const deckFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.26),
      darkPlasticMat
    );
    deckFront.position.set(0.42, 0.42, 0);
    deckGroup.add(deckFront);

    const deckRear = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.08, 0.26),
      darkPlasticMat
    );
    deckRear.position.set(-0.14, 0.42, 0);
    deckGroup.add(deckRear);

    // Lower belly pan fairing
    const bellyPan = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.1, 0.36),
      bodyMat
    );
    bellyPan.position.set(0.18, 0.31, 0);
    deckGroup.add(bellyPan);
    this.bikeRoot.add(deckGroup);

    // Rear Body Fairing (Left panel, Rear Tail, Taillight, Grab Rail)
    const rearBodyGroup = new THREE.Group();
    // Left rear body panel
    const rearSideLeft = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.32, 0.07),
      bodyMat
    );
    rearSideLeft.position.set(-0.68, 0.82, -0.21);
    rearSideLeft.rotation.z = -0.14;
    rearSideLeft.castShadow = true;
    rearBodyGroup.add(rearSideLeft);

    const rearStripeLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.055, 0.015),
      accentMat
    );
    rearStripeLeft.position.set(-0.68, 0.85, -0.252);
    rearStripeLeft.rotation.z = -0.14;
    rearBodyGroup.add(rearStripeLeft);

    // Rear upper right panel (behind removable engine inspection panel)
    const rearSideRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.3, 0.07),
      bodyMat
    );
    rearSideRight.position.set(-0.85, 0.84, 0.21);
    rearSideRight.rotation.z = -0.14;
    rearSideRight.castShadow = true;
    rearBodyGroup.add(rearSideRight);

    const rearStripeRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.055, 0.015),
      accentMat
    );
    rearStripeRight.position.set(-0.85, 0.87, 0.252);
    rearStripeRight.rotation.z = -0.14;
    rearBodyGroup.add(rearStripeRight);

    // Tail cap & glowing red LED taillight
    const tailCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.36),
      bodyMat
    );
    tailCap.position.set(-1.22, 0.92, 0);
    tailCap.rotation.z = -0.22;
    rearBodyGroup.add(tailCap);

    const tailLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.09, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: 0xef4444,
        emissiveIntensity: 1.9,
      })
    );
    tailLight.position.set(-1.34, 0.93, 0);
    rearBodyGroup.add(tailLight);

    // Rear grab rail (behel)
    const grabRail = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 10, 22, Math.PI),
      frameMat
    );
    grabRail.rotation.x = Math.PI / 2;
    grabRail.rotation.z = Math.PI / 2;
    grabRail.position.set(-1.14, 1.07, 0);
    rearBodyGroup.add(grabRail);

    // Rear mudguard & plate holder
    const rearFender = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.32, 0.16),
      darkPlasticMat
    );
    rearFender.position.set(-1.35, 0.72, 0);
    rearFender.rotation.z = 0.45;
    rearBodyGroup.add(rearFender);

    this.bikeRoot.add(rearBodyGroup);

    // =========================================================================
    // 3. SUB-ASSEMBLY A: CVT SYSTEM (LEFT REAR, -Z)
    // =========================================================================
    this.buildCVTAssembly();

    // =========================================================================
    // 4. SUB-ASSEMBLY B: FRONT DISC BRAKE & CALIPER (FRONT LEFT, -Z)
    // =========================================================================
    this.buildFrontBrakeAssembly(caliperMat);

    // =========================================================================
    // 5. SUB-ASSEMBLY C: HINGED SEAT, ENGINE PANEL & SPARK PLUG (+Z)
    // =========================================================================
    this.buildEngineSparkPlugAssembly(bodyMat, accentMat);

    // =========================================================================
    // 6. SUB-ASSEMBLY D: 12V BATTERY COMPARTMENT (CENTER DECK)
    // =========================================================================
    this.buildBatteryAssembly();
  }

  private buildCVTAssembly() {
    const cvtInnerMat = new THREE.MeshStandardMaterial({
      color: 0x263042,
      roughness: 0.55,
      metalness: 0.75,
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.85,
      transparent: true,
      opacity: 1,
    });

    // Inner CVT crankcase backing (always fixed)
    const innerShape = new THREE.Shape();
    innerShape.absarc(-0.95, 0.42, 0.175, Math.PI * 0.5, Math.PI * 1.5, false);
    innerShape.lineTo(-0.42, 0.30);
    innerShape.absarc(-0.42, 0.46, 0.155, -Math.PI * 0.5, Math.PI * 0.5, false);
    innerShape.closePath();

    const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    const cvtInner = new THREE.Mesh(innerGeo, cvtInnerMat);
    cvtInner.position.set(0, 0, -0.22);
    this.bikeRoot.add(cvtInner);

    // Front Variator Pulley (with radial cooling fins)
    const frontPulley = new THREE.Group();
    frontPulley.position.set(-0.42, 0.46, -0.225);
    const pulleyDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.032, 24),
      alloyMat
    );
    pulleyDisc.rotation.x = Math.PI / 2;
    frontPulley.add(pulleyDisc);

    for (let i = 0; i < 10; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.08, 0.016),
        alloyMat
      );
      const a = (i / 10) * Math.PI * 2;
      fin.position.set(Math.cos(a) * 0.06, Math.sin(a) * 0.06, -0.018);
      fin.rotation.z = a;
      frontPulley.add(fin);
    }
    const frontNut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.045, 6),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.85 })
    );
    frontNut.rotation.x = Math.PI / 2;
    frontPulley.add(frontNut);
    this.frontPulleyGroup = frontPulley;
    this.bikeRoot.add(frontPulley);

    // Rubber V-Belt linking front pulley and rear clutch shaft
    const beltPath = new THREE.Shape();
    beltPath.absarc(-0.95, 0.42, 0.115, Math.PI * 0.5, Math.PI * 1.5, false);
    beltPath.lineTo(-0.42, 0.355);
    beltPath.absarc(-0.42, 0.46, 0.105, -Math.PI * 0.5, Math.PI * 0.5, false);
    beltPath.closePath();

    const beltHole = new THREE.Path();
    beltHole.absarc(-0.95, 0.42, 0.088, Math.PI * 0.5, Math.PI * 1.5, false);
    beltHole.lineTo(-0.42, 0.382);
    beltHole.absarc(-0.42, 0.46, 0.078, -Math.PI * 0.5, Math.PI * 0.5, false);
    beltHole.closePath();
    beltPath.holes.push(beltHole);

    const beltGeo = new THREE.ExtrudeGeometry(beltPath, {
      depth: 0.028,
      bevelEnabled: false,
    });
    const beltMesh = new THREE.Mesh(
      beltGeo,
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.05 })
    );
    beltMesh.position.set(0, 0, -0.232);
    this.bikeRoot.add(beltMesh);

    // Helper to build 3-shoe centrifugal clutch (Kampas Ganda)
    const createClutchShoe = (padColor: number, hubColor: number): THREE.Group => {
      const g = new THREE.Group();
      const hubMat = new THREE.MeshStandardMaterial({
        color: hubColor,
        roughness: 0.35,
        metalness: 0.82,
        transparent: true,
        opacity: 1,
      });
      const padMat = new THREE.MeshStandardMaterial({
        color: padColor,
        roughness: 0.78,
        metalness: 0.12,
        transparent: true,
        opacity: 1,
      });

      const carrier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.036, 18),
        hubMat
      );
      carrier.rotation.x = Math.PI / 2;
      g.add(carrier);

      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        const shoeGroup = new THREE.Group();
        shoeGroup.rotation.z = angle;

        // Metal backing weight
        const weight = new THREE.Mesh(
          new THREE.BoxGeometry(0.085, 0.028, 0.034),
          hubMat
        );
        weight.position.set(0, 0.082, 0);
        shoeGroup.add(weight);

        // Friction pad lining
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(0.088, 0.016, 0.036),
          padMat
        );
        pad.position.set(0, 0.102, 0);
        shoeGroup.add(pad);

        g.add(shoeGroup);
      }
      return g;
    };

    // OLD worn clutch shoe (Kampas Ganda Aus)
    const clutchOld = createClutchShoe(0x5c2b0e, 0x64748b);
    clutchOld.position.set(-0.95, 0.42, -0.236);
    this.bikeRoot.add(clutchOld);
    this.registerPart('cvt_clutch_shoe_old', clutchOld);

    // NEW replacement clutch shoe (Kampas Ganda Baru)
    const clutchNew = createClutchShoe(0x10b981, 0xe2e8f0);
    clutchNew.position.set(-0.95, 0.42, -0.236);
    this.bikeRoot.add(clutchNew);
    this.registerPart('cvt_clutch_shoe_new', clutchNew, { visible: false });

    // Clutch Bell (Mangkok Kopling)
    const clutchBell = new THREE.Group();
    clutchBell.position.set(-0.95, 0.42, -0.258);
    const bellMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.34,
      metalness: 0.86,
      transparent: true,
      opacity: 1,
    });
    const bellDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.128, 0.044, 28, 1, true),
      bellMat
    );
    bellDrum.rotation.x = Math.PI / 2;
    clutchBell.add(bellDrum);

    const bellFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.128, 0.012, 28),
      bellMat
    );
    bellFace.rotation.x = Math.PI / 2;
    bellFace.position.z = -0.022;
    clutchBell.add(bellFace);

    const bellNut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.032, 6),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.2,
        metalness: 0.9,
        transparent: true,
        opacity: 1,
      })
    );
    bellNut.rotation.x = Math.PI / 2;
    bellNut.position.z = -0.03;
    clutchBell.add(bellNut);

    this.bikeRoot.add(clutchBell);
    this.registerPart('cvt_clutch_bell', clutchBell);

    // CVT Outer Cover (Cover Blok CVT)
    const coverGroup = new THREE.Group();
    const coverGeo = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 3,
    });
    const coverMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.78,
      transparent: true,
      opacity: 1,
    });
    const coverMesh = new THREE.Mesh(coverGeo, coverMat);
    coverMesh.position.set(0, 0, -0.32);
    coverMesh.castShadow = true;
    coverGroup.add(coverMesh);

    // Cooling ribs emblem plate on CVT cover
    const ventPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.09, 0.018),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.5,
        metalness: 0.6,
        transparent: true,
        opacity: 1,
      })
    );
    ventPlate.position.set(-0.68, 0.44, -0.338);
    coverGroup.add(ventPlate);

    this.bikeRoot.add(coverGroup);
    this.registerPart('cvt_cover', coverGroup);

    // 6 Perimeter Hex Bolts on CVT Cover
    const boltPositions: [number, number][] = [
      [-1.1, 0.42],
      [-0.95, 0.58],
      [-0.68, 0.59],
      [-0.31, 0.48],
      [-0.66, 0.29],
      [-0.96, 0.26],
    ];
    boltPositions.forEach(([bx, by], idx) => {
      const bolt = this.createHexBolt(0.065, 0.015);
      bolt.position.set(bx, by, -0.342);
      this.bikeRoot.add(bolt);
      this.registerPart(`cvt_bolt_${idx}`, bolt, {
        spinAxis: 'z',
        spinSpeed: 10,
      });
    });
  }

  private buildFrontBrakeAssembly(caliperMat: THREE.MeshStandardMaterial) {
    // Slotted Steel Brake Rotor on left side of front wheel
    const discGroup = new THREE.Group();
    discGroup.position.set(1.06, 0.42, -0.095);

    const discTrack = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.215, 36),
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.24,
        metalness: 0.92,
        side: THREE.DoubleSide,
      })
    );
    discGroup.add(discTrack);

    const discCarrier = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.112, 24),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.4,
        metalness: 0.78,
        side: THREE.DoubleSide,
      })
    );
    discGroup.add(discCarrier);

    // Decorative cooling slots around rotor
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.008, 0.006),
        new THREE.MeshStandardMaterial({ color: 0x0f172a })
      );
      slot.position.set(Math.cos(a) * 0.165, Math.sin(a) * 0.165, 0);
      slot.rotation.z = a + 0.5;
      discGroup.add(slot);
    }

    this.bikeRoot.add(discGroup);
    this.registerPart('brake_disc', discGroup);

    // Brake Caliper housing
    const caliperGroup = new THREE.Group();
    caliperGroup.position.set(0.91, 0.54, -0.115);
    caliperGroup.rotation.z = 0.65;

    const caliperBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.11, 0.088),
      caliperMat
    );
    caliperBody.castShadow = true;
    caliperGroup.add(caliperBody);

    // Twin piston caps on outer caliper face
    for (const px of [-0.032, 0.032]) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.015, 16),
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.2,
          metalness: 0.9,
          transparent: true,
          opacity: 1,
        })
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.set(px, 0, -0.048);
      caliperGroup.add(cap);
    }

    this.bikeRoot.add(caliperGroup);
    this.registerPart('brake_caliper', caliperGroup);

    // 2 Caliper Mounting Bolts
    const boltOffsets: [number, number][] = [
      [0.86, 0.6],
      [0.82, 0.49],
    ];
    boltOffsets.forEach(([bx, by], idx) => {
      const bolt = this.createHexBolt(0.06, 0.016);
      bolt.position.set(bx, by, -0.165);
      this.bikeRoot.add(bolt);
      this.registerPart(`brake_bolt_${idx}`, bolt, {
        spinAxis: 'z',
        spinSpeed: 10,
      });
    });

    // Helper for pair of brake pads
    const createBrakePadPair = (padColor: number, backingColor: number) => {
      const g = new THREE.Group();
      const backMat = new THREE.MeshStandardMaterial({
        color: backingColor,
        roughness: 0.45,
        metalness: 0.72,
        transparent: true,
        opacity: 1,
      });
      const frictionMat = new THREE.MeshStandardMaterial({
        color: padColor,
        roughness: 0.82,
        metalness: 0.15,
        transparent: true,
        opacity: 1,
      });
      for (const side of [-0.02, 0.02]) {
        const backing = new THREE.Mesh(
          new THREE.BoxGeometry(0.095, 0.062, 0.009),
          backMat
        );
        backing.position.z = side;
        g.add(backing);

        const friction = new THREE.Mesh(
          new THREE.BoxGeometry(0.084, 0.052, 0.008),
          frictionMat
        );
        friction.position.z = side * 0.55;
        g.add(friction);
      }
      return g;
    };

    const padOld = createBrakePadPair(0x522611, 0x475569);
    padOld.position.set(0.91, 0.54, -0.115);
    padOld.rotation.z = 0.65;
    this.bikeRoot.add(padOld);
    this.registerPart('brake_pad_old', padOld);

    const padNew = createBrakePadPair(0x10b981, 0x0ea5e9);
    padNew.position.set(0.91, 0.54, -0.115);
    padNew.rotation.z = 0.65;
    this.bikeRoot.add(padNew);
    this.registerPart('brake_pad_new', padNew, { visible: false });
  }

  private buildEngineSparkPlugAssembly(
    bodyMat: THREE.MeshStandardMaterial,
    accentMat: THREE.MeshStandardMaterial
  ) {
    // Hinged Seat Assembly (front hinge pivot at x = 0.06, y = 0.96)
    const seatPivot = new THREE.Group();
    seatPivot.position.set(0.06, 0.96, 0);

    const seatMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      metalness: 0.08,
      transparent: true,
      opacity: 1,
    });
    const seatMain = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 0.14, 0.36),
      seatMat
    );
    seatMain.position.set(-0.54, 0.04, 0);
    seatMain.rotation.z = -0.05;
    seatMain.castShadow = true;
    seatPivot.add(seatMain);

    const seatStep = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.06, 0.34),
      seatMat
    );
    seatStep.position.set(-0.82, 0.12, 0);
    seatPivot.add(seatStep);

    this.bikeRoot.add(seatPivot);
    this.registerPart('seat_assembly', seatPivot);

    // Removable Right-Side Engine Inspection Panel (+Z) — dedicated materials so opacity animates independently
    const panelGroup = new THREE.Group();
    panelGroup.position.set(-0.22, 0.71, 0.215);

    const panelBodyMat = bodyMat.clone();
    this.bodyPaintMaterials.push(panelBodyMat);
    const panelAccentMat = accentMat.clone();
    this.accentPaintMaterials.push(panelAccentMat);

    const panelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.32, 0.04),
      panelBodyMat
    );
    panelMesh.castShadow = true;
    panelGroup.add(panelMesh);

    const panelTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.045, 0.015),
      panelAccentMat
    );
    panelTrim.position.set(0, 0.07, 0.024);
    panelGroup.add(panelTrim);

    this.bikeRoot.add(panelGroup);
    this.registerPart('engine_side_panel', panelGroup);

    // Finned Aluminum Cylinder Head inside center frame
    const engineGroup = new THREE.Group();
    engineGroup.position.set(-0.22, 0.62, 0.0);
    const engineAlum = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.4,
      metalness: 0.82,
    });
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, 0.22),
      engineAlum
    );
    engineGroup.add(block);

    for (let i = 0; i < 5; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.31, 0.014, 0.25),
        engineAlum
      );
      fin.position.y = -0.08 + i * 0.04;
      engineGroup.add(fin);
    }
    this.bikeRoot.add(engineGroup);

    // Helper for miniature realistic Spark Plug (oriented along +Z)
    const createSparkPlug = (ceramicColor: number, tipColor: number) => {
      const g = new THREE.Group();
      const hex = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.032, 6),
        new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          roughness: 0.25,
          metalness: 0.9,
          transparent: true,
          opacity: 1,
        })
      );
      hex.rotation.x = Math.PI / 2;
      g.add(hex);

      const ceramic = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.016, 0.068, 14),
        new THREE.MeshStandardMaterial({
          color: ceramicColor,
          roughness: 0.22,
          metalness: 0.1,
          transparent: true,
          opacity: 1,
        })
      );
      ceramic.rotation.x = Math.PI / 2;
      ceramic.position.z = 0.045;
      g.add(ceramic);

      const thread = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.045, 14),
        new THREE.MeshStandardMaterial({
          color: tipColor,
          roughness: 0.6,
          metalness: 0.6,
          transparent: true,
          opacity: 1,
        })
      );
      thread.rotation.x = Math.PI / 2;
      thread.position.z = -0.035;
      g.add(thread);

      return g;
    };

    // Old carbon-fouled spark plug
    const plugOld = createSparkPlug(0xd6d3d1, 0x292524);
    plugOld.position.set(-0.2, 0.66, 0.13);
    this.bikeRoot.add(plugOld);
    this.registerPart('spark_plug_old', plugOld, {
      spinAxis: 'z',
      spinSpeed: 11,
    });

    // New crisp iridium spark plug
    const plugNew = createSparkPlug(0xffffff, 0x10b981);
    plugNew.position.set(-0.2, 0.66, 0.13);
    this.bikeRoot.add(plugNew);
    this.registerPart('spark_plug_new', plugNew, {
      visible: false,
      spinAxis: 'z',
      spinSpeed: 11,
    });

    // Rubber Spark Plug Cap + HT Wire
    const capGroup = new THREE.Group();
    capGroup.position.set(-0.2, 0.66, 0.19);
    const capRubberMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      transparent: true,
      opacity: 1,
    });
    const boot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.068, 14),
      capRubberMat
    );
    boot.rotation.x = Math.PI / 2;
    capGroup.add(boot);

    const elbow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.09, 10),
      capRubberMat
    );
    elbow.position.set(-0.02, 0.04, 0.025);
    elbow.rotation.z = 0.5;
    capGroup.add(elbow);

    this.bikeRoot.add(capGroup);
    this.registerPart('spark_plug_cap', capGroup);
  }

  private buildBatteryAssembly() {
    // Dark recessed battery tray inside center floorboard
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.9 })
    );
    tray.position.set(0.14, 0.34, 0);
    this.bikeRoot.add(tray);

    // Helper for 12V Battery block
    const createBattery = (
      caseColor: number,
      labelColor: number,
      indicatorColor: number
    ) => {
      const g = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.15, 0.17),
        new THREE.MeshStandardMaterial({
          color: caseColor,
          roughness: 0.45,
          metalness: 0.18,
          transparent: true,
          opacity: 1,
        })
      );
      g.add(box);

      const label = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.012, 0.11),
        new THREE.MeshStandardMaterial({
          color: labelColor,
          roughness: 0.35,
          transparent: true,
          opacity: 1,
        })
      );
      label.position.y = 0.076;
      g.add(label);

      // Health eye indicator
      const eye = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.016, 12),
        new THREE.MeshStandardMaterial({
          color: indicatorColor,
          emissive: indicatorColor,
          emissiveIntensity: 0.7,
          transparent: true,
          opacity: 1,
        })
      );
      eye.position.set(0, 0.077, 0);
      g.add(eye);

      // + (Red) and - (Dark) terminals
      const posTerm = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.025, 0.032),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          roughness: 0.35,
          metalness: 0.6,
          transparent: true,
          opacity: 1,
        })
      );
      posTerm.position.set(0.075, 0.084, -0.055);
      g.add(posTerm);

      const negTerm = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.025, 0.032),
        new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.35,
          metalness: 0.65,
          transparent: true,
          opacity: 1,
        })
      );
      negTerm.position.set(-0.075, 0.084, -0.055);
      g.add(negTerm);

      return g;
    };

    const batteryOld = createBattery(0x2d241f, 0x7c2d12, 0xef4444);
    batteryOld.position.set(0.14, 0.36, 0);
    this.bikeRoot.add(batteryOld);
    this.registerPart('battery_old', batteryOld);

    const batteryNew = createBattery(0x0f172a, 0x0284c7, 0x10b981);
    batteryNew.position.set(0.14, 0.36, 0);
    this.bikeRoot.add(batteryNew);
    this.registerPart('battery_new', batteryNew, { visible: false });

    // Negative (-) Black Cable
    const cableNeg = new THREE.Group();
    cableNeg.position.set(0.065, 0.455, -0.055);
    const negLug = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.014, 0.044),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.5,
        metalness: 0.6,
        transparent: true,
        opacity: 1,
      })
    );
    cableNeg.add(negLug);
    this.bikeRoot.add(cableNeg);
    this.registerPart('battery_cable_neg', cableNeg);

    // Positive (+) Red Cable & Boot
    const cablePos = new THREE.Group();
    cablePos.position.set(0.215, 0.455, -0.055);
    const posLug = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.018, 0.048),
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.45,
        metalness: 0.3,
        transparent: true,
        opacity: 1,
      })
    );
    cablePos.add(posLug);
    this.bikeRoot.add(cablePos);
    this.registerPart('battery_cable_pos', cablePos);

    // Metal Hold-Down Bracket
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.014, 0.21),
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.35,
        metalness: 0.85,
        transparent: true,
        opacity: 1,
      })
    );
    bracket.position.set(0.14, 0.448, 0);
    this.bikeRoot.add(bracket);
    this.registerPart('battery_bracket', bracket);

    // Floorboard Battery Compartment Lid
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.25),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.65,
        metalness: 0.25,
        transparent: true,
        opacity: 1,
      })
    );
    lid.position.set(0.14, 0.472, 0);
    this.bikeRoot.add(lid);
    this.registerPart('battery_cover', lid);

    // 2 Deck Lid Screws
    for (const [idx, sx] of [
      [0, 0.27],
      [1, 0.01],
    ] as [number, number][]) {
      const screw = this.createHexBolt(0.04, 0.013);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx, 0.492, 0);
      this.bikeRoot.add(screw);
      this.registerPart(`battery_bolt_${idx}`, screw, {
        spinAxis: 'y',
        spinSpeed: 10,
      });
    }
  }

  public async loadCustomGLB(fileUrl: string): Promise<{ meshNames: string[] }> {
    const gltf = await this.gltfLoader.loadAsync(fileUrl);
    this.clearCustomGLB(false);

    const wrapper = new THREE.Group();
    const model = gltf.scene;

    // Normalize size & sit neatly on studio floor y = 0
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetSize = 2.45;
    const scale = targetSize / maxDim;

    model.scale.setScalar(scale);
    model.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );
    wrapper.add(model);
    wrapper.updateMatrixWorld(true);

    // Compute world center of normalized model for radial explode disassembly
    const normBox = new THREE.Box3().setFromObject(wrapper);
    const normCenter = new THREE.Vector3();
    normBox.getCenter(normCenter);

    const entries: CustomMeshEntry[] = [];
    const usedNames = new Map<string, number>();

    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;

        const baseName = child.name?.trim() || 'Mesh_Komponen';
        const count = usedNames.get(baseName) ?? 0;
        usedNames.set(baseName, count + 1);
        const uniqueName = count === 0 ? baseName : `${baseName}_${count + 1}`;
        child.userData.customMeshName = uniqueName;

        const meshBox = new THREE.Box3().setFromObject(child);
        const meshCenter = new THREE.Vector3();
        meshBox.getCenter(meshCenter);

        const dir = meshCenter.sub(normCenter);
        if (dir.lengthSq() < 0.0001) {
          dir.set(0, 1, 0);
        } else {
          dir.normalize();
        }
        // Keep floor clearance when exploding
        if (dir.y < 0) dir.y *= 0.25;

        // Convert world direction back into parent's local coordinate scale
        const parentScale = new THREE.Vector3();
        child.parent?.getWorldScale(parentScale);
        const invScale = 1 / Math.max(parentScale.x, 0.001);

        entries.push({
          name: uniqueName,
          mesh: child,
          homePos: child.position.clone(),
          explodeDir: dir.multiplyScalar(0.85 * invScale),
          visible: true,
        });
      }
    });

    this.customModelRoot = wrapper;
    this.customMeshes = entries;
    this.customExplodeAmount = 0;
    this.bikeRoot.visible = false;
    this.scene.add(wrapper);
    this.focusCamera('overview');

    return { meshNames: entries.map((e) => e.name) };
  }

  public setCustomExplode(amount: number) {
    this.customExplodeAmount = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setCustomMeshVisible(meshName: string, visible: boolean) {
    const entry = this.customMeshes.find((m) => m.name === meshName);
    if (entry) {
      entry.visible = visible;
      entry.mesh.visible = visible;
    }
  }

  public showAllCustomMeshes() {
    this.customMeshes.forEach((m) => {
      m.visible = true;
      m.mesh.visible = true;
    });
  }

  public clearCustomGLB(restoreProcedural = true) {
    if (this.customModelRoot) {
      this.scene.remove(this.customModelRoot);
      this.customModelRoot.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      this.customModelRoot = null;
      this.customMeshes = [];
      this.customExplodeAmount = 0;
    }
    if (restoreProcedural) {
      this.bikeRoot.visible = true;
      this.focusCamera('overview');
    }
  }

  public applyMotorcycleStyle(model: MotorcycleModel) {
    this.bodyPaintMaterials.forEach((m) => m.color.setHex(model.bodyColor));
    this.accentPaintMaterials.forEach((m) => m.color.setHex(model.accentColor));
    this.wheelPaintMaterials.forEach((m) => m.color.setHex(model.wheelColor));
    this.caliperPaintMaterials.forEach((m) => m.color.setHex(model.caliperColor));

    if (this.visorMesh) {
      this.visorMesh.scale.y = model.visorHeight / 0.24;
    }

    const [sx, sy, sz] = model.bodyScale;
    this.bikeRoot.scale.set(sx, sy, sz);
  }

  public setXray(enabled: boolean) {
    this.xrayEnabled = enabled;
  }

  public focusCamera(focusId: CameraFocusId) {
    const preset = CAMERA_PRESETS[focusId] ?? CAMERA_PRESETS.overview;
    this.desiredCamPos.copy(preset.position);
    this.desiredCamTarget.copy(preset.target);
    this.isCameraTransitioning = true;
  }

  private resetAllPartsToHome() {
    this.parts.forEach((state, id) => {
      state.targetPos.copy(state.homePos);
      state.targetRot.copy(state.homeRot);
      state.targetScale = 1;
      state.targetOpacity = 1;
      state.isDisplaced = false;

      // By default, replacement new parts stay hidden until installed
      const isNewPart = id.endsWith('_new');
      state.visible = !isNewPart;
      if (isNewPart) {
        state.targetOpacity = 0;
      }
    });
  }

  private movePart(
    id: string,
    offset: [number, number, number],
    options?: {
      rotOffset?: [number, number, number];
      opacity?: number;
      visible?: boolean;
      scale?: number;
      displaced?: boolean;
    }
  ) {
    const p = this.parts.get(id);
    if (!p) return;
    p.targetPos.set(
      p.homePos.x + offset[0],
      p.homePos.y + offset[1],
      p.homePos.z + offset[2]
    );
    if (options?.rotOffset) {
      p.targetRot.set(
        p.homeRot.x + options.rotOffset[0],
        p.homeRot.y + options.rotOffset[1],
        p.homeRot.z + options.rotOffset[2]
      );
    }
    if (options?.opacity !== undefined) p.targetOpacity = options.opacity;
    if (options?.visible !== undefined) p.visible = options.visible;
    if (options?.scale !== undefined) p.targetScale = options.scale;
    p.isDisplaced =
      options?.displaced ??
      (Math.abs(offset[0]) > 0.01 ||
        Math.abs(offset[1]) > 0.01 ||
        Math.abs(offset[2]) > 0.01);
  }

  private expandPartIds(ids: string[] = []): Set<string> {
    const expanded = new Set<string>();
    for (const id of ids) {
      if (id === 'cvt_bolts') {
        for (let i = 0; i < 6; i++) expanded.add(`cvt_bolt_${i}`);
      } else if (id === 'brake_caliper_bolts') {
        expanded.add('brake_bolt_0');
        expanded.add('brake_bolt_1');
      } else if (id === 'battery_cover_bolts') {
        expanded.add('battery_bolt_0');
        expanded.add('battery_bolt_1');
      } else {
        expanded.add(id);
      }
    }
    return expanded;
  }

  public applyRepairState(
    scenarioId: ScenarioId | null,
    stepIndex: number,
    options?: {
      cameraFocus?: CameraFocusId;
      highlightedParts?: string[];
      faultParts?: string[];
      newParts?: string[];
      snapCamera?: boolean;
    }
  ) {
    this.resetAllPartsToHome();

    this.highlightedIds = this.expandPartIds(options?.highlightedParts);
    this.faultIds = this.expandPartIds(options?.faultParts);
    this.newPartIds = this.expandPartIds(options?.newParts);

    if (scenarioId === 'cvt-gredek') {
      // Step 2+: unscrew 6 CVT bolts
      if (stepIndex >= 2 && stepIndex <= 5) {
        const boltZ = stepIndex >= 3 ? -0.74 : -0.34;
        for (let i = 0; i < 6; i++) {
          this.movePart(`cvt_bolt_${i}`, [0, 0, boltZ], {
            opacity: stepIndex >= 3 ? 0.5 : 1,
          });
        }
      }
      // Step 3..5: slide CVT cover outward
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('cvt_cover', [-0.08, -0.05, -0.64], { opacity: 0.34 });
      }
      // Step 4..5: slide clutch bell outward
      if (stepIndex >= 4 && stepIndex <= 5) {
        this.movePart('cvt_clutch_bell', [-0.14, 0.04, -0.44], { opacity: 0.72 });
      }
      // Step 4: pull out worn clutch shoe (old)
      if (stepIndex === 4) {
        this.movePart('cvt_clutch_shoe_old', [0.02, -0.02, -0.24], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 5: move old shoe aside/fade out & fly NEW clutch shoe into place!
      if (stepIndex === 5) {
        this.movePart('cvt_clutch_shoe_old', [0.32, -0.22, -0.58], {
          visible: true,
          opacity: 0.28,
          scale: 0.85,
        });
        const newShoe = this.parts.get('cvt_clutch_shoe_new');
        if (newShoe && !newShoe.object.visible) {
          newShoe.object.position.set(
            newShoe.homePos.x,
            newShoe.homePos.y + 0.15,
            newShoe.homePos.z - 0.55
          );
        }
        this.movePart('cvt_clutch_shoe_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
      // Step 6: fully reassembled with NEW clutch shoe inside!
      if (stepIndex === 6) {
        this.movePart('cvt_clutch_shoe_old', [0, 0, 0], {
          visible: false,
          opacity: 0,
        });
        this.movePart('cvt_clutch_shoe_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'rem-depan') {
      // Step 2..5: unscrew 2 caliper bolts
      if (stepIndex >= 2 && stepIndex <= 5) {
        const zOff = stepIndex >= 3 ? -0.46 : -0.24;
        this.movePart('brake_bolt_0', [0, 0, zOff], {
          opacity: stepIndex >= 3 ? 0.55 : 1,
        });
        this.movePart('brake_bolt_1', [0, 0, zOff], {
          opacity: stepIndex >= 3 ? 0.55 : 1,
        });
      }
      // Step 3..5: slide caliper off front disc
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('brake_caliper', [-0.14, 0.05, -0.32], { opacity: 0.85 });
      }
      // Step 3: old pads move along with caliper
      if (stepIndex === 3) {
        this.movePart('brake_pad_old', [-0.14, 0.05, -0.32], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 4: pull worn pads clearly out of caliper
      if (stepIndex === 4) {
        this.movePart('brake_pad_old', [-0.18, -0.14, -0.44], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 5: discard old pads & insert NEW pads into caliper
      if (stepIndex === 5) {
        this.movePart('brake_pad_old', [-0.32, -0.3, -0.58], {
          visible: true,
          opacity: 0.28,
          scale: 0.82,
        });
        const newPad = this.parts.get('brake_pad_new');
        if (newPad && !newPad.object.visible) {
          newPad.object.position.set(
            newPad.homePos.x - 0.2,
            newPad.homePos.y - 0.25,
            newPad.homePos.z - 0.65
          );
        }
        this.movePart('brake_pad_new', [-0.14, 0.05, -0.32], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 6: reassemble caliper & new pads back onto front disc!
      if (stepIndex === 6) {
        this.movePart('brake_pad_old', [0, 0, 0], { visible: false, opacity: 0 });
        this.movePart('brake_pad_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'busi-pengapian') {
      // Step 2..5: swing seat open & slide side engine panel off
      if (stepIndex >= 2 && stepIndex <= 5) {
        this.movePart('seat_assembly', [0, 0, 0], {
          rotOffset: [0, 0, -0.92],
          displaced: true,
        });
        this.movePart('engine_side_panel', [0.05, -0.06, 0.56], {
          opacity: 0.34,
        });
      }
      // Step 3..5: pull rubber spark plug cap off
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('spark_plug_cap', [0.04, 0.14, 0.24], { opacity: 0.85 });
      }
      // Step 4: unscrew old carbon-fouled spark plug outward
      if (stepIndex === 4) {
        this.movePart('spark_plug_old', [0, 0, 0.26], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 5: move old plug aside & thread NEW iridium spark plug in!
      if (stepIndex === 5) {
        this.movePart('spark_plug_old', [0.22, -0.14, 0.44], {
          visible: true,
          opacity: 0.28,
          scale: 0.85,
        });
        const newPlug = this.parts.get('spark_plug_new');
        if (newPlug && !newPlug.object.visible) {
          newPlug.object.position.set(
            newPlug.homePos.x,
            newPlug.homePos.y + 0.06,
            newPlug.homePos.z + 0.42
          );
        }
        this.movePart('spark_plug_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
      // Step 6: cap, side panel, and seat close back cleanly!
      if (stepIndex === 6) {
        this.movePart('spark_plug_old', [0, 0, 0], { visible: false, opacity: 0 });
        this.movePart('spark_plug_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'aki-tekor') {
      // Step 2..5: unscrew lid bolts & lift battery bay lid
      if (stepIndex >= 2 && stepIndex <= 5) {
        this.movePart('battery_bolt_0', [0, 0.22, 0], { opacity: 0.65 });
        this.movePart('battery_bolt_1', [0, 0.22, 0], { opacity: 0.65 });
        this.movePart('battery_cover', [0.02, 0.34, -0.34], {
          rotOffset: [0.35, 0, 0],
          opacity: 0.38,
        });
      }
      // Step 3..5: detach negative (-) then positive (+) cables & hold-down bracket
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('battery_cable_neg', [-0.05, 0.14, -0.12], {
          rotOffset: [0, 0, 0.4],
        });
        this.movePart('battery_cable_pos', [0.05, 0.14, -0.12], {
          rotOffset: [0, 0, -0.4],
        });
        this.movePart('battery_bracket', [0, 0.24, 0.24], { opacity: 0.65 });
      }
      // Step 4: lift dead battery straight UP out of compartment
      if (stepIndex === 4) {
        this.movePart('battery_old', [0, 0.34, 0], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 5: move dead battery aside & drop NEW 12V battery cleanly into bay
      if (stepIndex === 5) {
        this.movePart('battery_old', [-0.24, 0.42, -0.38], {
          visible: true,
          opacity: 0.28,
          scale: 0.85,
        });
        const newBat = this.parts.get('battery_new');
        if (newBat && !newBat.object.visible) {
          newBat.object.position.set(
            newBat.homePos.x,
            newBat.homePos.y + 0.55,
            newBat.homePos.z
          );
        }
        this.movePart('battery_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
      // Step 6: reconnect terminals, bracket, cover, and bolts -> complete!
      if (stepIndex === 6) {
        this.movePart('battery_old', [0, 0, 0], { visible: false, opacity: 0 });
        this.movePart('battery_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    }

    if (options?.cameraFocus) {
      this.focusCamera(options.cameraFocus);
    }
  }

  private setObjectOpacity(obj: THREE.Object3D, opacity: number) {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material)
          ? child.material
          : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.transparent = opacity < 0.99 || m.transparent;
            m.opacity = THREE.MathUtils.lerp(m.opacity, opacity, 0.14);
          }
        });
      }
    });
  }

  private applyEmissiveHighlights(pulse: number) {
    this.parts.forEach((state, id) => {
      let emissiveHex = 0x000000;
      let intensity = 0;

      if (this.faultIds.has(id)) {
        emissiveHex = 0xef4444; // Pulsing fault red
        intensity = 0.45 + pulse * 0.65;
      } else if (this.newPartIds.has(id)) {
        emissiveHex = 0x10b981; // Fresh emerald green glow
        intensity = 0.35 + pulse * 0.45;
      } else if (this.highlightedIds.has(id)) {
        emissiveHex = 0x38bdf8; // Focus cyan outline glow
        intensity = 0.2 + pulse * 0.3;
      } else if (this.hoveredPartId === id) {
        emissiveHex = 0x60a5fa;
        intensity = 0.22;
      }

      state.object.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          // Do not overwrite headlight/taillight emissives
          if (child.material.emissiveIntensity > 1.5) return;
          child.material.emissive.setHex(emissiveHex);
          child.material.emissiveIntensity = intensity;
        }
      });
    });
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    const pulse = (Math.sin(this.elapsed * 4.5) + 1) * 0.5;

    // Subtle pulley rotation so internal CVT looks alive
    if (this.frontPulleyGroup) {
      this.frontPulleyGroup.rotation.z -= dt * 0.85;
    }

    // Subtle platform ring breathing
    if (this.floorRingMesh) {
      const mat = this.floorRingMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 + pulse * 0.22;
    }

    // Smoothly interpolate X-Ray exterior shell transparency
    const targetShellOpacity = this.xrayEnabled ? 0.18 : 1.0;
    this.xrayMaterials.forEach((m) => {
      m.opacity = THREE.MathUtils.lerp(m.opacity, targetShellOpacity, dt * 6);
      m.depthWrite = m.opacity > 0.75;
    });

    // Smoothly interpolate custom imported .GLB exploded view
    if (this.customModelRoot && this.customMeshes.length > 0) {
      const customLerp = Math.min(1, dt * 7);
      for (const entry of this.customMeshes) {
        const targetX =
          entry.homePos.x + entry.explodeDir.x * this.customExplodeAmount;
        const targetY =
          entry.homePos.y + entry.explodeDir.y * this.customExplodeAmount;
        const targetZ =
          entry.homePos.z + entry.explodeDir.z * this.customExplodeAmount;
        entry.mesh.position.x = THREE.MathUtils.lerp(
          entry.mesh.position.x,
          targetX,
          customLerp
        );
        entry.mesh.position.y = THREE.MathUtils.lerp(
          entry.mesh.position.y,
          targetY,
          customLerp
        );
        entry.mesh.position.z = THREE.MathUtils.lerp(
          entry.mesh.position.z,
          targetZ,
          customLerp
        );
      }
    }

    // Interpolate all animated parts
    const lerpFactor = Math.min(1, dt * 6.5);
    this.parts.forEach((state) => {
      state.object.visible = state.visible;
      if (!state.visible) return;

      const dist = state.object.position.distanceTo(state.targetPos);
      state.object.position.lerp(state.targetPos, lerpFactor);

      // Spin bolts/spark plugs while traveling!
      if (state.spinAxis && dist > 0.015) {
        const spinDelta = (state.spinSpeed ?? 9) * dt;
        state.object.rotation[state.spinAxis] += spinDelta;
      } else {
        state.object.rotation.x = THREE.MathUtils.lerp(
          state.object.rotation.x,
          state.targetRot.x,
          lerpFactor
        );
        state.object.rotation.y = THREE.MathUtils.lerp(
          state.object.rotation.y,
          state.targetRot.y,
          lerpFactor
        );
        state.object.rotation.z = THREE.MathUtils.lerp(
          state.object.rotation.z,
          state.targetRot.z,
          lerpFactor
        );
      }

      const nextScale = THREE.MathUtils.lerp(
        state.object.scale.x,
        state.targetScale,
        lerpFactor
      );
      state.object.scale.setScalar(nextScale);

      // Don't override X-ray shell opacity when X-ray is active on body panels
      if (!this.xrayEnabled || state.targetOpacity < 0.99) {
        this.setObjectOpacity(state.object, state.targetOpacity);
      }
    });

    this.applyEmissiveHighlights(pulse);

    // Smooth camera focus transition
    if (this.isCameraTransitioning) {
      this.camera.position.lerp(this.desiredCamPos, Math.min(1, dt * 4.5));
      this.controls.target.lerp(this.desiredCamTarget, Math.min(1, dt * 5.0));
      if (
        this.camera.position.distanceTo(this.desiredCamPos) < 0.025 &&
        this.controls.target.distanceTo(this.desiredCamTarget) < 0.025
      ) {
        this.isCameraTransitioning = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private getHoveredTarget(
    e: PointerEvent
  ): { kind: 'procedural' | 'custom'; id: string } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.customModelRoot) {
      const hits = this.raycaster.intersectObjects(
        this.customModelRoot.children,
        true
      );
      for (const hit of hits) {
        if (!hit.object.visible) continue;
        const customName = hit.object.userData.customMeshName as
          | string
          | undefined;
        if (customName) return { kind: 'custom', id: customName };
      }
      return null;
    }

    const hits = this.raycaster.intersectObjects(this.bikeRoot.children, true);

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      const partId = hit.object.userData.partId as string | undefined;
      if (partId) {
        if (partId.startsWith('cvt_bolt_'))
          return { kind: 'procedural', id: 'cvt_cover' };
        if (partId.startsWith('brake_bolt_'))
          return { kind: 'procedural', id: 'brake_caliper' };
        if (partId.startsWith('battery_bolt_'))
          return { kind: 'procedural', id: 'battery_cover' };
        return { kind: 'procedural', id: partId };
      }
    }
    return null;
  }

  private handlePointerMove(e: PointerEvent) {
    const hit = this.getHoveredTarget(e);
    const nextId = hit ? hit.id : null;
    if (nextId !== this.hoveredPartId) {
      this.hoveredPartId = nextId;
      this.renderer.domElement.style.cursor = nextId ? 'pointer' : 'grab';
      this.callbacks.onPartHover?.(hit?.kind === 'procedural' ? hit.id : null);
    }
  }

  private handlePointerDown(e: PointerEvent) {
    this.pointerDownPos.set(e.clientX, e.clientY);
  }

  private handlePointerUp(e: PointerEvent) {
    const moved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moved < 6) {
      const hit = this.getHoveredTarget(e);
      if (hit?.kind === 'procedural') {
        this.callbacks.onPartSelected?.(hit.id);
      } else if (hit?.kind === 'custom') {
        this.callbacks.onCustomMeshSelected?.(hit.id);
      }
    }
  }

  private handleResize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public dispose() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    window.removeEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMoveBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUpBound);
    this.clearCustomGLB(false);
    this.dracoLoader.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
