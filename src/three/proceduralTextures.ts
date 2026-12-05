import * as THREE from 'three';

export interface ApartmentTextures {
  oakAlbedo: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
  tileAlbedo: THREE.CanvasTexture;
  tileBump: THREE.CanvasTexture;
  terrazzoAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
) {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
}

export function createApartmentTextures(maxAnisotropy: number): ApartmentTextures {
  // 1. Warm Oak Hardwood Plank Albedo & Bump
  const oakCanvas = document.createElement('canvas');
  oakCanvas.width = 512;
  oakCanvas.height = 512;
  const octx = oakCanvas.getContext('2d')!;
  octx.fillStyle = '#C9A57C';
  octx.fillRect(0, 0, 512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  const tones = ['#C6A178', '#D1AE86', '#BD976E', '#CCA87F', '#C39D73', '#D4B28B'];

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    octx.fillStyle = tones[i % tones.length];
    octx.fillRect(0, y, 512, plankH - 2);

    // Wood grain streaks
    for (let g = 0; g < 18; g++) {
      octx.fillStyle = g % 2 === 0 ? 'rgba(110, 74, 42, 0.08)' : 'rgba(255, 240, 220, 0.08)';
      const gy = y + (g / 18) * (plankH - 3);
      octx.fillRect(0, gy, 512, 2);
    }

    // Horizontal seam
    octx.fillStyle = 'rgba(72, 48, 28, 0.35)';
    octx.fillRect(0, y + plankH - 2, 512, 2);

    // Staggered vertical plank joint
    const jointX = ((i * 197 + 80) % 440) + 32;
    octx.fillRect(jointX, y, 2, plankH);
  }

  const oakBumpCanvas = document.createElement('canvas');
  oakBumpCanvas.width = 512;
  oakBumpCanvas.height = 512;
  const obctx = oakBumpCanvas.getContext('2d')!;
  obctx.fillStyle = '#CCCCCC';
  obctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    obctx.fillStyle = '#333333';
    obctx.fillRect(0, y + plankH - 2, 512, 2);
    const jointX = ((i * 197 + 80) % 440) + 32;
    obctx.fillRect(jointX, y, 2, plankH);
  }

  // 2. Crisp Ceramic Architectural Tile (Kitchen / Bath)
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 512;
  tileCanvas.height = 512;
  const tctx = tileCanvas.getContext('2d')!;
  tctx.fillStyle = '#E5EBF2';
  tctx.fillRect(0, 0, 512, 512);

  const cells = 4;
  const cellSize = 512 / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const shade = (r + c) % 2 === 0 ? '#EEF2F6' : '#E6ECF2';
      tctx.fillStyle = shade;
      tctx.fillRect(c * cellSize + 3, r * cellSize + 3, cellSize - 6, cellSize - 6);
    }
  }

  const tileBumpCanvas = document.createElement('canvas');
  tileBumpCanvas.width = 512;
  tileBumpCanvas.height = 512;
  const tbctx = tileBumpCanvas.getContext('2d')!;
  tbctx.fillStyle = '#404040';
  tbctx.fillRect(0, 0, 512, 512);
  tbctx.fillStyle = '#E8E8E8';
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      tbctx.fillRect(c * cellSize + 3, r * cellSize + 3, cellSize - 6, cellSize - 6);
    }
  }

  // 3. Speckled Terrazzo Utility Tile (Laundry)
  const terrCanvas = document.createElement('canvas');
  terrCanvas.width = 256;
  terrCanvas.height = 256;
  const trctx = terrCanvas.getContext('2d')!;
  trctx.fillStyle = '#DCE2EA';
  trctx.fillRect(0, 0, 256, 256);
  const chipColors = ['#94A3B8', '#64748B', '#CBD5E1', '#60A5FA', '#B45309'];
  for (let i = 0; i < 160; i++) {
    const x = (i * 73) % 250;
    const y = (i * 137) % 250;
    const w = 3 + (i % 5);
    const h = 3 + ((i * 3) % 4);
    trctx.fillStyle = chipColors[i % chipColors.length];
    trctx.fillRect(x, y, w, h);
  }

  // 4. Radial Contact Shadow Disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);

  const oakAlbedo = new THREE.CanvasTexture(oakCanvas);
  const oakBump = new THREE.CanvasTexture(oakBumpCanvas);
  const tileAlbedo = new THREE.CanvasTexture(tileCanvas);
  const tileBump = new THREE.CanvasTexture(tileBumpCanvas);
  const terrazzoAlbedo = new THREE.CanvasTexture(terrCanvas);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  configureTexture(oakAlbedo, true, 3, 3, maxAnisotropy);
  configureTexture(oakBump, false, 3, 3, maxAnisotropy);
  configureTexture(tileAlbedo, true, 4, 4, maxAnisotropy);
  configureTexture(tileBump, false, 4, 4, maxAnisotropy);
  configureTexture(terrazzoAlbedo, true, 2, 2, maxAnisotropy);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    oakAlbedo,
    oakBump,
    tileAlbedo,
    tileBump,
    terrazzoAlbedo,
    contactShadow,
    dispose: () => {
      oakAlbedo.dispose();
      oakBump.dispose();
      tileAlbedo.dispose();
      tileBump.dispose();
      terrazzoAlbedo.dispose();
      contactShadow.dispose();
    },
  };
}
