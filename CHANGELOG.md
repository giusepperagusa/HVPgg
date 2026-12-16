# Changelog

All notable changes to HVPgg Wizard and the HVPgg (Hardware to Value Project "green generation") infrastructure platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.6.1] - 2026-12-15
### Changed & Documented
- **Built-in Contract Alignment & Modal Clarity (`AdvancedStackModal`)**: Upgraded `cartridge/cartridge.yaml` to `contractVersion: 2` (matching `SUPPORTED_CARTRIDGE_CONTRACT_VERSION = 2`) and updated `AdvancedStackModal` to display the loaded cartridge contract alongside the app's maximum supported contract (`(max v2)` when loading legacy `v1` cartridges) and full capability summary.
- **Packager Timestamps & Cartridge Docs (`scripts/pack-cartridge.ts`, `docs/CARTRIDGE.md`)**: Aligned reproducible ZIP timestamps (`2026-12-15`) and updated `docs/CARTRIDGE.md` schema examples to reflect the `contractVersion: 2` baseline with `v1` backward compatibility.
- **Version & Contract Governance (`AGENTS.md` Directive 4)**: Clarified distinct bump triggers for app SemVer (mandatory for GitHub Release CI/CD tagging in `.github/workflows/release.yml`), `cartridgeVersion` (Option A sync), and `contractVersion` (only when engine-to-cartridge capabilities change).

## [1.6.0] - 2026-12-15
### Added & Enhanced
- **Recipe Cartridge Contract v2 (`SUPPORTED_CARTRIDGE_CONTRACT_VERSION = 2`)**: Expanded `.zip` cartridge engine to support native binary assets (`.rpm`, `.tgz`, `.tar.gz`, tarballs), exact UNIX POSIX permissions (`755`, `600`, `400`) across packaging and export (`platform: 'UNIX'`), and Step 05 binary preview metadata (`TabExport.tsx`).
- **Full-Control `definition.yaml` & Dynamic `definitionOverrides`**: Added support for templated `files/definition.yaml` (`mode: "template"`) with client-side `yaml.load()` validation, `{{@ ... }}` evaluation inside `definitionOverrides` string fields, explicit `null` key deletion (e.g., `kubernetes: null`), and `.raw` image detection in `build.sh`.
- **Expanded Cartridge Authoring Docs (`docs/CARTRIDGE.md`)**: Documented official SUSE Edge / EIB / KIWI NG / NMState upstream guides, optional EIB & KIWI folder trees (`custom/scripts/`, `os-files/`, `certificates/`, `kiwi-config/{config.sh,images.sh,root/}`), `when` gating, and extreme customization tradeoffs/caveats.

## [1.5.0] - 2026-12-14
### Added & Architected
- **Universal ZIP Recipe Cartridge Architecture**: Decoupled low-level OS, SUSE EIB, Kiwi, NMState, Zypper repository, and `build.sh` implementation details into a universal `.zip` cartridge bundle (`cartridge/` tree packed into `public/cartridge/hvpgg-cartridge.zip` + `version.json`).
- **CSP-Safe `{{@ ... }}` Template & Branching Engine**: Implemented `src/utils/cartridgeTemplate.ts` (zero external dependencies, no `eval`) supporting variable filters, `if/elif/else` branching, loops (`each`), reusable fragment includes (`{{@include "..."}}`), and verbatim passthrough for static Helm/Bash files.
- **Same-Origin Sync & Local Override (`AdvancedStackModal`)**: Added `CartridgeContext` with IndexedDB caching for silent same-origin cartridge updates (Option A) plus **Load / Download / Reset Cartridge (.zip)** controls inside `AdvancedStackModal` (Option C).
- **Authoring & Templating Documentation (`docs/CARTRIDGE.md`)**: Added full documentation covering directory structure, `cartridge.yaml` routing rules, template filters, conditional branching, fragment reuse, and verification workflows across `README.md`, `AGENTS.md`, and `docs/`.

## [1.4.10] - 2026-12-13
### Changed
- **SUSE Edge 3.6.3 (Current Default) & 3.6.2 (Previous Stable) Baselines**: Updated `EDGE_VERSION_PRESETS`, `INITIAL_CONFIG_STATE`, `AdvancedStackModal`, and `docs/COMPONENTS.md` to track the official SUSE Edge 3.6.3 stack (`RKE2`/`K3s` `v1.35.9`, `EIB v1.3.4`, `SL Micro 6.2`, `Longhorn 1.11.3`, `MetalLB 0.15.3`, `Ingress-NGINX 4.15.1`, `Cilium v1.20.2`, `CoreDNS 1.14.6`, `pause:3.10`) and shifted the Previous Stable preset to SUSE Edge 3.6.2 (`RKE2`/`K3s` `v1.35.8`, `Longhorn 1.11.2`, `Cilium v1.19.6`).
- **Stream-Aware Registry Paths & Legacy Profile Migration**: Derived the `3.6` container registry stream cleanly for `registry.suse.com/edge/3.6/...` in `CONTAINER_IMAGES` and updated `normalizeEIBConfig()` so imported legacy `3.5`/`3.6` profiles map cleanly to `3.6.2`/`3.6.3`.

## [1.4.9] - 2026-12-13
### Fixed
- **Eliminated Chrome & Firefox Scroll-Boundary Trembling**: Locked the desktop viewport shell (`lg:h-dvh lg:overflow-hidden`) so vertical scrolling occurs strictly inside `<main>` (`lg:overflow-y-auto lg:overscroll-y-none lg:[scrollbar-gutter:stable]`). Moving `Header`, `TabsNav` (the 5-stage strip), and `BottomNavDock` outside the scrollport (`lg:static`) and removing `transition-all` / desktop `backdrop-filter` compositing prevents sticky-layer jitter during extreme top/bottom overscroll.
- **Stabilized Bottom Dock Attribution (`BottomNavDock.tsx`)**: Switched desktop bottom navigation to a balanced 3-column grid (`lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`) with opaque slate background and `whitespace-nowrap` on `"HVPgg • AGPL-3.0 • Independent Open Source Appliance"`, eliminating both Firefox APZ/WebRender glyph jitter and inter-tab horizontal shifting.
- **Step Scroll Reset & Thin Scrollbars**: Automatically resets `<main>` scroll to top on stage switches and applies consistent `scrollbar-width: thin` styling in Firefox alongside WebKit scrollbar rules.

## [1.4.8] - 2026-12-13
### Documented
- **Hosting, Distribution & Development Provenance**: Documented across `README.md`, `AGENTS.md`, `docs/HISTORY.md`, `docs/DEVELOPMENT.md`, `docs/PROVISIONING.md`, and `docs/SECURITY.md` that HVPgg Wizard was developed using Google AI Studio, compiles to a purely static bundle hostable on any web site, and has an updated live version generally made available shortly after each release at `https://hvpgg-wizard.ai.studio/`.

## [1.4.7] - 2026-12-13
### Added & Cross-Referenced
- **Community Governance (`docs/CODE_OF_CONDUCT.md`)**: Adopted Contributor Covenant 3.0 Code of Conduct with moderation reporting via GitHub Discussions.
- **Contribution Guide (`docs/CONTRIBUTING.md`)**: Added contributor onboarding referencing centralized documentation (`AGENTS.md`, `docs/`) and standard GitHub Issues, Discussions, Pull Requests, and verification steps.
- **Security Policy (`docs/SECURITY.md`)**: Documented strict latest-release-only support policy and private vulnerability reporting via GitHub Security Advisories, cross-referenced across `README.md`, `AGENTS.md`, `docs/DEVELOPMENT.md`, `docs/PROVISIONING.md`, and `docs/LAYOUT.md`.

## [1.4.6] - 2026-12-13
### Changed & Organized
- **Modular Documentation Hub (`docs/`)**: Created dedicated, centralized documentation modules (`docs/HISTORY.md`, `docs/LAYERS.md`, `docs/COMPONENTS.md`, `docs/LAYOUT.md`, `docs/PROVISIONING.md`, and `docs/DEVELOPMENT.md`) to eliminate duplication across top-level files.
- **Engineering Constitution (`AGENTS.md` & `CLAUDE.md`)**: Migrated core directives, target audience, and the maintenance/release checklist from `AI_MAINTENANCE_GUIDELINES.md` into `AGENTS.md`, added a `CLAUDE.md` symbolic link pointing to `AGENTS.md`, and removed `AI_MAINTENANCE_GUIDELINES.md`.
- **Streamlined `README.md`**: Removed duplicated architectural tables and component lists from `README.md`, preserving essential disclaimers, project overview, quickstart summary, and clean citations to `docs/` and `AGENTS.md`.

## [1.4.5] - 2026-11-09
### Changed & Hardened
- **Codified Directives for Future AI & Human Engineers**:
  - Expanded `AI_MAINTENANCE_GUIDELINES.md` with Directive 10 (Strict Accessibility Standards: keyboard navigation, visible focus rings, ARIA semantic roles, universal <kbd>Escape</kbd> dismissal via `useModalDismiss`), Directive 11 (Minimal Dependencies & Zero-Slop Discipline), and Directive 12 (Viewport Ergonomics & Responsive Clean UI Design).
  - Synchronized developer maintenance checklist and architecture directives in `README.md`.
- **Eliminated Elastic Screen Bouncing & Rubber-Banding**:
  - Configured standard W3C `overscroll-behavior-y: none` and `overscroll-behavior-x: none` on `html, body` in `src/index.css`.
  - Prevents the viewport from elastically bouncing beyond document boundaries on macOS trackpads, iOS Safari, and touchscreens, eliminating unsightly white/empty gaps over the top and below the bottom without JavaScript hacks or layout compromises.

## [1.4.4] - 2026-11-09
### Changed & Consolidated
- **Deduplicated Stage Navigation**: Removed duplicate Back and Next buttons from the scrollable form bodies of Steps 01, 02, 03, 04, and 05, establishing the persistent bottom dock as the single authoritative navigation bar.
- **Unified Bottom Bar & Ghost Footer Elimination**: Merged the project copyright, AGPL-3.0 license trigger, and non-affiliation notice directly into `BottomNavDock`, completely removing the lower secondary footer that previously only appeared on extreme scroll.
- **Removed Redundant Step 01 Component Engine Placeholder**: Eliminated the redundant "Component Engine" button from the left side of the bottom dock on Step 01, leaving the canonical access path inside Step 01's form body ("Looking for specific component versions? Open Advanced Stack Overrides").
- **Deduplicated Dialog Tooltips**: Retained Documentation and About modal launchers in the primary header and removed redundant duplicates from the bottom dock to ensure clean, consistent tooltips and clear visual hierarchy.

## [1.4.3] - 2026-11-09
### Changed & Enhanced
- **Responsive Sticky Header & Stage Navigation**:
  - Implemented responsive top positioning: on desktop/laptop displays (`lg:` breakpoint), the primary header and the 5-stage progression bar stick seamlessly to the top (`lg:sticky lg:top-0` and `lg:sticky lg:top-[72px]`), keeping current stage context and progress checkmarks always in view.
  - On mobile/tablet screens (`< 1024px`), both bars scroll naturally with standard document flow, preserving 100% of vertical screen height for form inputs, network configuration, and on-screen keyboards.
- **Docked Stage Navigation Bar (`BottomNavDock`)**:
  - Introduced a streamlined bottom navigation dock with quick Back / Next stage advancement buttons and dynamic stage indicator (`Stage 0X / 05`).
  - Relocated secondary launcher shortcuts (Hardware Guide, Lineage & About, Component Engine Overrides) into the navigation dock to reduce top-of-page visual clutter while remaining accessible at all times.

## [1.4.2] - 2026-11-09
### Changed & Refined
- **Header De-cluttering**: Removed the standalone "Online" connectivity badge and the "Free / Commercial" mode badge from the header. The mode is already summarized inside the Profile Management dialog.
- **Integrated Update Checker & Connectivity State**: Merged online connectivity detection directly into the "Check for Updates" button. When offline, the button is automatically disabled with explanatory tooltip hints (`Offline - update check unavailable`), streamlining header indicators into a single intuitive action.
- **Universal Escape Key Modal Dismissal**: Integrated `useModalDismiss` across all modal dialogs (`AboutModal`, `DocsModal`, `AdvancedStackModal`, `ProfileManagerModal`, `ProfileConflictModal`, and `PWAUpdateNotification`), allowing immediate keyboard exit via the `Esc` key.
- **Keyboard Navigation & Accessibility (a11y)**: Ensured comprehensive keyboard focus rings, standard button types, ARIA labels, and logical form tab order across wizard stages and modals.

## [1.4.1] - 2026-11-08
### Changed & Pruned
- **Dependency Audit & Pruning**: Removed unused runtime and build packages (`@google/genai`, `motion`, `express`, `dotenv`, and `@types/express`), reducing bundle surface and avoiding unnecessary dependencies.
- **Component & License Catalog Synchronized**: Updated in-app package catalog and documentation in `AboutModal` to mirror the streamlined dependency tree.
- **Always-Visible Supportability Notice**: Added an explicit, persistent warning box inside the "Enterprise Production" card on Step 01 to emphasize that commercial supportability must be verified directly with SUSE even when utilizing valid SCC credentials.
- **Project Suite vs. Provisioning Tool Distinction**: Formally distinguished between the overarching *HVPgg* project (which encompasses the 6-layer architecture, future software selections, and installed systems) and *HVPgg Wizard* (the client-side browser app for kickstarting infrastructure ISO generation via EIB).
- **Metadata Alignment**: Updated `metadata.json`, `<title>`, and documentation headers to reflect *HVPgg Wizard*.

## [1.4.0] - 2026-11-07
### Changed & Evolved
- **Project Re-scope to HVPgg (Hardware to Value Project "green generation")**:
  - Redefined project mission: providing an opinionated, complete, ready-to-be-used on-premises IT infrastructure appliance for Small-to-very-very-Small Business enterprises with minimal/nonexistent IT teams, focused on pure business value.
  - Documented full evolutionary lineage: HVP (Heretic oVirt Project: legacy virtualization & AD) → HVPng (heterogeneous Fedora CoreOS + K3s, high complexity) → HVPgg (green generation: turnkey automated SUSE-technology-flavoured stack).
- **6-Layer Value Stack Architecture Model**:
  - Established the architectural blueprint spanning Layer 1 (Base OS), Layer 2 (K8s Foundation with embedded-etcd quorum), Layer 3 (Identity & Access Management with OIDC), Layer 4 (Cloud Workspace & Collaboration Suite), Layer 5 (Business ERP & Core Data Services), and Layer 6 (Fleet Device Management / MDM).
- **User-Centric Wizard Redesign**:
  - Restructured the primary wizard into 5 practical steps: Hardware Scale (01), Appliance Identity (02), Security & Updates (03), Value Stack Roadmap (04), and Build Appliance (05).
  - Elevated user-known facts (machine count, resource tier, network IPs, support tier) to the foreground, relegating technical engine names to subtitles.
- **Decoupled Technical Stack Dialog**:
  - Introduced the on-demand `AdvancedStackModal` ("Component Engine & Technical Overrides") for low-level version tags, CNI selectors, and upstream Edge 3.6/3.5 baseline presets with one-click restore.

## [1.3.4] - 2026-11-07
### Changed & Centralized
- **Centralized Parameter & Defaults Repository**: Centralized all built-in parameters, URLs, filenames, container images, package manifests, and checksums in `src/config/eibDefaults.ts` to ensure ease of long-term maintenance, auditing, and upgrading.
- **Version-Agnostic Leap Immutable Naming**: Streamlined top-level card titles, mode pill badges, and documentation from specific version numbers to generic "openSUSE Leap Immutable", keeping specific point release versions strictly confined to granular detail and override panels.

## [1.3.3] - 2026-11-06
### Changed & Upgraded
- **openSUSE Leap Immutable Base OS**: Replaced Free Mode base OS baseline with openSUSE Leap in immutable mode, incorporating transactional-update and btrfs snapshot support for appliance immutability.
- **SUSE Kiwi Appliance Recipe Modernization**: Updated containerized Kiwi pre-patch configuration (`kiwi-config/config.xml`) to include `patterns-base-transactional`, `transactional-update`, `btrfsprogs`, and `snapper` packages alongside public Leap OSS and update channels.
- **Dynamic Repository Injection**: Injected `.repo` file in exported workspace bundles standardized to `rpms/opensuse-leap.repo`, tracking official openSUSE Leap package and update trees.
- **Base Image ISO Standard**: Standardized Free Mode base image ISO identifier in `definition.yaml` to `leap-base.iso` with verified installer URLs and checksums.
- **EIB Layering Integrity**: Downstream Edge Image Builder layering (RKE2/K3s, CNI network plugins, Helm charts, air-gapped embedded artifact registry, storage target, and 1/3-node NMState network profiles) remains completely preserved and untouched.

## [1.3.2] - 2026-11-06
### Changed & Hardened
- **Embedded-etcd Quorum Topology Enforcement**: Restricted selectable cluster configurations strictly to either 1 Node (Single-Node Appliance / Solo Control-Plane + Worker) or 3 Nodes (HA Quorum Cluster with 3 unified Control-Plane + Worker nodes), completely disallowing invalid 2-node configurations that lack Raft quorum fault tolerance.
- **Unified Server Roles**: All active nodes in both 1-node and 3-node configurations run as unified control-plane + worker nodes with embedded etcd (`role: 'master'`, `type: 'server'`).
- **Brand Neutrality Decoupling**: Removed the green "Community" badge and shield from the page header to prevent false impressions of tiered commercial editions.
- **About Modal Tab Bar Stability**: Added `shrink-0` and `min-h-0` flexbox constraints to prevent the tabs bar from shrinking or becoming unusable when viewing extensive tabs like Full Changelog or License.

## [1.3.1] - 2026-11-05
### Changed & Decoupled
- **Project Identity & Trademark Decoupling**: Removed bare "SUSE" branding from project titles, page titles, HTML metadata, manifest headers, exported ZIP bundle filenames, and distribution tarballs.
- **Explicit Technical Attribution**: Kept legitimate technical references to official technologies (e.g., "for SUSE EIB", "openSUSE Leap Micro", "SLE Micro", "SUSE Customer Center", "SUSE Kiwi").
- **Prominent Non-Affiliation Disclaimers**: Added explicit legal notices in `README.md`, in-app About dialog, and Docs modal clarifying non-affiliation, non-endorsement, and absence of warranty or support path.
- **Commercial Supportability Advisories**: Added specific advisory notes in documentation and in the commercial SCC configuration panel advising users to verify commercial supportability directly with SUSE even when utilizing valid SCC credentials.
- **Export & Artifact Renaming**:
  - Exported recipe ZIP: `eib-recipe-${mode}-${k8s}-${arch}-${timestamp}.zip`
  - Output ISO: `edge-image-${mode}-${k8s}-${arch}.iso`
  - Profile bundle: `eib-profiles-bundle-${timestamp}.yaml`
  - GitHub release tarballs: `eib-pea-dist-v${VERSION}.tar.gz` and `eib-pea-src-v${VERSION}.tar.gz`
- **Dual-Format Compatibility**: Profile envelope formats safely accept both `eib-profile` (current) and legacy `suse-eib-profile` signatures without breaking existing user files or local storage caches.

## [1.3.0] - 2026-11-05
### Added
- **Multi-Profile Management**: Save unlimited configuration profiles in browser memory with custom names, comments, and fast switching without losing wizard states.
- **Zero-Binary Profile Serialization**: Clean, lightweight profile exports containing all form parameters without large binary ISO blobs.
- **Human-Editable Commented YAML**: Full export and import in standard YAML (`.eib-profile.yaml`) enriched with descriptive documentation and security notices for easy inspection and manual editing.
- **Web Crypto AES-256-GCM Encryption**: Optional enterprise-grade client-side encryption using PBKDF2 (100,000 iterations, SHA-256) and AES-GCM to protect cluster tokens, root passwords, and SCC registration credentials.
- **Collision Detection & Diff Comparison**: Smart import conflict engine detecting existing profile names, presenting a side-by-side diff table with changed-field filtering, and offering Overwrite, Keep Both (Rename), or Cancel options.
- **Future-Proof Backward Compatibility**: Automatic schema normalization (`normalizeEIBConfig`) ensuring older profile exports gracefully backfill missing attributes with safe production defaults.
- **Multi-Profile Backup Bundles**: Export and import complete profile collections in a single commented or encrypted archive.

## [1.2.0] - 2026-11-04
### Added
- **Total Offline Execution (Workbox Precaching)**: Full offline service worker caching (`sw.js`) allowing the app to run completely air-gapped without internet connectivity.
- **Automated Online Update Detection**: Proactive update polling (15-minute background interval, network reconnect, and focus/tab visibility change triggers) and immediate feedback.
- **Interactive Update Notification & Controlled Reload**: High-visibility update banner with single-click skip-waiting activation to prevent losing in-progress recipe inputs.
- **Manual "Check for Updates" Diagnostics**: Real-time update check in Header and About dialog querying both `version.json` and service worker byte-diffing.
- **In-App PWA Installation**: Prominent "Install App" button and native iOS Safari "Add to Home Screen" step-by-step guidance modal.
- **Cache-Bypass SW Registration**: Registered with `updateViaCache: 'none'` to overcome aggressive browser HTTP caching of service worker scripts.

## [1.1.1] - 2026-11-04
### Fixed
- **Markdown Tree Formatting**: Fixed README.md Section 3 directory tree formatting by removing backslash-escaped code fences so the full tree and commands render as readable multiline code blocks across all markdown parsers.
- **GitHub Actions Lockfile & Runner Hardening**: Generated and committed `package-lock.json`, aligned `esbuild` dependency with Vite 8 (`^0.28.0`), updated action runners to `ubuntu-24.04`, and added fallback npm dependency caching via `actions/cache@v4` with resilient `npm ci || npm install --legacy-peer-deps`.

## [1.1.0] - 2026-11-04
### Added
- **Subpath Deployment Flexibility**: PWA and assets configured with relative base paths (`./`) enabling publishing at any subpath or nested directory on any generic web server (Apache, Nginx, Caddy, Cloudflare Pages, GitHub Pages).
- **Comprehensive Package & License Matrix**: Interactive catalog of all runtime, development, and CDN libraries with versions, purposes, and open-source licenses inside the About dialog.
- **Embedded Changelog Viewer**: Full in-app release history tab integrated directly into the user interface.
- **Automated CI/CD & GitHub Actions Release Pipeline**: Complete workflow (`.github/workflows/release.yml`) to compile TypeScript, run unit tests, create compressed tarballs, and publish version-tagged GitHub releases.
- **AI Coding Assistant Constitution**: Comprehensive `AI_GUIDELINES.md` guide for maintaining, extending, and re-creating the application from scratch.

## [1.0.0] - 2026-11-04
### Added
- **Interactive EIB Recipe Wizard**:
  - 5-step intuitive progressive workflow: Environment, Versions, Kubernetes, Nodes/Storage, and Export.
- **Dual Environment Modes**:
  - Community **Free Mode** (openSUSE Leap Micro) with public mirror RPM repo generation and bypass of commercial registration checks.
  - Enterprise **Commercial Mode** (SLE Micro) with SCC credentials, authenticated curl fallback downloads, and commercial repo injection.
- **ARM64 (aarch64) Multi-Architecture Support**:
  - Dynamic URL and SHA-256 hash swapping for 64-bit ARM hardware.
  - Automated QEMU user-static emulation registration (`multiarch/qemu-user-static`) in `build.sh` for cross-compilation on x86_64 host machines.
- **Containerized SUSE Kiwi Pre-Patching Pipeline**:
  - Optional toggle to pre-compile a freshly patched base ISO via containerized `kiwi-builder` (`registry.suse.com/edge/[VERSION]/kiwi-builder`).
  - Scaffolding of `kiwi-config/config.xml` in exported ZIP bundle.
- **Multi-Node NMState Declarations (Up to 3 Nodes)**:
  - Granular hardware MAC address binding and static IP/gateway/DNS configuration.
  - Outputs individual `network/*.yaml` files in valid NMState schema.
- **Target Storage Device Specification**:
  - Unattended installation disk target selector for `/dev/nvme0n1`, `/dev/sda`, `/dev/vda`, or custom device paths.
- **Enterprise Corporate Proxy Layer**:
  - HTTP, HTTPS, and No Proxy parameters with optional basic authentication.
  - Passed cleanly into host environment and container runtime `-e` flags.
- **Supply-Chain Integrity & Security**:
  - Strict Subresource Integrity (SRI) on external CDN scripts.
  - Embedded SHA-256 verification via `sha256sum --check --status` in `build.sh`.
  - In-browser local ISO file hash validator using the streaming Web Crypto API (`crypto.subtle.digest`).
- **PWA & Accessibility**:
  - Full PWA manifest, service worker caching, and in-app install prompt with iOS Safari guide.
  - Automatic adaptation to dark/light/high-contrast settings with manual 4-way switcher.
  - Full AGPL-3.0 licensing headers and embedded license modal.
