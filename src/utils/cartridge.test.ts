/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Unit tests for the declarative Cartridge template engine, universal .zip
 * packaging, static passthrough, conditional routing, and bash/YAML validation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import * as yaml from 'js-yaml';
import JSZip from 'jszip';
import { INITIAL_CONFIG_STATE } from '../types/eib.ts';
import { renderCartridgeTemplate } from './cartridgeTemplate.ts';
import {
  buildWorkspaceTreeWithCartridge,
  parseCartridgeZip,
  renderDefinitionYamlWithCartridge,
} from './cartridgeLoader.ts';
import { generateChangelogMarkdown, generateLicenseText } from './eibGenerator.ts';

test('cartridgeTemplate renders branching, loops, filters, and includes without Bash/Helm collisions', () => {
  const template = `#!/usr/bin/env bash
HELM_EXPR="{{ .Values.ingress.enabled }}"
BASH_VAR="\${HOST_ARCH:-x86_64}"
{{@if mode == 'rke2' && cni in ['cilium', 'calico']}}
{{@include "fragments/banner.sh"}}
{{@elif mode == 'k3s'}}
echo "k3s"
{{@else}}
echo "other"
{{@/if}}
{{@each items as item}}
item[{{@ @index }}]={{@ item | shellQuote }}
{{@/each}}
`;

  const rendered = renderCartridgeTemplate(
    template,
    {
      mode: 'rke2',
      cni: 'cilium',
      label: "Node 'Alpha'",
      items: ['eth0', "eth'1"],
    },
    {
      fragments: {
        'fragments/banner.sh': 'echo "Engine: {{@ mode | upper }} ({{@ label | shellQuote }})"\n',
      },
    }
  );

  assert.match(rendered, /HELM_EXPR="\{\{ \.Values\.ingress\.enabled \}\}"/);
  assert.match(rendered, /BASH_VAR="\$\{HOST_ARCH:-x86_64\}"/);
  assert.match(rendered, /echo "Engine: RKE2 \('Node '\\''Alpha'\\'''\)"/);
  assert.match(rendered, /item\[0\]='eth0'/);
  assert.match(rendered, /item\[1\]='eth'\\''1'/);
});

test('public/cartridge/hvpgg-cartridge.zip parses, matches version.json SHA-256, and passes bash -n & YAML checks', async () => {
  const root = process.cwd();
  const zipPath = path.join(root, 'public', 'cartridge', 'hvpgg-cartridge.zip');
  const verPath = path.join(root, 'public', 'cartridge', 'version.json');

  const zipBytes = new Uint8Array(fs.readFileSync(zipPath));
  const versionJson = JSON.parse(fs.readFileSync(verPath, 'utf8'));

  const cartridge = await parseCartridgeZip(zipBytes, 'remote');
  assert.equal(cartridge.manifest.cartridgeVersion, versionJson.cartridgeVersion);
  assert.equal(cartridge.sha256, versionJson.sha256);

  const scenarios = [
    INITIAL_CONFIG_STATE,
    {
      ...INITIAL_CONFIG_STATE,
      environmentMode: 'commercial' as const,
      targetArch: 'aarch64' as const,
      kiwiPrepatch: true,
      scc: { regCode: 'TEST-REG', email: 'ops@example.com', sccUrl: 'https://scc.suse.com' },
      proxy: {
        enabled: true,
        httpProxy: 'http://proxy.corp:8080',
        httpsProxy: 'http://proxy.corp:8080',
        noProxy: 'localhost,127.0.0.1',
        authEnabled: true,
        username: 'u1',
        password: 'p1',
      },
      nodes: {
        ...INITIAL_CONFIG_STATE.nodes,
        node2: { ...INITIAL_CONFIG_STATE.nodes.node2, enabled: true },
        node3: { ...INITIAL_CONFIG_STATE.nodes.node3, enabled: true },
      },
    },
  ];

  const footer = {
    changelog: generateChangelogMarkdown(),
    license: generateLicenseText(),
  };

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hvpgg-cartridge-test-'));
  try {
    for (let i = 0; i < scenarios.length; i++) {
      const cfg = scenarios[i];
      const defYaml = renderDefinitionYamlWithCartridge(cfg, cartridge);
      const parsedDef = yaml.load(defYaml) as Record<string, unknown>;
      assert.equal(parsedDef.apiVersion, '1.0');

      const tree = buildWorkspaceTreeWithCartridge(cfg, cartridge, footer);
      const buildFile = tree.find((f) => f.path === 'build.sh');
      assert.ok(buildFile?.content);
      assert.equal(buildFile.unixPermissions, '755');

      const tmpSh = path.join(tmpDir, `build-${i}.sh`);
      fs.writeFileSync(tmpSh, buildFile.content);
      execFileSync('bash', ['-n', tmpSh]);

      const nmstateFiles = tree.filter((f) => f.path.startsWith('network/node') && f.type === 'file');
      assert.equal(nmstateFiles.length, cfg.nodes.node2.enabled ? 3 : 1);
      for (const nf of nmstateFiles) {
        const parsedNet = yaml.load(nf.content || '') as Record<string, unknown>;
        assert.ok(Array.isArray(parsedNet.interfaces));
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('custom local cartridge .zip supports parent wrapper folder, static Helm passthrough, and custom executable scripts', async () => {
  const zip = new JSZip();
  const baseManifest = yaml.load(
    fs.readFileSync(path.join(process.cwd(), 'cartridge', 'cartridge.yaml'), 'utf8')
  ) as Record<string, unknown>;

  zip.file('cartridge/cartridge.yaml', yaml.dump(baseManifest));
  zip.file(
    'cartridge/files/build.sh',
    '#!/usr/bin/env bash\necho "{{@ config.versions.k8sEngine | upper }}"\n',
    { unixPermissions: '755' }
  );
  zip.file('cartridge/files/manifests/helm-charts.yaml', '# empty\n');
  zip.file('cartridge/files/rpms/opensuse-leap.repo', '[oss]\n');
  zip.file('cartridge/files/rpms/sle-micro.repo', '[sle]\n');
  zip.file('cartridge/files/kiwi-config/config.xml', '<image/>\n');
  zip.file('cartridge/files/README.md', '# Custom\n');
  zip.file('cartridge/templates/nmstate-node.yaml.tmpl', 'interfaces: []\n');
  // Static files not declared in cartridge.yaml should auto-sweep verbatim
  zip.file(
    'cartridge/files/manifests/custom-helm.yaml',
    'apiVersion: v1\nkind: ConfigMap\ndata:\n  val: "{{ .Values.keepMeIntact }}"\n'
  );
  zip.file(
    'cartridge/files/custom/scripts/10-firewall.sh',
    '#!/usr/bin/env bash\necho "${PORT:-443}"\n',
    { unixPermissions: '755' }
  );

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const loaded = await parseCartridgeZip(bytes, 'local-override');
  const tree = buildWorkspaceTreeWithCartridge(INITIAL_CONFIG_STATE, loaded, {
    changelog: '# CL',
    license: 'AGPL',
  });

  const helm = tree.find((f) => f.path === 'manifests/custom-helm.yaml');
  assert.ok(helm?.content?.includes('{{ .Values.keepMeIntact }}'));

  const customScript = tree.find((f) => f.path === 'custom/scripts/10-firewall.sh');
  assert.ok(customScript?.content?.includes('${PORT:-443}'));
  assert.equal(customScript?.unixPermissions, '755');

  const build = tree.find((f) => f.path === 'build.sh');
  assert.match(build?.content || '', /echo "RKE2"/);
});

test('cartridge preserves binary assets byte-for-byte and exact POSIX permissions (600, 400, 755)', async () => {
  const zip = new JSZip();
  const baseManifest = yaml.load(
    fs.readFileSync(path.join(process.cwd(), 'cartridge', 'cartridge.yaml'), 'utf8')
  ) as Record<string, unknown>;

  const rules = [...((baseManifest.files as Array<Record<string, unknown>>) || [])];
  rules.push({
    source: 'os-files/etc/ssh/ca_key',
    output: 'os-files/etc/ssh/ca_key',
    mode: 'static',
    unixPermissions: '400',
  });
  rules.push({
    source: 'kiwi-config/config.sh',
    output: 'kiwi-config/config.sh',
    mode: 'static',
    unixPermissions: '755',
    when: 'config.kiwiPrepatch',
  });
  baseManifest.files = rules;

  // Arbitrary binary bytes containing NUL, invalid UTF-8 high bytes, etc.
  const rpmBytes = new Uint8Array([0xed, 0xab, 0xee, 0xdb, 0x00, 0xff, 0x80, 0x13, 0x37, 0x00, 0x42]);
  const tgzBytes = new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0x00, 0xde, 0xad, 0xbe, 0xef]);

  zip.file('cartridge.yaml', yaml.dump(baseManifest));
  zip.file('files/build.sh', '#!/usr/bin/env bash\necho ok\n', { unixPermissions: '755' });
  zip.file('files/manifests/helm-charts.yaml', '# empty\n');
  zip.file('files/rpms/opensuse-leap.repo', '[oss]\n');
  zip.file('files/rpms/sle-micro.repo', '[sle]\n');
  zip.file('files/kiwi-config/config.xml', '<image/>\n');
  zip.file('files/kiwi-config/config.sh', '#!/usr/bin/env bash\necho kiwi\n', { unixPermissions: '755' });
  zip.file('files/README.md', '# Custom\n');
  zip.file('templates/nmstate-node.yaml.tmpl', 'interfaces: []\n');
  zip.file('files/rpms/custom-driver.rpm', rpmBytes);
  zip.file('files/kubernetes/helm/charts/app-1.0.0.tgz', tgzBytes);
  zip.file('files/os-files/etc/secret.token', 'super-secret\n', { unixPermissions: '600' });
  zip.file('files/os-files/etc/ssh/ca_key', 'PRIVATE KEY MATERIAL\n');

  const bytes = await zip.generateAsync({ type: 'uint8array', platform: 'UNIX' });
  const loaded = await parseCartridgeZip(bytes, 'local-override');
  const tree = buildWorkspaceTreeWithCartridge(INITIAL_CONFIG_STATE, loaded, {
    changelog: '# CL',
    license: 'AGPL',
  });

  const rpmEntry = tree.find((f) => f.path === 'rpms/custom-driver.rpm');
  assert.equal(rpmEntry?.isBinary, true);
  assert.deepEqual(rpmEntry?.binaryBytes, rpmBytes);

  const tgzEntry = tree.find((f) => f.path === 'kubernetes/helm/charts/app-1.0.0.tgz');
  assert.equal(tgzEntry?.isBinary, true);
  assert.deepEqual(tgzEntry?.binaryBytes, tgzBytes);

  const secretToken = tree.find((f) => f.path === 'os-files/etc/secret.token');
  assert.equal(secretToken?.unixPermissions, '600');

  const caKey = tree.find((f) => f.path === 'os-files/etc/ssh/ca_key');
  assert.equal(caKey?.unixPermissions, '400');

  // kiwi-config/config.sh gated out when kiwiPrepatch=false, included when true
  assert.equal(tree.some((f) => f.path === 'kiwi-config/config.sh'), false);
  const treeWithKiwi = buildWorkspaceTreeWithCartridge(
    { ...INITIAL_CONFIG_STATE, kiwiPrepatch: true },
    loaded,
    { changelog: '# CL', license: 'AGPL' }
  );
  const kiwiScript = treeWithKiwi.find((f) => f.path === 'kiwi-config/config.sh');
  assert.equal(kiwiScript?.unixPermissions, '755');
});

test('dynamic definitionOverrides supports template interpolation and null deletion, and custom definition.yaml.tmpl overrides schema cleanly', async () => {
  const baseManifest = yaml.load(
    fs.readFileSync(path.join(process.cwd(), 'cartridge', 'cartridge.yaml'), 'utf8')
  ) as Record<string, unknown>;

  // 1. Strategy A: definition-yaml + dynamic definitionOverrides + null key deletion
  const zipA = new JSZip();
  const manifestA = {
    ...baseManifest,
    definitionOverrides: {
      apiVersion: '1.2',
      image: {
        imageType: "{{@if config.targetArch == 'aarch64'}}raw{{@else}}iso{{@/if}}",
        outputImageName: 'custom-{{@ config.targetArch }}.img',
      },
      kubernetes: null,
    },
  };
  zipA.file('cartridge.yaml', yaml.dump(manifestA));
  zipA.file('files/build.sh', '#!/usr/bin/env bash\n');
  zipA.file('files/manifests/helm-charts.yaml', '# empty\n');
  zipA.file('files/rpms/opensuse-leap.repo', '[oss]\n');
  zipA.file('files/rpms/sle-micro.repo', '[sle]\n');
  zipA.file('files/kiwi-config/config.xml', '<image/>\n');
  zipA.file('files/README.md', '# A\n');
  zipA.file('templates/nmstate-node.yaml.tmpl', 'interfaces: []\n');

  const parsedA = await parseCartridgeZip(await zipA.generateAsync({ type: 'uint8array' }), 'local-override');
  const armCfg = { ...INITIAL_CONFIG_STATE, targetArch: 'aarch64' as const };
  const defA = yaml.load(renderDefinitionYamlWithCartridge(armCfg, parsedA)) as Record<string, unknown>;
  assert.equal(defA.apiVersion, '1.2');
  assert.equal((defA.image as Record<string, unknown>).imageType, 'raw');
  assert.equal((defA.image as Record<string, unknown>).outputImageName, 'custom-aarch64.img');
  assert.equal('kubernetes' in defA, false);

  // 2. Strategy B: Full-control templated definition.yaml.tmpl + hostname NMState output
  const zipB = new JSZip();
  const rulesB = (baseManifest.files as Array<Record<string, unknown>>).map((r) => {
    if (r.mode === 'definition-yaml') {
      return { source: 'definition.yaml.tmpl', output: 'definition.yaml', mode: 'template' };
    }
    if (r.forEach === 'activeNodes') {
      return { ...r, output: 'network/{{@ item.hostname }}.yaml' };
    }
    return r;
  });
  zipB.file('cartridge.yaml', yaml.dump({ ...baseManifest, files: rulesB }));
  zipB.file(
    'files/definition.yaml.tmpl',
    `# Custom full-control EIB template
apiVersion: "1.3"
image:
  imageType: "{{@if config.targetArch == 'aarch64'}}raw{{@else}}iso{{@/if}}"
  baseImage: {{@ baseImageName | yamlScalar }}
  arch: {{@ config.targetArch | yamlScalar }}
operatingSystem:
  packages:
    packageList:
{{@each defaults.osPackages as pkg}}
      - {{@ pkg | yamlScalar }}
{{@/each}}
`
  );
  zipB.file('files/build.sh', '#!/usr/bin/env bash\n');
  zipB.file('files/manifests/helm-charts.yaml', '# empty\n');
  zipB.file('files/rpms/opensuse-leap.repo', '[oss]\n');
  zipB.file('files/rpms/sle-micro.repo', '[sle]\n');
  zipB.file('files/kiwi-config/config.xml', '<image/>\n');
  zipB.file('files/README.md', '# B\n');
  zipB.file('templates/nmstate-node.yaml.tmpl', 'interfaces: []\n');

  const parsedB = await parseCartridgeZip(await zipB.generateAsync({ type: 'uint8array' }), 'local-override');
  const defBText = renderDefinitionYamlWithCartridge(armCfg, parsedB);
  const defB = yaml.load(defBText) as Record<string, unknown>;
  assert.equal(defB.apiVersion, '1.3');
  assert.equal((defB.image as Record<string, unknown>).imageType, 'raw');
  assert.equal('kubernetes' in defB, false);

  const treeB = buildWorkspaceTreeWithCartridge(armCfg, parsedB, { changelog: '# CL', license: 'AGPL' });
  assert.ok(treeB.some((f) => f.path === 'network/edge-node-01.yaml'));
  assert.equal(treeB.find((f) => f.path === 'definition.yaml')?.content, defBText);

  // Invalid YAML inside custom definition.yaml.tmpl should fail validation loudly
  const zipBad = new JSZip();
  zipBad.file('cartridge.yaml', yaml.dump({ ...baseManifest, files: rulesB }));
  zipBad.file('files/definition.yaml.tmpl', 'apiVersion: "1.3"\n  badIndent: [unclosed\n');
  zipBad.file('files/build.sh', '#!/usr/bin/env bash\n');
  zipBad.file('files/manifests/helm-charts.yaml', '# empty\n');
  zipBad.file('files/rpms/opensuse-leap.repo', '[oss]\n');
  zipBad.file('files/rpms/sle-micro.repo', '[sle]\n');
  zipBad.file('files/kiwi-config/config.xml', '<image/>\n');
  zipBad.file('files/README.md', '# Bad\n');
  zipBad.file('templates/nmstate-node.yaml.tmpl', 'interfaces: []\n');

  const parsedBad = await parseCartridgeZip(await zipBad.generateAsync({ type: 'uint8array' }), 'local-override');
  assert.throws(() => renderDefinitionYamlWithCartridge(INITIAL_CONFIG_STATE, parsedBad), /Invalid YAML/);

  // contractVersion 2 is accepted; contractVersion 3 is rejected
  const zipV2 = new JSZip();
  zipV2.file('cartridge.yaml', yaml.dump({ ...baseManifest, contractVersion: 2 }));
  zipV2.file('files/build.sh', '#!/usr/bin/env bash\n');
  const parsedV2 = await parseCartridgeZip(await zipV2.generateAsync({ type: 'uint8array' }), 'local-override');
  assert.equal(parsedV2.manifest.contractVersion, 2);

  const zipV3 = new JSZip();
  zipV3.file('cartridge.yaml', yaml.dump({ ...baseManifest, contractVersion: 3 }));
  const v3Bytes = await zipV3.generateAsync({ type: 'uint8array' });
  await assert.rejects(
    () => parseCartridgeZip(v3Bytes, 'local-override'),
    /Incompatible cartridge contractVersion=3/
  );
});

