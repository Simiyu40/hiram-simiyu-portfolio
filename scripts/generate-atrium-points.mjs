#!/usr/bin/env node
/**
 * Phase 5 cinematic Atrium point-data generator.
 *
 * Converts the owner-supplied portrait derivative and the recorded GitHub
 * snapshot into deterministic, quantized point-cloud binaries for the lazy
 * /welcome island. No reference assets or code are used. Requires ImageMagick
 * `convert` (already available in the project toolchain); no npm dependency.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const IMAGE = path.join(ROOT, "public/atrium/portrait.webp");
const SNAPSHOT = path.join(ROOT, "src/data/github-snapshot.json");
const OUT_DIR = path.join(ROOT, "public/atrium");

const MAGIC = "ATRB";
const VERSION = 1;
const GRID = 64;
const RANGE = 1.5;
const SHAPES = ["portrait", "categories", "languages", "repositories"];

// Tier definition: point count and number of morph shapes kept in the binary.
const TIERS = [
  { name: "40k", count: 40_000, shapes: 2 },
  { name: "60k", count: 60_000, shapes: 2 },
  { name: "140k", count: 140_000, shapes: 4 },
];

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function quantize(value) {
  return clamp(Math.round(((value + RANGE) / (2 * RANGE)) * 255), 0, 255);
}

function readPortraitLuminance() {
  const rgba = execFileSync(
    "convert",
    [IMAGE, "-resize", `${GRID}x${GRID}!`, "rgba:-"],
    { maxBuffer: 4 * 1024 * 1024 },
  );
  const luminance = new Float32Array(GRID * GRID);
  for (let index = 0; index < luminance.length; index += 1) {
    const offset = index * 4;
    const red = rgba[offset] ?? 0;
    const green = rgba[offset + 1] ?? 0;
    const blue = rgba[offset + 2] ?? 0;
    luminance[index] =
      (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  }
  return luminance;
}

function readVerifiedFacts() {
  const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8"));
  const repositories = snapshot.repositories;
  const categoryCounts = new Map();
  for (const repository of repositories) {
    categoryCounts.set(
      repository.category,
      (categoryCounts.get(repository.category) ?? 0) + 1,
    );
  }
  const categories = [...categoryCounts.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  const languageTotals = new Map();
  for (const repository of repositories) {
    if (repository.languagesStatus !== "verified") continue;
    for (const [language, bytes] of Object.entries(repository.languages ?? {})) {
      if (typeof bytes === "number" && bytes > 0) {
        languageTotals.set(language, (languageTotals.get(language) ?? 0) + bytes);
      }
    }
  }
  const total = [...languageTotals.values()].reduce((sum, bytes) => sum + bytes, 0);
  const languages = [...languageTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([language, bytes]) => ({ language, share: bytes / total }));
  return { categories, languages, repositories: repositories.length };
}

function emptyShape(count) {
  return {
    positions: new Uint8Array(count * 3),
    luminance: new Uint8Array(count),
    motion: new Uint8Array(count),
  };
}

function setPoint(shape, index, x, y, z, lum, motion) {
  const offset = index * 3;
  shape.positions[offset] = quantize(x);
  shape.positions[offset + 1] = quantize(y);
  shape.positions[offset + 2] = quantize(z);
  shape.luminance[index] = clamp(Math.round(lum * 255), 0, 255);
  shape.motion[index] = motion;
}

function buildShapes(count, shapeCount, portraitLum, facts) {
  const random = seededRandom(0x516d40);
  const shapes = SHAPES.slice(0, shapeCount).map(() => emptyShape(count));
  const categoryTotal = facts.categories.reduce((sum, [, n]) => sum + n, 0);

  for (let index = 0; index < count; index += 1) {
    const gx = Math.floor(random() * GRID);
    const gy = Math.floor(random() * GRID);
    const lum = portraitLum[gy * GRID + gx] ?? 0.5;
    const u = gx / (GRID - 1);
    const v = gy / (GRID - 1);

    // 0: portrait relief, deterministic jitter in depth.
    const portrait = shapes[0];
    if (portrait) {
      setPoint(
        portrait,
        index,
        (u - 0.5) * 2.6 + (random() - 0.5) * 0.01,
        (0.5 - v) * 2.6 + (random() - 0.5) * 0.01,
        (lum - 0.42) * 0.8 + (random() - 0.5) * 0.02,
        lum,
        0,
      );
    }

    // 1: category clusters, point ownership proportional to verified counts.
    const categories = shapes[1];
    if (categories) {
      let cursor = random() * categoryTotal;
      let cluster = 0;
      for (let c = 0; c < facts.categories.length; c += 1) {
        cursor -= facts.categories[c][1];
        if (cursor <= 0) {
          cluster = c;
          break;
        }
      }
      const angle = (cluster / Math.max(facts.categories.length, 1)) * Math.PI * 2;
      const cx = Math.cos(angle) * 0.72;
      const cy = Math.sin(angle) * 0.52;
      const radius = Math.sqrt(random()) * 0.28;
      const theta = random() * Math.PI * 2;
      setPoint(
        categories,
        index,
        cx + Math.cos(theta) * radius,
        cy + Math.sin(theta) * radius * 0.7,
        (random() - 0.5) * 0.24,
        0.35 + random() * 0.4,
        cluster + 1,
      );
    }

    // 2: verified language byte-share bars.
    const languages = shapes[2];
    if (languages) {
      let cursor = random();
      let band = 0;
      for (let l = 0; l < facts.languages.length; l += 1) {
        cursor -= facts.languages[l].share;
        if (cursor <= 0) {
          band = l;
          break;
        }
      }
      const width = Math.max(facts.languages[band].share, 0.02) * 2.4;
      setPoint(
        languages,
        index,
        -1.2 + (band / facts.languages.length) * 2.4 + random() * width,
        -0.7 + random() * Math.max(facts.languages[band].share, 0.02) * 2.2,
        (random() - 0.5) * 0.12,
        0.4 + random() * 0.5,
        band === 0 ? 1 : 0,
      );
    }

    // 3: repository ring (original vs fork reference distinguished by motion).
    const repositories = shapes[3];
    if (repositories) {
      const angle = random() * Math.PI * 2;
      const radius = 0.75 + Math.sqrt(random()) * 0.42;
      const isFork = random() < 16 / facts.repositories;
      setPoint(
        repositories,
        index,
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.72,
        (random() - 0.5) * 0.2,
        0.45 + random() * 0.4,
        isFork ? 2 : 1,
      );
    }
  }
  return shapes;
}

function writeTier(name, count, shapeCount, portraitLum, facts) {
  const header = Buffer.alloc(16);
  header.write(MAGIC, 0, "ascii");
  header.writeUInt16LE(VERSION, 4);
  header.writeUInt16LE(shapeCount, 6);
  header.writeUInt32LE(count, 8);
  header.writeUInt32LE(GRID, 12);

  const shapes = buildShapes(count, shapeCount, portraitLum, facts);
  const buffers = [header];
  for (const shape of shapes) {
    buffers.push(Buffer.from(shape.positions));
    buffers.push(Buffer.from(shape.luminance));
    buffers.push(Buffer.from(shape.motion));
  }
  const binary = Buffer.concat(buffers);
  const file = path.join(OUT_DIR, `portrait-points-${name}.bin`);
  fs.writeFileSync(file, binary);
  const gzip = zlib.gzipSync(binary, { level: 9 }).length;
  console.log(
    `${path.basename(file)}: ${binary.length} B raw, ${gzip} B gzip, ${shapeCount} shapes x ${count} points`,
  );
}

function main() {
  if (!fs.existsSync(IMAGE) || !fs.existsSync(SNAPSHOT)) {
    throw new Error("Missing portrait derivative or GitHub snapshot");
  }
  const portraitLum = readPortraitLuminance();
  const facts = readVerifiedFacts();
  for (const tier of TIERS) {
    writeTier(tier.name, tier.count, tier.shapes, portraitLum, facts);
  }
}

main();
