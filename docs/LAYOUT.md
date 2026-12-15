# Repository Layout & Exported Bundle Structure

This document provides the complete file structure and module mapping for the **HVPgg Wizard** repository as well as the structure of the workspace `.zip` bundles it generates.

---

## 1. Repository File Structure & Component Mapping

```text
├── .github/workflows/
│   └── release.yml                # CI lint, test, tarball packaging & GitHub Releases
├── cartridge/                     # Human-editable recipe cartridge source tree (scripts, XML, repos, fragments)
│   ├── cartridge.yaml             # Metadata, non-UI OS defaults, definition overrides & file routing rules
│   ├── files/                     # Workspace files mirrored into exported bundles (build.sh, config.xml, .repo, README)
│   ├── fragments/                 # Reusable Bash/config partials included via {{@include "..."}}
│   └── templates/                 # Multi-instance templates (e.g., per-node NMState YAML)
├── docs/                          # Centralized modular documentation hub
│   ├── CARTRIDGE.md               # Cartridge authoring, {{@ ... }} templating, branching & fragment guide
│   ├── CODE_OF_CONDUCT.md         # Contributor Covenant 3.0 community standards & GitHub reporting
│   ├── COMPONENTS.md              # Tested Edge baselines, defaults hub & dependency catalog
│   ├── CONTRIBUTING.md            # Standard GitHub contribution channels, PR workflow & checks
│   ├── DEVELOPMENT.md             # Setup, rebuild from scratch, CI/CD & upstream references
│   ├── HISTORY.md                 # Project mission, scope distinction & HVP -> HVPng -> HVPgg lineage
│   ├── LAYERS.md                  # 6-Layer HVPgg Value Stack architecture specification
│   ├── LAYOUT.md                  # THIS FILE: Repository & exported workspace mapping
│   ├── PROVISIONING.md            # Domain logic, quorum, Kiwi, QEMU, proxy, crypto & PWA details
│   └── SECURITY.md                # Supported version policy & private GitHub Security Advisory process
├── public/
│   ├── cartridge/                 # Canonical same-origin runtime cartridge artifacts (auto-packed)
│   │   ├── hvpgg-cartridge.zip    # Precached & syncable ZIP cartridge bundle
│   │   └── version.json           # Cartridge version, contractVersion & SHA-256 metadata
│   ├── icon.svg                   # Vector brand emblem (Hexagon Edge Chameleon)
│   ├── icon-render.html           # Asset rendering helper page for raster PWA icons
│   ├── pwa-192x192.png            # PWA standard mobile icon
│   ├── pwa-512x512.png            # PWA high-res launch icon
│   ├── pwa-maskable-512x512.png   # Maskable Android icon with safe padding
│   ├── apple-touch-icon.png       # iOS Safari 180x180 PNG icon
│   ├── version.json               # JSON metadata polled for live PWA update detection
│   └── manifest.webmanifest       # W3C PWA manifest with relative ./ start_url & scope
├── src/
│   ├── config/
│   │   ├── builtinCartridge.ts    # Auto-generated synchronous built-in cartridge seed (via scripts/pack-cartridge.ts)
│   │   └── eibDefaults.ts         # Single source of truth for UI-visible Edge presets, URLs, hashes & layers
│   ├── components/
│   │   ├── Header.tsx             # Responsive top bar, profiles button, update/online status, themes & modal triggers
│   │   ├── TabsNav.tsx            # 5-stage wizard step navigator (static on desktop shell, scrollable horizontally on <1024px)
│   │   ├── BottomNavDock.tsx      # Unified bottom dock (Back/Next, balanced centered stage counter & AGPL-3.0 attribution)
│   │   ├── TabDeploymentScale.tsx # Step 01: Hardware scale (1 vs 3 nodes), resource footprint, support tier & arch
│   │   ├── TabApplianceIdentity.tsx # Step 02: Hostnames, network static IPs/MACs, DNS, credentials & target disk
│   │   ├── TabSecurityAutomation.tsx # Step 03: Corporate proxy, Kiwi OS refresh pipeline & technical summary
│   │   ├── TabValueStackRoadmap.tsx # Step 04: Interactive 6-Layer HVPgg Value Stack roadmap
│   │   ├── TabExport.tsx          # Step 05: Live workspace file explorer, Web Crypto ISO SHA-256 verifier & ZIP export
│   │   ├── AboutModal.tsx         # AGPL-3.0 license, project lineage, package catalog & full changelog tabs
│   │   ├── DocsModal.tsx          # In-app air-gap deployment & hardware quickstart guide
│   │   ├── AdvancedStackModal.tsx # On-demand low-level Edge baseline presets, K8s tags, CNI & Recipe Cartridge overrides
│   │   ├── ProfileManagerModal.tsx # Save, load, rename, duplicate, export & import YAML/encrypted profiles
│   │   ├── ProfileConflictModal.tsx # Side-by-side field diff & 3-way collision resolver for imported profiles
│   │   ├── PWAUpdateNotification.tsx # Non-disruptive update prompt, offline notice & iOS install guide
│   │   ├── TabEnvironment.tsx     # [Legacy pre-1.4.0] Retained for reference; superseded by Step 01/03
│   │   ├── TabVersions.tsx        # [Legacy pre-1.4.0] Retained for reference; superseded by AdvancedStackModal
│   │   ├── TabKubernetes.tsx      # [Legacy pre-1.4.0] Retained for reference; superseded by AdvancedStackModal
│   │   └── TabNodesStorage.tsx    # [Legacy pre-1.4.0] Retained for reference; superseded by TabApplianceIdentity
│   ├── context/
│   │   ├── CartridgeContext.tsx   # IndexedDB cartridge store, same-origin sync & Option C .zip import/export/reset
│   │   └── PWAContext.tsx         # Service worker lifecycle, update polling, skip-waiting & online detection
│   ├── hooks/
│   │   ├── useModalDismiss.ts     # Universal Escape key listener hook integrated across all dialogs
│   │   ├── usePWAInstall.ts       # Deferred beforeinstallprompt capture & iOS/standalone detection
│   │   ├── useProfiles.ts         # Multi-profile CRUD persistence in localStorage & legacy migration
│   │   └── useTheme.ts            # Dark, light, high-visibility contrast & system auto theme controller
│   ├── types/
│   │   ├── cartridge.ts           # Cartridge manifest, defaults, routing rules & contract version schemas
│   │   ├── eib.ts                 # Strict TypeScript domain models, config state & preset types
│   │   └── profile.ts             # Profile metadata, import/export envelopes & diff result schemas
│   ├── utils/
│   │   ├── cartridgeLoader.ts     # Universal .zip cartridge parser, validator, IDB store & workspace builder
│   │   ├── cartridgeTemplate.ts   # Zero-dep, CSP-safe {{@ ... }} templating, branching, filters & fragment engine
│   │   ├── eibGenerator.ts        # Cartridge-backed delegates for definition.yaml, build.sh, NMState, Kiwi, README & CHANGELOG
│   │   ├── eibGenerator.test.ts   # Node test runner suite verifying YAML/script/quorum/cartridge output & bash -n
│   │   ├── profileCrypto.ts       # Web Crypto API AES-256-GCM + PBKDF2 passphrase encryption/decryption
│   │   ├── profileSerializer.ts   # Commented YAML & encrypted profile serialization + normalizeEIBConfig()
│   │   ├── profileSerializer.test.ts # Unit tests for profile encryption, collision diffing & schema normalization
│   │   └── zipExporter.ts         # In-memory JSZip workspace tree builder & browser file download trigger
│   ├── App.tsx                    # Top-level view orchestrator, isolated desktop scroll shell, state & modal wiring
│   ├── index.css                  # Tailwind CSS v4 directives, W3C overscroll containment, scrollbar & contrast rules
│   └── main.tsx                   # React 19 mount entry point
├── scripts/
│   └── pack-cartridge.ts          # Packs ./cartridge/ into public/cartridge/*.zip + version.json + builtinCartridge.ts
├── AGENTS.md                      # Master engineering constitution & directives for AI/human developers
├── CLAUDE.md                      # Symbolic link -> AGENTS.md
├── CHANGELOG.md                   # SemVer release history
├── LICENSE                        # GNU Affero General Public License v3.0
├── README.md                      # Top-level project overview, disclaimer & documentation index
├── index.html                     # Entry HTML with relative PWA links & SRI-pinned CDN scripts
├── metadata.json                  # App identity & capabilities manifest
├── package.json                   # Package manifest, scripts & SemVer version
├── tsconfig.json                  # TypeScript strict compiler settings
└── vite.config.ts                 # Vite bundler config with relative base './' & VitePWA plugin
```

---

## 2. Exported Workspace ZIP Bundle Structure

When the operator exports a configuration from Step 05 (**Build Appliance**), `zipExporter.ts` and `eibGenerator.ts` compile the following self-contained directory tree in browser memory:

```text
eib-recipe-<mode>-<k8s>-<arch>-<timestamp>.zip
├── definition.yaml            # Edge Image Builder master recipe specification
├── build.sh                   # Hardened automated runner script (chmod 755)
├── manifests/
│   └── helm-charts.yaml       # Pre-configured Helm release declarations (MetalLB, Longhorn, Ingress, etc.)
├── network/
│   ├── node1.yaml             # Node 1 NMState network definition (Unified Control-Plane + Worker)
│   ├── node2.yaml             # Node 2 NMState network definition (included in 3-node HA quorum)
│   └── node3.yaml             # Node 3 NMState network definition (included in 3-node HA quorum)
├── rpms/
│   └── opensuse-leap.repo     # Public Leap OSS & Update repos (or sle-micro.repo in Commercial Mode)
├── kiwi-config/               # Included when containerized SUSE Kiwi pre-patch pipeline is enabled
│   └── config.xml             # Kiwi XML 7.4 appliance description
├── README.md                  # Generated host execution guide & bundle checksum summary
├── CHANGELOG.md               # Embedded release changelog
└── LICENSE                    # GNU Affero General Public License v3.0
```

---

## Related Documentation

- [Developer & AI Constitution](../AGENTS.md)
- [Cartridge Authoring, Templating & Branching](./CARTRIDGE.md)
- [Project Mission & Evolutionary Lineage](./HISTORY.md)
- [Tested Component Baselines & Defaults](./COMPONENTS.md)
- [Technical Provisioning & Domain Workflows](./PROVISIONING.md)
