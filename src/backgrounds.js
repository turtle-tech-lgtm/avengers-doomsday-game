// Rich 16-bit pixel-art multi-layer stage backgrounds (384x216 virtual resolution)
// Floor playable depth is y = 118..204

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawStarfield(ctx, tick, seed = 1, tint = '#ffffff') {
  for (let i = 0; i < 36; i++) {
    const sx = (i * 53 + seed * 19) % 384;
    const sy = (i * 29 + seed * 11) % 88;
    const twinkle = ((tick >> 4) + i) % 5 === 0 ? 0.4 : 0.9;
    ctx.globalAlpha = twinkle;
    rect(ctx, sx, sy, 1, 1, tint);
  }
  ctx.globalAlpha = 1;
}

function drawMultiversalTear(ctx, cx, cy, tick, colorA = '#00f5d4', colorB = '#f72585') {
  const pulse = Math.round(Math.sin(tick * 0.08) * 2);
  // Jagged sky rift
  for (let i = -32; i <= 32; i += 4) {
    const jitter = ((i * 7 + (tick >> 2)) % 5) - 2;
    const thickness = Math.max(2, 10 - Math.floor(Math.abs(i) / 4)) + pulse;
    rect(ctx, cx + i, cy + jitter - thickness / 2 - 2, 5, thickness + 4, colorB);
    rect(ctx, cx + i, cy + jitter - thickness / 2, 5, thickness, colorA);
    rect(ctx, cx + i, cy + jitter - 1, 4, 2, '#ffffff');
  }
}

export function drawStageBackground(ctx, theme, tick, cameraX = 0) {
  const W = 384;
  const H = 216;
  const horizon = 114;

  if (theme === 'xavier_school') {
    // Twilight sky over abandoned Xavier's School + Multiversal Rift
    rect(ctx, 0, 0, W, 42, '#141129');
    rect(ctx, 0, 42, W, 38, '#231b42');
    rect(ctx, 0, 80, W, 36, '#3b2852');
    drawStarfield(ctx, tick, 3, '#c8b6ff');
    drawMultiversalTear(ctx, 255, 38, tick, '#5eead4', '#f43f5e');

    // Distant looming Sentinel silhouette
    rect(ctx, 312, 58, 22, 56, '#1b1433');
    rect(ctx, 317, 64, 12, 3, '#ffe66d'); // glowing eyes
    rect(ctx, 320, 76, 6, 5, '#c43b7f');

    // Weathered Xavier Mansion silhouette
    const mx = 42 - Math.round(cameraX * 0.12);
    rect(ctx, mx, 64, 148, 50, '#2a223b');
    rect(ctx, mx + 44, 48, 60, 18, '#241d34');
    rect(ctx, mx + 64, 38, 20, 12, '#322947'); // roof spire
    // Broken windows with soft amber glow
    for (let i = 0; i < 6; i++) {
      const wx = mx + 12 + i * 22;
      rect(ctx, wx, 74, 10, 14, i === 2 ? '#ffd166' : '#151021');
      rect(ctx, wx + 2, 76, 6, 10, i === 2 ? '#fff3b0' : '#1e1830');
    }
    // Iron gate & cracked courtyard ground
    rect(ctx, 0, horizon, W, H - horizon, '#262936');
    rect(ctx, 0, horizon, W, 4, '#3d4257');
    for (let x = -((cameraX >> 1) % 32); x < W; x += 32) {
      rect(ctx, x, horizon + 12, 28, 2, '#1d202b');
      rect(ctx, x + 10, horizon + 42, 22, 2, '#1d202b');
      rect(ctx, x + 4, horizon + 72, 26, 2, '#1d202b');
    }
    // Fallen autumn leaves / debris pixels
    for (let i = 0; i < 12; i++) {
      rect(ctx, (i * 37 + 15) % W, horizon + 18 + (i * 13) % 72, 3, 2, i % 2 ? '#8d5524' : '#4a4e69');
    }
  } else if (theme === 'wakanda_baxter') {
    // Left half: Golden Wakanda skyline | Right half: Retro-futuristic Earth-828 Baxter Building!
    // Left sky (Wakanda sunset gold)
    rect(ctx, 0, 0, 192, 56, '#2d1e3e');
    rect(ctx, 0, 56, 192, 58, '#8a3b42');
    // Right sky (Earth-828 retro-future cyan)
    rect(ctx, 192, 0, 192, 56, '#0b3c5d');
    rect(ctx, 192, 56, 192, 58, '#1d78a3');

    // Wakanda towers
    rect(ctx, 16, 44, 24, 70, '#3a243b');
    rect(ctx, 20, 48, 16, 4, '#ffcf40');
    rect(ctx, 56, 30, 32, 84, '#472a45');
    rect(ctx, 64, 38, 16, 6, '#ffcf40');
    rect(ctx, 68, 52, 8, 42, '#c77dff'); // vibranium light strip
    rect(ctx, 108, 58, 36, 56, '#361f38');

    // Earth-828 Baxter Building & Monorail
    rect(ctx, 242, 24, 42, 90, '#d8eef8');
    rect(ctx, 246, 28, 34, 86, '#9ad1eb');
    // Giant blue '4' emblem on Baxter Building
    rect(ctx, 255, 38, 16, 16, '#1d6ce0');
    rect(ctx, 258, 40, 3, 8, '#ffffff');
    rect(ctx, 258, 46, 10, 3, '#ffffff');
    rect(ctx, 265, 40, 3, 12, '#ffffff');
    rect(ctx, 304, 48, 34, 66, '#5ea8cc');
    rect(ctx, 346, 62, 26, 52, '#3b82a8');

    // Vertical Multiversal Stitch down the center!
    for (let y = 0; y < H; y += 6) {
      const shift = ((y + (tick >> 1)) % 7) - 3;
      rect(ctx, 190 + shift, y, 4, 6, '#00f5d4');
      rect(ctx, 191 + shift, y, 2, 6, '#ffffff');
    }

    // Plaza Floor (half gold Wakandan tiles, half Earth-828 sleek blue tiles)
    rect(ctx, 0, horizon, 192, H - horizon, '#3b2b3d');
    rect(ctx, 0, horizon, 192, 4, '#ffcf40');
    rect(ctx, 192, horizon, 192, H - horizon, '#243c52');
    rect(ctx, 192, horizon, 192, 4, '#7dd3fc');
    for (let x = 0; x < W; x += 28) {
      rect(ctx, x, horizon + 20, 24, 2, x < 192 ? '#523c54' : '#355878');
      rect(ctx, x + 8, horizon + 55, 22, 2, x < 192 ? '#523c54' : '#355878');
    }
  } else if (theme === 'nyc_incursion') {
    // ICONIC TRAILER SHOT: Two massive colliding planets looming over New York City!
    rect(ctx, 0, 0, W, 58, '#0c0918');
    rect(ctx, 0, 58, W, 56, '#26142e');
    drawStarfield(ctx, tick, 9, '#ffd6e0');

    // Planet A (Earth-616 blue/green looming left)
    const drawPlanet = (cx, cy, r, col1, col2, glow) => {
      for (let dy = -r; dy <= r; dy += 2) {
        const span = Math.floor(Math.sqrt(r * r - dy * dy));
        rect(ctx, cx - span, cy + dy, span * 2, 2, col1);
        if ((dy + 40) % 10 < 4) {
          rect(ctx, cx - span + 6, cy + dy, Math.max(4, span), 2, col2);
        }
      }
      // Atmospheric rim
      rect(ctx, cx - r + 8, cy + r - 3, (r - 8) * 2, 3, glow);
    };
    const drift = Math.round(Math.sin(tick * 0.03) * 2);
    drawPlanet(122 + drift, 26, 48, '#1d5c96', '#2e8b57', '#70e4ff');
    drawPlanet(264 - drift, 24, 48, '#7a2858', '#d97706', '#ff8c42');

    // Blazing collision flare right between the two planets!
    const flare = 6 + (tick % 6 < 3 ? 2 : 0);
    rect(ctx, 193 - flare, 10, flare * 2, 54, '#ff6b35');
    rect(ctx, 193 - flare / 2, 16, flare, 42, '#fff3b0');

    // NYC Skyline silhouettes (Avengers Tower, Empire State, bridges)
    const bldgs = [
      [8, 66, 22], [34, 52, 26], [66, 74, 20], [92, 46, 28],
      [130, 62, 24], [164, 56, 22], [198, 42, 26], [234, 66, 28],
      [272, 52, 24], [306, 64, 26], [340, 48, 30],
    ];
    for (const [bx, by, bw] of bldgs) {
      rect(ctx, bx, by, bw, horizon - by, '#151824');
      for (let wy = by + 6; wy < horizon - 6; wy += 8) {
        for (let wx = bx + 4; wx < bx + bw - 5; wx += 6) {
          if ((wx + wy) % 3 !== 0) rect(ctx, wx, wy, 2, 3, '#ffd166');
        }
      }
    }

    // Cracked NYC Avenue
    rect(ctx, 0, horizon, W, H - horizon, '#222631');
    rect(ctx, 0, horizon, W, 6, '#394052'); // sidewalk
    for (let x = 10; x < W; x += 42) {
      rect(ctx, x, horizon + 42, 22, 3, '#f4c430'); // dashed yellow street line
    }
  } else if (theme === 'earth828_porch') {
    // Normal Mode Stage 2: Steve & Peggy's sunlit porch on Earth-828 — interrupted by Doom's rifts!
    rect(ctx, 0, 0, W, 56, '#3b82b6');
    rect(ctx, 0, 56, W, 58, '#87c5e8');
    // Warm sun + sudden emerald Doom sky rift!
    rect(ctx, 48, 22, 20, 20, '#fff3b0');
    drawMultiversalTear(ctx, 296, 36, tick, '#32e875', '#0f5132');

    // Classic clapboard house & porch on left
    rect(ctx, 18, 44, 150, 70, '#e9ecef');
    rect(ctx, 12, 38, 162, 10, '#6c3428'); // roof
    rect(ctx, 36, 62, 22, 24, '#2b4560'); // window
    rect(ctx, 118, 62, 22, 24, '#2b4560');
    rect(ctx, 76, 68, 24, 46, '#7f5539'); // front door
    // Maple trees in autumn gold
    rect(ctx, 210, 56, 36, 30, '#e07a2c');
    rect(ctx, 224, 86, 8, 28, '#5c3a21');
    rect(ctx, 314, 52, 42, 34, '#d97706');
    rect(ctx, 330, 86, 10, 28, '#5c3a21');

    // Lawn & porch walkway
    rect(ctx, 0, horizon, W, H - horizon, '#3a6b35');
    rect(ctx, 0, horizon, W, 6, '#558b4e');
    rect(ctx, 0, horizon + 24, W, 52, '#a39382'); // garden path
    rect(ctx, 0, horizon + 24, W, 3, '#c7b8a8');
  } else if (theme === 'latverion_throne') {
    // Doctor Doom's Runic Throne Room (Trailer Finale!)
    rect(ctx, 0, 0, W, horizon, '#091410');
    // Stone pillars
    for (let x = 22; x < W; x += 82) {
      rect(ctx, x, 10, 20, horizon - 10, '#1a2824');
      rect(ctx, x + 3, 14, 14, horizon - 14, '#243832');
      // Latveria emerald banner
      rect(ctx, x + 5, 22, 10, 42, '#135e32');
      rect(ctx, x + 8, 28, 4, 24, '#ffcf40');
    }
    // Floating glowing green mystic runes!
    for (let i = 0; i < 8; i++) {
      const rx = 38 + i * 44;
      const ry = 28 + Math.round(Math.sin(tick * 0.06 + i) * 5);
      rect(ctx, rx, ry, 8, 8, '#103a24');
      rect(ctx, rx + 2, ry + 1, 4, 6, '#32e875');
      rect(ctx, rx + 1, ry + 3, 6, 2, '#d8ffe5');
    }
    // Iron Throne centerpiece
    rect(ctx, 166, 46, 52, 68, '#1f292e');
    rect(ctx, 174, 34, 36, 16, '#2e3c42');
    rect(ctx, 178, 56, 28, 50, '#0f5132');

    // Polished obsidian marble floor with emerald rune circle
    rect(ctx, 0, horizon, W, H - horizon, '#151e1c');
    rect(ctx, 0, horizon, W, 4, '#32e875');
    for (let x = 0; x < W; x += 32) {
      rect(ctx, x, horizon + 4, 2, H - horizon, '#1f2e2a');
    }
    // Glowing rune ring in center of arena
    rect(ctx, 136, 152, 112, 24, '#0f3320');
    rect(ctx, 142, 156, 100, 16, '#151e1c');
  } else if (theme === 'castle_doom') {
    // Normal Mode Stage 4 & 5: Castle Doom & The Glowing World Heart!
    rect(ctx, 0, 0, W, horizon, '#0a0f14');
    // Volcanic Latverian windows
    rect(ctx, 26, 20, 48, 70, '#3d131a');
    rect(ctx, 310, 20, 48, 70, '#3d131a');
    // Suspended glowing WORLD HEART!
    const pulse = Math.round(Math.sin(tick * 0.1) * 3);
    rect(ctx, 190, 0, 4, 36, '#64748b'); // mystic chain
    rect(ctx, 172 - pulse, 30 - pulse, 40 + pulse * 2, 40 + pulse * 2, '#166534');
    rect(ctx, 178 - pulse / 2, 36 - pulse / 2, 28 + pulse, 28 + pulse, '#32e875');
    rect(ctx, 184, 42, 16, 16, '#fff3b0');
    rect(ctx, 188, 46, 8, 8, '#ffffff');
    // Energy beams shooting down from World Heart
    rect(ctx, 190, 72, 4, 42, '#32e875');

    // Obsidian Fortress Floor with glowing cracks
    rect(ctx, 0, horizon, W, H - horizon, '#181920');
    rect(ctx, 0, horizon, W, 5, '#475569');
    for (let i = 0; i < 6; i++) {
      const cx = 36 + i * 62;
      rect(ctx, cx, horizon + 18 + (i % 2) * 28, 28, 2, '#32e875');
    }
  } else if (theme === 'battleworld') {
    // Normal Mode Stage 6: Patchwork BATTLEWORLD!
    rect(ctx, 0, 0, W, 52, '#0d091a');
    rect(ctx, 0, 52, W, 62, '#17362b');
    drawStarfield(ctx, tick, 21, '#98ffbe');

    // Giant Emerald & Gold Eclipse Sun
    rect(ctx, 168, 12, 48, 48, '#32e875');
    rect(ctx, 174, 18, 36, 36, '#090d12');
    rect(ctx, 172, 16, 40, 2, '#ffcf40');

    // Patchwork skyline: Left = ruined Xavier Mansion, Center = Doom Citadel, Right = NYC Tower
    rect(ctx, 12, 66, 74, 48, '#2b2042');
    rect(ctx, 26, 76, 10, 12, '#ffcf40');
    rect(ctx, 152, 38, 80, 76, '#1a2f26');
    rect(ctx, 176, 22, 32, 20, '#2a4a3c');
    rect(ctx, 188, 48, 8, 52, '#32e875');
    rect(ctx, 294, 54, 72, 60, '#1e2c42');
    rect(ctx, 312, 64, 12, 10, '#38bdf8');

    // Stitched patchwork ground (cracked reality seams!)
    rect(ctx, 0, horizon, 128, H - horizon, '#2b243b');
    rect(ctx, 128, horizon, 128, H - horizon, '#182b24');
    rect(ctx, 256, horizon, 128, H - horizon, '#1f2b3d');
    rect(ctx, 0, horizon, W, 4, '#ffcf40');
    // Glowing golden reality stitches
    rect(ctx, 127, horizon, 3, H - horizon, '#32e875');
    rect(ctx, 255, horizon, 3, H - horizon, '#38bdf8');
  }
}
