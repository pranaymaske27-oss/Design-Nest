import * as THREE from 'three';
import type { Scene3DConfig, Scene3DItem } from '../types';

export function createProceduralFloorTexture(
  type: Scene3DConfig['floorMaterial'],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (type === 'herringbone_oak' || type === 'walnut_plank') {
    const isWalnut = type === 'walnut_plank';
    ctx.fillStyle = isWalnut ? '#5E402C' : '#C8A57B';
    ctx.fillRect(0, 0, 512, 512);

    const cols = isWalnut ? 4 : 8;
    const rows = isWalnut ? 8 : 8;
    const w = 512 / cols;
    const h = 512 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = ((r * 7 + c * 13) % 18) - 9;
        const baseR = isWalnut ? 94 + shade : 198 + shade;
        const baseG = isWalnut ? 64 + Math.round(shade * 0.7) : 162 + Math.round(shade * 0.8);
        const baseB = isWalnut ? 44 + Math.round(shade * 0.5) : 118 + Math.round(shade * 0.6);
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(c * w + 1, r * h + 1, w - 2, h - 2);

        // Subtle grain lines
        ctx.strokeStyle = isWalnut ? 'rgba(35,20,10,0.16)' : 'rgba(110,80,45,0.12)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 4; g++) {
          ctx.beginPath();
          const gy = r * h + (g + 0.5) * (h / 4);
          ctx.moveTo(c * w + 2, gy);
          ctx.lineTo((c + 1) * w - 2, gy + (g % 2 === 0 ? 2 : -2));
          ctx.stroke();
        }
      }
    }
  } else if (type === 'travertine_tile') {
    ctx.fillStyle = '#DCD3C3';
    ctx.fillRect(0, 0, 512, 512);
    const tile = 128;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        const delta = (((x / tile) * 5 + (y / tile) * 11) % 10) - 5;
        ctx.fillStyle = `rgb(${224 + delta},${214 + delta},${198 + delta})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        ctx.strokeStyle = 'rgba(150,138,120,0.18)';
        ctx.beginPath();
        ctx.moveTo(x + 8, y + tile * 0.45);
        ctx.bezierCurveTo(x + tile * 0.4, y + tile * 0.3, x + tile * 0.7, y + tile * 0.6, x + tile - 8, y + tile * 0.5);
        ctx.stroke();
      }
    }
  } else if (type === 'terrazzo') {
    ctx.fillStyle = '#EAE6DE';
    ctx.fillRect(0, 0, 512, 512);
    const chips = ['#B5945B', '#7E766B', '#3E3A35', '#C7B8A1', '#8E6247'];
    for (let i = 0; i < 240; i++) {
      const x = ((i * 73) % 500) + 6;
      const y = ((i * 137) % 500) + 6;
      const rad = 2 + (i % 5);
      ctx.fillStyle = chips[i % chips.length];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rad, y + rad * 0.4);
      ctx.lineTo(x + rad * 0.3, y + rad * 1.1);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Polished concrete
    ctx.fillStyle = '#B8B5AE';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 350; i++) {
      const x = (i * 97) % 512;
      const y = (i * 53) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, y, 22, 12);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createFabricTexture(hexColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makeMaterialForFinish(
  colorHex: string,
  finish: Scene3DItem['materialFinish'],
  useTexture = false
): THREE.MeshStandardMaterial {
  const color = new THREE.Color(colorHex);
  switch (finish) {
    case 'brass':
      return new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.22 });
    case 'velvet':
      return new THREE.MeshStandardMaterial({
        color,
        metalness: 0.02,
        roughness: 0.88,
        map: useTexture ? createFabricTexture(colorHex) : null,
      });
    case 'boucle':
    case 'linen':
      return new THREE.MeshStandardMaterial({
        color,
        metalness: 0.0,
        roughness: 0.92,
        map: useTexture ? createFabricTexture(colorHex) : null,
      });
    case 'leather':
      return new THREE.MeshStandardMaterial({ color, metalness: 0.05, roughness: 0.42 });
    case 'travertine':
      return new THREE.MeshStandardMaterial({ color, metalness: 0.04, roughness: 0.38 });
    case 'walnut':
    case 'oak':
    default:
      return new THREE.MeshStandardMaterial({ color, metalness: 0.04, roughness: 0.48 });
  }
}

export function buildFurnitureGroup(item: Scene3DItem): THREE.Group {
  const group = new THREE.Group();
  group.name = item.id;
  group.userData = { itemId: item.id, itemType: item.type, itemName: item.name };

  const primaryMat = makeMaterialForFinish(item.color, item.materialFinish, item.type === 'sofa' || item.type === 'armchair' || item.type === 'rug');
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a593c, roughness: 0.46, metalness: 0.04 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29e5f, roughness: 0.22, metalness: 0.9 });
  const crispLinenMat = new THREE.MeshStandardMaterial({ color: 0xf2ede3, roughness: 0.88, metalness: 0 });

  const addPart = (mesh: THREE.Mesh, cast = true, receive = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.userData = { itemId: item.id };
    group.add(mesh);
  };

  if (item.type === 'sofa') {
    // 4 tapered legs
    const legGeo = new THREE.CylinderGeometry(0.028, 0.018, 0.14, 12);
    [
      [-0.95, 0.07, -0.36],
      [0.95, 0.07, -0.36],
      [-0.95, 0.07, 0.36],
      [0.95, 0.07, 0.36],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      addPart(leg);
    });
    // Base plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.88), woodMat);
    plinth.position.set(0, 0.21, 0);
    addPart(plinth);
    // 3 seat cushions
    for (let i = -1; i <= 1; i++) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.78), primaryMat);
      seat.position.set(i * 0.67, 0.36, 0.04);
      addPart(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.36, 0.18), primaryMat);
      back.position.set(i * 0.67, 0.6, -0.31);
      back.rotation.x = -0.1;
      addPart(back);
    }
    // Armrests
    [-1.0, 1.0].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.86), primaryMat);
      arm.position.set(x, 0.46, 0);
      addPart(arm);
    });
    // Accent pillows
    const pillowGeo = new THREE.BoxGeometry(0.28, 0.26, 0.1);
    const p1 = new THREE.Mesh(pillowGeo, crispLinenMat);
    p1.position.set(-0.78, 0.56, -0.14);
    p1.rotation.set(-0.2, 0.35, 0.15);
    addPart(p1);
    const p2 = new THREE.Mesh(pillowGeo, brassMat);
    p2.position.set(0.78, 0.56, -0.14);
    p2.rotation.set(-0.2, -0.35, -0.15);
    addPart(p2);
  } else if (item.type === 'bed') {
    const legGeo = new THREE.BoxGeometry(0.08, 0.12, 0.08);
    [
      [-0.78, 0.06, -0.95],
      [0.78, 0.06, -0.95],
      [-0.78, 0.06, 0.95],
      [0.78, 0.06, 0.95],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      addPart(leg);
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.18, 2.12), woodMat);
    frame.position.set(0, 0.21, 0);
    addPart(frame);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.96, 0.1), woodMat);
    headboard.position.set(0, 0.62, -1.01);
    addPart(headboard);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.22, 1.98), crispLinenMat);
    mattress.position.set(0, 0.41, 0.02);
    addPart(mattress);
    const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 1.38), primaryMat);
    duvet.position.set(0, 0.51, 0.31);
    addPart(duvet);
    [-0.4, 0.4].forEach((x) => {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.36), crispLinenMat);
      pillow.position.set(x, 0.58, -0.72);
      pillow.rotation.x = 0.2;
      addPart(pillow);
    });
  } else if (item.type === 'dining_table') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.96), primaryMat);
    top.position.set(0, 0.74, 0);
    addPart(top);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.78), woodMat);
    apron.position.set(0, 0.68, 0);
    addPart(apron);
    const legGeo = new THREE.CylinderGeometry(0.035, 0.022, 0.71, 12);
    [
      [-0.82, 0.355, -0.38],
      [0.82, 0.355, -0.38],
      [-0.82, 0.355, 0.38],
      [0.82, 0.355, 0.38],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      addPart(leg);
    });
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.18, 20), crispLinenMat);
    vessel.position.set(0, 0.86, 0);
    addPart(vessel);
  } else if (item.type === 'coffee_table') {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.045, 32), primaryMat);
    top.position.set(0, 0.36, 0);
    addPart(top);
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.06), primaryMat);
    fin1.position.set(0, 0.17, 0);
    addPart(fin1);
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.76), primaryMat);
    fin2.position.set(0, 0.17, 0);
    addPart(fin2);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.18), new THREE.MeshStandardMaterial({ color: 0x2c2a27, roughness: 0.7 }));
    book.position.set(-0.14, 0.4, 0.08);
    book.rotation.y = 0.25;
    addPart(book);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.1, 18), brassMat);
    bowl.position.set(0.16, 0.43, -0.08);
    addPart(bowl);
  } else if (item.type === 'armchair') {
    const legGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.2, 10);
    [
      [-0.32, 0.1, -0.32],
      [0.32, 0.1, -0.32],
      [-0.32, 0.1, 0.32],
      [0.32, 0.1, 0.32],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      addPart(leg);
    });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.74), primaryMat);
    seat.position.set(0, 0.28, 0);
    addPart(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.14), primaryMat);
    back.position.set(0, 0.54, -0.31);
    back.rotation.x = -0.12;
    addPart(back);
    [-0.35, 0.35].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.68), primaryMat);
      arm.position.set(x, 0.46, 0);
      addPart(arm);
    });
  } else if (item.type === 'wardrobe') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.58), woodMat);
    plinth.position.set(0, 0.04, 0);
    addPart(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.64, 2.08, 0.6), primaryMat);
    body.position.set(0, 1.12, 0);
    addPart(body);
    [-0.4, 0.4].forEach((x) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.98, 0.03), primaryMat);
      door.position.set(x, 1.12, 0.31);
      addPart(door);
    });
    [-0.06, 0.06].forEach((x) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 8), brassMat);
      handle.position.set(x, 1.15, 0.34);
      addPart(handle);
    });
  } else if (item.type === 'study_desk') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.68), primaryMat);
    top.position.set(0, 0.74, 0);
    addPart(top);
    const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.56), woodMat);
    drawer.position.set(0.42, 0.62, 0);
    addPart(drawer);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.02), brassMat);
    pull.position.set(0.42, 0.62, 0.29);
    addPart(pull);
    const legGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.72, 10);
    [
      [-0.64, 0.36, -0.26],
      [0.64, 0.36, -0.26],
      [-0.64, 0.36, 0.26],
      [0.64, 0.36, 0.26],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      addPart(leg);
    });
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.04, 0.34, 12), brassMat);
    lampStem.position.set(-0.48, 0.93, -0.18);
    addPart(lampStem);
    const lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 16), brassMat);
    lampHead.position.set(-0.44, 1.1, -0.15);
    lampHead.rotation.z = -0.45;
    addPart(lampHead);
  } else if (item.type === 'floor_lamp') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0xddd4c6, roughness: 0.35 }));
    base.position.set(0, 0.03, 0);
    addPart(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.48, 12), brassMat);
    stem.position.set(0, 0.77, 0);
    addPart(stem);
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf7f2e7,
      roughness: 0.85,
      emissive: new THREE.Color(0xffdfa6),
      emissiveIntensity: 0.45,
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.28, 24, 1, true), shadeMat);
    shade.material.side = THREE.DoubleSide;
    shade.position.set(0, 1.54, 0);
    addPart(shade);
  } else if (item.type === 'planter') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 20), new THREE.MeshStandardMaterial({ color: 0xd4cbbd, roughness: 0.72 }));
    pot.position.set(0, 0.18, 0);
    addPart(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0x3a2f26, roughness: 0.95 }));
    soil.position.set(0, 0.35, 0);
    addPart(soil);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.038, 0.85, 10), woodMat);
    trunk.position.set(0, 0.76, 0);
    addPart(trunk);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c694c, roughness: 0.78 });
    [
      [0, 1.25, 0, 0.28],
      [-0.16, 1.12, 0.12, 0.21],
      [0.16, 1.16, -0.1, 0.22],
    ].forEach(([x, y, z, r]) => {
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
      canopy.position.set(x, y, z);
      addPart(canopy);
    });
  } else if (item.type === 'rug') {
    // Offset slightly at y=0.015 to prevent floor Z-fighting
    const rugMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.018, 1.9), primaryMat);
    rugMesh.position.set(0, 0.015, 0);
    addPart(rugMesh, false, true);
  } else {
    // Credenza / cabinet
    const legGeo = new THREE.CylinderGeometry(0.022, 0.015, 0.18, 10);
    [
      [-0.72, 0.09, -0.18],
      [0.72, 0.09, -0.18],
      [-0.72, 0.09, 0.18],
      [0.72, 0.09, 0.18],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(x, y, z);
      addPart(leg);
    });
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.56, 0.44), primaryMat);
    cabinet.position.set(0, 0.46, 0);
    addPart(cabinet);
    [-0.5, 0, 0.5].forEach((x) => {
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.02), brassMat);
      pull.position.set(x, 0.58, 0.23);
      addPart(pull);
    });
  }

  group.position.set(item.position[0], 0, item.position[2]);
  group.rotation.y = item.rotationY;
  group.scale.set(item.scale[0], item.scale[1], item.scale[2]);
  return group;
}
