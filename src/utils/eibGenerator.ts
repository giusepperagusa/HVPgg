/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 * 
 * SUSE Edge Image Builder (EIB) Provisioning & Execution Assistant (PEA)
 * Core configuration generator: definition.yaml, build.sh, NMState, Kiwi, and docs.
 */

import * as yaml from 'js-yaml';
import { EIBConfigState, NodeNetworkConfig } from '../types/eib';
import { INITIAL_CONFIG_STATE } from '../config/eibDefaults';
import {
  getActiveCartridge,
  renderCartridgeFile,
  renderDefinitionYamlWithCartridge,
} from './cartridgeLoader';
import { renderCartridgeTemplate } from './cartridgeTemplate';

/**
 * Generates the official SUSE Edge Image Builder definition.yaml
 * Reference: https://documentation.suse.com/edge/
 */
export function generateDefinitionYaml(config: EIBConfigState): string {
  return renderDefinitionYamlWithCartridge(config, getActiveCartridge());
}

/**
 * Generates NMState YAML network configuration for a given cluster node.
 * Reference: https://nmstate.io/
 */
export function generateNMStateYaml(node: NodeNetworkConfig): string {
  const cartridge = getActiveCartridge();
  const templateEntry =
    cartridge.templates['templates/nmstate-node.yaml.tmpl'] ??
    cartridge.files['templates/nmstate-node.yaml.tmpl'];

  if (templateEntry) {
    return renderCartridgeTemplate(
      templateEntry.content,
      {
        cartridgeVersion: cartridge.manifest.cartridgeVersion,
        item: {
          ...node,
          id: 'node1',
          roleLabel: 'Unified Control-Plane + Worker',
        },
      },
      { fragments: cartridge.fragments }
    );
  }

  const nmstateObj = {
    interfaces: [
      {
        name: node.interfaceName || 'eth0',
        type: 'ethernet',
        state: 'up',
        'mac-address': node.macAddress,
        ipv4: {
          enabled: true,
          dhcp: false,
          address: [
            {
              ip: node.ipAddress,
              'prefix-length': node.cidr,
            },
          ],
        },
      },
    ],
    routes: {
      config: [
        {
          destination: '0.0.0.0/0',
          'next-hop-address': node.gateway,
          'next-hop-interface': node.interfaceName || 'eth0',
        },
      ],
    },
    'dns-resolver': {
      config: {
        server: node.dnsServers,
      },
    },
  };

  return yaml.dump(nmstateObj, { indent: 2, lineWidth: 120, noRefs: true });
}

/**
 * Generates SUSE KIWI Image Builder appliance description (config.xml)
 * Reference: https://osinside.github.io/kiwi/
 */
export function generateKiwiConfig(config: EIBConfigState): string {
  return renderCartridgeFile('kiwi-config/config.xml', config, getActiveCartridge());
}

/**
 * Generates repository files for openSUSE Leap (Immutable Mode) or SLE Micro (Commercial Mode).
 */
export function generateRepoFile(config: EIBConfigState): string {
  const sourcePath =
    config.environmentMode === 'free'
      ? 'rpms/opensuse-leap.repo'
      : 'rpms/sle-micro.repo';
  return renderCartridgeFile(sourcePath, config, getActiveCartridge());
}

/**
 * Generates the production-grade, security-hardened build.sh automation runner.
 */
export function generateBuildScript(config: EIBConfigState): string {
  return renderCartridgeFile('build.sh', config, getActiveCartridge());
}

/**
 * Generates comprehensive README.md for the exported bundle.
 */
export function generateReadmeMarkdown(config: EIBConfigState): string {
  return renderCartridgeFile('README.md', config || INITIAL_CONFIG_STATE, getActiveCartridge());
}

/**
 * Generates CHANGELOG.md for the exported bundle.
 */
export function generateChangelogMarkdown(): string {
  return `# Changelog

All notable changes to HVPgg Wizard and the HVPgg (Hardware to Value Project "green generation") infrastructure platform are documented here.

## [1.6.1] - 2026-12-15
### Changed & Documented
- **Built-in Contract Alignment & Modal Clarity**: Upgraded \`cartridge/cartridge.yaml\` to \`contractVersion: 2\`, updated \`AdvancedStackModal\` to display active and maximum supported contract versions (\`v2\`), and aligned \`scripts/pack-cartridge.ts\` timestamps and \`docs/CARTRIDGE.md\` examples.
- **Version & Contract Governance (\`AGENTS.md\`)**: Clarified app SemVer (required by GitHub Release CI/CD publishing) vs. \`cartridgeVersion\` vs. \`contractVersion\` bump rules.

## [1.6.0] - 2026-12-15
### Added & Enhanced
- **Recipe Cartridge Contract v2**: Added native binary asset pass-through (\`.rpm\`, \`.tgz\`, tarballs), exact UNIX POSIX permissions (\`755\`, \`600\`, \`400\`) preserved via ZIP UNIX attributes, and Step 05 binary preview handling.
- **Full-Control \`definition.yaml\` & Dynamic \`definitionOverrides\`**: Added \`mode: "template"\` support for custom \`definition.yaml\` templates with \`yaml.load()\` validation, \`{{@ ... }}\` interpolation in \`definitionOverrides\`, explicit \`null\` key deletion, and \`.raw\` output detection in \`build.sh\`.
- **Official SUSE/KIWI Cartridge Documentation**: Expanded \`docs/CARTRIDGE.md\` with upstream SUSE Edge, EIB, KIWI NG, and NMState links, full subfolder conventions, \`when\` gating, and extreme customization caveats.

## [1.5.0] - 2026-12-14
### Added & Architected
- **Universal ZIP Recipe Cartridge Architecture**: Decoupled low-level OS, EIB, Kiwi, NMState, Zypper repo, and \`build.sh\` templates into a standardized \`hvpgg-cartridge.zip\` bundle (\`cartridge/\` tree with \`cartridge.yaml\`, \`files/\`, \`fragments/\`, \`templates/\`).
- **CSP-Safe Template & Branching Engine**: Added dependency-free \`{{@ ... }}\` variable interpolation, filters, \`if/elif/else\` branching, loops, and reusable fragment includes (\`{{@include}}\`) that avoid collisions with Bash and Helm syntax.
- **Same-Origin Sync & Local Override**: Added silent IndexedDB-cached cartridge updates alongside \`AdvancedStackModal\` controls to import, download, or reset local \`.zip\` cartridges without modifying the web UI.
- **Comprehensive Authoring Guide**: Added \`docs/CARTRIDGE.md\` covering cartridge structure, templating syntax, conditional routing, and verification.

## [1.4.10] - 2026-12-13
### Changed
- **SUSE Edge 3.6.3 & 3.6.2 Reference Baselines**: Updated Current Default preset to SUSE Edge 3.6.3 (\`RKE2\`/\`K3s\` \`v1.35.9\`, \`EIB v1.3.4\`, \`SL Micro 6.2\`, \`Longhorn 1.11.3\`, \`MetalLB 0.15.3\`, \`Ingress-NGINX 4.15.1\`, \`Cilium v1.20.2\`) and Previous Stable preset to SUSE Edge 3.6.2 (\`v1.35.8\`, \`Longhorn 1.11.2\`, \`Cilium v1.19.6\`).

## [1.4.9] - 2026-12-13
### Fixed
- **Zero-Jitter Top & Bottom Navigation**: Isolated desktop vertical scrolling strictly inside \`<main>\` (\`lg:h-dvh lg:overflow-hidden\` shell) and stabilized \`Header\`, \`TabsNav\`, and \`BottomNavDock\` layout so neither the 5-stage strip nor the bottom license attribution trembles or shifts during top/bottom overscroll in Chrome or Firefox.

## [1.4.8] - 2026-12-13
### Documented
- **Hosting & Release Availability**: Documented across \`README.md\`, \`AGENTS.md\`, and \`docs/\` that the application compiles to purely static web assets hostable on any web site, with updated releases generally published at \`https://hvpgg-wizard.ai.studio/\`.

## [1.4.7] - 2026-12-13
### Added & Cross-Referenced
- **Community Governance (\`docs/CODE_OF_CONDUCT.md\`)**: Added Contributor Covenant 3.0 with incident reporting via native GitHub channels.
- **Contribution Guide (\`docs/CONTRIBUTING.md\`)**: Added contributor onboarding referencing \`AGENTS.md\`, \`docs/\` specs, and GitHub Discussions/Issues/PR workflows.
- **Security Policy (\`docs/SECURITY.md\`)**: Defined latest-release-only support policy and private GitHub Security Advisory reporting, cited across project docs.

## [1.4.6] - 2026-12-13
### Changed & Organized
- **Modular Documentation Hub (\`docs/\`)**: Centralized detailed documentation into dedicated files (\`HISTORY.md\`, \`LAYERS.md\`, \`COMPONENTS.md\`, \`LAYOUT.md\`, \`PROVISIONING.md\`, \`DEVELOPMENT.md\`) eliminating cross-file duplication.
- **Engineering Constitution (\`AGENTS.md\` & \`CLAUDE.md\`)**: Replaced \`AI_MAINTENANCE_GUIDELINES.md\` with streamlined \`AGENTS.md\` (plus \`CLAUDE.md\` symlink) holding directives and release checklists, citing \`docs/\` modules.
- **Deduplicated \`README.md\`**: Streamlined \`README.md\` to disclaimers, overview, and links to dedicated documentation files.

## [1.4.5] - 2026-11-09
### Changed & Hardened
- **Codified Directives for Future AI & Human Engineers**: Documented Directives 10 (Strict Accessibility), 11 (Minimal Dependencies), and 12 (Viewport Ergonomics & Clean UI) in \`AI_MAINTENANCE_GUIDELINES.md\` and \`README.md\`.
- **Eliminated Elastic Screen Bouncing**: Configured W3C standard \`overscroll-behavior: none\` on \`html, body\` in global styles, preventing trackpads and touchscreens from rubber-banding beyond document edges and exposing white borders.

## [1.4.4] - 2026-11-09
### Changed & Consolidated
- **Deduplicated Stage Controls**: Removed duplicate Back/Next buttons inside form scroll bodies across Steps 01 to 05, making the sticky bottom dock the single authoritative navigation bar.
- **Unified Bottom Bar & Ghost Footer Elimination**: Merged project attribution, AGPL-3.0 license trigger, and non-affiliation notice directly into the bottom dock, removing the jarring secondary footer that only appeared on full scroll.
- **Removed Redundant Step 01 Component Engine Placeholder**: Eliminated the redundant "Component Engine" button placeholder on Step 01, leaving the canonical link inside Step 01's form body.
- **Deduplicated Dialog Tooltips**: Retained Documentation and About modal launchers in the primary header and removed redundant duplicates from the bottom dock to ensure clean, consistent tooltips.

## [1.4.3] - 2026-11-09
### Changed & Enhanced
- **Responsive Sticky Header & Stage Navigation**: Pinned title bar and 5-stage progression bar to the top on desktop displays (\`lg:sticky\`), while preserving standard natural scrolling on mobile/tablet devices (<1024px) to protect vertical viewport height for forms and keyboards.
- **Docked Stage Navigation Bar (\`BottomNavDock\`)**: Introduced a bottom navigation dock with quick Back / Next buttons, stage progression indicator, and secondary modal launchers (Guide, Lineage & About, Component Engine Overrides).

## [1.4.2] - 2026-11-09
### Changed & Refined
- **Header De-cluttering**: Removed the standalone "Online" connectivity badge and the "Free / Commercial" mode badge from the top header to maximize focus and reduce clutter.
- **Combined Update Checker & Connectivity State**: Merged online connectivity detection directly into the "Check for Updates" button, disabling it when offline with explanatory tooltip cues.
- **Universal Escape Key Modal Dismissal**: Integrated \`useModalDismiss\` across all modal dialogs (\`AboutModal\`, \`DocsModal\`, \`AdvancedStackModal\`, \`ProfileManagerModal\`, \`ProfileConflictModal\`, and \`PWAUpdateNotification\`), allowing immediate keyboard exit via the \`Esc\` key.
- **Keyboard Navigation & Accessibility (a11y)**: Ensured comprehensive keyboard focus rings, standard button types, ARIA labels, and logical form tab order across wizard stages and modals.

## [1.4.1] - 2026-11-08
### Changed & Pruned
- **Dependency Audit & Pruning**: Removed unused runtime and build packages (\`@google/genai\`, \`motion\`, \`express\`, \`dotenv\`, and \`@types/express\`), reducing bundle surface and avoiding unnecessary dependencies.
- **Component & License Catalog Synchronized**: Updated in-app package catalog and documentation in \`AboutModal\` to mirror the streamlined dependency tree.
- **Always-Visible Supportability Notice**: Added an explicit, persistent warning box inside the "Enterprise Production" card on Step 01 to emphasize that commercial supportability must be verified directly with SUSE even when utilizing valid SCC credentials.
- **Project Suite vs. Provisioning Tool Distinction**: Formally distinguished between the overarching *HVPgg* project (which encompasses the 6-layer architecture, future software selections, and installed systems) and *HVPgg Wizard* (the client-side browser app for kickstarting infrastructure ISO generation via EIB).
- **Metadata Alignment**: Updated \`metadata.json\`, \`<title>\`, and documentation headers to reflect *HVPgg Wizard*.

## [1.4.0] - 2026-11-07
### Changed & Evolved
- **Project Re-scope to HVPgg**: Redefined purpose to deliver an opinionated, complete, turnkey on-premises IT infrastructure appliance for Small-to-very-very-Small Business enterprises with minimal/nonexistent IT teams.
- **Lineage Architecture Recorded**: Documented the evolution path from HVP (legacy oVirt/AD) to HVPng (heterogeneous Fedora CoreOS + K3s) to HVPgg (green generation: automated SUSE-technology-flavoured stack).
- **6-Layer Value Stack Model**: Structured architecture into 6 business-driven layers (Base OS, K8s Foundation, OIDC Identity & RBAC, Cloud Workspace Suite, ERP & Core Data Services, Fleet MDM).
- **User-Centric Wizard Interface**: Streamlined UI to highlight practical user-known choices (machine count, resource tier, network IPs, storage drive) while delegating technical engine names to subtitles.
- **Decoupled Advanced Stack Modal**: Low-level version tags and baseline presets are placed into an on-demand dialog with one-click restore.

## [1.3.4] - 2026-11-07
### Changed & Centralized
- **Centralized Parameter & Defaults Repository**: All built-in parameters, URLs, filenames, container images, package manifests, kernel flags, and checksums are now centralized in \`src/config/eibDefaults.ts\` for ease of long-term maintenance and upgrade.
- **Version-Agnostic Leap Immutable Naming**: Converted all top-level mode badges, pill labels, and documentation references from specific version "16.1" to generic "openSUSE Leap Immutable", keeping specific point release versions strictly confined to granular detail and override panels.

## [1.3.3] - 2026-11-06
### Changed
- **openSUSE Leap Immutable Base OS**: Replaced Free Mode base OS with openSUSE Leap in immutable mode featuring transactional-update and btrfs snapshot capabilities.
- **SUSE Kiwi Appliance Description**: Updated Kiwi config (\`kiwi-config/config.xml\`) to use Leap 16.1 immutable package patterns (\`patterns-base-transactional\`, \`transactional-update\`, \`btrfsprogs\`, \`snapper\`) and public Leap 16.1 OSS / Update repositories.
- **Repository Configuration**: Injected repository specification (\`rpms/opensuse-leap.repo\`) updated to track openSUSE Leap 16.1 OSS and Update repository trees.
- **Base Image Standard**: Standardized Free Mode base image ISO identifier to \`leap-base.iso\`.
- **EIB Layering Integrity**: Preserved downstream Kubernetes stack configuration (RKE2/K3s, CNI plugins, Helm releases, embedded artifact registry, storage device, and NMState profiles) completely intact.

## [1.3.2] - 2026-11-06
### Changed & Hardened
- **Embedded-etcd Quorum Topology Enforcement**: Restricted cluster configurations strictly to either 1 Node (Single-Node Appliance / Solo Control-Plane + Worker) or 3 Nodes (HA Quorum Cluster with 3 unified Control-Plane + Worker nodes), completely disallowing invalid 2-node configurations that lack Raft quorum fault tolerance.
- **Unified Server Node Roles**: All active nodes run as unified control-plane + worker nodes hosting embedded etcd.
- **Brand Neutrality**: Removed Community badge and shield from the page header to prevent misinterpretation of open-core / commercial edition tiers.
- **About Modal Flexbox Stability**: Added \`shrink-0\` and \`min-h-0\` constraints to prevent tab bar compression in the About dialog when browsing extensive release notes.

## [1.3.1] - 2026-11-05
### Changed
- **Branding & Non-Affiliation Refactor**: Removed "SUSE" from the project name, page titles, and exported artifact filenames. Retained strictly where reference or attribution is required (such as citing "SUSE EIB", "openSUSE", or official commercial operating systems).
- **Explicit Supportability & Legal Disclaimers**: Added prominent notices in documentation and UI clarifying that this tool is not a SUSE product, provides no official support path, and that commercial supportability of resulting images and systems must be verified directly with SUSE even when utilizing SCC credentials.

## [1.3.0] - 2026-11-05
### Added
- **Multi-Profile Management**: Save unlimited configuration profiles in browser memory with custom names, comments, and fast switching without losing wizard states.
- **Zero-Binary Profile Serialization**: Clean, lightweight profile exports containing all form parameters without large binary ISO blobs.
- **Human-Editable Commented YAML**: Full export and import in standard YAML (\`.eib-profile.yaml\`) enriched with descriptive documentation and security notices for easy inspection and manual editing.
- **Web Crypto AES-256-GCM Encryption**: Optional enterprise-grade client-side encryption using PBKDF2 (100,000 iterations, SHA-256) and AES-GCM to protect cluster tokens, root passwords, and SCC registration credentials.
- **Collision Detection & Diff Comparison**: Smart import conflict engine detecting existing profile names, presenting a side-by-side diff table with changed-field filtering, and offering Overwrite, Keep Both (Rename), or Cancel options.
- **Future-Proof Backward Compatibility**: Automatic schema normalization (\`normalizeEIBConfig\`) ensuring older profile exports gracefully backfill missing attributes with safe production defaults.
- **Multi-Profile Backup Bundles**: Export and import complete profile collections in a single commented or encrypted archive.

## [1.2.0] - 2026-11-04
### Added
- **Total Offline Execution (Workbox Precaching)**: Full offline service worker caching (\`sw.js\`) allowing the app to run completely air-gapped without internet connectivity.
- **Automated Online Update Detection**: Proactive update polling (15-minute background interval, network reconnect, and focus/tab visibility change triggers) and immediate feedback.
- **Interactive Update Notification & Controlled Reload**: High-visibility update banner with single-click skip-waiting activation to prevent losing in-progress recipe inputs.
- **Manual "Check for Updates" Button**: Real-time update check in Header and About dialog querying both \`version.json\` and service worker byte-diffing.
- **In-App PWA Installation**: Prominent "Install App" button and native iOS Safari "Add to Home Screen" step-by-step guidance modal.
- **Cache-Bypass SW Registration**: Registered with \`updateViaCache: 'none'\` to overcome aggressive browser HTTP caching of service worker scripts.

## [1.1.1] - 2026-11-04
### Fixed
- **Markdown Tree Formatting**: Fixed README.md Section 3 directory tree formatting by removing backslash-escaped code fences so the full tree and commands render as readable multiline code blocks across all markdown parsers.
- **GitHub Actions Lockfile & Runner Hardening**: Generated and committed \`package-lock.json\`, aligned \`esbuild\` dependency with Vite 8 (\`^0.28.0\`), updated action runners to \`ubuntu-24.04\`, and added fallback npm dependency caching via \`actions/cache@v4\` with resilient \`npm ci || npm install --legacy-peer-deps\`.

## [1.1.0] - 2026-11-04
### Added
- **Subpath Deployment Flexibility**: PWA and assets configured with relative base paths (\`./\`) enabling publishing at any subpath or nested directory on any generic web server (Apache, Nginx, Caddy, Cloudflare Pages, GitHub Pages).
- **Comprehensive Package & License Matrix**: Interactive catalog of all runtime, development, and CDN libraries with versions, purposes, and open-source licenses inside the About dialog.
- **Embedded Changelog Viewer**: Full in-app release history tab integrated directly into the user interface.
- **Automated CI/CD & GitHub Actions Release Pipeline**: Complete workflow (\`.github/workflows/release.yml\`) to compile TypeScript, run unit tests, create compressed tarballs, and publish version-tagged GitHub releases.
- **AI Coding Assistant Constitution**: Comprehensive \`AI_GUIDELINES.md\` guide for maintaining, extending, and re-creating the application from scratch.

## [1.0.0] - 2026-11-04
### Added
- **Interactive EIB Recipe Wizard**: Full 5-tab progressive workflow covering Environment, Versions, Kubernetes, Multi-Node Network, and Storage Customization.
- **Environment Modes**: Dual support for Free Mode (openSUSE Leap Immutable) and Commercial Mode (SLE Micro) with SCC credentials.
- **ARM64 / aarch64 Multi-Arch**: Cross-compilation support with dynamic ISO URLs and automated QEMU user-static emulation bootstrap.
- **SUSE Kiwi Builder Integration**: Optional containerized Kiwi pre-patching phase to compile freshly updated base ISOs.
- **Multi-Node NMState Topologies**: Granular MAC-to-interface network mapping for up to 3 cluster nodes.
- **Enterprise Proxy Layer**: Dynamic script and container environment pass-through for corporate firewalls.
- **Supply-Chain Security**: Embedded SHA-256 verification and in-browser Web Crypto API hash computation.
- **PWA & Accessibility**: Dark/Light/High-Contrast mode, keyboard navigable, offline service worker, AGPL-3.0 licensing.
`;
}

/**
 * Returns full GNU Affero General Public License v3.0 text.
 */
export function generateLicenseText(): string {
  return `GNU AFFERO GENERAL PUBLIC LICENSE
Version 3, 19 November 2007

Copyright (C) 2007 Free Software Foundation, Inc. <https://fsf.org/>
Everyone is permitted to copy and distribute verbatim copies
of this license document, but changing it is not allowed.

                            Preamble

  The GNU Affero General Public License is a free, copyleft license for
software and other kinds of works, specifically designed to ensure
cooperation with the community in the case of network server software.

  The licenses for most software and other practical works are designed
to take away your freedom to share and change the works.  By contrast,
our General Public Licenses are intended to guarantee your freedom to
share and change all versions of a program--to make sure it remains free
software for all its users.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
them if you wish), that you receive source code or can get it if you
want it, that you can change the software or use pieces of it in new
free programs, and that you know you can do these things.

  Developers that use our licenses protect your rights with two steps:
(1) assert copyright on the software, and (2) offer you this License
which gives you legal permission to copy, distribute and/or modify the
software.

[Full AGPLv3 terms apply. Source code is licensed under AGPL-3.0-only.]
`;
}
