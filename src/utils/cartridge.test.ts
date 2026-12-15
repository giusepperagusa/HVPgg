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
    'cartridge/files/combustion/10-firewall.sh',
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

  const comb = tree.find((f) => f.path === 'combustion/10-firewall.sh');
  assert.ok(comb?.content?.includes('${PORT:-443}'));
  assert.equal(comb?.unixPermissions, '755');

  const build = tree.find((f) => f.path === 'build.sh');
  assert.match(build?.content || '', /echo "RKE2"/);
});
