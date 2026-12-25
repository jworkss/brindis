/* ==========================================================================
   Generador local de Códigos QR en SVG (ISO/IEC 18004, Modo Byte, Nivel L)
   100% local (sin enviar enlaces ni datos de pago a servidores externos)
   Soporta Versiones 1 a 10 (hasta 271 bytes, ideal para URLs de Stripe y EMVCo)
   ========================================================================== */
(() => {
  'use strict';

  // Tabla de capacidades para Nivel ECC L (Versiones 1..10): [totalDataCodewords, ecCodewordsPerBlock, numBlocks1, dataCwBlock1, numBlocks2, dataCwBlock2]
  const VERSION_SPECS_L = [
    null,
    [19, 7, 1, 19, 0, 0],
    [34, 10, 1, 34, 0, 0],
    [55, 15, 1, 55, 0, 0],
    [80, 20, 1, 80, 0, 0],
    [108, 26, 1, 108, 0, 0],
    [136, 18, 2, 68, 0, 0],
    [156, 20, 2, 78, 0, 0],
    [194, 24, 2, 97, 0, 0],
    [232, 30, 2, 116, 0, 0],
    [274, 18, 2, 68, 2, 69]
  ];

  const ALIGNMENT_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50]
  ];

  // Tablas GF(256) con polinomio primitivo 0x11d
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const root = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, degree) {
    const gen = rsGeneratorPoly(degree);
    const rem = new Uint8Array(degree);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[degree - 1] = 0;
      for (let j = 0; j < degree; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return Array.from(rem);
  }

  function encodeDataBytes(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const maxCap = VERSION_SPECS_L[v][0];
      const headerBits = 4 + (v < 10 ? 8 : 16);
      if (Math.ceil((headerBits + bytes.length * 8) / 8) <= maxCap) {
        version = v;
        break;
      }
    }
    if (!version) throw new Error('Texto demasiado largo para QR local');

    const spec = VERSION_SPECS_L[version];
    const totalDataCw = spec[0];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Modo Byte = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, version < 10 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = totalDataCw * 8;
    const terminator = Math.min(4, maxBits - bits.length);
    pushBits(0, terminator);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }

    let padToggle = 0;
    while (codewords.length < totalDataCw) {
      codewords.push(padToggle % 2 === 0 ? 0xec : 0x11);
      padToggle++;
    }

    // Dividir en bloques e intercalar con Reed-Solomon
    const [, ecLen, nb1, dc1, nb2, dc2] = spec;
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < nb1; i++) {
      const blk = codewords.slice(offset, offset + dc1);
      offset += dc1;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecLen));
    }
    for (let i = 0; i < nb2; i++) {
      const blk = codewords.slice(offset, offset + dc2);
      offset += dc2;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecLen));
    }

    const finalBytes = [];
    const maxDataBlk = Math.max(dc1, dc2);
    for (let i = 0; i < maxDataBlk; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalBytes.push(blk[i]);
      }
    }
    for (let i = 0; i < ecLen; i++) {
      for (const blk of ecBlocks) finalBytes.push(blk[i]);
    }

    return { version, finalBytes };
  }

  function buildMatrix(version, finalBytes) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

    const setFunc = (x, y, dark) => {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = Boolean(dark);
      isFunc[y][x] = true;
    };

    const drawFinder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    };

    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    for (let i = 0; i < size; i++) {
      if (!isFunc[6][i]) setFunc(i, 6, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(6, i, i % 2 === 0);
    }

    const align = ALIGNMENT_POS[version];
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        if (
          (i === 0 && j === 0) ||
          (i === 0 && j === align.length - 1) ||
          (i === align.length - 1 && j === 0)
        ) {
          continue;
        }
        const cx = align[i];
        const cy = align[j];
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            setFunc(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
    }

    // Reservar bits de formato + módulo oscuro
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        if (!isFunc[8][i]) setFunc(i, 8, false);
        if (!isFunc[i][8]) setFunc(8, i, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(size - 1 - i, 8, false);
      if (i < 7) setFunc(8, size - 1 - i, false);
    }
    setFunc(8, size - 8, true);

    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const vBits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = ((vBits >>> i) & 1) !== 0;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Colocar bits de datos en zigzag
    let bitIdx = 0;
    const totalBits = finalBytes.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunc[y][x] && bitIdx < totalBits) {
            const dark = ((finalBytes[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
            modules[y][x] = dark;
            bitIdx++;
          }
        }
      }
    }

    // Aplicar máscara 0: (x + y) % 2 === 0
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isFunc[y][x] && (x + y) % 2 === 0) {
          modules[y][x] = !modules[y][x];
        }
      }
    }

    // Escribir bits de formato para ECC L (01) y Máscara 0 (000) -> data = 0b01000
    const formatData = (0b01 << 3) | 0;
    let fRem = formatData;
    for (let i = 0; i < 10; i++) fRem = (fRem << 1) ^ ((fRem >>> 9) * 0x537);
    const fBits = ((formatData << 10) | fRem) ^ 0x5412;
    const getFBit = (i) => ((fBits >>> i) & 1) !== 0;

    for (let i = 0; i <= 5; i++) modules[8][i] = getFBit(14 - i);
    modules[8][7] = getFBit(8);
    modules[8][8] = getFBit(7);
    modules[7][8] = getFBit(6);
    for (let i = 9; i < 15; i++) modules[14 - i][8] = getFBit(14 - i);

    for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = getFBit(i);
    for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = getFBit(i);
    modules[size - 8][8] = true;

    return { size, modules };
  }

  function renderQrSvg(text, margin = 3) {
    const { version, finalBytes } = encodeDataBytes(text);
    const { size, modules } = buildMatrix(version, finalBytes);
    const viewSize = size + margin * 2;
    let pathD = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (modules[y][x]) {
          pathD += `M${x + margin},${y + margin}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges" role="img" aria-label="Código QR de donación"><rect width="100%" height="100%" fill="#ffffff" rx="2"/><path d="${pathD}" fill="#12110f"/></svg>`;
  }

  window.BrindisQR = { renderQrSvg };
})();
