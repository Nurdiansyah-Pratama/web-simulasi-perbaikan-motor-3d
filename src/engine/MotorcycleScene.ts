import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type {
  CameraFocusId,
  ChassisType,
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
    position: new THREE.Vector3(2.48, 1.65, -2.55),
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
  'oil-drain': {
    position: new THREE.Vector3(0.28, 0.68, 1.62),
    target: new THREE.Vector3(-0.26, 0.34, 0.12),
  },
  'air-filter': {
    position: new THREE.Vector3(-0.78, 1.15, -1.78),
    target: new THREE.Vector3(-0.78, 0.74, -0.26),
  },
  'chain-sprocket': {
    position: new THREE.Vector3(-0.88, 0.78, -1.86),
    target: new THREE.Vector3(-0.72, 0.44, -0.22),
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

  // Root & chassis groups
  private bikeRoot = new THREE.Group();
  private scooterOnlyGroup = new THREE.Group();
  private sportOnlyGroup = new THREE.Group();
  private currentChassis: ChassisType = 'scooter';

  // External GLB state
  private customModelRoot: THREE.Group | null = null;
  private customMeshes: CustomMeshEntry[] = [];
  private customExplodeAmount = 0;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;

  // Registered animatable parts & dynamic material refs
  private parts = new Map<string, AnimatedPartState>();
  private bodyPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private accentPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private wheelPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private caliperPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private shockPaintMaterials: THREE.MeshStandardMaterial[] = [];
  private xrayMaterials: THREE.MeshStandardMaterial[] = [];
  private visorMesh: THREE.Mesh | null = null;
  private frontPulleyGroup: THREE.Group | null = null;
  private floorRingMesh: THREE.Mesh | null = null;
  private oilStreamOldMesh: THREE.Mesh | null = null;
  private oilStreamNewMesh: THREE.Mesh | null = null;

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

  // Bound event listeners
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

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 7.5;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;

    this.controls.addEventListener('start', () => {
      this.isCameraTransitioning = false;
    });

    this.setupLightingAndStudio();
    this.bikeRoot.add(this.scooterOnlyGroup);
    this.bikeRoot.add(this.sportOnlyGroup);
    this.buildMotorcycle(initialModel);
    this.scene.add(this.bikeRoot);
    this.applyMotorcycleStyle(initialModel);

    // Initialize GLTF + Draco loader for external Blender/Sketchfab/Khronos .glb files
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
    );
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.handleResizeBound = this.handleResize.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);

    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener(
      'pointermove',
      this.handlePointerMoveBound
    );
    this.renderer.domElement.addEventListener(
      'pointerdown',
      this.handlePointerDownBound
    );
    this.renderer.domElement.addEventListener(
      'pointerup',
      this.handlePointerUpBound
    );

    this.animate();
  }

  private setupLightingAndStudio() {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.25);
    this.scene.add(hemi);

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

    const leftFill = new THREE.DirectionalLight(0xe0f2fe, 1.15);
    leftFill.position.set(-3.0, 2.2, -4.2);
    this.scene.add(leftFill);

    const rightFill = new THREE.DirectionalLight(0x93c5fd, 1.55);
    rightFill.position.set(-2.5, 3.8, 4.8);
    this.scene.add(rightFill);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-4.5, 2.5, -2.5);
    this.scene.add(rimLight);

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

    const grid = new THREE.GridHelper(16, 32, 0x1e3a5f, 0x111c30);
    grid.position.y = 0.002;
    this.scene.add(grid);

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

  private makeShockMat(color: number) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.3,
      metalness: 0.72,
    });
    this.shockPaintMaterials.push(mat);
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

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tireTube * 1.75, 0.028, 12, 36),
      wheelMat
    );
    group.add(rimRing);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.14, 20),
      wheelMat
    );
    hub.rotation.x = Math.PI / 2;
    group.add(hub);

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
    mat: THREE.MeshStandardMaterial
  ): THREE.Mesh {
    const points: THREE.Vector3[] = [];
    const totalSteps = turns * 18;
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const angle = t * turns * Math.PI * 2;
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * radius,
          t * height,
          Math.sin(angle) * radius
        )
      );
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, totalSteps, 0.014, 8, false);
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
    const shockMat = this.makeShockMat(model.shockColor);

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
    // 1. SHARED WHEELS, STAND, FRAME, FORKS, HANDLEBARS & EXHAUST
    // =========================================================================
    const rearWheel = this.createWheel(0.41, 0.12, wheelMat);
    rearWheel.position.set(-0.95, 0.41, 0);
    this.bikeRoot.add(rearWheel);

    const frontWheel = this.createWheel(0.42, 0.105, wheelMat);
    frontWheel.position.set(1.06, 0.42, 0);
    this.bikeRoot.add(frontWheel);

    // Center stand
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
      leg.position.set(-0.55, 0.19, side);
      leg.rotation.z = 0.22;
      standGroup.add(leg);
    }
    const standBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10),
      standMat
    );
    standBar.rotation.x = Math.PI / 2;
    standBar.position.set(-0.6, 0.02, 0);
    standGroup.add(standBar);
    this.bikeRoot.add(standGroup);

    // Shared Tubular Chassis Frame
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

    // Front Telescopic Forks & Fender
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

    // Shared Handlebar tube, grips, levers, dashboard & mirrors
    const handleGroup = new THREE.Group();
    const dashScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    dashScreen.position.set(0.54, 1.39, 0);
    dashScreen.rotation.y = -Math.PI / 2;
    dashScreen.rotation.order = 'YXZ';
    dashScreen.rotation.x = -0.85;
    handleGroup.add(dashScreen);

    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.78, 12),
      chromeMat
    );
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(0.56, 1.33, 0);
    handleGroup.add(handleBar);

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
      handleGroup.add(grip);

      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.014, 0.14),
        chromeMat
      );
      lever.position.set(0.62, 1.32, side * 0.85);
      handleGroup.add(lever);

      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8),
        frameMat
      );
      stalk.position.set(0.58, 1.46, side * 0.75);
      stalk.rotation.x = side > 0 ? 0.35 : -0.35;
      handleGroup.add(stalk);

      const mirrorHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.08, 0.13),
        darkPlasticMat
      );
      mirrorHead.position.set(0.57, 1.56, side * 0.92);
      handleGroup.add(mirrorHead);
    }
    this.bikeRoot.add(handleGroup);

    // Shared Right-Side Sport Exhaust Muffler (+Z)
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
    mufflerBody.position.set(-0.92, 0.47, 0.27);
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
    heatShield.position.set(-0.92, 0.48, 0.345);
    exhaustGroup.add(heatShield);

    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.068, 0.09, 16),
      chromeMat
    );
    endCap.rotation.z = Math.PI / 2 - 0.22;
    endCap.position.set(-1.26, 0.55, 0.27);
    exhaustGroup.add(endCap);

    const headerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.46, 12),
      new THREE.MeshStandardMaterial({
        color: 0x78716c,
        roughness: 0.5,
        metalness: 0.7,
      })
    );
    headerPipe.rotation.z = Math.PI / 2 + 0.18;
    headerPipe.position.set(-0.44, 0.38, 0.24);
    exhaustGroup.add(headerPipe);

    this.bikeRoot.add(exhaustGroup);
    this.registerPart('exhaust_muffler', exhaustGroup);

    // =========================================================================
    // 2A. SCOOTER-ONLY BODY, SHOCKS, CVT & AIR FILTER BOX
    // =========================================================================
    this.buildScooterBodyAndShocks(
      bodyMat,
      accentMat,
      darkPlasticMat,
      frameMat,
      chromeMat,
      shockMat
    );
    this.buildCVTAssembly();
    this.buildAirFilterAssembly();

    // =========================================================================
    // 2B. SPORT-ONLY BODY (CB150R TANK, TRELLIS FRAME, MONOSHOCK & CHAIN/SPROCKET)
    // =========================================================================
    this.buildSportBodyAndDrivetrain(
      bodyMat,
      accentMat,
      darkPlasticMat,
      frameMat,
      chromeMat,
      shockMat
    );

    // =========================================================================
    // 3. SHARED SUB-ASSEMBLIES: FRONT BRAKE, ENGINE/SPARK PLUG, BATTERY, OIL DRAIN
    // =========================================================================
    this.buildFrontBrakeAssembly(caliperMat);
    this.buildEngineSparkPlugAssembly(bodyMat, accentMat);
    this.buildBatteryAssembly();
    this.buildOilSystemAssembly();
  }

  private buildScooterBodyAndShocks(
    bodyMat: THREE.MeshStandardMaterial,
    accentMat: THREE.MeshStandardMaterial,
    darkPlasticMat: THREE.MeshStandardMaterial,
    frameMat: THREE.MeshStandardMaterial,
    chromeMat: THREE.MeshStandardMaterial,
    shockMat: THREE.MeshStandardMaterial
  ) {
    // Twin Rear Shock Absorbers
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

      const spring = this.createCoilSpring(0.36, 0.038, 7, shockMat);
      spring.position.y = 0.04;
      shockGroup.add(spring);
      this.scooterOnlyGroup.add(shockGroup);
    }

    // Scooter Front Fairing, LED Headlights & Visor
    const frontBodyGroup = new THREE.Group();
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.44), bodyMat);
    nose.position.set(0.75, 0.94, 0);
    nose.rotation.z = 0.28;
    nose.castShadow = true;
    frontBodyGroup.add(nose);

    const legShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.66, 0.42),
      darkPlasticMat
    );
    legShield.position.set(0.54, 0.88, 0);
    legShield.rotation.z = 0.26;
    frontBodyGroup.add(legShield);

    for (const side of [-0.225, 0.225]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.065, 0.015),
        accentMat
      );
      stripe.position.set(0.76, 0.98, side);
      stripe.rotation.z = 0.28;
      frontBodyGroup.add(stripe);
    }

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

    const barCowl = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.15, 0.34),
      bodyMat
    );
    barCowl.position.set(0.61, 1.33, 0);
    barCowl.rotation.z = 0.25;
    frontBodyGroup.add(barCowl);

    this.scooterOnlyGroup.add(frontBodyGroup);
    this.registerPart('body_front', frontBodyGroup);

    // Floorboard deck around center Battery Bay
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

    const bellyPan = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.1, 0.36),
      bodyMat
    );
    bellyPan.position.set(0.18, 0.31, 0);
    deckGroup.add(bellyPan);
    this.scooterOnlyGroup.add(deckGroup);

    // Rear Scooter Fairing, Taillight & Grab Rail
    const rearBodyGroup = new THREE.Group();
    const rearSideLeft = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.26, 0.07),
      bodyMat
    );
    rearSideLeft.position.set(-0.68, 0.88, -0.21);
    rearSideLeft.rotation.z = -0.14;
    rearSideLeft.castShadow = true;
    rearBodyGroup.add(rearSideLeft);

    const rearStripeLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.05, 0.015),
      accentMat
    );
    rearStripeLeft.position.set(-0.68, 0.91, -0.252);
    rearStripeLeft.rotation.z = -0.14;
    rearBodyGroup.add(rearStripeLeft);

    const rearSideRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.28, 0.07),
      bodyMat
    );
    rearSideRight.position.set(-0.85, 0.86, 0.21);
    rearSideRight.rotation.z = -0.14;
    rearSideRight.castShadow = true;
    rearBodyGroup.add(rearSideRight);

    const rearStripeRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.05, 0.015),
      accentMat
    );
    rearStripeRight.position.set(-0.85, 0.89, 0.252);
    rearStripeRight.rotation.z = -0.14;
    rearBodyGroup.add(rearStripeRight);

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

    const grabRail = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 10, 22, Math.PI),
      frameMat
    );
    grabRail.rotation.x = Math.PI / 2;
    grabRail.rotation.z = Math.PI / 2;
    grabRail.position.set(-1.14, 1.07, 0);
    rearBodyGroup.add(grabRail);

    const rearFender = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.32, 0.16),
      darkPlasticMat
    );
    rearFender.position.set(-1.35, 0.72, 0);
    rearFender.rotation.z = 0.45;
    rearBodyGroup.add(rearFender);

    this.scooterOnlyGroup.add(rearBodyGroup);
  }

  private buildSportBodyAndDrivetrain(
    bodyMat: THREE.MeshStandardMaterial,
    accentMat: THREE.MeshStandardMaterial,
    darkPlasticMat: THREE.MeshStandardMaterial,
    frameMat: THREE.MeshStandardMaterial,
    chromeMat: THREE.MeshStandardMaterial,
    shockMat: THREE.MeshStandardMaterial
  ) {
    // 1. Sculpted Sport Fuel Tank + Side Shrouds + Naked LED Headlamp
    const sportBody = new THREE.Group();

    const tankCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.32, 0.4),
      bodyMat
    );
    tankCore.position.set(0.26, 1.05, 0);
    tankCore.rotation.z = -0.14;
    tankCore.castShadow = true;
    sportBody.add(tankCore);

    const tankTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.5, 16),
      bodyMat
    );
    tankTop.rotation.z = Math.PI / 2 - 0.18;
    tankTop.position.set(0.25, 1.15, 0);
    sportBody.add(tankTop);

    // Fuel filler cap on top of tank
    const fuelCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16),
      chromeMat
    );
    fuelCap.position.set(0.28, 1.29, 0);
    sportBody.add(fuelCap);

    // Aggressive radiator shrouds (left & right)
    for (const side of [-0.23, 0.23]) {
      const shroud = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.28, 0.055),
        bodyMat
      );
      shroud.position.set(0.46, 0.92, side);
      shroud.rotation.z = 0.35;
      shroud.rotation.y = side > 0 ? -0.15 : 0.15;
      shroud.castShadow = true;
      sportBody.add(shroud);

      const shroudAccent = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.06, 0.02),
        accentMat
      );
      shroudAccent.position.set(0.46, 0.94, side * 1.12);
      shroudAccent.rotation.z = 0.35;
      sportBody.add(shroudAccent);
    }

    // Naked Sport LED Headlamp Cowl
    const lampMask = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.26, 0.28),
      darkPlasticMat
    );
    lampMask.position.set(0.84, 1.12, 0);
    lampMask.rotation.z = 0.3;
    sportBody.add(lampMask);

    const sportLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.14, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.9,
      })
    );
    sportLed.position.set(0.95, 1.12, 0);
    sportLed.rotation.z = 0.3;
    sportBody.add(sportLed);

    // Sharp Sport Tail Section & LED Taillight
    const sportTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.16, 0.28),
      bodyMat
    );
    sportTail.position.set(-0.92, 0.96, 0);
    sportTail.rotation.z = -0.24;
    sportBody.add(sportTail);

    const tailLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.08, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: 0xef4444,
        emissiveIntensity: 1.9,
      })
    );
    tailLed.position.set(-1.32, 1.04, 0);
    sportBody.add(tailLed);

    // Radiator + Belly Under-cowl
    const radiator = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.28, 0.32),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.5,
        metalness: 0.75,
      })
    );
    radiator.position.set(0.45, 0.66, 0);
    radiator.rotation.z = 0.25;
    sportBody.add(radiator);

    const underCowl = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.12, 0.3),
      bodyMat
    );
    underCowl.position.set(0.16, 0.28, 0);
    sportBody.add(underCowl);

    // Trellis Frame Side Struts
    const trellisMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.38,
      metalness: 0.8,
    });
    for (const side of [-0.17, 0.17]) {
      const topTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.75, 10),
        trellisMat
      );
      topTube.rotation.z = Math.PI / 2 - 0.35;
      topTube.position.set(0.18, 0.85, side);
      sportBody.add(topTube);

      const diagTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.52, 10),
        trellisMat
      );
      diagTube.rotation.z = 0.6;
      diagTube.position.set(0.05, 0.68, side);
      sportBody.add(diagTube);
    }

    // Center Pro-Link Monoshock
    const monoGroup = new THREE.Group();
    monoGroup.position.set(-0.46, 0.45, 0);
    monoGroup.rotation.z = -0.55;
    const monoRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.44, 12),
      chromeMat
    );
    monoRod.position.y = 0.22;
    monoGroup.add(monoRod);
    const monoSpring = this.createCoilSpring(0.36, 0.048, 7, shockMat);
    monoSpring.position.y = 0.04;
    monoGroup.add(monoSpring);
    sportBody.add(monoGroup);

    // Dual-Sided Box Swingarm
    for (const side of [-0.155, 0.155]) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.068, 0.04),
        frameMat
      );
      arm.position.set(-0.62, 0.42, side);
      arm.castShadow = true;
      sportBody.add(arm);
    }

    // Exposed Upright DOHC Crankcase Block
    const engineCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 0.3),
      new THREE.MeshStandardMaterial({
        color: 0x3f4959,
        roughness: 0.42,
        metalness: 0.82,
      })
    );
    engineCore.position.set(0.06, 0.56, 0);
    sportBody.add(engineCore);

    this.sportOnlyGroup.add(sportBody);

    // =========================================================================
    // SUB-ASSEMBLY G: SPORT CHAIN & SPROCKET SYSTEM (LEFT SIDE -Z)
    // =========================================================================
    // Front drive sprocket (fixed on gearbox output shaft)
    const frontSprocket = this.createToothedSprocket(0.068, 12, 0x64748b);
    frontSprocket.position.set(-0.24, 0.44, -0.195);
    this.sportOnlyGroup.add(frontSprocket);

    // Rear Sprocket OLD (rusty worn)
    const rearSprocketOld = this.createToothedSprocket(0.165, 24, 0x6b3c1b);
    rearSprocketOld.position.set(-0.95, 0.41, -0.195);
    this.sportOnlyGroup.add(rearSprocketOld);
    this.registerPart('sprocket_rear_old', rearSprocketOld);

    // Rear Sprocket NEW (clean brushed steel)
    const rearSprocketNew = this.createToothedSprocket(0.165, 24, 0xdbe4f0);
    rearSprocketNew.position.set(-0.95, 0.41, -0.195);
    this.sportOnlyGroup.add(rearSprocketNew);
    this.registerPart('sprocket_rear_new', rearSprocketNew, { visible: false });

    // 4 Rear Sprocket Bolts
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bolt = this.createHexBolt(0.055, 0.014);
      bolt.position.set(
        -0.95 + Math.cos(a) * 0.088,
        0.41 + Math.sin(a) * 0.088,
        -0.22
      );
      this.sportOnlyGroup.add(bolt);
      this.registerPart(`sprocket_bolt_${i}`, bolt, {
        spinAxis: 'z',
        spinSpeed: 10,
      });
    }

    // Drive Chain Loop Helper
    const createChainLoop = (color: number, metalness: number) => {
      const chainShape = new THREE.Shape();
      chainShape.absarc(-0.95, 0.41, 0.175, Math.PI * 0.5, Math.PI * 1.5, false);
      chainShape.lineTo(-0.24, 0.365);
      chainShape.absarc(-0.24, 0.44, 0.078, -Math.PI * 0.5, Math.PI * 0.5, false);
      chainShape.closePath();

      const chainHole = new THREE.Path();
      chainHole.absarc(-0.95, 0.41, 0.15, Math.PI * 0.5, Math.PI * 1.5, false);
      chainHole.lineTo(-0.24, 0.39);
      chainHole.absarc(-0.24, 0.44, 0.053, -Math.PI * 0.5, Math.PI * 0.5, false);
      chainHole.closePath();
      chainShape.holes.push(chainHole);

      const geo = new THREE.ExtrudeGeometry(chainShape, {
        depth: 0.022,
        bevelEnabled: false,
      });
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.38,
          metalness,
          transparent: true,
          opacity: 1,
        })
      );
      mesh.position.set(0, 0, -0.208);
      return mesh;
    };

    const chainOld = createChainLoop(0x5c3317, 0.45);
    this.sportOnlyGroup.add(chainOld);
    this.registerPart('chain_old', chainOld);

    const chainNew = createChainLoop(0xeab308, 0.88); // Gold O-Ring Chain!
    this.sportOnlyGroup.add(chainNew);
    this.registerPart('chain_new', chainNew, { visible: false });

    // Chain Guard Cover above swingarm
    const chainGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.05, 0.07),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.55,
        metalness: 0.3,
        transparent: true,
        opacity: 1,
      })
    );
    chainGuard.position.set(-0.62, 0.56, -0.195);
    chainGuard.rotation.z = -0.14;
    this.sportOnlyGroup.add(chainGuard);
    this.registerPart('chain_guard', chainGuard);
  }

  private createToothedSprocket(
    radius: number,
    teethCount: number,
    color: number
  ): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.32,
      metalness: 0.86,
      transparent: true,
      opacity: 1,
    });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.46, radius * 0.92, 28),
      mat
    );
    ring.material.side = THREE.DoubleSide;
    g.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.014, 24),
      mat
    );
    disc.rotation.x = Math.PI / 2;
    g.add(disc);

    for (let i = 0; i < teethCount; i++) {
      const a = (i / teethCount) * Math.PI * 2;
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.024, 0.014),
        mat
      );
      tooth.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      tooth.rotation.z = a + Math.PI / 2;
      g.add(tooth);
    }
    return g;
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

    const innerShape = new THREE.Shape();
    innerShape.absarc(-0.95, 0.42, 0.175, Math.PI * 0.5, Math.PI * 1.5, false);
    innerShape.lineTo(-0.42, 0.3);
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
    this.scooterOnlyGroup.add(cvtInner);

    // Front Variator Pulley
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
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.3,
        metalness: 0.85,
      })
    );
    frontNut.rotation.x = Math.PI / 2;
    frontPulley.add(frontNut);
    this.frontPulleyGroup = frontPulley;
    this.scooterOnlyGroup.add(frontPulley);

    // Rubber V-Belt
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
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.92,
        metalness: 0.05,
      })
    );
    beltMesh.position.set(0, 0, -0.232);
    this.scooterOnlyGroup.add(beltMesh);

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

        const weight = new THREE.Mesh(
          new THREE.BoxGeometry(0.085, 0.028, 0.034),
          hubMat
        );
        weight.position.set(0, 0.082, 0);
        shoeGroup.add(weight);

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

    const clutchOld = createClutchShoe(0x5c2b0e, 0x64748b);
    clutchOld.position.set(-0.95, 0.42, -0.236);
    this.scooterOnlyGroup.add(clutchOld);
    this.registerPart('cvt_clutch_shoe_old', clutchOld);

    const clutchNew = createClutchShoe(0x10b981, 0xe2e8f0);
    clutchNew.position.set(-0.95, 0.42, -0.236);
    this.scooterOnlyGroup.add(clutchNew);
    this.registerPart('cvt_clutch_shoe_new', clutchNew, { visible: false });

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

    this.scooterOnlyGroup.add(clutchBell);
    this.registerPart('cvt_clutch_bell', clutchBell);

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

    this.scooterOnlyGroup.add(coverGroup);
    this.registerPart('cvt_cover', coverGroup);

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
      this.scooterOnlyGroup.add(bolt);
      this.registerPart(`cvt_bolt_${idx}`, bolt, {
        spinAxis: 'z',
        spinSpeed: 10,
      });
    });
  }

  private buildAirFilterAssembly() {
    // Airbox housing sitting neatly above CVT on left side (-Z)
    const airboxBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.17, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 })
    );
    airboxBase.position.set(-0.76, 0.71, -0.255);
    this.scooterOnlyGroup.add(airboxBase);

    // Helper for pleated paper air filter element
    const createAirFilter = (paperColor: number, frameColor: number) => {
      const g = new THREE.Group();
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.33, 0.135, 0.032),
        new THREE.MeshStandardMaterial({
          color: frameColor,
          roughness: 0.65,
          transparent: true,
          opacity: 1,
        })
      );
      g.add(frame);

      // Pleated filter fins
      const pleatMat = new THREE.MeshStandardMaterial({
        color: paperColor,
        roughness: 0.88,
        transparent: true,
        opacity: 1,
      });
      for (let i = -5; i <= 5; i++) {
        const pleat = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.11, 0.038),
          pleatMat
        );
        pleat.position.x = i * 0.025;
        g.add(pleat);
      }
      return g;
    };

    const filterOld = createAirFilter(0x452b17, 0x334155);
    filterOld.position.set(-0.76, 0.71, -0.285);
    this.scooterOnlyGroup.add(filterOld);
    this.registerPart('air_filter_old', filterOld);

    const filterNew = createAirFilter(0xfef08a, 0x10b981);
    filterNew.position.set(-0.76, 0.71, -0.285);
    this.scooterOnlyGroup.add(filterNew);
    this.registerPart('air_filter_new', filterNew, { visible: false });

    // Outer Airbox Cover
    const airboxCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.39, 0.18, 0.036),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.62,
        metalness: 0.25,
        transparent: true,
        opacity: 1,
      })
    );
    airboxCover.position.set(-0.76, 0.71, -0.312);
    airboxCover.castShadow = true;
    this.scooterOnlyGroup.add(airboxCover);
    this.registerPart('airbox_cover', airboxCover);

    // 5 Airbox Cover Screws
    const screwCoords: [number, number][] = [
      [-0.93, 0.78],
      [-0.76, 0.78],
      [-0.59, 0.78],
      [-0.92, 0.64],
      [-0.6, 0.64],
    ];
    screwCoords.forEach(([sx, sy], idx) => {
      const screw = this.createHexBolt(0.045, 0.012);
      screw.position.set(sx, sy, -0.332);
      this.scooterOnlyGroup.add(screw);
      this.registerPart(`airbox_bolt_${idx}`, screw, {
        spinAxis: 'z',
        spinSpeed: 10,
      });
    });
  }

  private buildFrontBrakeAssembly(caliperMat: THREE.MeshStandardMaterial) {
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

    const caliperGroup = new THREE.Group();
    caliperGroup.position.set(0.91, 0.54, -0.115);
    caliperGroup.rotation.z = 0.65;

    const caliperBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.11, 0.088),
      caliperMat
    );
    caliperBody.castShadow = true;
    caliperGroup.add(caliperBody);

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

    // Dedicated cloned materials for independent panel fade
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

    // Finned Cylinder Head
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

    const plugOld = createSparkPlug(0xd6d3d1, 0x292524);
    plugOld.position.set(-0.2, 0.66, 0.13);
    this.bikeRoot.add(plugOld);
    this.registerPart('spark_plug_old', plugOld, {
      spinAxis: 'z',
      spinSpeed: 11,
    });

    const plugNew = createSparkPlug(0xffffff, 0x10b981);
    plugNew.position.set(-0.2, 0.66, 0.13);
    this.bikeRoot.add(plugNew);
    this.registerPart('spark_plug_new', plugNew, {
      visible: false,
      spinAxis: 'z',
      spinSpeed: 11,
    });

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
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.9 })
    );
    tray.position.set(0.14, 0.34, 0);
    this.bikeRoot.add(tray);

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

    const cableNeg = new THREE.Group();
    cableNeg.position.set(0.065, 0.455, -0.055);
    cableNeg.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.014, 0.044),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.5,
          metalness: 0.6,
          transparent: true,
          opacity: 1,
        })
      )
    );
    this.bikeRoot.add(cableNeg);
    this.registerPart('battery_cable_neg', cableNeg);

    const cablePos = new THREE.Group();
    cablePos.position.set(0.215, 0.455, -0.055);
    cablePos.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.018, 0.048),
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          roughness: 0.45,
          metalness: 0.3,
          transparent: true,
          opacity: 1,
        })
      )
    );
    this.bikeRoot.add(cablePos);
    this.registerPart('battery_cable_pos', cablePos);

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

  private buildOilSystemAssembly() {
    // Lower engine oil sump crankcase housing (+Z right lower)
    const sump = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.16, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.4,
        metalness: 0.8,
      })
    );
    sump.position.set(-0.26, 0.34, 0.06);
    this.bikeRoot.add(sump);

    // Oil Dipstick / Filler Cap (right upper crankcase)
    const dipstick = new THREE.Group();
    dipstick.position.set(-0.24, 0.46, 0.21);
    dipstick.rotation.x = 0.65;

    const capKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.024, 0.036, 14),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.3,
        metalness: 0.5,
        transparent: true,
        opacity: 1,
      })
    );
    dipstick.add(capKnob);

    const stickRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8),
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.4,
        metalness: 0.7,
        transparent: true,
        opacity: 1,
      })
    );
    stickRod.position.y = -0.065;
    dipstick.add(stickRod);

    this.bikeRoot.add(dipstick);
    this.registerPart('oil_dipstick', dipstick, {
      spinAxis: 'y',
      spinSpeed: 9,
    });

    // Bottom 12mm Oil Drain Bolt + Copper Crush Washer
    const drainBolt = this.createHexBolt(0.045, 0.02);
    drainBolt.rotation.x = Math.PI / 2;
    drainBolt.position.set(-0.26, 0.248, 0.08);
    const copperWasher = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.004, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.3,
        metalness: 0.85,
        transparent: true,
        opacity: 1,
      })
    );
    copperWasher.position.z = 0.012;
    drainBolt.add(copperWasher);
    this.bikeRoot.add(drainBolt);
    this.registerPart('oil_drain_bolt', drainBolt, {
      spinAxis: 'y',
      spinSpeed: 10,
    });

    // Oil Mesh Strainer OLD (sludgy dark brown) & NEW (bright steel)
    const createStrainer = (color: number) => {
      const g = new THREE.Group();
      const meshCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.022, 0.065, 16),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.5,
          metalness: 0.72,
          transparent: true,
          opacity: 1,
        })
      );
      g.add(meshCyl);
      return g;
    };

    const strainerOld = createStrainer(0x451a03);
    strainerOld.position.set(-0.26, 0.29, 0.08);
    this.bikeRoot.add(strainerOld);
    this.registerPart('oil_strainer_old', strainerOld, { visible: false });

    const strainerNew = createStrainer(0x10b981);
    strainerNew.position.set(-0.26, 0.29, 0.08);
    this.bikeRoot.add(strainerNew);
    this.registerPart('oil_strainer_new', strainerNew, { visible: false });

    // Workshop Oil Catch Pan (slides under crankcase during oil change)
    const oilPan = new THREE.Group();
    oilPan.position.set(-0.26, 0.045, 0.1);
    const panWall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.08, 24),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.6,
        metalness: 0.3,
        transparent: true,
        opacity: 1,
      })
    );
    oilPan.add(panWall);

    const oilPool = new THREE.Mesh(
      new THREE.CircleGeometry(0.21, 24),
      new THREE.MeshStandardMaterial({
        color: 0x1c1208,
        roughness: 0.12,
        metalness: 0.55,
        transparent: true,
        opacity: 1,
      })
    );
    oilPool.rotation.x = -Math.PI / 2;
    oilPool.position.y = 0.042;
    oilPan.add(oilPool);

    this.bikeRoot.add(oilPan);
    this.registerPart('oil_pan', oilPan, { visible: false });

    // Animated Dark Old Oil Drain Stream (downward from drain hole)
    const streamOld = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.022, 0.2, 12),
      new THREE.MeshStandardMaterial({
        color: 0x261408,
        roughness: 0.15,
        metalness: 0.4,
        transparent: true,
        opacity: 0.9,
      })
    );
    streamOld.position.set(-0.26, 0.16, 0.08);
    this.oilStreamOldMesh = streamOld;
    this.bikeRoot.add(streamOld);
    this.registerPart('oil_stream_old', streamOld, { visible: false });

    // Animated Golden Fresh Oil Refill Stream (pouring into upper filler hole)
    const streamNew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.018, 0.28, 12),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.88,
      })
    );
    streamNew.position.set(-0.24, 0.62, 0.27);
    streamNew.rotation.x = 0.55;
    this.oilStreamNewMesh = streamNew;
    this.bikeRoot.add(streamNew);
    this.registerPart('oil_stream_new', streamNew, { visible: false });
  }

  public async loadCustomGLB(fileUrl: string): Promise<{ meshNames: string[] }> {
    const gltf = await this.gltfLoader.loadAsync(fileUrl);
    this.clearCustomGLB(false);

    const wrapper = new THREE.Group();
    const model = gltf.scene;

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
        if (dir.y < 0) dir.y *= 0.25;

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
    this.currentChassis = model.chassis;
    this.scooterOnlyGroup.visible = model.chassis === 'scooter';
    this.sportOnlyGroup.visible = model.chassis === 'sport';

    this.bodyPaintMaterials.forEach((m) => m.color.setHex(model.bodyColor));
    this.accentPaintMaterials.forEach((m) => m.color.setHex(model.accentColor));
    this.wheelPaintMaterials.forEach((m) => m.color.setHex(model.wheelColor));
    this.caliperPaintMaterials.forEach((m) =>
      m.color.setHex(model.caliperColor)
    );
    this.shockPaintMaterials.forEach((m) => m.color.setHex(model.shockColor));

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
    const hiddenByDefault = new Set([
      'oil_pan',
      'oil_stream_old',
      'oil_stream_new',
      'oil_strainer_old',
      'oil_strainer_new',
    ]);
    this.parts.forEach((state, id) => {
      state.targetPos.copy(state.homePos);
      state.targetRot.copy(state.homeRot);
      state.targetScale = 1;
      state.targetOpacity = 1;
      state.isDisplaced = false;

      const isHidden = id.endsWith('_new') || hiddenByDefault.has(id);
      state.visible = !isHidden;
      if (isHidden) {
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
      } else if (id === 'airbox_bolts') {
        for (let i = 0; i < 5; i++) expanded.add(`airbox_bolt_${i}`);
      } else if (id === 'sprocket_bolts') {
        for (let i = 0; i < 4; i++) expanded.add(`sprocket_bolt_${i}`);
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
    }
  ) {
    this.resetAllPartsToHome();

    this.highlightedIds = this.expandPartIds(options?.highlightedParts);
    this.faultIds = this.expandPartIds(options?.faultParts);
    this.newPartIds = this.expandPartIds(options?.newParts);

    if (scenarioId === 'cvt-gredek') {
      if (stepIndex >= 2 && stepIndex <= 5) {
        const boltZ = stepIndex >= 3 ? -0.74 : -0.34;
        for (let i = 0; i < 6; i++) {
          this.movePart(`cvt_bolt_${i}`, [0, 0, boltZ], {
            opacity: stepIndex >= 3 ? 0.5 : 1,
          });
        }
      }
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('cvt_cover', [-0.08, -0.05, -0.64], { opacity: 0.34 });
      }
      if (stepIndex >= 4 && stepIndex <= 5) {
        this.movePart('cvt_clutch_bell', [-0.14, 0.04, -0.44], {
          opacity: 0.72,
        });
      }
      if (stepIndex === 4) {
        this.movePart('cvt_clutch_shoe_old', [0.02, -0.02, -0.24], {
          visible: true,
          opacity: 1,
        });
      }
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
      if (stepIndex >= 2 && stepIndex <= 5) {
        const zOff = stepIndex >= 3 ? -0.46 : -0.24;
        this.movePart('brake_bolt_0', [0, 0, zOff], {
          opacity: stepIndex >= 3 ? 0.55 : 1,
        });
        this.movePart('brake_bolt_1', [0, 0, zOff], {
          opacity: stepIndex >= 3 ? 0.55 : 1,
        });
      }
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('brake_caliper', [-0.14, 0.05, -0.32], { opacity: 0.85 });
      }
      if (stepIndex === 3) {
        this.movePart('brake_pad_old', [-0.14, 0.05, -0.32], {
          visible: true,
          opacity: 1,
        });
      }
      if (stepIndex === 4) {
        this.movePart('brake_pad_old', [-0.18, -0.14, -0.44], {
          visible: true,
          opacity: 1,
        });
      }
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
      if (stepIndex === 6) {
        this.movePart('brake_pad_old', [0, 0, 0], {
          visible: false,
          opacity: 0,
        });
        this.movePart('brake_pad_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'oli-mesin') {
      // Step 2..5: slide oil pan under engine & unscrew dipstick
      if (stepIndex >= 2 && stepIndex <= 5) {
        const pan = this.parts.get('oil_pan');
        if (pan && !pan.object.visible) {
          pan.object.position.set(pan.homePos.x, pan.homePos.y, pan.homePos.z + 0.75);
        }
        this.movePart('oil_pan', [0, 0, 0], { visible: true, opacity: 1 });
        this.movePart('oil_dipstick', [0, 0.16, 0.18], { opacity: 0.75 });
      }
      // Step 3..4: unscrew drain bolt & show dark oil draining!
      if (stepIndex >= 3 && stepIndex <= 4) {
        this.movePart('oil_drain_bolt', [0.08, -0.14, 0.2], { opacity: 0.85 });
        this.movePart('oil_stream_old', [0, 0, 0], {
          visible: true,
          opacity: stepIndex === 3 ? 0.92 : 0.35,
        });
      }
      // Step 4: pull out dirty oil strainer screen
      if (stepIndex === 4) {
        this.movePart('oil_strainer_old', [0, -0.15, 0.18], {
          visible: true,
          opacity: 1,
        });
      }
      // Step 5: install clean strainer, tighten drain bolt, pour fresh golden oil!
      if (stepIndex === 5) {
        this.movePart('oil_strainer_old', [-0.22, -0.18, 0.38], {
          visible: true,
          opacity: 0.25,
          scale: 0.8,
        });
        const newStrainer = this.parts.get('oil_strainer_new');
        if (newStrainer && !newStrainer.object.visible) {
          newStrainer.object.position.set(
            newStrainer.homePos.x,
            newStrainer.homePos.y - 0.18,
            newStrainer.homePos.z + 0.2
          );
        }
        this.movePart('oil_strainer_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
        });
        this.movePart('oil_stream_new', [0, 0, 0], {
          visible: true,
          opacity: 0.9,
        });
      }
      // Step 6: dipstick back in, pan slides away -> complete!
      if (stepIndex === 6) {
        this.movePart('oil_pan', [0, 0, 0.85], { visible: false, opacity: 0 });
        this.movePart('oil_strainer_new', [0, 0, 0], {
          visible: false,
          opacity: 0,
        });
      }
    } else if (scenarioId === 'filter-udara') {
      if (stepIndex >= 2 && stepIndex <= 5) {
        const screwZ = stepIndex >= 3 ? -0.58 : -0.25;
        for (let i = 0; i < 5; i++) {
          this.movePart(`airbox_bolt_${i}`, [0, 0, screwZ], {
            opacity: stepIndex >= 3 ? 0.5 : 1,
          });
        }
      }
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('airbox_cover', [0.06, 0.1, -0.48], { opacity: 0.36 });
      }
      if (stepIndex === 4) {
        this.movePart('air_filter_old', [0, 0.02, -0.24], {
          visible: true,
          opacity: 1,
        });
      }
      if (stepIndex === 5) {
        this.movePart('air_filter_old', [0.28, -0.18, -0.55], {
          visible: true,
          opacity: 0.25,
          scale: 0.82,
        });
        const newFilter = this.parts.get('air_filter_new');
        if (newFilter && !newFilter.object.visible) {
          newFilter.object.position.set(
            newFilter.homePos.x,
            newFilter.homePos.y + 0.14,
            newFilter.homePos.z - 0.45
          );
        }
        this.movePart('air_filter_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
      if (stepIndex === 6) {
        this.movePart('air_filter_old', [0, 0, 0], {
          visible: false,
          opacity: 0,
        });
        this.movePart('air_filter_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'rantai-gir') {
      if (stepIndex >= 2 && stepIndex <= 5) {
        this.movePart('chain_guard', [0, 0.24, -0.32], { opacity: 0.4 });
        const bz = stepIndex >= 4 ? -0.52 : -0.26;
        for (let i = 0; i < 4; i++) {
          this.movePart(`sprocket_bolt_${i}`, [0, 0, bz], {
            opacity: stepIndex >= 4 ? 0.5 : 1,
          });
        }
      }
      if (stepIndex === 3) {
        this.movePart('chain_old', [-0.04, -0.05, -0.32], {
          visible: true,
          opacity: 1,
        });
      }
      if (stepIndex === 4) {
        this.movePart('chain_old', [0.15, -0.22, -0.62], {
          visible: true,
          opacity: 0.3,
          scale: 0.85,
        });
        this.movePart('sprocket_rear_old', [-0.05, 0, -0.3], {
          visible: true,
          opacity: 1,
        });
      }
      if (stepIndex === 5) {
        this.movePart('chain_old', [0.15, -0.22, -0.62], {
          visible: false,
          opacity: 0,
        });
        this.movePart('sprocket_rear_old', [-0.24, -0.18, -0.58], {
          visible: true,
          opacity: 0.28,
          scale: 0.84,
        });
        const newSp = this.parts.get('sprocket_rear_new');
        if (newSp && !newSp.object.visible) {
          newSp.object.position.set(
            newSp.homePos.x,
            newSp.homePos.y + 0.14,
            newSp.homePos.z - 0.46
          );
        }
        const newCh = this.parts.get('chain_new');
        if (newCh && !newCh.object.visible) {
          newCh.object.position.set(
            newCh.homePos.x,
            newCh.homePos.y + 0.1,
            newCh.homePos.z - 0.55
          );
        }
        this.movePart('sprocket_rear_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
        this.movePart('chain_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
      if (stepIndex === 6) {
        this.movePart('chain_old', [0, 0, 0], { visible: false, opacity: 0 });
        this.movePart('sprocket_rear_old', [0, 0, 0], {
          visible: false,
          opacity: 0,
        });
        this.movePart('sprocket_rear_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
        this.movePart('chain_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'busi-pengapian') {
      if (stepIndex >= 2 && stepIndex <= 5) {
        this.movePart('seat_assembly', [0, 0, 0], {
          rotOffset: [0, 0, -0.92],
          displaced: true,
        });
        this.movePart('engine_side_panel', [0.05, -0.06, 0.56], {
          opacity: 0.34,
        });
      }
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('spark_plug_cap', [0.04, 0.14, 0.24], { opacity: 0.85 });
      }
      if (stepIndex === 4) {
        this.movePart('spark_plug_old', [0, 0, 0.26], {
          visible: true,
          opacity: 1,
        });
      }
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
      if (stepIndex === 6) {
        this.movePart('spark_plug_old', [0, 0, 0], {
          visible: false,
          opacity: 0,
        });
        this.movePart('spark_plug_new', [0, 0, 0], {
          visible: true,
          opacity: 1,
          displaced: false,
        });
      }
    } else if (scenarioId === 'aki-tekor') {
      if (stepIndex >= 2 && stepIndex <= 5) {
        this.movePart('battery_bolt_0', [0, 0.22, 0], { opacity: 0.65 });
        this.movePart('battery_bolt_1', [0, 0.22, 0], { opacity: 0.65 });
        this.movePart('battery_cover', [0.02, 0.34, -0.34], {
          rotOffset: [0.35, 0, 0],
          opacity: 0.38,
        });
      }
      if (stepIndex >= 3 && stepIndex <= 5) {
        this.movePart('battery_cable_neg', [-0.05, 0.14, -0.12], {
          rotOffset: [0, 0, 0.4],
        });
        this.movePart('battery_cable_pos', [0.05, 0.14, -0.12], {
          rotOffset: [0, 0, -0.4],
        });
        this.movePart('battery_bracket', [0, 0.24, 0.24], { opacity: 0.65 });
      }
      if (stepIndex === 4) {
        this.movePart('battery_old', [0, 0.34, 0], {
          visible: true,
          opacity: 1,
        });
      }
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
        emissiveHex = 0xef4444;
        intensity = 0.45 + pulse * 0.65;
      } else if (this.newPartIds.has(id)) {
        emissiveHex = 0x10b981;
        intensity = 0.35 + pulse * 0.45;
      } else if (this.highlightedIds.has(id)) {
        emissiveHex = 0x38bdf8;
        intensity = 0.2 + pulse * 0.3;
      } else if (this.hoveredPartId === id) {
        emissiveHex = 0x60a5fa;
        intensity = 0.22;
      }

      state.object.traverse((child) => {
        if (
          child instanceof THREE.Mesh &&
          child.material instanceof THREE.MeshStandardMaterial
        ) {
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

    if (this.frontPulleyGroup && this.currentChassis === 'scooter') {
      this.frontPulleyGroup.rotation.z -= dt * 0.85;
    }

    // Subtle flow shimmer on active oil streams
    if (this.oilStreamOldMesh && this.oilStreamOldMesh.visible) {
      this.oilStreamOldMesh.scale.x = 0.92 + pulse * 0.16;
      this.oilStreamOldMesh.scale.z = 0.92 + pulse * 0.16;
    }
    if (this.oilStreamNewMesh && this.oilStreamNewMesh.visible) {
      this.oilStreamNewMesh.scale.x = 0.9 + (1 - pulse) * 0.18;
      this.oilStreamNewMesh.scale.z = 0.9 + (1 - pulse) * 0.18;
    }

    if (this.floorRingMesh) {
      const mat = this.floorRingMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 + pulse * 0.22;
    }

    const targetShellOpacity = this.xrayEnabled ? 0.18 : 1.0;
    this.xrayMaterials.forEach((m) => {
      m.opacity = THREE.MathUtils.lerp(m.opacity, targetShellOpacity, dt * 6);
      m.depthWrite = m.opacity > 0.75;
    });

    // External imported .GLB exploded view interpolation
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

    const lerpFactor = Math.min(1, dt * 6.5);
    this.parts.forEach((state) => {
      state.object.visible = state.visible;
      if (!state.visible) return;

      const dist = state.object.position.distanceTo(state.targetPos);
      state.object.position.lerp(state.targetPos, lerpFactor);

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

      if (!this.xrayEnabled || state.targetOpacity < 0.99) {
        this.setObjectOpacity(state.object, state.targetOpacity);
      }
    });

    this.applyEmissiveHighlights(pulse);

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

  private isObjectTreeVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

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
        if (!this.isObjectTreeVisible(hit.object)) continue;
        const customName = hit.object.userData.customMeshName as
          | string
          | undefined;
        if (customName) return { kind: 'custom', id: customName };
      }
      return null;
    }

    const hits = this.raycaster.intersectObjects(this.bikeRoot.children, true);

    for (const hit of hits) {
      if (!this.isObjectTreeVisible(hit.object)) continue;
      const partId = hit.object.userData.partId as string | undefined;
      if (partId) {
        if (partId.startsWith('cvt_bolt_'))
          return { kind: 'procedural', id: 'cvt_cover' };
        if (partId.startsWith('brake_bolt_'))
          return { kind: 'procedural', id: 'brake_caliper' };
        if (partId.startsWith('battery_bolt_'))
          return { kind: 'procedural', id: 'battery_cover' };
        if (partId.startsWith('airbox_bolt_'))
          return { kind: 'procedural', id: 'airbox_cover' };
        if (partId.startsWith('sprocket_bolt_'))
          return { kind: 'procedural', id: 'sprocket_rear_old' };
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
    this.renderer.domElement.removeEventListener(
      'pointermove',
      this.handlePointerMoveBound
    );
    this.renderer.domElement.removeEventListener(
      'pointerdown',
      this.handlePointerDownBound
    );
    this.renderer.domElement.removeEventListener(
      'pointerup',
      this.handlePointerUpBound
    );
    this.clearCustomGLB(false);
    this.dracoLoader.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
