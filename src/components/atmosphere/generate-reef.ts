function mulberry32(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function setCell(grid: string[][], x: number, y: number, char: string): void {
  if (y < 0 || y >= grid.length) {
    return;
  }

  const row = grid[y];
  if (!row || x < 0 || x >= row.length) {
    return;
  }

  row[x] = char;
}

function growBranch(
  grid: string[][],
  random: () => number,
  startX: number,
  startY: number,
  height: number,
  lean: number,
): void {
  let x = startX;
  let y = startY;

  for (let step = 0; step < height; step += 1) {
    const texture =
      random() > 0.72 ? (random() > 0.5 ? "{" : "}") : random() > 0.5 ? "(" : ")";
    setCell(grid, Math.round(x), y, texture);
    if (random() > 0.55) {
      setCell(grid, Math.round(x) + (lean >= 0 ? 1 : -1), y, lean >= 0 ? "/" : "\\");
    }
    if (random() > 0.82) {
      setCell(grid, Math.round(x) + (random() > 0.5 ? 2 : -2), y, random() > 0.5 ? "*" : "°");
    }

    x += lean + (random() - 0.5) * 0.8;
    y -= 1;

    if (random() > 0.78 && step > 3) {
      growTwig(grid, random, Math.round(x), y, lean >= 0 ? 1 : -1, 4 + Math.floor(random() * 5));
    }
  }

  setCell(grid, Math.round(x), y, random() > 0.5 ? "*" : "o");
}

function growTwig(
  grid: string[][],
  random: () => number,
  startX: number,
  startY: number,
  direction: number,
  length: number,
): void {
  let x = startX;
  let y = startY;

  for (let step = 0; step < length; step += 1) {
    setCell(grid, x, y, direction > 0 ? "/" : "\\");
    if (random() > 0.7) {
      setCell(grid, x + direction, y, random() > 0.5 ? "*" : "'");
    }
    x += direction;
    y -= random() > 0.4 ? 1 : 0;
  }
}

function growWeed(
  grid: string[][],
  random: () => number,
  x: number,
  baseY: number,
  height: number,
): void {
  let sway = 0;

  for (let step = 0; step < height; step += 1) {
    sway += random() > 0.5 ? 1 : -1;
    const char = step % 3 === 0 ? ")" : step % 3 === 1 ? "(" : "|";
    setCell(grid, x + Math.sign(sway), baseY - step, char);
  }
}

export function generateCoralReef(width = 168, height = 42): string {
  const random = mulberry32(0x5eef);
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => " "));

  for (let x = 0; x < width; x += 1) {
    const floor = height - 1 - (hashFloor(x) % 2);
    setCell(grid, x, floor, random() > 0.6 ? "_" : random() > 0.5 ? "." : ",");
    if (random() > 0.82) {
      setCell(grid, x, floor - 1, random() > 0.5 ? "n" : "m");
    }
  }

  const colonyCount = 18;

  for (let colony = 0; colony < colonyCount; colony += 1) {
    const x = 6 + Math.floor(random() * (width - 12));
    const heightBoost = 8 + Math.floor(random() * 16);
    growBranch(
      grid,
      random,
      x,
      height - 2,
      heightBoost,
      random() > 0.5 ? 0.35 : -0.35,
    );
  }

  for (let weed = 0; weed < 26; weed += 1) {
    growWeed(
      grid,
      random,
      3 + Math.floor(random() * (width - 6)),
      height - 2,
      6 + Math.floor(random() * 12),
    );
  }

  for (let plankton = 0; plankton < 90; plankton += 1) {
    const x = Math.floor(random() * width);
    const y = Math.floor(random() * (height * 0.62));
    const chars = [".", ".", ",", "'", "°", "o", "*", "~"];
    setCell(grid, x, y, chars[Math.floor(random() * chars.length)] ?? ".");
  }

  const fish = ["><>", "<><", ">==<", "°>", "<°"];
  for (let index = 0; index < 9; index += 1) {
    const glyph = fish[Math.floor(random() * fish.length)] ?? "><>";
    const x = Math.floor(random() * (width - 4));
    const y = 2 + Math.floor(random() * (height * 0.45));
    for (let offset = 0; offset < glyph.length; offset += 1) {
      setCell(grid, x + offset, y, glyph[offset] ?? " ");
    }
  }

  return grid.map((row) => row.join("")).join("\n");
}

function hashFloor(x: number): number {
  return Math.imul(x + 17, 2654435761) >>> 0;
}
