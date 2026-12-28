// Cute Chibi Pixel-Art Sprite Engine (2-head-tall rounded proportions, 3-tone shading,
// bold black outlines, billowing capes, and sparkling pixel magic auras!)

const spriteCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function dot(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

// Crisp 1px dark outline around non-transparent pixels
function addOutline(canvas, outlineColor = '#0c0e14') {
  const w = canvas.width;
  const h = canvas.height;
  const { c: out, ctx } = makeCanvas(w, h);
  const img = canvas.getContext('2d').getImageData(0, 0, w, h).data;

  ctx.fillStyle = outlineColor;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (img[(y * w + x) * 4 + 3] > 20) continue;
      if (
        (x > 0 && img[(y * w + (x - 1)) * 4 + 3] > 20) ||
        (x < w - 1 && img[(y * w + (x + 1)) * 4 + 3] > 20) ||
        (y > 0 && img[((y - 1) * w + x) * 4 + 3] > 20) ||
        (y < h - 1 && img[((y + 1) * w + x) * 4 + 3] > 20)
      ) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  ctx.drawImage(canvas, 0, 0);
  return out;
}

// Helper to draw a rounded rectangle pixel shape (cute soft chibi corners!)
function roundedRect(ctx, x, y, w, h, color) {
  px(ctx, x + 1, y, w - 2, h, color);
  px(ctx, x, y + 1, w, h - 2, color);
}

// =========================================================================
// SIGNATURE CHIBI DOCTOR DOOM (Directly inspired by user's cute pixel art!)
// =========================================================================
function drawChibiDoom(ctx, frame, tick, isGod = false) {
  const floatY = tick === 0 ? 0 : -1;
  const atk = frame === 'attack' || frame === 'special';
  const cx = 19; // center x on 38x38 canvas
  const oy = 6 + floatY;

  // Palette (Classic Emerald Doom vs Phase-3 God-Emperor Ivory/Gold Doom)
  const C = isGod
    ? {
        capeDark: '#94a3b8', capeMid: '#cbd5e1', capeLight: '#f8fafc',
        tunicDark: '#cbd5e1', tunicMid: '#e2e8f0', tunicLight: '#ffffff',
        metalDark: '#64748b', metalMid: '#cbd5e1', metalLight: '#f8fafc',
        clasp: '#ffcf40', claspDark: '#d97706', belt: '#b45309',
        eye: '#32e875', magicCore: '#ffffff', magicMid: '#ffcf40', magicGlow: '#fde047',
      }
    : {
        capeDark: '#123618', capeMid: '#235c26', capeLight: '#3d8a39',
        tunicDark: '#18471f', tunicMid: '#2d7530', tunicLight: '#49a342',
        metalDark: '#52606d', metalMid: '#9aa5b1', metalLight: '#d9e2ec',
        clasp: '#f6d55c', claspDark: '#c58b1a', belt: '#6e4526',
        eye: '#3ef075', magicCore: '#ffffff', magicMid: '#52ff70', magicGlow: '#22c55e',
      };

  // 1. Billowing layered back cape (sweeping cute folds to the left & behind!)
  const sway = atk ? -2 : (tick === 0 ? 0 : -1);
  // Dark under-cape silhouette
  px(ctx, cx - 10 + sway, oy + 12, 16, 11, C.capeDark);
  px(ctx, cx - 11 + sway, oy + 15, 7, 9, C.capeDark);
  px(ctx, cx + 2, oy + 13, 6, 10, C.capeDark);
  // Shaded cape folds
  px(ctx, cx - 9 + sway, oy + 13, 4, 9, C.capeMid);
  px(ctx, cx - 8 + sway, oy + 14, 2, 6, C.capeLight);
  px(ctx, cx - 4 + sway, oy + 14, 3, 8, C.capeMid);
  px(ctx, cx + 3, oy + 14, 4, 8, C.capeMid);
  px(ctx, cx + 4, oy + 15, 2, 5, C.capeLight);
  // Cute jagged hem cutouts
  px(ctx, cx - 10 + sway, oy + 23, 2, 2, C.capeDark);
  px(ctx, cx - 6 + sway, oy + 22, 2, 2, C.capeMid);
  px(ctx, cx + 5, oy + 22, 2, 2, C.capeMid);

  // 2. Cute floating armored chibi legs (bent slightly in mid-air!)
  const legKick = tick === 0 ? 0 : 1;
  // Back leg
  px(ctx, cx - 4, oy + 19, 3, 5 + legKick, C.metalDark);
  px(ctx, cx - 3, oy + 19, 2, 4 + legKick, C.metalMid);
  dot(ctx, cx - 3, oy + 20, C.metalLight);
  // Front leg
  px(ctx, cx + 1, oy + 18, 3, 6 - legKick, C.metalDark);
  px(ctx, cx + 1, oy + 18, 2, 5 - legKick, C.metalMid);
  dot(ctx, cx + 2, oy + 19, C.metalLight);
  // Little armored knee & boot shine
  dot(ctx, cx + 2, oy + 22 - legKick, C.metalLight);

  // 3. Compact cute tunic torso + brown belt + twin golden clasps!
  px(ctx, cx - 4, oy + 11, 9, 9, C.tunicDark);
  px(ctx, cx - 3, oy + 11, 7, 8, C.tunicMid);
  px(ctx, cx - 2, oy + 12, 5, 4, C.tunicLight);
  // Twin gold cape clasps (iconic!)
  px(ctx, cx - 3, oy + 11, 2, 2, C.clasp);
  dot(ctx, cx - 3, oy + 12, C.claspDark);
  px(ctx, cx + 2, oy + 11, 2, 2, C.clasp);
  dot(ctx, cx + 3, oy + 12, C.claspDark);
  // Belt + gold buckle
  px(ctx, cx - 4, oy + 16, 9, 2, C.belt);
  px(ctx, cx, oy + 16, 2, 2, C.clasp);
  // Little green skirt flare
  px(ctx, cx - 4, oy + 18, 9, 2, C.tunicMid);
  px(ctx, cx - 3, oy + 18, 6, 1, C.tunicLight);

  // 4. Big Cute Rounded Hood + Metallic Silver Mask!
  // Hood outer shape (big & cozy chibi head!)
  roundedRect(ctx, cx - 6, oy, 13, 12, C.capeDark);
  roundedRect(ctx, cx - 5, oy + 1, 11, 10, C.capeMid);
  px(ctx, cx - 3, oy + 1, 7, 2, C.capeLight); // top hood highlight
  px(ctx, cx - 5, oy + 3, 2, 5, C.capeLight); // side hood highlight

  // Inner dark shadow under hood
  px(ctx, cx - 4, oy + 3, 9, 7, '#0c0e14');
  // Metallic silver mask (rounded cute chibi face!)
  roundedRect(ctx, cx - 3, oy + 3, 8, 7, C.metalDark);
  px(ctx, cx - 2, oy + 3, 6, 6, C.metalMid);
  px(ctx, cx - 1, oy + 4, 4, 4, C.metalLight);
  // Expressive glowing green eyes!
  px(ctx, cx - 1, oy + 5, 2, 1, C.eye);
  px(ctx, cx + 2, oy + 5, 2, 1, C.eye);
  dot(ctx, cx, oy + 5, '#d8ffe5');
  dot(ctx, cx + 3, oy + 5, '#d8ffe5');
  // Cute little mask mouth vent
  px(ctx, cx, oy + 8, 3, 1, C.metalDark);

  // 5. Cute Armored Arms reaching out with Swirling Magic Orbs!
  // Raised front arm (right side)
  const raiseX = atk ? cx + 7 : cx + 5;
  const raiseY = atk ? oy + 7 : oy + 5;
  px(ctx, cx + 4, oy + 10, 3, 3, C.metalDark);
  px(ctx, cx + 5, oy + 9, 3, 2, C.metalMid);
  dot(ctx, cx + 6, oy + 9, C.metalLight);
  // Lower casting arm (left side)
  px(ctx, cx - 7, oy + 12, 3, 3, C.metalDark);
  px(ctx, cx - 6, oy + 12, 2, 2, C.metalMid);

  // Outline character cleanly FIRST, then add glowing magic orbs & pixel dust on top!
  const outlined = addOutline(ctx.canvas);
  ctx.clearRect(0, 0, 38, 38);
  ctx.drawImage(outlined, 0, 0);

  // 6. Glowing Magic Orbs & Sparkling Pixel Dust (just like the reference!)
  const drawMagicOrb = (ox, oy0) => {
    px(ctx, ox - 2, oy0 - 2, 5, 5, C.magicGlow);
    px(ctx, ox - 1, oy0 - 1, 3, 3, C.magicMid);
    dot(ctx, ox, oy0, C.magicCore);
    // Tiny dark metallic center ring accent like the reference!
    dot(ctx, ox, oy0 + 1, '#1f2933');
  };

  drawMagicOrb(raiseX + 3, raiseY);
  drawMagicOrb(cx - 8, oy + 14);

  // Animated floating emerald magic sparkles around hands & floating below feet!
  const sp = tick === 0 ? 0 : 1;
  const sparks = [
    [raiseX + 2, raiseY - 4 - sp, C.magicMid],
    [raiseX + 5, raiseY - 3 + sp, C.magicGlow],
    [raiseX + 7, raiseY + 1 - sp, C.magicCore],
    [raiseX + 4, raiseY + 4, C.magicMid],
    [cx - 10, oy + 11 + sp, C.magicMid],
    [cx - 11, oy + 17 - sp, C.magicGlow],
    [cx - 9, oy + 20 + sp, C.magicMid],
    [cx - 10, oy + 23, C.magicGlow],
    [cx - 7, oy + 25 - sp, C.magicCore],
    [cx - 2, oy + 26 + sp, C.magicGlow],
    [cx + 5, oy + 25 - sp, C.magicMid],
    [cx + 8, oy + 23 + sp, C.magicGlow],
  ];
  sparks.forEach(([sx, sy, col]) => dot(ctx, sx, sy, col));

  if (frame === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(0, 0, 38, 38);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// =========================================================================
// CUTE CHIBI HUMANOID RENDERER (Heroes, Enemies, Bosses)
// 28x28 normal chibi | 34x34 chunky chibi (Thing, Doombot Prime, Stark)
// =========================================================================
function drawChibiHumanoid(ctx, cfg, frame = 'idle', tick = 0, canvasW = 28, canvasH = 28) {
  const big = !!cfg.big;
  const cx = Math.floor(canvasW / 2);
  const walk = frame === 'walk' ? (tick === 0 ? 1 : -1) : 0;
  const bob = frame === 'idle' ? (tick === 0 ? 0 : -1) : (frame === 'walk' ? Math.abs(walk) : 0);
  const atk = frame === 'attack' || frame === 'special';

  const headW = big ? 12 : 10;
  const headH = big ? 10 : 9;
  const bodyW = big ? 11 : 8;
  const bodyH = big ? 8 : 7;

  const headX = cx - Math.floor(headW / 2);
  const headY = (big ? 4 : 3) + bob;
  const bodyX = cx - Math.floor(bodyW / 2);
  const bodyY = headY + headH;
  const legY = bodyY + bodyH;

  // 1. Billowing Cute Shaded Cape or Wings
  if (cfg.cape) {
    const sway = atk ? -2 : -walk;
    px(ctx, bodyX - 4 + sway, bodyY, 6, bodyH + 6, cfg.capeDark || cfg.cape);
    px(ctx, bodyX - 3 + sway, bodyY + 1, 4, bodyH + 4, cfg.cape);
    px(ctx, bodyX - 2 + sway, bodyY + 2, 2, bodyH + 1, cfg.capeLight || cfg.cape);
  }
  if (cfg.wings) {
    const lift = atk ? -3 : (tick === 0 ? 0 : -1);
    px(ctx, bodyX - 6, bodyY + 1 + lift, 7, 3, '#94a3b8');
    px(ctx, bodyX - 5, bodyY + lift, 6, 2, '#f1f5f9');
    px(ctx, bodyX - 6, bodyY + 1 + lift, 3, 1, '#ff4757');
    px(ctx, bodyX - 4, bodyY + 4 + lift, 5, 2, '#64748b');
  }

  // 2. Cute Little Chibi Legs & Boots
  const legH = big ? 5 : 4;
  px(ctx, bodyX + 1 - walk, legY, 3, legH, cfg.pantsDark || cfg.pants);
  px(ctx, bodyX + 1 - walk, legY, 2, legH - 1, cfg.pants);
  px(ctx, bodyX + 1 - walk, legY + legH - 2, 3, 2, cfg.boots);

  px(ctx, bodyX + bodyW - 4 + walk, legY, 3, legH, cfg.pantsDark || cfg.pants);
  px(ctx, bodyX + bodyW - 4 + walk, legY, 2, legH - 1, cfg.pants);
  px(ctx, bodyX + bodyW - 4 + walk, legY + legH - 2, 3, 2, cfg.boots);

  // 3. Cute Compact Shaded Torso
  roundedRect(ctx, bodyX, bodyY, bodyW, bodyH, cfg.suitDark || cfg.suit);
  px(ctx, bodyX + 1, bodyY + 1, bodyW - 2, bodyH - 2, cfg.suit);
  px(ctx, bodyX + 2, bodyY + 1, Math.max(2, bodyW - 5), 2, cfg.suitLight || cfg.suit);

  if (cfg.suitTrim) {
    px(ctx, bodyX + 1, bodyY + 1, bodyW - 2, 2, cfg.suitTrim);
  }
  if (cfg.emblem) {
    px(ctx, cx - 1, bodyY + 2, 2, 2, cfg.emblem);
  }
  if (cfg.belt) {
    px(ctx, bodyX, bodyY + bodyH - 2, bodyW, 2, cfg.belt);
    if (cfg.buckle) px(ctx, cx - 1, bodyY + bodyH - 2, 2, 2, cfg.buckle);
  }
  if (cfg.rockCracks) {
    dot(ctx, bodyX + 2, bodyY + 3, '#a64d14');
    dot(ctx, bodyX + bodyW - 3, bodyY + 4, '#a64d14');
    dot(ctx, bodyX + 5, bodyY + 2, '#ffb56b');
  }

  // 4. Back Arm
  px(ctx, bodyX - 2, bodyY + 1, 2, 4, cfg.sleeves || cfg.suitDark || cfg.suit);
  dot(ctx, bodyX - 2, bodyY + 4, cfg.gloves || cfg.skin);

  // 5. Big Adorable Rounded Chibi Head!
  const baseFace = cfg.fullMask ? cfg.suit : cfg.skin;
  const faceLight = cfg.fullMask ? (cfg.suitLight || cfg.suit) : (cfg.skinLight || '#ffe0c2');
  const faceDark = cfg.fullMask ? (cfg.suitDark || cfg.suit) : (cfg.skinDark || '#d49a73');

  roundedRect(ctx, headX, headY, headW, headH, faceDark);
  px(ctx, headX + 1, headY + 1, headW - 2, headH - 2, baseFace);
  px(ctx, headX + 2, headY + 1, headW - 4, 2, faceLight);

  // Hair / Hood / Helmet / Cowl with cute multi-tone shading!
  if (cfg.hood) {
    roundedRect(ctx, headX - 1, headY - 1, headW + 2, headH + 1, cfg.hoodDark || cfg.hood);
    px(ctx, headX, headY, headW, 3, cfg.hood);
    px(ctx, headX + 2, headY, headW - 4, 1, cfg.hoodLight || cfg.hood);
    // Reveal cute face inside hood
    px(ctx, headX + 1, headY + 3, headW - 2, headH - 4, '#0c0e14');
    px(ctx, headX + 2, headY + 3, headW - 3, headH - 4, baseFace);
    px(ctx, headX + 3, headY + 4, headW - 5, 2, faceLight);
  } else if (cfg.helmet) {
    roundedRect(ctx, headX, headY - 1, headW, 5, cfg.helmet);
    px(ctx, headX + 2, headY - 1, headW - 4, 2, cfg.helmetLight || cfg.helmet);
    px(ctx, headX, headY + 2, 2, headH - 3, cfg.helmet);
    if (cfg.cowlChin) {
      px(ctx, headX + headW - 2, headY + 2, 2, headH - 3, cfg.helmet);
    }
    if (cfg.horns) {
      // Cute pointed panther ears / Wolverine cowl wings / Magneto horns!
      px(ctx, headX - 1, headY - 2, 2, 3, cfg.horns);
      px(ctx, headX + headW - 1, headY - 2, 2, 3, cfg.horns);
    }
  } else if (cfg.hair) {
    px(ctx, headX + 1, headY - 1, headW - 2, 3, cfg.hair);
    px(ctx, headX, headY + 1, 2, 3, cfg.hair);
    px(ctx, headX + 2, headY - 1, headW - 5, 1, cfg.hairLight || cfg.hair);
    // Cute little hair tuft!
    dot(ctx, headX + 3, headY - 2, cfg.hairLight || cfg.hair);
  }

  // Cute Chibi Beard (Thor / Nomad)
  if (cfg.beard) {
    px(ctx, headX + 2, headY + headH - 2, headW - 3, 2, cfg.beard);
  }

  // Cute Expressive Chibi Eyes / Visors / Spider Lenses!
  const eyeY = headY + Math.floor(headH / 2);
  if (cfg.spiderEyes) {
    // Big adorable white Spider-Man lenses with black trim!
    px(ctx, headX + 2, eyeY - 1, 3, 3, '#0c0e14');
    px(ctx, headX + 6, eyeY - 1, 3, 3, '#0c0e14');
    px(ctx, headX + 2, eyeY, 2, 2, '#ffffff');
    px(ctx, headX + 7, eyeY, 2, 2, '#ffffff');
  } else if (cfg.visor) {
    px(ctx, headX + 2, eyeY, headW - 3, 2, cfg.visor);
    px(ctx, headX + 3, eyeY, 3, 1, cfg.visorShine || '#ffffff');
  } else {
    // Big cute sparkling anime/chibi 2px eyes!
    const eyeCol = cfg.eyes || '#141824';
    px(ctx, headX + 2, eyeY, 2, 2, eyeCol);
    px(ctx, headX + headW - 3, eyeY, 2, 2, eyeCol);
    dot(ctx, headX + 2, eyeY, '#ffffff');
    dot(ctx, headX + headW - 3, eyeY, '#ffffff');
    // Subtle cute cheek pixel for unmasked human heroes!
    if (cfg.cuteCheek) {
      dot(ctx, headX + 1, eyeY + 2, '#f4a29e');
      dot(ctx, headX + headW - 2, eyeY + 2, '#f4a29e');
    }
  }

  // Subtle neck shadow line separating chibi head from body
  px(ctx, bodyX + 1, bodyY, bodyW - 2, 1, '#0c0e14');

  // 6. Front Arm + Adorable Signature Weapons!
  const armX = bodyX + bodyW;
  const armY = bodyY + 1;
  if (atk) {
    px(ctx, armX - 1, armY, 5, 3, cfg.sleeves || cfg.suit);
    px(ctx, armX + 3, armY, 2, 3, cfg.gloves || cfg.skin);
  } else {
    px(ctx, armX, armY, 2, 4, cfg.sleeves || cfg.suit);
    px(ctx, armX, armY + 3, 2, 2, cfg.gloves || cfg.skin);
  }

  if (cfg.weapon === 'shield') {
    const sx = atk ? armX + 3 : armX - 1;
    const sy = atk ? armY - 2 : armY + 1;
    roundedRect(ctx, sx, sy, 6, 6, '#e63946');
    px(ctx, sx + 1, sy + 1, 4, 4, '#f8fafc');
    px(ctx, sx + 2, sy + 2, 2, 2, '#1d6ce0');
    dot(ctx, sx + 2, sy + 2, '#ffffff');
  } else if (cfg.weapon === 'stormbreaker') {
    const wx = atk ? armX + 3 : armX + 1;
    const wy = atk ? armY - 5 : armY - 3;
    px(ctx, wx, wy + 2, 2, 8, '#7f5539');
    px(ctx, wx - 1, wy, 5, 4, '#94a3b8');
    px(ctx, wx + 2, wy, 2, 4, '#70e4ff');
    dot(ctx, wx + 3, wy + 1, '#ffffff');
  } else if (cfg.weapon === 'mjolnir_shield') {
    // Cute round shield on back arm + Mjolnir in front hand!
    roundedRect(ctx, bodyX - 4, bodyY + 1, 5, 5, '#e63946');
    px(ctx, bodyX - 3, bodyY + 2, 3, 3, '#f8fafc');
    dot(ctx, bodyX - 2, bodyY + 3, '#1d6ce0');
    const mx = atk ? armX + 3 : armX + 1;
    const my = atk ? armY - 3 : armY - 1;
    px(ctx, mx, my + 2, 2, 5, '#8d6e63');
    px(ctx, mx - 1, my, 5, 3, '#cbd5e1');
    px(ctx, mx, my, 3, 1, '#f8fafc');
  } else if (cfg.weapon === 'claws') {
    const cx0 = atk ? armX + 4 : armX + 1;
    const cy0 = atk ? armY : armY + 4;
    px(ctx, cx0, cy0, atk ? 5 : 3, 1, '#f1f5f9');
    px(ctx, cx0, cy0 + 2, atk ? 5 : 3, 1, '#cbd5e1');
  } else if (cfg.weapon === 'halberd') {
    const hx = atk ? armX + 3 : armX + 1;
    px(ctx, hx, bodyY - 5, 1, 13, '#94a3b8');
    px(ctx, hx - 1, bodyY - 6, 4, 3, '#32e875');
    dot(ctx, hx, bodyY - 5, '#d8ffe5');
  } else if (cfg.weapon === 'katana') {
    // Deadpool's crossed back katanas + front slash!
    px(ctx, bodyX - 3, headY + 2, 2, 7, '#cbd5e1');
    px(ctx, bodyX - 4, headY + 1, 2, 2, '#1f2937');
    if (atk) {
      px(ctx, armX + 3, armY - 1, 6, 2, '#f1f5f9');
      dot(ctx, armX + 8, armY - 1, '#ffffff');
    }
  } else if (cfg.weapon === 'staff') {
    // Gambit's Bo Staff + glowing pink kinetic card!
    const sx = atk ? armX + 3 : armX + 1;
    px(ctx, sx, bodyY - 4, 1, 12, '#cbd5e1');
    px(ctx, sx, bodyY - 1, 1, 4, '#64748b');
    if (atk) {
      px(ctx, armX + 5, armY - 1, 3, 4, '#f72585');
      dot(ctx, armX + 6, armY, '#ffffff');
    }
  } else if (cfg.weapon === 'eldritch') {
    // Doctor Strange floating orange Eldritch Mandala ring!
    const ex = atk ? armX + 5 : armX + 2;
    const ey = atk ? armY : armY + 2;
    px(ctx, ex - 1, ey - 2, 4, 5, '#f97316');
    px(ctx, ex, ey - 1, 2, 3, '#fde047');
    dot(ctx, ex, ey, '#ffffff');
  } else if (cfg.weapon === 'flame') {
    // Human Torch blazing fists!
    const fx = atk ? armX + 4 : armX + 1;
    const fy = atk ? armY : armY + 3;
    px(ctx, fx - 1, fy - 1, 4, 4, '#f97316');
    px(ctx, fx, fy, 2, 2, '#fef08a');
  } else if (cfg.weapon === 'daggers') {
    // Loki's twin golden/emerald magic daggers!
    const dx = atk ? armX + 4 : armX + 1;
    px(ctx, dx, armY + (atk ? 0 : 2), atk ? 5 : 3, 2, '#ffcf40');
    dot(ctx, dx + (atk ? 4 : 2), armY + (atk ? 0 : 2), '#32e875');
  }

  // Apply crisp black 1px outline to the chibi character!
  const outlined = addOutline(ctx.canvas);
  ctx.clearRect(0, 0, canvasW, canvasH);
  ctx.drawImage(outlined, 0, 0);

  // 7. Cute Floating Energy Sparkles (drawn outside outline just like Doom's magic dust!)
  if (cfg.sparkle && frame !== 'hurt') {
    const sp = tick === 0 ? 0 : 1;
    dot(ctx, headX - 2, headY + 2 + sp, cfg.sparkle);
    dot(ctx, armX + 4, armY - 2 - sp, cfg.sparkle);
    dot(ctx, bodyX - 2, legY + 2 - sp, cfg.sparkleLight || '#ffffff');
    if (atk) {
      px(ctx, armX + 5, armY, 2, 2, cfg.sparkle);
      dot(ctx, armX + 6, armY - 2, '#ffffff');
    }
  }
  if (cfg.weapon === 'optic' && atk) {
    px(ctx, headX + headW, eyeY, 6, 2, '#ff2a4b');
    px(ctx, headX + headW, eyeY, 6, 1, '#ffd6dc');
  }

  if (frame === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// Cute Chunky Chibi Sentinel (34x34)
function drawChibiSentinel(ctx, frame, tick) {
  const walk = frame === 'walk' ? (tick === 0 ? 1 : -1) : 0;
  const bob = Math.abs(walk);
  const cx = 17;
  const oy = 3 + bob;

  // Stubby chunky robot legs
  px(ctx, cx - 6 - walk, oy + 21, 5, 6 - bob, '#4c2f85');
  px(ctx, cx - 5 - walk, oy + 21, 3, 5 - bob, '#6c4ab6');
  px(ctx, cx - 6 - walk, oy + 24 - bob, 5, 3, '#c43b7f');

  px(ctx, cx + 1 + walk, oy + 21, 5, 6 - bob, '#4c2f85');
  px(ctx, cx + 2 + walk, oy + 21, 3, 5 - bob, '#6c4ab6');
  px(ctx, cx + 1 + walk, oy + 24 - bob, 5, 3, '#c43b7f');

  // Round chunky body with glowing chest core
  roundedRect(ctx, cx - 8, oy + 11, 16, 11, '#4c2f85');
  px(ctx, cx - 7, oy + 12, 14, 9, '#6c4ab6');
  px(ctx, cx - 5, oy + 13, 10, 6, '#c43b7f');
  px(ctx, cx - 2, oy + 14, 4, 4, '#ffe66d');
  px(ctx, cx - 1, oy + 15, 2, 2, '#ffffff');

  // Big cute chibi robot head!
  roundedRect(ctx, cx - 7, oy + 1, 14, 10, '#4c2f85');
  px(ctx, cx - 6, oy + 2, 12, 8, '#6c4ab6');
  px(ctx, cx - 4, oy + 2, 8, 2, '#9171d8');
  // Little antenna ears
  px(ctx, cx - 8, oy, 2, 4, '#c43b7f');
  px(ctx, cx + 6, oy, 2, 4, '#c43b7f');
  // Cute glowing yellow eyes
  px(ctx, cx - 4, oy + 5, 3, 2, '#ffe66d');
  px(ctx, cx + 1, oy + 5, 3, 2, '#ffe66d');
  dot(ctx, cx - 3, oy + 5, '#ffffff');
  dot(ctx, cx + 2, oy + 5, '#ffffff');

  // Arms
  px(ctx, cx - 11, oy + 12, 3, 7, '#5b3e96');
  if (frame === 'attack') {
    px(ctx, cx + 8, oy + 13, 6, 4, '#5b3e96');
    px(ctx, cx + 13, oy + 13, 3, 4, '#ffe66d');
  } else {
    px(ctx, cx + 8, oy + 12, 3, 7, '#5b3e96');
  }

  const outlined = addOutline(ctx.canvas);
  ctx.clearRect(0, 0, 34, 34);
  ctx.drawImage(outlined, 0, 0);

  if (frame === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(0, 0, 34, 34);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// Cute Floating Rift Drone (26x26)
function drawChibiRiftDrone(ctx, frame, tick) {
  const bob = tick === 0 ? 0 : 2;
  const cx = 13;
  const cy = 12 + bob;
  roundedRect(ctx, cx - 6, cy - 5, 12, 10, '#23253a');
  px(ctx, cx - 5, cy - 4, 10, 8, '#3b3f63');
  px(ctx, cx - 3, cy - 4, 6, 2, '#62689c');
  // Big cute glowing single cyclops eye!
  px(ctx, cx - 3, cy - 2, 6, 4, '#0c0e14');
  px(ctx, cx - 2, cy - 1, 4, 2, frame === 'attack' ? '#ff4757' : '#00f5d4');
  dot(ctx, cx - 1, cy - 1, '#ffffff');
  // Little side fins
  px(ctx, cx - 8, cy - 1, 2, 3, '#f72585');
  px(ctx, cx + 6, cy - 1, 2, 3, '#f72585');

  const outlined = addOutline(ctx.canvas);
  ctx.clearRect(0, 0, 26, 26);
  ctx.drawImage(outlined, 0, 0);

  // Cute floating glitch sparkles!
  dot(ctx, cx - 6, cy - 7 + tick, '#00f5d4');
  dot(ctx, cx + 6, cy + 6 - tick, '#f72585');

  if (frame === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(0, 0, 26, 26);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// Cute Chibi Incursion Hound (28x26)
function drawChibiIncursionBeast(ctx, frame, tick) {
  const step = tick === 0 ? 1 : -1;
  const ox = 4;
  const oy = 8;
  // Body
  roundedRect(ctx, ox + 2, oy + 5, 12, 7, '#3c1361');
  px(ctx, ox + 3, oy + 6, 10, 4, '#6a26a8');
  // Big cute pointy-eared head!
  roundedRect(ctx, ox + 11, oy + 1, 9, 8, '#4a1878');
  px(ctx, ox + 12, oy + 2, 7, 6, '#7b2cbf');
  px(ctx, ox + 12, oy - 1, 2, 3, '#9d4edd'); // cute ears
  px(ctx, ox + 17, oy - 1, 2, 3, '#9d4edd');
  // Bright magenta eye + white sparkle!
  px(ctx, ox + 16, oy + 4, 2, 2, '#ff007f');
  dot(ctx, ox + 16, oy + 4, '#ffffff');
  // Little glowing dorsal crystals
  px(ctx, ox + 5, oy + 3, 2, 2, '#00f5d4');
  px(ctx, ox + 8, oy + 3, 2, 2, '#f72585');
  // Stubby paws
  px(ctx, ox + 3 - step, oy + 11, 3, 4, '#240046');
  px(ctx, ox + 11 + step, oy + 11, 3, 4, '#240046');

  const outlined = addOutline(ctx.canvas);
  ctx.clearRect(0, 0, 28, 26);
  ctx.drawImage(outlined, 0, 0);

  dot(ctx, ox + 1, oy + 4 + tick, '#f72585');
  dot(ctx, ox + 19, oy + 9 - tick, '#00f5d4');

  if (frame === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(0, 0, 28, 26);
    ctx.globalCompositeOperation = 'source-over';
  }
}

const CHARACTER_STYLES = {
  // === CUTE CHIBI HEROES ===
  sam: {
    suit: '#edf2f4', suitLight: '#ffffff', suitDark: '#cbd5e1',
    suitTrim: '#1d6ce0', emblem: '#e63946',
    pants: '#1d3557', pantsDark: '#10223a', boots: '#e63946',
    skin: '#8c5633', skinLight: '#ad7148', skinDark: '#633a20',
    hair: '#1f1f24', visor: '#e63946', visorShine: '#ffb3ba',
    wings: true, weapon: 'shield', gloves: '#1d6ce0', sparkle: '#7dd3fc',
  },
  thor: {
    suit: '#334155', suitLight: '#475569', suitDark: '#1e293b',
    suitTrim: '#70e4ff', emblem: '#bae6fd',
    pants: '#1f2937', pantsDark: '#111827', boots: '#6e4526',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#f4ca54', hairLight: '#fff3a1', beard: '#d4a337',
    cape: '#c1121f', capeLight: '#ef4444', capeDark: '#7f0d15',
    weapon: 'stormbreaker', sleeves: '#475569', cuteCheek: true,
    sparkle: '#70e4ff', sparkleLight: '#ffffff',
  },
  steve: {
    suit: '#1d5696', suitLight: '#3b82f6', suitDark: '#133a66',
    suitTrim: '#f1f5f9', emblem: '#ffffff',
    pants: '#163f6e', pantsDark: '#0f2b4d', boots: '#b91c1c',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    helmet: '#1d5696', helmetLight: '#60a5fa', belt: '#78461e', buckle: '#f6d55c',
    gloves: '#b91c1c', weapon: 'mjolnir_shield', cuteCheek: true,
    sparkle: '#70e4ff',
  },
  nomad: {
    suit: '#334155', suitLight: '#475569', suitDark: '#1e293b',
    suitTrim: '#64748b', emblem: '#94a3b8',
    pants: '#1e293b', pantsDark: '#0f172a', boots: '#475569',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#b08952', hairLight: '#d6b47e', beard: '#856235',
    belt: '#5c3a21', gloves: '#1f2937', weapon: 'shield', cuteCheek: true,
  },
  cyclops: {
    suit: '#1d54b0', suitLight: '#3b82f6', suitDark: '#143878',
    suitTrim: '#ffd166', belt: '#ffd166', buckle: '#e63946',
    pants: '#1d54b0', pantsDark: '#143878', boots: '#ffd166',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    helmet: '#1d54b0', helmetLight: '#60a5fa', cowlChin: true,
    visor: '#ff2a4b', visorShine: '#ffb3c1', gloves: '#ffd166',
    weapon: 'optic', sparkle: '#ff4757',
  },
  thing: {
    big: true, fullMask: true, rockCracks: true,
    suit: '#e87d2c', suitLight: '#ffad5c', suitDark: '#b85716',
    pants: '#1d6ce0', pantsDark: '#124696', belt: '#ffffff', buckle: '#1d6ce0',
    boots: '#1d6ce0', skin: '#e87d2c', sleeves: '#d96b1f', gloves: '#ffad5c',
    eyes: '#38bdf8',
  },
  shuri: {
    fullMask: true,
    suit: '#222430', suitLight: '#3b3e52', suitDark: '#12131a',
    suitTrim: '#ffcf40', emblem: '#c77dff',
    pants: '#1a1c26', pantsDark: '#0e1017', boots: '#ffcf40',
    skin: '#222430', helmet: '#222430', helmetLight: '#494d66', horns: '#ffcf40',
    visor: '#c77dff', visorShine: '#f3d9ff', gloves: '#ffcf40',
    sparkle: '#c77dff', sparkleLight: '#f3d9ff',
  },
  sentry: {
    suit: '#f4c430', suitLight: '#ffea75', suitDark: '#c99312',
    suitTrim: '#1d4ed8', emblem: '#1d4ed8', belt: '#1d4ed8', buckle: '#ffea75',
    pants: '#f4c430', pantsDark: '#c99312', boots: '#1d4ed8',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#ffe66d', hairLight: '#fffbe0', cuteCheek: true,
    cape: '#1d4ed8', capeLight: '#60a5fa', capeDark: '#102a73',
    gloves: '#1d4ed8', sparkle: '#ffea75', sparkleLight: '#ffffff',
  },
  magneto: {
    suit: '#a81c24', suitLight: '#dc2626', suitDark: '#701016',
    suitTrim: '#7e22ce', belt: '#7e22ce', buckle: '#d8b4fe',
    pants: '#88151b', pantsDark: '#5c0c11', boots: '#7e22ce',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    helmet: '#a81c24', helmetLight: '#ef4444', horns: '#7e22ce', cowlChin: true,
    cape: '#7e22ce', capeLight: '#a855f7', capeDark: '#4c117d',
    gloves: '#7e22ce', sparkle: '#d8b4fe',
  },
  spiderman: {
    fullMask: true, spiderEyes: true,
    suit: '#dc2626', suitLight: '#f87171', suitDark: '#991b1b',
    suitTrim: '#1d4ed8', emblem: '#111827',
    pants: '#1d4ed8', pantsDark: '#1e3a8a', boots: '#dc2626',
    skin: '#dc2626', gloves: '#dc2626',
  },
  wolverine: {
    suit: '#f5be18', suitLight: '#fde047', suitDark: '#ca8a04',
    suitTrim: '#1d4e89', belt: '#dc2626', buckle: '#facc15',
    pants: '#f5be18', pantsDark: '#ca8a04', boots: '#1d4e89',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    helmet: '#f5be18', helmetLight: '#fef08a', horns: '#18181b',
    visor: '#ffffff', visorShine: '#ffffff', sleeves: '#f6c8a6',
    gloves: '#1d4e89', weapon: 'claws',
  },
  // === 8 BRAND-NEW CUTE CHIBI HEROES ===
  reed: {
    suit: '#228be6', suitLight: '#74c0fc', suitDark: '#1864ab',
    suitTrim: '#ffffff', emblem: '#ffffff', belt: '#ffffff', buckle: '#1864ab',
    pants: '#1c7ed6', pantsDark: '#1864ab', boots: '#ffffff',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#5c3a21', hairLight: '#cbd5e1', cuteCheek: true,
    gloves: '#ffffff', sparkle: '#74c0fc',
  },
  sue: {
    suit: '#228be6', suitLight: '#74c0fc', suitDark: '#1864ab',
    suitTrim: '#ffffff', emblem: '#ffffff', belt: '#ffffff', buckle: '#38bdf8',
    pants: '#1c7ed6', pantsDark: '#1864ab', boots: '#ffffff',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#f7d154', hairLight: '#fff3b0', cuteCheek: true,
    gloves: '#ffffff', sparkle: '#7dd3fc', sparkleLight: '#ffffff',
  },
  torch: {
    fullMask: true,
    suit: '#f97316', suitLight: '#fde047', suitDark: '#c2410c',
    suitTrim: '#fef08a', emblem: '#ffffff', belt: '#ea580c',
    pants: '#ea580c', pantsDark: '#9a3412', boots: '#fde047',
    skin: '#fb923c', hair: '#fef08a', hairLight: '#ffffff',
    eyes: '#ffffff', gloves: '#fde047', weapon: 'flame',
    sparkle: '#fde047', sparkleLight: '#f97316',
  },
  antman: {
    fullMask: true,
    suit: '#c92a2a', suitLight: '#fa5252', suitDark: '#861919',
    suitTrim: '#343a40', emblem: '#dee2e6', belt: '#495057', buckle: '#ff4757',
    pants: '#2b2d42', pantsDark: '#161824', boots: '#c92a2a',
    skin: '#adb5bd', helmet: '#adb5bd', helmetLight: '#f1f3f5', horns: '#dee2e6',
    visor: '#ff4757', visorShine: '#ffc9c9', gloves: '#c92a2a',
    sparkle: '#ff6b6b',
  },
  strange: {
    suit: '#1d4e89', suitLight: '#3b82f6', suitDark: '#122f54',
    suitTrim: '#f6d55c', emblem: '#32e875', belt: '#78461e', buckle: '#f6d55c',
    pants: '#16375f', pantsDark: '#0f2540', boots: '#4a3525',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#262626', hairLight: '#cbd5e1', beard: '#262626', cuteCheek: true,
    cape: '#c92a2a', capeLight: '#ff4d4d', capeDark: '#7f1d1d',
    gloves: '#f6c8a6', weapon: 'eldritch', sparkle: '#fb923c', sparkleLight: '#fde047',
  },
  loki: {
    suit: '#1b6b3a', suitLight: '#32a852', suitDark: '#0f3d21',
    suitTrim: '#ffcf40', emblem: '#ffcf40', belt: '#78461e', buckle: '#ffcf40',
    pants: '#124024', pantsDark: '#0a2615', boots: '#4a3525',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#18181b', helmet: '#1b6b3a', helmetLight: '#ffcf40', horns: '#ffcf40',
    cape: '#166534', capeLight: '#22c55e', capeDark: '#0a2e17',
    gloves: '#18181b', weapon: 'daggers', sparkle: '#32e875', sparkleLight: '#ffcf40',
  },
  deadpool: {
    fullMask: true, spiderEyes: true,
    suit: '#c92a2a', suitLight: '#ef4444', suitDark: '#7f1d1d',
    suitTrim: '#18181b', emblem: '#ef4444', belt: '#6e4526', buckle: '#c92a2a',
    pants: '#18181b', pantsDark: '#09090b', boots: '#c92a2a',
    skin: '#c92a2a', gloves: '#18181b', weapon: 'katana',
  },
  gambit: {
    suit: '#e83e8c', suitLight: '#ff70b8', suitDark: '#9c1b58',
    suitTrim: '#2b2d42', belt: '#2b2d42', buckle: '#f72585',
    pants: '#2b2d42', pantsDark: '#161824', boots: '#3d2b1f',
    skin: '#f6c8a6', skinLight: '#ffe1c9', skinDark: '#d69d76',
    hair: '#6b3e26', hairLight: '#a66b46', helmet: '#2b2d42', cowlChin: true,
    eyes: '#ff2a4b', cape: '#8d5b3a', capeLight: '#b87f58', capeDark: '#593722',
    gloves: '#2b2d42', weapon: 'staff', sparkle: '#f72585', sparkleLight: '#ffb3d9',
  },

  // === CUTE CHIBI ENEMIES & MINI-BOSSES ===
  doombot: {
    fullMask: true,
    suit: '#9aa5b1', suitLight: '#d9e2ec', suitDark: '#52606d',
    suitTrim: '#235c26', belt: '#4a3525', buckle: '#f6d55c',
    pants: '#616e7c', pantsDark: '#3e4c59', boots: '#3e4c59',
    skin: '#9aa5b1', hood: '#235c26', hoodLight: '#3d8a39', hoodDark: '#123618',
    cape: '#235c26', capeLight: '#3d8a39', capeDark: '#123618',
    visor: '#ff4757', visorShine: '#ffb3ba', gloves: '#cbd5e1',
  },
  latguard: {
    fullMask: true,
    suit: '#1d4d2c', suitLight: '#2e7d43', suitDark: '#112e1a',
    suitTrim: '#f6d55c', belt: '#f6d55c', pants: '#173822', pantsDark: '#0d2114',
    boots: '#334155', skin: '#94a3b8', helmet: '#334155', helmetLight: '#64748b',
    visor: '#32e875', visorShine: '#d8ffe5',
    cape: '#1b5e20', capeLight: '#2e7d32', capeDark: '#0f3813',
    weapon: 'halberd',
  },
  boss_doombot_prime: {
    big: true, fullMask: true,
    suit: '#9aa5b1', suitLight: '#e2e8f0', suitDark: '#52606d',
    suitTrim: '#22c55e', emblem: '#ff4757', belt: '#145a32', buckle: '#ffcf40',
    pants: '#52606d', pantsDark: '#334155', boots: '#1e293b',
    skin: '#cbd5e1', hood: '#166534', hoodLight: '#22c55e', hoodDark: '#0c3b1e',
    visor: '#ff2a4b', visorShine: '#ffc2cc',
    cape: '#166534', capeLight: '#22c55e', capeDark: '#0c3b1e',
    sparkle: '#52ff70',
  },
  boss_stark_variant: {
    big: true, fullMask: true,
    suit: '#cbd5e1', suitLight: '#f8fafc', suitDark: '#64748b',
    suitTrim: '#38bdf8', emblem: '#7dd3fc', belt: '#475569', buckle: '#38bdf8',
    pants: '#94a3b8', pantsDark: '#475569', boots: '#38bdf8',
    skin: '#e2e8f0', helmet: '#e2e8f0', helmetLight: '#ffffff',
    visor: '#38bdf8', visorShine: '#e0f2fe', gloves: '#38bdf8',
    sparkle: '#38bdf8', sparkleLight: '#ffffff',
  },
};

export function getSprite(id, frame = 'idle', animTick = 0) {
  const tick = animTick % 2;
  const key = `${id}_${frame}_${tick}`;
  if (spriteCache.has(key)) return spriteCache.get(key);

  if (id === 'boss_doom' || id === 'boss_doom_god') {
    const { c, ctx } = makeCanvas(38, 38);
    drawChibiDoom(ctx, frame, tick, id === 'boss_doom_god');
    spriteCache.set(key, c);
    return c;
  }

  if (id === 'sentinel') {
    const { c, ctx } = makeCanvas(34, 34);
    drawChibiSentinel(ctx, frame, tick);
    spriteCache.set(key, c);
    return c;
  }

  if (id === 'riftdrone') {
    const { c, ctx } = makeCanvas(26, 26);
    drawChibiRiftDrone(ctx, frame, tick);
    spriteCache.set(key, c);
    return c;
  }

  if (id === 'incursionbeast') {
    const { c, ctx } = makeCanvas(28, 26);
    drawChibiIncursionBeast(ctx, frame, tick);
    spriteCache.set(key, c);
    return c;
  }

  const cfg = CHARACTER_STYLES[id] || CHARACTER_STYLES.sam;
  const w = cfg.big ? 34 : 28;
  const h = cfg.big ? 34 : 28;
  const { c, ctx } = makeCanvas(w, h);
  drawChibiHumanoid(ctx, cfg, frame, tick, w, h);
  spriteCache.set(key, c);
  return c;
}

// =========================================================================
// CUTE 16x16 CHIBI PORTRAITS (Rounded heads, sparkling eyes, soft shading!)
// =========================================================================
const NPC_PORTRAITS = {
  xavier: { bg: '#1c2d4a', skin: '#f6c8a6', skinLight: '#ffe1c9', suit: '#475569', trim: '#ffd166', cuteCheek: true },
  peggy: { bg: '#4f2434', skin: '#f6c8a6', skinLight: '#ffe1c9', hair: '#6b3a1e', suit: '#991b1b', trim: '#f4d35e', cuteCheek: true },
  vision: { bg: '#2b1642', skin: '#c83e4d', skinLight: '#e86876', hair: '#38bdf8', suit: '#157a64', visor: '#ffcf40', trim: '#ffcf40' },
  boss_doom: {
    bg: '#102e19', skin: '#b0bec5', skinLight: '#e2e8f0', suit: '#235c26', trim: '#f6d55c',
    hood: '#235c26', hoodLight: '#49a342', hoodDark: '#123618', eyes: '#3ef075',
  },
  boss_doom_god: {
    bg: '#2b2616', skin: '#e2e8f0', skinLight: '#ffffff', suit: '#f8fafc', trim: '#ffcf40',
    hood: '#e2e8f0', hoodLight: '#ffffff', hoodDark: '#94a3b8', eyes: '#3ef075',
  },
};

export function getPortrait(id) {
  const key = `portrait_${id}`;
  if (spriteCache.has(key)) return spriteCache.get(key);

  const { c, ctx } = makeCanvas(16, 16);
  const npc = NPC_PORTRAITS[id];
  const style = npc ? null : CHARACTER_STYLES[id];

  const bg = npc ? npc.bg : '#152233';
  px(ctx, 0, 0, 16, 16, bg);
  px(ctx, 1, 1, 14, 14, npc ? npc.bg : '#1c2d42');

  const face = style ? (style.fullMask ? style.suit : style.skin) : (npc ? npc.skin : '#f6c8a6');
  const faceLight = style ? (style.fullMask ? (style.suitLight || face) : (style.skinLight || face)) : (npc?.skinLight || face);
  const suit = style ? style.suit : (npc ? npc.suit : '#334155');
  const trim = style ? (style.suitTrim || style.emblem || '#fff') : (npc ? npc.trim : '#fff');

  // Little rounded chibi shoulders
  px(ctx, 3, 12, 10, 4, '#0c0e14');
  px(ctx, 4, 12, 8, 4, suit);
  px(ctx, 6, 13, 4, 3, trim);

  // Cute rounded chibi head outline + face
  roundedRect(ctx, 3, 2, 10, 10, '#0c0e14');
  roundedRect(ctx, 4, 3, 8, 8, face);
  px(ctx, 5, 3, 6, 2, faceLight);

  const hood = style?.hood || npc?.hood;
  const hoodLight = style?.hoodLight || npc?.hoodLight;
  const helmet = style?.helmet;
  const hair = style?.hair || npc?.hair;
  const horns = style?.horns || npc?.horns;

  if (hood) {
    roundedRect(ctx, 3, 2, 10, 10, '#0c0e14');
    px(ctx, 4, 2, 8, 2, hood);
    px(ctx, 5, 2, 6, 1, hoodLight || hood);
    px(ctx, 3, 3, 2, 8, hood);
    px(ctx, 11, 3, 2, 8, hood);
    px(ctx, 5, 4, 6, 7, '#0c0e14');
    px(ctx, 5, 4, 6, 6, face);
    px(ctx, 6, 4, 4, 2, faceLight);
  } else if (helmet) {
    px(ctx, 4, 2, 8, 3, helmet);
    px(ctx, 5, 2, 6, 1, style.helmetLight || helmet);
    px(ctx, 4, 4, 1, 5, helmet);
    px(ctx, 11, 4, 1, 5, helmet);
  } else if (hair) {
    px(ctx, 4, 2, 8, 2, hair);
    px(ctx, 5, 2, 4, 1, style?.hairLight || hair);
  }

  if (horns) {
    px(ctx, 3, 1, 2, 2, horns);
    px(ctx, 11, 1, 2, 2, horns);
  }
  if (style?.beard) {
    px(ctx, 5, 9, 6, 2, style.beard);
  }

  // Cute expressive eyes!
  if (style?.spiderEyes) {
    px(ctx, 5, 6, 2, 2, '#ffffff');
    px(ctx, 9, 6, 2, 2, '#ffffff');
  } else if (style?.visor || npc?.visor) {
    px(ctx, 5, 6, 6, 2, style?.visor || npc.visor);
    px(ctx, 6, 6, 2, 1, '#ffffff');
  } else {
    const eyeCol = style?.eyes || npc?.eyes || '#141824';
    px(ctx, 5, 6, 2, 2, eyeCol);
    px(ctx, 9, 6, 2, 2, eyeCol);
    dot(ctx, 5, 6, '#ffffff');
    dot(ctx, 9, 6, '#ffffff');
    if (style?.cuteCheek || npc?.cuteCheek) {
      dot(ctx, 4, 8, '#f4a29e');
      dot(ctx, 11, 8, '#f4a29e');
    }
  }

  // Crisp outer frame
  ctx.strokeStyle = '#0c0e14';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 15, 15);

  spriteCache.set(key, c);
  return c;
}

export function drawPickupSprite(ctx, kind, x, y, tick) {
  const bob = Math.round(Math.sin(tick * 0.12) * 2);
  const py = Math.round(y) + bob;
  const px0 = Math.round(x);
  if (kind === 'shawarma') {
    // Cute shaded Shawarma Wrap!
    roundedRect(ctx, px0 - 6, py - 4, 12, 8, '#0c0e14');
    px(ctx, px0 - 5, py - 3, 10, 6, '#f4d35e');
    px(ctx, px0 - 4, py - 2, 8, 2, '#fff3b0');
    px(ctx, px0 - 3, py - 1, 4, 2, '#b5651d');
    px(ctx, px0 + 1, py - 1, 3, 2, '#40c057');
    px(ctx, px0 - 5, py + 1, 10, 2, '#f1f5f9');
  } else if (kind === 'energy') {
    // Cute glowing Cosmic Orb with sparkle!
    roundedRect(ctx, px0 - 5, py - 5, 10, 10, '#0c0e14');
    roundedRect(ctx, px0 - 4, py - 4, 8, 8, '#0284c7');
    px(ctx, px0 - 3, py - 3, 6, 6, '#38bdf8');
    px(ctx, px0 - 2, py - 2, 3, 3, '#e0f2fe');
    dot(ctx, px0 - 2, py - 2, '#ffffff');
  }
}
