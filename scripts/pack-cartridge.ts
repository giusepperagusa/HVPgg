/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Cartridge Packager Script
 * Compiles the human-editable ./cartridge/ directory tree into:
 *   1. public/cartridge/hvpgg-cartridge.zip  (canonical runtime & release ZIP)
 *   2. public/cartridge/version.json         (cache-busted update metadata + SHA-256)
 *   3. src/config/builtinCartridge.ts        (synchronous compile-time seed for frame-1 & offline fallback)
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as yaml from 'js-yaml';
import JSZip from 'jszip';
import {
  CartridgeBinaryEntry,
  CartridgeManifest,
  CartridgeVersionMetadata,
  SUPPORTED_CARTRIDGE_CONTRACT_VERSION,
} from '../src/types/cartridge.ts';

const ROOT_DIR = process.cwd();
const CARTRIDGE_DIR = path.join(ROOT_DIR, 'cartridge');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'cartridge');
const OUT_ZIP = path.join(OUT_DIR, 'hvpgg-cartridge.zip');
const OUT_VERSION = path.join(OUT_DIR, 'version.json');
const OUT_BUILTIN_TS = path.join(ROOT_DIR, 'src', 'config', 'builtinCartridge.ts');

// Fixed UTC timestamp for reproducible ZIP builds
const FIXED_ZIP_DATE = new Date('2026-12-15T00:00:00Z');

function walkFilesSorted(baseDir: string, currentDir = baseDir): string[] {
  if (!fs.existsSync(currentDir)) return [];
  const entries = fs.readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFilesSorted(baseDir, fullPath));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, fullPath).split(path.sep).join('/'));
    }
  }
  return results;
}

const KNOWN_BINARY_EXTENSIONS = [
  '.rpm',
  '.tgz',
  '.tar.gz',
  '.gz',
  '.bz2',
  '.xz',
  '.zst',
  '.zip',
  '.iso',
  '.raw',
  '.img',
  '.qcow2',
  '.bin',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.wasm',
  '.der',
  '.p12',
  '.pfx',
];

function isBinaryFile(relPath: string, rawBuf: Buffer): boolean {
  const lower = relPath.toLowerCase();
  if (KNOWN_BINARY_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return true;
  }
  if (rawBuf.includes(0)) {
    return true;
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(rawBuf);
    return false;
  } catch {
    return true;
  }
}

function detectUnixPermissions(fileMode: number, relPath: string): string | undefined {
  const mode = fileMode & 0o777;
  if (relPath.endsWith('.sh') && (mode === 0o644 || mode === 0o664)) {
    return '755';
  }
  if (mode !== 0o644 && mode !== 0o664 && mode !== 0) {
    return mode.toString(8).padStart(3, '0');
  }
  return undefined;
}

async function main() {
  const manifestPath = path.join(CARTRIDGE_DIR, 'cartridge.yaml');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing cartridge manifest at ${manifestPath}`);
  }

  const rawManifest = fs.readFileSync(manifestPath, 'utf8');
  const manifest = yaml.load(rawManifest) as CartridgeManifest;

  if (!manifest || typeof manifest !== 'object') {
    throw new Error('cartridge.yaml did not parse to an object.');
  }
  if (!manifest.cartridgeVersion || typeof manifest.cartridgeVersion !== 'string') {
    throw new Error('cartridge.yaml is missing a string cartridgeVersion.');
  }
  if (
    typeof manifest.contractVersion !== 'number' ||
    manifest.contractVersion > SUPPORTED_CARTRIDGE_CONTRACT_VERSION
  ) {
    throw new Error(
      `Unsupported contractVersion=${manifest.contractVersion} (max supported: ${SUPPORTED_CARTRIDGE_CONTRACT_VERSION}).`
    );
  }

  const zip = new JSZip();
  zip.file('cartridge.yaml', rawManifest, { date: FIXED_ZIP_DATE });

  const filesMap: Record<string, CartridgeBinaryEntry> = {};
  const fragmentsMap: Record<string, string> = {};
  const templatesMap: Record<string, CartridgeBinaryEntry> = {};

  // 1. Walk cartridge/files/
  const filesDir = path.join(CARTRIDGE_DIR, 'files');
  for (const relPath of walkFilesSorted(filesDir)) {
    const fullPath = path.join(filesDir, relPath);
    const rawBuf = fs.readFileSync(fullPath);
    const mode = fs.statSync(fullPath).mode;
    const unixPermissions = detectUnixPermissions(mode, relPath);
    const binary = isBinaryFile(relPath, rawBuf);

    if (binary) {
      filesMap[relPath] = {
        content: '',
        isBinary: true,
        binaryBase64: rawBuf.toString('base64'),
        ...(unixPermissions ? { unixPermissions } : {}),
      };
      zip.file(`files/${relPath}`, rawBuf, {
        date: FIXED_ZIP_DATE,
        unixPermissions,
      });
    } else {
      const content = rawBuf.toString('utf8');
      filesMap[relPath] = unixPermissions ? { content, unixPermissions } : { content };
      zip.file(`files/${relPath}`, content, {
        date: FIXED_ZIP_DATE,
        unixPermissions,
      });
    }
  }

  // 2. Walk cartridge/fragments/
  const fragmentsDir = path.join(CARTRIDGE_DIR, 'fragments');
  for (const relPath of walkFilesSorted(fragmentsDir)) {
    const fullPath = path.join(fragmentsDir, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    const key = `fragments/${relPath}`;
    fragmentsMap[key] = content;
    zip.file(key, content, { date: FIXED_ZIP_DATE });
  }

  // 3. Walk cartridge/templates/
  const templatesDir = path.join(CARTRIDGE_DIR, 'templates');
  for (const relPath of walkFilesSorted(templatesDir)) {
    const fullPath = path.join(templatesDir, relPath);
    const rawBuf = fs.readFileSync(fullPath);
    const mode = fs.statSync(fullPath).mode;
    const unixPermissions = detectUnixPermissions(mode, relPath);
    const key = `templates/${relPath}`;
    const binary = isBinaryFile(relPath, rawBuf);

    if (binary) {
      templatesMap[key] = {
        content: '',
        isBinary: true,
        binaryBase64: rawBuf.toString('base64'),
        ...(unixPermissions ? { unixPermissions } : {}),
      };
      zip.file(key, rawBuf, {
        date: FIXED_ZIP_DATE,
        unixPermissions,
      });
    } else {
      const content = rawBuf.toString('utf8');
      templatesMap[key] = unixPermissions ? { content, unixPermissions } : { content };
      zip.file(key, content, {
        date: FIXED_ZIP_DATE,
        unixPermissions,
      });
    }
  }

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  const sha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex');

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_ZIP, zipBuffer);

  const versionMeta: CartridgeVersionMetadata = {
    cartridgeVersion: manifest.cartridgeVersion,
    contractVersion: manifest.contractVersion,
    sha256,
    buildDate: manifest.buildDate || new Date().toISOString().slice(0, 10),
    releaseNotes: manifest.description,
  };
  fs.writeFileSync(OUT_VERSION, JSON.stringify(versionMeta, null, 2) + '\n');

  const builtinSeedPayload = {
    manifest,
    files: filesMap,
    fragments: fragmentsMap,
    templates: templatesMap,
    sha256,
  };

  const builtinTs = `/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * AUTO-GENERATED BY scripts/pack-cartridge.ts — DO NOT EDIT MANUALLY.
 * Source of truth lives in ./cartridge/ and packs to ./public/cartridge/hvpgg-cartridge.zip.
 */

import type { LoadedCartridge } from '../types/cartridge';

const BUILTIN_CARTRIDGE_DATA = ${JSON.stringify(builtinSeedPayload, null, 2)} as const;

export function getBuiltinCartridgeSeed(): LoadedCartridge {
  return {
    manifest: JSON.parse(JSON.stringify(BUILTIN_CARTRIDGE_DATA.manifest)),
    files: JSON.parse(JSON.stringify(BUILTIN_CARTRIDGE_DATA.files)),
    fragments: JSON.parse(JSON.stringify(BUILTIN_CARTRIDGE_DATA.fragments)),
    templates: JSON.parse(JSON.stringify(BUILTIN_CARTRIDGE_DATA.templates)),
    sha256: BUILTIN_CARTRIDGE_DATA.sha256,
    source: 'builtin',
    loadedAt: BUILTIN_CARTRIDGE_DATA.manifest.buildDate || '2026-12-15',
  };
}
`;

  fs.writeFileSync(OUT_BUILTIN_TS, builtinTs);
  console.log(
    `[cartridge:pack] Packed cartridge v${manifest.cartridgeVersion} (contract v${manifest.contractVersion}) -> ${path.relative(ROOT_DIR, OUT_ZIP)} (${zipBuffer.length} bytes, sha256:${sha256.slice(0, 12)}...)`
  );
}

main().catch((err) => {
  console.error('[cartridge:pack] Failed:', err);
  process.exit(1);
});
