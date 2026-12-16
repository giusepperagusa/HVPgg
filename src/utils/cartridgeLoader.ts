/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Cartridge Loader, Validator, IndexedDB Store, and Workspace Synthesis Engine.
 * Supports universal .zip cartridges for both same-origin Option A updates
 * and local Option C operator overrides.
 */

import * as yaml from 'js-yaml';
import JSZip from 'jszip';
import {
  CartridgeBinaryEntry,
  CartridgeManifest,
  CartridgeVersionMetadata,
  LoadedCartridge,
  SUPPORTED_CARTRIDGE_CONTRACT_VERSION,
} from '../types/cartridge';
import { EIBConfigState, NodeNetworkConfig } from '../types/eib';
import { APP_VERSION, OS_DISPLAY_NAMES } from '../config/eibDefaults';
import { getBuiltinCartridgeSeed } from '../config/builtinCartridge';
import {
  evaluateCondition,
  renderCartridgeTemplate,
  TemplateScope,
} from './cartridgeTemplate';

export interface WorkspaceFilePreview {
  path: string;
  type: 'file' | 'directory';
  size?: number;
  content?: string;
  isBinary?: boolean;
  binaryBytes?: Uint8Array;
  description: string;
  unixPermissions?: string;
}

export interface EnrichedActiveNode extends NodeNetworkConfig {
  id: 'node1' | 'node2' | 'node3';
  roleLabel: string;
}

/* ==============================================================================
 * 1. Global Active Cartridge Registry (Synchronous Access + Listeners)
 * ============================================================================== */

let activeCartridge: LoadedCartridge = getBuiltinCartridgeSeed();
const listeners = new Set<(cartridge: LoadedCartridge) => void>();

export function getActiveCartridge(): LoadedCartridge {
  return activeCartridge;
}

export function setActiveCartridge(cartridge: LoadedCartridge): void {
  activeCartridge = cartridge;
  listeners.forEach((cb) => cb(cartridge));
}

export function subscribeActiveCartridge(
  listener: (cartridge: LoadedCartridge) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ==============================================================================
 * 2. Cryptographic & JSZip Helpers
 * ============================================================================== */

function getZipConstructor(): typeof JSZip {
  if (typeof window !== 'undefined') {
    const winZip = (window as unknown as { JSZip?: typeof JSZip }).JSZip;
    if (winZip) return winZip;
  }
  return JSZip;
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

function hasKnownBinaryExtension(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return KNOWN_BINARY_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function decodeEntryBytes(
  rawBytes: Uint8Array,
  filePath: string
): { isBinary: boolean; content: string; binaryBytes?: Uint8Array } {
  if (hasKnownBinaryExtension(filePath)) {
    return { isBinary: true, content: '', binaryBytes: rawBytes };
  }
  for (let i = 0; i < rawBytes.length; i++) {
    if (rawBytes[i] === 0) {
      return { isBinary: true, content: '', binaryBytes: rawBytes };
    }
  }
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const text = decoder.decode(rawBytes);
    return { isBinary: false, content: text };
  } catch {
    return { isBinary: true, content: '', binaryBytes: rawBytes };
  }
}

export function decodeBase64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binaryStr = atob(b64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

export function getEntryBinaryBytes(entry: CartridgeBinaryEntry): Uint8Array | undefined {
  if (entry.binaryBytes) return entry.binaryBytes;
  if (entry.binaryBase64) return decodeBase64ToBytes(entry.binaryBase64);
  return undefined;
}

function normalizeZipEntryPermissions(unixPerms: number | string | null | undefined): string | undefined {
  if (typeof unixPerms === 'number') {
    const mode = unixPerms & 0o777;
    if (mode === 0) return undefined;
    // Omit standard default rw-r--r-- / rw-rw-r--; preserve executable and restrictive (600, 400, 755, etc.)
    if (mode !== 0o644 && mode !== 0o664) {
      return mode.toString(8).padStart(3, '0');
    }
    return undefined;
  }
  if (typeof unixPerms === 'string') {
    const cleaned = unixPerms.trim().replace(/^0o?/i, '');
    if (/^[0-7]{3,4}$/.test(cleaned)) {
      const mode = parseInt(cleaned, 8) & 0o777;
      if (mode !== 0 && mode !== 0o644 && mode !== 0o664) {
        return mode.toString(8).padStart(3, '0');
      }
    }
  }
  return undefined;
}

/* ==============================================================================
 * 3. ZIP Cartridge Parser & Schema Validation
 * ============================================================================== */

function validateManifest(manifest: unknown): asserts manifest is CartridgeManifest {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('Invalid cartridge.yaml: root must be a YAML mapping.');
  }
  const m = manifest as Partial<CartridgeManifest>;
  if (!m.cartridgeVersion || typeof m.cartridgeVersion !== 'string') {
    throw new Error('Invalid cartridge.yaml: missing "cartridgeVersion" string.');
  }
  if (typeof m.contractVersion !== 'number' || !Number.isInteger(m.contractVersion)) {
    throw new Error('Invalid cartridge.yaml: missing integer "contractVersion".');
  }
  if (m.contractVersion > SUPPORTED_CARTRIDGE_CONTRACT_VERSION) {
    throw new Error(
      `Incompatible cartridge contractVersion=${m.contractVersion}. This app supports up to contractVersion=${SUPPORTED_CARTRIDGE_CONTRACT_VERSION}.`
    );
  }
  if (!m.defaults || typeof m.defaults !== 'object') {
    throw new Error('Invalid cartridge.yaml: missing "defaults" section.');
  }
  if (
    !m.defaults.baseImageFilenames?.free ||
    !m.defaults.baseImageFilenames?.commercial ||
    !m.defaults.containerImages?.eib ||
    !m.defaults.containerImages?.kiwi ||
    !m.defaults.repositoryEndpoints?.openSuseLeap ||
    !m.defaults.repositoryEndpoints?.sleMicro
  ) {
    throw new Error('Invalid cartridge.yaml: incomplete "defaults" structure.');
  }
}

export async function parseCartridgeZip(
  zipBytes: Uint8Array,
  source: LoadedCartridge['source']
): Promise<LoadedCartridge> {
  const ZipCtor = getZipConstructor();
  const zip = await ZipCtor.loadAsync(zipBytes);

  // Locate cartridge.yaml (at root or inside a single top-level wrapper dir like cartridge/)
  const allFilePaths = Object.keys(zip.files).filter((p) => !zip.files[p].dir);
  let rootPrefix = '';
  if (!allFilePaths.includes('cartridge.yaml')) {
    const manifestCandidates = allFilePaths.filter((p) => p.endsWith('/cartridge.yaml'));
    if (manifestCandidates.length === 1 && manifestCandidates[0].split('/').length === 2) {
      rootPrefix = manifestCandidates[0].slice(0, -'cartridge.yaml'.length);
    } else {
      throw new Error('Cartridge archive must contain "cartridge.yaml" at the root.');
    }
  }

  const manifestEntry = zip.file(`${rootPrefix}cartridge.yaml`);
  if (!manifestEntry) {
    throw new Error('Missing cartridge.yaml in archive.');
  }

  const rawManifest = await manifestEntry.async('string');
  const parsedManifest = yaml.load(rawManifest);
  validateManifest(parsedManifest);

  const files: Record<string, CartridgeBinaryEntry> = {};
  const fragments: Record<string, string> = {};
  const templates: Record<string, CartridgeBinaryEntry> = {};

  for (const fullPath of allFilePaths) {
    if (!fullPath.startsWith(rootPrefix)) continue;
    const rel = fullPath.slice(rootPrefix.length);
    if (rel === 'cartridge.yaml' || rel.startsWith('__MACOSX/')) continue;

    const entry = zip.file(fullPath);
    if (!entry) continue;
    const unixPermissions = normalizeZipEntryPermissions(entry.unixPermissions);

    if (rel.startsWith('fragments/')) {
      const content = await entry.async('string');
      fragments[rel] = content;
    } else if (rel.startsWith('files/') || rel.startsWith('templates/')) {
      const rawBytes = await entry.async('uint8array');
      const decoded = decodeEntryBytes(rawBytes, rel);
      const record: CartridgeBinaryEntry = {
        content: decoded.content,
        ...(decoded.isBinary ? { isBinary: true, binaryBytes: decoded.binaryBytes } : {}),
        ...(unixPermissions ? { unixPermissions } : {}),
      };
      if (rel.startsWith('files/')) {
        const subPath = rel.slice('files/'.length);
        if (subPath) {
          files[subPath] = record;
        }
      } else {
        templates[rel] = record;
      }
    }
  }

  const sha256 = await computeSha256Hex(zipBytes);

  return {
    manifest: parsedManifest,
    files,
    fragments,
    templates,
    sha256,
    source,
    loadedAt: new Date().toISOString(),
    rawZipBytes: zipBytes,
  };
}

export async function serializeCartridgeToZipBytes(cartridge: LoadedCartridge): Promise<Uint8Array> {
  if (cartridge.rawZipBytes && cartridge.rawZipBytes.byteLength > 0) {
    return cartridge.rawZipBytes;
  }

  const ZipCtor = getZipConstructor();
  const zip = new ZipCtor();
  zip.file('cartridge.yaml', yaml.dump(cartridge.manifest, { indent: 2, lineWidth: 120, noRefs: true }));

  for (const [relPath, entry] of Object.entries(cartridge.files)) {
    const perms = entry.unixPermissions || (relPath.endsWith('.sh') ? '755' : undefined);
    const bin = entry.isBinary ? getEntryBinaryBytes(entry) : undefined;
    zip.file(`files/${relPath}`, bin ?? entry.content, {
      unixPermissions: perms,
    });
  }
  for (const [fragPath, content] of Object.entries(cartridge.fragments)) {
    zip.file(fragPath, content);
  }
  for (const [tmplPath, entry] of Object.entries(cartridge.templates)) {
    const bin = entry.isBinary ? getEntryBinaryBytes(entry) : undefined;
    zip.file(tmplPath, bin ?? entry.content, {
      unixPermissions: entry.unixPermissions,
    });
  }

  return zip.generateAsync({
    type: 'uint8array',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
}

/* ==============================================================================
 * 4. Context Building & Recipe Synthesis
 * ============================================================================== */

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function deepMergeObjects(
  base: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, patchVal] of Object.entries(patch)) {
    // Explicit null in definitionOverrides removes a generated key (e.g. kubernetes: null)
    if (patchVal === null) {
      delete result[key];
      continue;
    }
    const baseVal = result[key];
    if (isPlainObject(baseVal) && isPlainObject(patchVal)) {
      result[key] = deepMergeObjects(baseVal, patchVal);
    } else {
      result[key] = patchVal;
    }
  }
  return result;
}

function renderOverrideStrings(
  val: unknown,
  ctx: TemplateScope,
  fragments: Record<string, string>
): unknown {
  if (typeof val === 'string') {
    if (!val.includes('{{@')) return val;
    return renderCartridgeTemplate(val, ctx, { fragments });
  }
  if (Array.isArray(val)) {
    return val.map((item) => renderOverrideStrings(item, ctx, fragments));
  }
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = renderOverrideStrings(v, ctx, fragments);
    }
    return out;
  }
  return val;
}

export function buildCartridgeContext(
  config: EIBConfigState,
  cartridge: LoadedCartridge
): TemplateScope {
  const defaults = cartridge.manifest.defaults;
  const isFree = config.environmentMode === 'free';
  const isCommercial = !isFree;
  const isHaCluster = Boolean(config.nodes.node2.enabled && config.nodes.node3.enabled);
  const edgeStream = config.versions.edgeGeneration.split('.').slice(0, 2).join('.');
  const osVersion = config.versions.baseOsVersion;
  const arch = config.targetArch;
  const regCode = config.scc.regCode;

  const baseImageName = defaults.baseImageFilenames[config.environmentMode];
  const repoBundleFilename = defaults.repoBundleFilenames?.[config.environmentMode] || '';
  const effectiveTargetDisk =
    config.targetDisk === 'custom' ? config.customTargetDisk : config.targetDisk;

  const eibContainerImage = isFree
    ? defaults.containerImages.eib.free
    : renderCartridgeTemplate(defaults.containerImages.eib.commercialTemplate, { edgeStream });

  const kiwiContainerImage = isFree
    ? defaults.containerImages.kiwi.free
    : renderCartridgeTemplate(defaults.containerImages.kiwi.commercialTemplate, { edgeStream });

  let proxyHttpUrl = config.proxy.httpProxy;
  let proxyHttpsUrl = config.proxy.httpsProxy;
  if (config.proxy.enabled && config.proxy.authEnabled && config.proxy.username && config.proxy.password) {
    try {
      const u = encodeURIComponent(config.proxy.username);
      const p = encodeURIComponent(config.proxy.password);
      proxyHttpUrl = proxyHttpUrl.replace('://', `://${u}:${p}@`);
      proxyHttpsUrl = proxyHttpsUrl.replace('://', `://${u}:${p}@`);
    } catch {
      // fallback to raw URLs
    }
  }

  const proxyEnvContainer = config.proxy.enabled
    ? '-e HTTP_PROXY="$HTTP_PROXY" -e HTTPS_PROXY="$HTTPS_PROXY" -e NO_PROXY="$NO_PROXY" '
    : '';
  const curlProxyFlag = config.proxy.enabled ? '--proxy "$HTTP_PROXY" ' : '';

  const repoScope: TemplateScope = {
    osVersion,
    arch,
    regCode,
  };

  const repos = {
    openSuseLeapOss: renderCartridgeTemplate(
      defaults.repositoryEndpoints.openSuseLeap.ossRepoTemplate,
      repoScope
    ),
    openSuseLeapUpdate: renderCartridgeTemplate(
      defaults.repositoryEndpoints.openSuseLeap.updateRepoTemplate,
      repoScope
    ),
    openSuseLeapOssGpg: renderCartridgeTemplate(
      defaults.repositoryEndpoints.openSuseLeap.ossGpgKeyTemplate,
      repoScope
    ),
    openSuseLeapUpdateGpg: renderCartridgeTemplate(
      defaults.repositoryEndpoints.openSuseLeap.updateGpgKeyTemplate,
      repoScope
    ),
    sleMicroPool: renderCartridgeTemplate(
      defaults.repositoryEndpoints.sleMicro.poolRepoTemplate,
      repoScope
    ),
    sleMicroUpdate: renderCartridgeTemplate(
      defaults.repositoryEndpoints.sleMicro.updateRepoTemplate,
      repoScope
    ),
    sleMicroKiwiProduct: renderCartridgeTemplate(
      defaults.repositoryEndpoints.sleMicro.kiwiProductSourceTemplate,
      repoScope
    ),
  };

  const rawNodes: Array<{ id: 'node1' | 'node2' | 'node3'; node: NodeNetworkConfig }> = [
    { id: 'node1', node: config.nodes.node1 },
    { id: 'node2', node: config.nodes.node2 },
    { id: 'node3', node: config.nodes.node3 },
  ];

  const activeNodes: EnrichedActiveNode[] = rawNodes
    .filter((entry) => entry.node.enabled)
    .map((entry) => ({
      ...entry.node,
      id: entry.id,
      roleLabel:
        entry.id === 'node1'
          ? 'Unified Control-Plane + Worker'
          : 'Unified Control-Plane + Worker - 3-Node Quorum',
    }));

  return {
    appVersion: APP_VERSION,
    cartridgeVersion: cartridge.manifest.cartridgeVersion,
    cartridgeSha256Short: cartridge.sha256.slice(0, 12),
    config,
    defaults,
    isFree,
    isCommercial,
    isHaCluster,
    edgeStream,
    osDisplayName: OS_DISPLAY_NAMES[config.environmentMode],
    baseImageName,
    repoBundleFilename,
    effectiveTargetDisk,
    eibContainerImage,
    kiwiContainerImage,
    proxyHttpUrl,
    proxyHttpsUrl,
    proxyEnvContainer,
    curlProxyFlag,
    sccLoginEmail: config.scc.email || 'edge-ops@suse.com',
    activeKiwiPackages: isFree
      ? defaults.kiwiPackages?.free || []
      : defaults.kiwiPackages?.commercial || [],
    repos,
    activeNodes,
  };
}

export function renderDefinitionYamlWithCartridge(
  config: EIBConfigState,
  cartridge: LoadedCartridge = activeCartridge
): string {
  const ctx = buildCartridgeContext(config, cartridge);

  // Check if cartridge defines a templated / static custom definition.yaml
  const defRule = (cartridge.manifest.files || []).find(
    (r) => (r.output || r.source) === 'definition.yaml' || r.mode === 'definition-yaml'
  );
  const explicitTemplateRule =
    defRule &&
    defRule.mode !== 'definition-yaml' &&
    (!defRule.when || evaluateCondition(defRule.when, ctx));
  const autoTemplatePath =
    !defRule &&
    (cartridge.files['definition.yaml.tmpl']
      ? 'definition.yaml.tmpl'
      : cartridge.files['definition.yaml']
        ? 'definition.yaml'
        : undefined);

  if (explicitTemplateRule || autoTemplatePath) {
    const sourcePath = explicitTemplateRule ? defRule.source : (autoTemplatePath as string);
    const entry =
      cartridge.files[sourcePath] ??
      cartridge.templates[sourcePath] ??
      cartridge.templates[`templates/${sourcePath}`];
    if (!entry) {
      throw new Error(`Missing custom definition.yaml source: "${sourcePath}"`);
    }
    if (entry.isBinary) {
      throw new Error(`Custom definition.yaml source "${sourcePath}" cannot be binary.`);
    }
    const shouldTemplate =
      explicitTemplateRule
        ? defRule.mode === 'template' || defRule.source.endsWith('.tmpl')
        : sourcePath.endsWith('.tmpl');
    const rendered = shouldTemplate
      ? renderCartridgeTemplate(entry.content, ctx, { fragments: cartridge.fragments })
      : entry.content;

    try {
      const parsedYaml = yaml.load(rendered);
      if (!parsedYaml || typeof parsedYaml !== 'object') {
        throw new Error('Rendered definition.yaml must parse to a YAML mapping.');
      }
    } catch (err) {
      throw new Error(
        `Invalid YAML in custom definition.yaml (${sourcePath}): ${err instanceof Error ? err.message : String(err)}`
      );
    }
    return rendered;
  }

  const defaults = cartridge.manifest.defaults;
  const isFree = config.environmentMode === 'free';
  const activeNodes = ctx.activeNodes as EnrichedActiveNode[];

  let definitionObj: Record<string, unknown> = {
    apiVersion: '1.0',
    image: {
      imageType: 'iso',
      baseImage: ctx.baseImageName,
      outputImageName: `edge-image-${config.environmentMode}-${config.versions.k8sEngine}-${config.targetArch}.iso`,
      arch: config.targetArch,
    },
    operatingSystem: {
      kernelArgs: [...(defaults.kernelArgs || [])],
      installer: {
        targetDevice: ctx.effectiveTargetDisk,
        unattended: true,
      },
      users: [
        {
          username: 'root',
          encryptedPassword: config.rootPasswordHash,
          sshIdKeys: config.sshAuthorizedKey ? [config.sshAuthorizedKey.trim()] : [],
        },
      ],
      systemd: {
        units: (defaults.systemdUnits || []).map((u) => ({ ...u })),
      },
      packages: {
        noGPGCheck: false,
        packageList: [...(defaults.osPackages || [])],
      },
    },
    kubernetes: {
      version: config.versions.k8sVersion,
      network: {
        cni: config.versions.cniPlugin,
        apiVIP: config.apiServerVip,
      },
      nodes: activeNodes.map((n) => ({
        hostname: n.hostname,
        type: n.role === 'master' ? 'server' : 'agent',
        network: {
          interface: n.interfaceName,
          macAddress: n.macAddress,
        },
      })),
      clusterToken: config.k8sClusterToken,
    },
  };

  if (config.helmCharts && config.helmCharts.length > 0) {
    (definitionObj.kubernetes as Record<string, unknown>).helm = {
      charts: config.helmCharts.map((chart) => ({
        name: chart.name,
        repository: chart.repository,
        version: chart.version,
        targetNamespace: chart.targetNamespace,
        createNamespace: chart.createNamespace,
      })),
    };
  }

  if (config.containerImages && config.containerImages.length > 0) {
    definitionObj.embeddedArtifactRegistry = {
      containerImages: config.containerImages.map((img) => ({
        name: `${img.image}:${img.tag}`,
      })),
    };
  }

  if (!isFree && config.scc.regCode) {
    (definitionObj.operatingSystem as Record<string, unknown>).scc = {
      registrationCode: config.scc.regCode,
      email: config.scc.email || undefined,
      sccUrl: config.scc.sccUrl || 'https://scc.suse.com',
    };
  }

  if (cartridge.manifest.definitionOverrides) {
    const renderedPatch = renderOverrideStrings(
      cartridge.manifest.definitionOverrides,
      ctx,
      cartridge.fragments
    ) as Record<string, unknown>;
    definitionObj = deepMergeObjects(definitionObj, renderedPatch);
  }

  return [
    '# ============================================================================== #',
    '# SUSE Edge Image Builder (EIB) - Automated Recipe Definition                    #',
    '# Generated by HVPgg Wizard (Hardware to Value Project "green generation")       #',
    `# Mode: ${config.environmentMode.toUpperCase()} | Arch: ${config.targetArch} | Cartridge: v${cartridge.manifest.cartridgeVersion} #`,
    `# Date: ${new Date().toISOString()}                                              #`,
    '# License: AGPL-3.0-only                                                        #',
    '# Reference: https://documentation.suse.com/edge/                                #',
    '# ============================================================================== #',
    '',
    yaml.dump(definitionObj, { indent: 2, lineWidth: 120, noRefs: true }),
  ].join('\n');
}

export function renderCartridgeFile(
  sourcePath: string,
  config: EIBConfigState,
  cartridge: LoadedCartridge = activeCartridge,
  extraScope: TemplateScope = {}
): string {
  const ctx = {
    ...buildCartridgeContext(config, cartridge),
    ...extraScope,
  };
  const entry =
    cartridge.files[sourcePath] ??
    cartridge.templates[sourcePath] ??
    cartridge.templates[`templates/${sourcePath}`];

  if (!entry) {
    throw new Error(`Missing cartridge file or template: "${sourcePath}"`);
  }
  if (entry.isBinary) {
    throw new Error(`Cannot render binary cartridge asset as text template: "${sourcePath}"`);
  }

  return renderCartridgeTemplate(entry.content, ctx, {
    fragments: cartridge.fragments,
  });
}

export function buildWorkspaceTreeWithCartridge(
  config: EIBConfigState,
  cartridge: LoadedCartridge = activeCartridge,
  appFooterFiles: { changelog: string; license: string }
): WorkspaceFilePreview[] {
  const ctx = buildCartridgeContext(config, cartridge);
  const tree: WorkspaceFilePreview[] = [];
  const emittedDirs = new Set<string>();
  const consumedFileSources = new Set<string>();

  const ensureDirectories = (filePath: string, customLastDirDesc?: string) => {
    const parts = filePath.split('/');
    for (let i = 0; i < parts.length - 1; i++) {
      const dirPath = `${parts.slice(0, i + 1).join('/')}/`;
      if (!emittedDirs.has(dirPath)) {
        emittedDirs.add(dirPath);
        const isImmediateParent = i === parts.length - 2;
        tree.push({
          path: dirPath,
          type: 'directory',
          description:
            (isImmediateParent && customLastDirDesc) ||
            `Cartridge workspace directory (${dirPath})`,
        });
      }
    }
  };

  const rules = cartridge.manifest.files || [];

  for (const rule of rules) {
    if (rule.when && !evaluateCondition(rule.when, ctx)) {
      if (!rule.source.startsWith('templates/')) {
        consumedFileSources.add(rule.source);
      }
      continue;
    }

    if (rule.forEach) {
      const items = ctx[rule.forEach];
      if (!Array.isArray(items)) continue;

      for (let idx = 0; idx < items.length; idx++) {
        const itemScope: TemplateScope = {
          ...ctx,
          item: items[idx],
          '@index': idx,
          '@first': idx === 0,
          '@last': idx === items.length - 1,
        };
        const outPath = renderCartridgeTemplate(rule.output || rule.source, itemScope, {
          fragments: cartridge.fragments,
        });
        const desc = rule.description
          ? renderCartridgeTemplate(rule.description, itemScope, {
              fragments: cartridge.fragments,
            })
          : `Generated workspace file (${outPath})`;

        ensureDirectories(outPath, rule.directoryDescription);

        const templateEntry =
          cartridge.templates[rule.source] ?? cartridge.files[rule.source];
        if (!templateEntry) {
          throw new Error(`Cartridge rule references missing source "${rule.source}"`);
        }

        const content =
          rule.mode === 'static'
            ? templateEntry.content
            : renderCartridgeTemplate(templateEntry.content, itemScope, {
                fragments: cartridge.fragments,
              });

        tree.push({
          path: outPath,
          type: 'file',
          content,
          description: desc,
          unixPermissions:
            normalizeZipEntryPermissions(rule.unixPermissions) || templateEntry.unixPermissions,
        });
      }
      continue;
    }

    const outPath = rule.output || rule.source;
    if (!rule.source.startsWith('templates/')) {
      consumedFileSources.add(rule.source);
    }

    ensureDirectories(outPath, rule.directoryDescription);

    if (rule.mode === 'definition-yaml') {
      tree.push({
        path: outPath,
        type: 'file',
        content: renderDefinitionYamlWithCartridge(config, cartridge),
        description: rule.description || 'SUSE Edge Image Builder core definition recipe',
      });
      continue;
    }

    const fileEntry =
      cartridge.files[rule.source] ?? cartridge.templates[rule.source];
    if (!fileEntry) {
      throw new Error(`Cartridge rule references missing file "${rule.source}"`);
    }

    const shouldTemplate = rule.mode === 'template' || rule.source.endsWith('.tmpl');
    if (fileEntry.isBinary) {
      if (shouldTemplate) {
        throw new Error(
          `Cannot apply template rendering to binary file "${rule.source}". Use mode: "static" or omit mode.`
        );
      }
      const binBytes = getEntryBinaryBytes(fileEntry);
      const description = rule.description
        ? renderCartridgeTemplate(rule.description, ctx, { fragments: cartridge.fragments })
        : `Cartridge binary asset (${outPath})`;
      tree.push({
        path: outPath,
        type: 'file',
        isBinary: true,
        binaryBytes: binBytes,
        size: binBytes?.byteLength ?? 0,
        description,
        unixPermissions:
          normalizeZipEntryPermissions(rule.unixPermissions) || fileEntry.unixPermissions,
      });
      continue;
    }

    const content = shouldTemplate
      ? renderCartridgeTemplate(fileEntry.content, ctx, {
          fragments: cartridge.fragments,
        })
      : fileEntry.content;

    if (outPath === 'definition.yaml' && shouldTemplate) {
      try {
        const parsedYaml = yaml.load(content);
        if (!parsedYaml || typeof parsedYaml !== 'object') {
          throw new Error('Rendered definition.yaml must parse to a YAML mapping.');
        }
      } catch (err) {
        throw new Error(
          `Invalid YAML in custom definition.yaml (${rule.source}): ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    const description = rule.description
      ? renderCartridgeTemplate(rule.description, ctx, { fragments: cartridge.fragments })
      : `Cartridge file (${outPath})`;

    tree.push({
      path: outPath,
      type: 'file',
      content,
      description,
      unixPermissions:
        normalizeZipEntryPermissions(rule.unixPermissions) ||
        fileEntry.unixPermissions ||
        (outPath.endsWith('.sh') ? '755' : undefined),
    });
  }

  // Sweep any extra static/templated/binary files under cartridge/files/ not explicitly covered by a rule
  const remainingPaths = Object.keys(cartridge.files)
    .filter((p) => !consumedFileSources.has(p))
    .sort((a, b) => a.localeCompare(b));

  for (const relPath of remainingPaths) {
    const entry = cartridge.files[relPath];
    if (entry.isBinary) {
      ensureDirectories(relPath);
      const binBytes = getEntryBinaryBytes(entry);
      tree.push({
        path: relPath,
        type: 'file',
        isBinary: true,
        binaryBytes: binBytes,
        size: binBytes?.byteLength ?? 0,
        description: `Custom binary cartridge asset (${relPath})`,
        unixPermissions: entry.unixPermissions,
      });
      continue;
    }

    const isTmpl = relPath.endsWith('.tmpl');
    const outPath = isTmpl ? relPath.slice(0, -'.tmpl'.length) : relPath;
    ensureDirectories(outPath);

    const content = isTmpl
      ? renderCartridgeTemplate(entry.content, ctx, { fragments: cartridge.fragments })
      : entry.content;

    if (outPath === 'definition.yaml' && isTmpl) {
      try {
        const parsedYaml = yaml.load(content);
        if (!parsedYaml || typeof parsedYaml !== 'object') {
          throw new Error('Rendered definition.yaml must parse to a YAML mapping.');
        }
      } catch (err) {
        throw new Error(
          `Invalid YAML in custom definition.yaml (${relPath}): ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    tree.push({
      path: outPath,
      type: 'file',
      content,
      description: isTmpl
        ? `Custom templated cartridge file (${outPath})`
        : `Custom static cartridge file (${outPath})`,
      unixPermissions: entry.unixPermissions || (outPath.endsWith('.sh') ? '755' : undefined),
    });
  }

  tree.push(
    {
      path: 'CHANGELOG.md',
      type: 'file',
      content: appFooterFiles.changelog,
      description: 'Version and change history',
    },
    {
      path: 'LICENSE',
      type: 'file',
      content: appFooterFiles.license,
      description: 'GNU Affero General Public License v3.0 text',
    }
  );

  return tree;
}

/* ==============================================================================
 * 5. Browser IndexedDB Persistence & Same-Origin Cartridge Sync
 * ============================================================================== */

const IDB_NAME = 'hvpgg-cartridge-store';
const IDB_STORE = 'cartridges';
const IDB_KEY = 'active';

interface StoredCartridgeRecord {
  zipBytes: ArrayBuffer;
  source: LoadedCartridge['source'];
  savedAt: string;
  sha256: string;
}

function openCartridgeDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readStoredCartridgeFromDb(): Promise<LoadedCartridge | null> {
  const db = await openCartridgeDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.get(IDB_KEY);
      getReq.onsuccess = async () => {
        const record = getReq.result as StoredCartridgeRecord | undefined;
        db.close();
        if (!record || !record.zipBytes) {
          resolve(null);
          return;
        }
        try {
          const loaded = await parseCartridgeZip(new Uint8Array(record.zipBytes), record.source);
          loaded.loadedAt = record.savedAt || loaded.loadedAt;
          resolve(loaded);
        } catch {
          resolve(null);
        }
      };
      getReq.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveCartridgeToDb(cartridge: LoadedCartridge): Promise<void> {
  const db = await openCartridgeDb();
  if (!db) return;

  const zipBytes = await serializeCartridgeToZipBytes(cartridge);
  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);

  const record: StoredCartridgeRecord = {
    zipBytes: copy.buffer,
    source: cartridge.source,
    savedAt: cartridge.loadedAt,
    sha256: cartridge.sha256,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(record, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearStoredCartridgeFromDb(): Promise<void> {
  const db = await openCartridgeDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function isNewerCartridgeVersion(remoteVer: string, currentVer: string): boolean {
  if (!remoteVer || remoteVer === currentVer) return false;
  const parse = (v: string) => v.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const r = parse(remoteVer);
  const c = parse(currentVer);
  for (let i = 0; i < Math.max(r.length, c.length); i++) {
    const rp = r[i] || 0;
    const cp = c[i] || 0;
    if (rp > cp) return true;
    if (rp < cp) return false;
  }
  return false;
}

export async function fetchSameOriginCartridgeUpdate(
  currentCartridge: LoadedCartridge,
  sampleConfig: EIBConfigState,
  appFooterFiles: { changelog: string; license: string }
): Promise<{
  updated: boolean;
  cartridge?: LoadedCartridge;
  message: string;
}> {
  if (currentCartridge.source === 'local-override') {
    return {
      updated: false,
      message: `Custom local cartridge override v${currentCartridge.manifest.cartridgeVersion} is pinned. Reset to built-in to receive upstream cartridge updates.`,
    };
  }

  const verRes = await fetch(`./cartridge/version.json?_t=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
  });
  if (!verRes.ok) {
    return { updated: false, message: 'Cartridge metadata endpoint unavailable.' };
  }

  const meta = (await verRes.json()) as CartridgeVersionMetadata;
  if (!meta || typeof meta.cartridgeVersion !== 'string') {
    return { updated: false, message: 'Invalid cartridge metadata format.' };
  }

  if (meta.contractVersion > SUPPORTED_CARTRIDGE_CONTRACT_VERSION) {
    return {
      updated: false,
      message: `Remote cartridge v${meta.cartridgeVersion} requires contract v${meta.contractVersion} (update wizard app first).`,
    };
  }

  const hasNewerVersion = isNewerCartridgeVersion(
    meta.cartridgeVersion,
    currentCartridge.manifest.cartridgeVersion
  );
  const sameVersionDifferentHash =
    meta.cartridgeVersion === currentCartridge.manifest.cartridgeVersion &&
    Boolean(meta.sha256) &&
    meta.sha256 !== currentCartridge.sha256;

  if (!hasNewerVersion && !sameVersionDifferentHash) {
    return {
      updated: false,
      message: `Recipe cartridge v${currentCartridge.manifest.cartridgeVersion} is up to date.`,
    };
  }

  const zipRes = await fetch(`./cartridge/hvpgg-cartridge.zip?_t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!zipRes.ok) {
    throw new Error(`Failed fetching cartridge archive (${zipRes.status})`);
  }

  const zipBytes = new Uint8Array(await zipRes.arrayBuffer());
  const computedHash = await computeSha256Hex(zipBytes);
  if (meta.sha256 && computedHash !== meta.sha256) {
    throw new Error(
      `Cartridge SHA-256 verification failed (expected ${meta.sha256.slice(0, 12)}, got ${computedHash.slice(0, 12)}).`
    );
  }

  const parsed = await parseCartridgeZip(zipBytes, 'remote');
  // Dry-run render validation before activating
  renderDefinitionYamlWithCartridge(sampleConfig, parsed);
  buildWorkspaceTreeWithCartridge(sampleConfig, parsed, appFooterFiles);

  await saveCartridgeToDb(parsed);
  return {
    updated: true,
    cartridge: parsed,
    message: `Recipe cartridge updated silently to v${parsed.manifest.cartridgeVersion}.`,
  };
}
