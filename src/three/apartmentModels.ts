import * as THREE from 'three';
import { RoomId } from '../types/chore';
import { ROOM_DEFINITIONS } from '../data/seedData';
import { ApartmentTextures } from './proceduralTextures';

export interface RoomVisualHandles {
  roomId: RoomId;
  hitBox: THREE.Mesh;
  highlightFrame: THREE.Mesh;
  progressRingGroup: THREE.Group;
  progressArcMesh: THREE.Mesh;
  progressArcMaterial: THREE.MeshStandardMaterial;
  beaconCore: THREE.Mesh;
  beaconMaterial: THREE.MeshStandardMaterial;
  avatarGroup: THREE.Group;
  avatarShirtMaterial: THREE.MeshStandardMaterial;
  avatarRingMaterial: THREE.MeshStandardMaterial;
  center: THREE.Vector3;
}

export interface ApartmentSceneObjects {
  root: THREE.Group;
  roomHandles: Record<RoomId, RoomVisualHandles>;
  hitBoxes: THREE.Mesh[];
  warmLampLights: THREE.PointLight[];
  wallMaterial: THREE.MeshStandardMaterial;
  plinthMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a composite stylized roommate figure pivoted at bottom-center (y = 0).
 */
function buildRoommateAvatar(
  contactShadowTex: THREE.CanvasTexture,
): {
  group: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  // Contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // Presence ring on floor
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x2563eb,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.2,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.44, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  group.add(ring);

  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.05 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c7a6, roughness: 0.55, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75, metalness: 0.05 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.1 });

  // Shoes & legs
  const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.48, 12);
  const leftLeg = new THREE.Mesh(legGeo, pantMat);
  leftLeg.position.set(-0.09, 0.28, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantMat);
  rightLeg.position.set(0.09, 0.28, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  addBox(group, 0.11, 0.07, 0.17, -0.09, 0.035, 0.03, shoeMat);
  addBox(group, 0.11, 0.07, 0.17, 0.09, 0.035, 0.03, shoeMat);

  // Torso tunic (Lathe-like tapered cylinder)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.52, 16), shirtMat);
  torso.position.y = 0.76;
  torso.castShadow = true;
  group.add(torso);

  // Shoulders & arms
  const armGeo = new THREE.CapsuleGeometry(0.05, 0.3, 6, 10);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.23, 0.77, 0);
  leftArm.rotation.z = 0.15;
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.23, 0.77, 0);
  rightArm.rotation.z = -0.15;
  rightArm.castShadow = true;
  group.add(rightArm);

  // Head & sculpted hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 16), skinMat);
  head.position.y = 1.18;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hair.position.set(0, 1.2, -0.015);
  hair.rotation.x = -0.15;
  group.add(hair);

  return { group, shirtMat, ringMat };
}

/**
 * Builds the entire interactive cutaway 3D apartment with 5 distinct furnished rooms.
 */
export function buildApartmentScene(
  textures: ApartmentTextures,
  isDark: boolean,
): ApartmentSceneObjects {
  const root = new THREE.Group();

  // Shared Architectural Materials (calibrated PBR roughness & metalness contrast)
  const plinthMaterial = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0xdbe2ec,
    roughness: 0.85,
    metalness: 0.05,
  });
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: isDark ? 0x263245 : 0xf6f8fb,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x334155 : 0xe2e8f0,
    roughness: 0.65,
    metalness: 0.05,
  });
  const oakFloorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.oakAlbedo,
    bumpMap: textures.oakBump,
    bumpScale: 0.015,
    roughness: 0.62,
    metalness: 0.05,
  });
  const ceramicFloorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.tileAlbedo,
    bumpMap: textures.tileBump,
    bumpScale: 0.012,
    roughness: 0.28,
    metalness: 0.08,
  });
  const terrazzoFloorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.terrazzoAlbedo,
    roughness: 0.45,
    metalness: 0.08,
  });

  const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0x9c6f44, roughness: 0.58, metalness: 0.04 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.65, metalness: 0.06 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.05 });
  const quartzMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.94 });
  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.3 });
  const sofaFabricMat = new THREE.MeshStandardMaterial({ color: 0x3b6ea5, roughness: 0.92, metalness: 0.02 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88, metalness: 0.02 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.96, metalness: 0.0 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.06 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.25, metalness: 0.88 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f7d4d, roughness: 0.72, metalness: 0.02 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb86b4b, roughness: 0.82, metalness: 0.02 });
  const screenGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6 });
  const towelMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.9, metalness: 0.0 });
  const glassWindowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.42,
  });

  // --- 1. Architectural Foundation Slab ---
  addBox(root, 12.6, 0.36, 9.6, 0.1, -0.18, 0.2, plinthMaterial, false, true);

  // Per-room floor slabs (raised at y = 0.02 so zero Z-fighting with plinth)
  const roomFloorMats: Record<RoomId, THREE.Material> = {
    kitchen: ceramicFloorMat,
    living: oakFloorMat,
    bathroom: ceramicFloorMat,
    dining: oakFloorMat,
    laundry: terrazzoFloorMat,
  };

  for (const def of ROOM_DEFINITIONS) {
    const { x, z, w, d } = def.floorBounds;
    addBox(root, w, 0.04, d, x, 0.02, z, roomFloorMats[def.id], false, true);
  }

  // --- 2. Cutaway Exterior & Partition Walls (Back & Left tall, Front low cutaway for sightlines) ---
  const wallH = 2.45;
  const lowWallH = 0.42;
  const wallT = 0.18;

  // Back wall (North, z = -4.25) with window opening in Living Room
  addBox(root, 6.2, wallH, wallT, -2.7, wallH / 2, -4.25, wallMaterial);
  // Living room back wall below & around panoramic window
  addBox(root, 5.8, 0.75, wallT, 3.0, 0.375, -4.25, wallMaterial);
  addBox(root, 1.1, wallH, wallT, 0.65, wallH / 2, -4.25, wallMaterial);
  addBox(root, 1.1, wallH, wallT, 5.45, wallH / 2, -4.25, wallMaterial);
  addBox(root, 3.9, 0.35, wallT, 3.05, wallH - 0.175, -4.25, wallMaterial);
  // Window glass & mullions
  addBox(root, 3.7, 1.35, 0.04, 3.05, 1.42, -4.25, glassWindowMat, false, false);
  addBox(root, 0.06, 1.35, 0.1, 3.05, 1.42, -4.25, matteBlackMat, false, false);

  // Left exterior wall (West, x = -5.82)
  addBox(root, wallT, wallH, 9.0, -5.82, wallH / 2, 0.25, wallMaterial);

  // Right exterior wall (East, x = 6.02) - medium height cutaway
  addBox(root, wallT, 1.35, 9.0, 6.02, 0.675, 0.25, wallMaterial);

  // Front low architectural sill wall (South, z = 4.68)
  addBox(root, 12.0, lowWallH, wallT, 0.1, lowWallH / 2, 4.68, wallMaterial);

  // Interior partition walls (with open doorway gaps so rooms flow naturally)
  // Between Kitchen & Living (x = -0.45, z from -4.2 to -1.5)
  addBox(root, 0.14, wallH - 0.2, 2.7, -0.45, (wallH - 0.2) / 2, -2.85, wallMaterial);
  // Between Kitchen & Bathroom (z = 0.55, x from -5.75 to -1.4)
  addBox(root, 4.35, wallH - 0.35, 0.14, -3.55, (wallH - 0.35) / 2, 0.55, wallMaterial);
  // Between Bathroom & Dining (x = -1.25, z from 0.55 to 3.4, leaving doorway near front)
  addBox(root, 0.14, wallH - 0.55, 2.5, -1.25, (wallH - 0.55) / 2, 1.85, wallMaterial);
  // Between Dining & Laundry (x = 2.95, z from 1.1 to 4.6)
  addBox(root, 0.14, 1.65, 2.6, 2.95, 0.825, 3.3, wallMaterial);
  // Partial divider between Living & Laundry (z = 1.1, x from 3.8 to 5.95)
  addBox(root, 2.2, 1.5, 0.14, 4.9, 0.75, 1.1, wallMaterial);

  // Subtle top wall coping trim
  addBox(root, 12.0, 0.05, 0.22, 0.1, wallH + 0.025, -4.25, trimMat, false, false);

  // --- 3. KITCHEN FURNITURE (Composite 3-12 part groups) ---
  const kitchenGroup = new THREE.Group();
  root.add(kitchenGroup);

  // Back counter cabinetry + quartz top
  addBox(kitchenGroup, 3.6, 0.86, 0.68, -3.2, 0.47, -3.76, cabinetMat);
  addBox(kitchenGroup, 3.68, 0.07, 0.74, -3.2, 0.935, -3.76, quartzMat);
  // Cabinet drawer lines & chrome pulls
  for (let i = 0; i < 4; i++) {
    const px = -4.5 + i * 0.88;
    addBox(kitchenGroup, 0.22, 0.025, 0.04, px, 0.72, -3.41, chromeMat, false, false);
  }
  // Stainless sink basin & arched faucet
  addBox(kitchenGroup, 0.72, 0.04, 0.46, -2.55, 0.96, -3.75, steelMat, false, false);
  const faucetPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.55, 0.96, -3.98),
    new THREE.Vector3(-2.55, 1.28, -3.98),
    new THREE.Vector3(-2.55, 1.32, -3.82),
    new THREE.Vector3(-2.55, 1.2, -3.77),
  ]);
  const faucetMesh = new THREE.Mesh(new THREE.TubeGeometry(faucetPath, 12, 0.022, 8, false), chromeMat);
  kitchenGroup.add(faucetMesh);

  // Stove & Range Hood
  addBox(kitchenGroup, 0.82, 0.92, 0.72, -4.2, 0.5, -3.74, steelMat);
  addBox(kitchenGroup, 0.74, 0.03, 0.64, -4.2, 0.97, -3.74, matteBlackMat, false, false);
  const burnerGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16);
  const burnerOffsets = [
    [-0.18, -0.15],
    [0.18, -0.15],
    [-0.18, 0.15],
    [0.18, 0.15],
  ];
  for (const [bx, bz] of burnerOffsets) {
    const b = new THREE.Mesh(burnerGeo, matteBlackMat);
    b.position.set(-4.2 + bx, 0.99, -3.74 + bz);
    kitchenGroup.add(b);
  }
  addBox(kitchenGroup, 0.54, 0.03, 0.05, -4.2, 0.76, -3.36, chromeMat, false, false);

  // Double-door Refrigerator (Left wall)
  addBox(kitchenGroup, 0.82, 1.88, 0.78, -5.24, 0.98, -3.55, steelMat);
  addBox(kitchenGroup, 0.03, 0.55, 0.04, -4.82, 1.32, -3.32, chromeMat, false, false);
  addBox(kitchenGroup, 0.03, 0.45, 0.04, -4.82, 0.62, -3.32, chromeMat, false, false);

  // Kitchen Island + 2 Bar Stools
  addBox(kitchenGroup, 2.0, 0.86, 0.88, -3.1, 0.47, -1.85, darkWoodMat);
  addBox(kitchenGroup, 2.15, 0.07, 1.0, -3.1, 0.935, -1.85, quartzMat);
  for (const sx of [-3.55, -2.65]) {
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.06, 16), warmWoodMat);
    stoolTop.position.set(sx, 0.66, -1.12);
    stoolTop.castShadow = true;
    kitchenGroup.add(stoolTop);
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.62, 10), matteBlackMat);
    stoolLeg.position.set(sx, 0.34, -1.12);
    kitchenGroup.add(stoolLeg);
    const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 14), matteBlackMat);
    stoolBase.position.set(sx, 0.055, -1.12);
    kitchenGroup.add(stoolBase);
  }

  // --- 4. LIVING ROOM FURNITURE ---
  const livingGroup = new THREE.Group();
  root.add(livingGroup);

  // Woven rug (y = 0.055 for crisp separation above oak floor at y = 0.04)
  addBox(livingGroup, 3.4, 0.025, 2.5, 2.75, 0.055, -1.65, rugMat, false, true);

  // Composite L-Sofa
  addBox(livingGroup, 2.5, 0.24, 0.88, 2.75, 0.22, -2.9, darkWoodMat); // base frame
  addBox(livingGroup, 2.4, 0.22, 0.82, 2.75, 0.43, -2.88, sofaFabricMat); // seat cushion
  addBox(livingGroup, 2.46, 0.46, 0.22, 2.75, 0.72, -3.22, sofaFabricMat); // backrest
  addBox(livingGroup, 0.22, 0.36, 0.88, 1.56, 0.56, -2.9, sofaFabricMat); // left arm
  addBox(livingGroup, 0.22, 0.36, 0.88, 3.94, 0.56, -2.9, sofaFabricMat); // right arm
  // Chaise extension
  addBox(livingGroup, 0.86, 0.22, 0.92, 3.55, 0.43, -2.02, sofaFabricMat);
  // Throw pillows
  addBox(livingGroup, 0.34, 0.3, 0.14, 1.92, 0.68, -3.02, pillowMat);
  addBox(livingGroup, 0.34, 0.3, 0.14, 3.58, 0.68, -3.02, pillowMat);

  // Mid-century Coffee Table
  addBox(livingGroup, 1.35, 0.07, 0.72, 2.45, 0.44, -1.6, warmWoodMat);
  for (const [lx, lz] of [
    [-0.55, -0.26],
    [0.55, -0.26],
    [-0.55, 0.26],
    [0.55, 0.26],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.38, 8), darkWoodMat);
    leg.position.set(2.45 + lx, 0.23, -1.6 + lz);
    livingGroup.add(leg);
  }
  // Tray & book on coffee table
  addBox(livingGroup, 0.34, 0.03, 0.24, 2.65, 0.49, -1.58, cabinetMat, false, false);

  // Media Console & Flat Screen TV
  addBox(livingGroup, 1.95, 0.46, 0.46, 2.6, 0.27, -0.1, warmWoodMat);
  addBox(livingGroup, 1.35, 0.76, 0.05, 2.6, 0.94, -0.1, screenGlassMat);
  addBox(livingGroup, 0.36, 0.12, 0.16, 2.6, 0.54, -0.1, matteBlackMat, false, false);

  // Potted Indoor Monstera Plant (Corner)
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.38, 16), terracottaMat);
  pot.position.set(5.15, 0.23, -3.45);
  pot.castShadow = true;
  livingGroup.add(pot);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), foliageMat);
    leaf.scale.set(1.2, 0.28, 0.85);
    leaf.position.set(5.15 + Math.cos(angle) * 0.2, 0.62 + (i % 2) * 0.16, -3.45 + Math.sin(angle) * 0.2);
    leaf.rotation.set(0.35 * Math.sin(angle), angle, 0.3 * Math.cos(angle));
    livingGroup.add(leaf);
  }

  // Brass Floor Lamp + Warm Interior PointLight
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 16), brassMat);
  lampBase.position.set(0.7, 0.06, -3.4);
  livingGroup.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.55, 10), brassMat);
  lampPole.position.set(0.7, 0.84, -3.4);
  livingGroup.add(lampPole);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.26, 16), pillowMat);
  lampShade.position.set(0.7, 1.62, -3.4);
  livingGroup.add(lampShade);

  // --- 5. BATHROOM FURNITURE ---
  const bathGroup = new THREE.Group();
  root.add(bathGroup);

  // Soaking Tub
  addBox(bathGroup, 1.75, 0.56, 0.88, -4.65, 0.32, 3.85, porcelainMat);
  addBox(bathGroup, 1.52, 0.06, 0.66, -4.65, 0.58, 3.85, new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1, metalness: 0.1 }), false, false);
  // Chrome faucet on tub
  addBox(bathGroup, 0.08, 0.22, 0.12, -5.42, 0.66, 3.85, chromeMat, false, false);

  // Floating Vanity, Basin & Mirror
  addBox(bathGroup, 1.35, 0.62, 0.54, -4.45, 0.52, 1.0, warmWoodMat);
  addBox(bathGroup, 1.4, 0.06, 0.58, -4.45, 0.86, 1.0, quartzMat);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.12, 16), porcelainMat);
  basin.position.set(-4.45, 0.94, 1.02);
  bathGroup.add(basin);
  addBox(bathGroup, 0.92, 0.72, 0.05, -4.45, 1.58, 0.66, chromeMat, false, false);
  addBox(bathGroup, 0.84, 0.64, 0.06, -4.45, 1.58, 0.67, glassWindowMat, false, false);

  // Toilet + Towel
  addBox(bathGroup, 0.42, 0.42, 0.22, -2.55, 0.68, 0.86, porcelainMat);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.42, 14), porcelainMat);
  bowl.position.set(-2.55, 0.25, 1.14);
  bathGroup.add(bowl);
  addBox(bathGroup, 0.08, 0.42, 0.36, -5.66, 1.18, 2.25, towelMat, false, false);

  // --- 6. DINING & ENTRY FURNITURE ---
  const diningGroup = new THREE.Group();
  root.add(diningGroup);

  // Solid Oak Dining Table
  addBox(diningGroup, 1.65, 0.08, 1.05, 0.85, 0.76, 2.65, warmWoodMat);
  for (const [lx, lz] of [
    [-0.72, -0.42],
    [0.72, -0.42],
    [-0.72, 0.42],
    [0.72, 0.42],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.72, 10), darkWoodMat);
    leg.position.set(0.85 + lx, 0.38, 2.65 + lz);
    diningGroup.add(leg);
  }
  // 4 Dining Chairs
  const chairPositions: Array<[number, number, number]> = [
    [0.45, 1.92, 0],
    [1.25, 1.92, 0],
    [0.45, 3.38, Math.PI],
    [1.25, 3.38, Math.PI],
  ];
  for (const [cx, cz, rotY] of chairPositions) {
    const chair = new THREE.Group();
    chair.position.set(cx, 0.04, cz);
    chair.rotation.y = rotY;
    addBox(chair, 0.42, 0.05, 0.42, 0, 0.44, 0, darkWoodMat);
    addBox(chair, 0.42, 0.42, 0.05, 0, 0.66, -0.19, darkWoodMat);
    for (const [lx, lz] of [
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17],
    ]) {
      addBox(chair, 0.04, 0.44, 0.04, lx, 0.22, lz, darkWoodMat, false, false);
    }
    diningGroup.add(chair);
  }

  // --- 7. LAUNDRY & UTILITY ---
  const laundryGroup = new THREE.Group();
  root.add(laundryGroup);

  // Washer & Dryer Pair
  for (let i = 0; i < 2; i++) {
    const lx = 3.85 + i * 0.92;
    addBox(laundryGroup, 0.78, 0.95, 0.76, lx, 0.52, 1.75, cabinetMat);
    const doorBezel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 10, 20), chromeMat);
    doorBezel.position.set(lx, 0.5, 2.14);
    laundryGroup.add(doorBezel);
    const doorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18), screenGlassMat);
    doorGlass.position.set(lx, 0.5, 2.135);
    laundryGroup.add(doorGlass);
  }
  // Overhead shelf & folded linens
  addBox(laundryGroup, 1.78, 0.06, 0.38, 4.32, 1.38, 1.56, warmWoodMat);
  addBox(laundryGroup, 0.34, 0.2, 0.26, 3.85, 1.51, 1.56, pillowMat, false, false);
  addBox(laundryGroup, 0.16, 0.28, 0.14, 4.75, 1.55, 1.56, new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 }), false, false);

  // Warm Accent Interior Lights (capped at 2 unshadowed point lights for performance)
  const warmLamp1 = new THREE.PointLight(0xffddb0, isDark ? 1.8 : 0.45, 7.5);
  warmLamp1.position.set(0.7, 1.75, -3.2);
  root.add(warmLamp1);

  const warmLamp2 = new THREE.PointLight(0xffe4bd, isDark ? 1.5 : 0.35, 7.0);
  warmLamp2.position.set(-3.1, 2.0, -2.0);
  root.add(warmLamp2);

  // --- 8. PER-ROOM INTERACTIVE HANDLES (Hitboxes, Selection Frames, Progress Rings, Avatars) ---
  const roomHandles = {} as Record<RoomId, RoomVisualHandles>;
  const hitBoxes: THREE.Mesh[] = [];

  const avatarOffsets: Record<RoomId, [number, number]> = {
    kitchen: [-2.1, -2.4],
    living: [4.35, -1.35],
    bathroom: [-2.55, 2.65],
    dining: [0.85, 1.15],
    laundry: [4.35, 3.15],
  };

  for (const def of ROOM_DEFINITIONS) {
    const { x, z, w, d } = def.floorBounds;

    // Invisible hit box on layer 1 for fast raycasting
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(w - 0.15, 2.2, d - 0.15), hitMat);
    hitBox.position.set(x, 1.1, z);
    hitBox.userData.roomId = def.id;
    hitBox.layers.enable(1);
    root.add(hitBox);
    hitBoxes.push(hitBox);

    // Subtle floor selection frame
    const frameGeo = new THREE.PlaneGeometry(w - 0.12, d - 0.12);
    const frameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(def.accentHex),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const highlightFrame = new THREE.Mesh(frameGeo, frameMat);
    highlightFrame.rotation.x = -Math.PI / 2;
    highlightFrame.position.set(x, 0.068, z);
    root.add(highlightFrame);

    // Floating Completion Ring & Status Beacon above room center
    const progressRingGroup = new THREE.Group();
    progressRingGroup.position.set(x, 2.38, z);

    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.5,
      metalness: 0.2,
      transparent: true,
      opacity: 0.35,
    });
    const trackRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 10, 32), trackMat);
    trackRing.rotation.x = Math.PI / 2;
    progressRingGroup.add(trackRing);

    const progressArcMaterial = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x2563eb,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.35,
    });
    const progressArcMesh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.048, 12, 32), progressArcMaterial);
    progressArcMesh.rotation.x = Math.PI / 2;
    progressRingGroup.add(progressArcMesh);

    const beaconMaterial = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x2563eb,
      emissiveIntensity: 0.5,
      roughness: 0.2,
      metalness: 0.4,
    });
    const beaconCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), beaconMaterial);
    beaconCore.position.y = 0.06;
    progressRingGroup.add(beaconCore);

    root.add(progressRingGroup);

    // Roommate 3D Avatar Figure (shown when room is occupied)
    const { group: avatarGroup, shirtMat: avatarShirtMaterial, ringMat: avatarRingMaterial } =
      buildRoommateAvatar(textures.contactShadow);
    const [ax, az] = avatarOffsets[def.id];
    avatarGroup.position.set(ax, 0.04, az);
    avatarGroup.visible = false;
    root.add(avatarGroup);

    roomHandles[def.id] = {
      roomId: def.id,
      hitBox,
      highlightFrame,
      progressRingGroup,
      progressArcMesh,
      progressArcMaterial,
      beaconCore,
      beaconMaterial,
      avatarGroup,
      avatarShirtMaterial,
      avatarRingMaterial,
      center: new THREE.Vector3(x, 0.7, z),
    };
  }

  return {
    root,
    roomHandles,
    hitBoxes,
    warmLampLights: [warmLamp1, warmLamp2],
    wallMaterial,
    plinthMaterial,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
