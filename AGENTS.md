# Engineering & AI Assistant Constitution (`HVPgg` / `HVPgg Wizard`)

> **Target Audience**: Human Maintainers and AI Coding Assistants (`AGENTS.md` / `CLAUDE.md`)  
> **Applicable Version**: `1.4.6+`  
> **Project License**: `AGPL-3.0-only`  
> **Compliance**: W3C PWA, WCAG Keyboard & ARIA Accessibility, POSIX/Bash Hardening, SUSE Edge 3.6.3/3.6.2 EIB & Kiwi Specifications

This file is the **master operational constitution** for maintaining and extending **HVPgg** (*Hardware to Value Project "green generation"*) and **HVPgg Wizard** (the static, client-side provisioning app developed using **Google AI Studio**). Every human contributor and AI assistant MUST follow the hard directives and checklist below.

---

## Centralized Documentation Index

All project background, layer specifications, component baselines, workflows, and file maps are deduplicated into dedicated modules under [`docs/`](./docs/):

- **[`docs/HISTORY.md`](./docs/HISTORY.md)** — Project mission, `HVPgg` vs. `HVPgg Wizard` scope distinction, and evolutionary lineage (`HVP` → `HVPng` → `HVPgg`).
- **[`docs/LAYERS.md`](./docs/LAYERS.md)** — The 6-layer HVPgg Value Stack architecture (`active` core vs. `modular-ready` business layers).
- **[`docs/COMPONENTS.md`](./docs/COMPONENTS.md)** — Tested SUSE Edge baselines, centralized defaults hub ([`src/config/eibDefaults.ts`](./src/config/eibDefaults.ts)), container images, and pruned dependency catalog.
- **[`docs/LAYOUT.md`](./docs/LAYOUT.md)** — Repository directory structure, source file mapping, and exported `.zip` workspace layout.
- **[`docs/CARTRIDGE.md`](./docs/CARTRIDGE.md)** — Decoupled `.zip` recipe cartridge structure, `{{@ ... }}` templating syntax, branching, and authoring workflow.
- **[`docs/PROVISIONING.md`](./docs/PROVISIONING.md)** — Environment modes, 1/3-node Raft quorum, NMState, QEMU ARM64 emulation, Kiwi, proxy, AES-GCM profile crypto, and PWA update mechanics.
- **[`docs/DEVELOPMENT.md`](./docs/DEVELOPMENT.md)** — Build/test commands, rebuild-from-scratch recipe, static hosting & CI/CD release workflow, and upstream links.
- **[`docs/CONTRIBUTING.md`](./docs/CONTRIBUTING.md)** — Contribution workflow via GitHub Issues, Discussions, and Pull Requests.
- **[`docs/CODE_OF_CONDUCT.md`](./docs/CODE_OF_CONDUCT.md)** — Contributor Covenant 3.0 standards and GitHub moderation reporting.
- **[`docs/SECURITY.md`](./docs/SECURITY.md)** — Latest-version support policy and private GitHub Security Advisory disclosure process.

---

## Inviolable Architectural Directives (Hard Constraints)

### Directive 1: 100% Stateless, Static & Client-Side Only
- **No Backend Database or Telemetry**: Never introduce backend persistence, server-side runtime dependencies, cloud databases, tracking beacons, or external analytics calls.
- **In-Memory Execution**: State management, Web Crypto AES-GCM encryption, YAML generation, and `.zip` compilation MUST execute strictly inside browser memory.

### Directive 2: Static Web Hosting & Universal Subpath Deployment
- **Hostable Anywhere**: Because the build output (`dist/`) is purely static, the app can be hosted on any web site (e.g., Nginx, Apache, Caddy, GitHub Pages, S3/GCS, or local file servers) at `/` or any arbitrary HTTP subpath (e.g., `/apps/hvpgg/`). An updated instance is also generally made available shortly after each release at [`https://hvpgg-wizard.ai.studio/`](https://hvpgg-wizard.ai.studio/).
- **Relative Configuration Enforcement**: `vite.config.ts` MUST preserve `base: './'`, `index.html` MUST use relative asset URLs (`./...`), and `public/manifest.webmanifest` MUST preserve `"id": "./"`, `"start_url": "./"`, and `"scope": "./"`.

### Directive 3: Supply-Chain Security & Subresource Integrity (SRI)
- Any external CDN `<script>` in `index.html` MUST pin exact versions with valid `integrity="sha384-..."` and `crossorigin="anonymous"` attributes.
- Generated `build.sh` scripts MUST verify base ISO files strictly with `sha256sum --check --status` and abort on any mismatch.
- Security scope, latest-only support boundaries, and private vulnerability reporting rules are governed by [`docs/SECURITY.md`](./docs/SECURITY.md).

### Directive 4: Mandatory Version Bump, Contract Versioning & Dual Changelog Sync
- **Mandatory App Version Bump (`package.json`, `public/version.json`, `src/config/eibDefaults.ts`)**: **Every** code, cartridge, or documentation change intended for release MUST increment the SemVer version in `package.json`, `public/version.json`, and `src/config/eibDefaults.ts` (`APP_METADATA.version`), AND append matching entries to:
  1. [`CHANGELOG.md`](./CHANGELOG.md) (source repository changelog)
  2. `AboutModal.tsx` (in-app *Full Changelog* tab)
  3. `generateChangelogMarkdown()` in `src/utils/eibGenerator.ts` (exported ZIP bundle changelog)
  > **CI/CD Release Constraint**: `.github/workflows/release.yml` extracts the release tag (`v${VERSION}`), build archives, and release notes directly from `package.json` and `CHANGELOG.md`. Failing to bump `package.json` and add a matching `## [x.y.z]` section in `CHANGELOG.md` inhibits GitHub release building and publishing.
- **Cartridge Version (`cartridge/cartridge.yaml` → `cartridgeVersion`)**: Increment `cartridgeVersion` whenever files, defaults, templates, or manifest rules under `cartridge/` change so Option A same-origin sync (`./cartridge/version.json`) detects and refreshes cached browser cartridges.
- **Contract Version (`SUPPORTED_CARTRIDGE_CONTRACT_VERSION` & `contractVersion`)**: Bump `SUPPORTED_CARTRIDGE_CONTRACT_VERSION` in `src/types/cartridge.ts` (and `contractVersion` in `cartridge/cartridge.yaml` when used) **only** when the app-to-cartridge contract gains breaking or newly required capabilities (such as new `EIBConfigState` context inputs, binary pass-through, exact POSIX modes, or templated `definition.yaml` support in v2) that older app versions cannot interpret safely. Older `contractVersion <= SUPPORTED_CARTRIDGE_CONTRACT_VERSION` cartridges remain backward-compatible, while newer contract cartridges cleanly prompt older app instances to upgrade first.

### Directive 5: AGPL-3.0-only Licensing Enforcement
- Every source file MUST carry the `@license SPDX-License-Identifier: AGPL-3.0-only` header.
- Full license text must remain in [`/LICENSE`](./LICENSE) and accessible inside the in-app About modal.

### Directive 6: Offline-First PWA & Non-Disruptive Update Lifecycle
- Workbox precaching (`vite-plugin-pwa`) with `updateViaCache: 'none'` MUST allow full offline recipe composition and `.zip` export.
- Online checks (`./version.json` + `registration.update()`) MUST never auto-reload mid-session; use controlled `{ type: 'SKIP_WAITING' }` prompts (`PWAUpdateNotification.tsx`).
- Offline/online connectivity status is surfaced inside the Header's Update button (disabled with explanatory tooltip when offline)—do not re-add redundant header status pills.

### Directive 7: Profile Portability, Passphrase Crypto & Future-Proof Normalization
- Multi-profile persistence in `localStorage` MUST support commented YAML export, optional PBKDF2 + AES-256-GCM passphrase encryption, and 3-way collision resolution (`ProfileConflictModal.tsx`) without silent overwrites.
- All imported configs MUST pass through `normalizeEIBConfig()` in `src/utils/profileSerializer.ts` to backfill new schema fields cleanly.

### Directive 8: Brand Identity, Legal Disclaimers & Centralized Defaults
- **Platform vs. Tool Attribution**: Never brand the project as an official SUSE product. Use **HVPgg** (platform) or **HVPgg Wizard** (UI builder). SUSE trademarks are permitted strictly for factual technical attribution (e.g., *"SUSE Edge Image Builder"*, *"SUSE Linux Enterprise Micro"*, *"openSUSE Leap"*).
- **Mandatory Disclaimers & Advisories**: All user-facing docs and Commercial Mode panels MUST carry non-affiliation notices and remind users to verify actual commercial supportability directly with SUSE.
- **Single Source of Truth**: Keep all versions, URLs, SHA-256 checksums, filenames, and layer schemas centralized in [`src/config/eibDefaults.ts`](./src/config/eibDefaults.ts). Keep top-level UI labels version-agnostic (`openSUSE Leap Immutable`, `SLE Micro`).
- **Modular Roadmap Boundary**: Do NOT invent or hardcode third-party software components for Layers 3–6 (OIDC, Cloud Workspace, ERP, MDM) until explicitly specified.

### Directive 9: Embedded-etcd Quorum Policy (Strictly 1 or 3 Unified Nodes)
- **2-Node Clusters Forbidden**: Only **1 Node** (Solo Appliance) or **3 Nodes** (HA Raft Quorum) are valid. Both operate exclusively as unified control-plane + worker nodes (`role: 'master'`, `type: 'server'`). `normalizeEIBConfig()` must promote legacy 2-node inputs to 3 nodes.

### Directive 10: Strict Accessibility Standards (Keyboard, Focus & Universal `Esc`)
- **Full Keyboard Operability**: All buttons, tabs, inputs, selects, and dialogs must support logical <kbd>Tab</kbd> order, <kbd>Enter</kbd>/<kbd>Space</kbd> activation, and clear focus rings (`focus:ring-2 focus:ring-emerald-500 outline-none`).
- **Universal `Esc` Modal Dismissal**: Every modal dialog MUST use [`useModalDismiss`](./src/hooks/useModalDismiss.ts) so pressing <kbd>Escape</kbd> immediately closes the active overlay.
- **ARIA & Contrast**: Declare `role="dialog"`/`role="alertdialog"`, `aria-labelledby`, `aria-current="step"`, and preserve the `.high-contrast` theme mode.

### Directive 11: Minimal Dependencies & Zero-Slop Discipline
- **Standard Web APIs First**: Do not add external npm packages when Web Crypto, Fetch, DOM, or standard CSS can solve the requirement cleanly.
- **Pruned Manifest**: Reject heavy unnecessary animation runtimes (`framer-motion`), redundant HTTP clients (`axios`), or server shims (`express`, `dotenv`). Keep [`package.json`](./package.json), [`docs/COMPONENTS.md`](./docs/COMPONENTS.md), and the in-app License Catalog (`AboutModal.tsx`) strictly synchronized.

### Directive 12: Viewport Ergonomics & Clean UI Hierarchy
- **User-Centric Foreground**: Keep practical user facts (hardware count, resource footprint, IP/MACs) prominent; relegate low-level engine tags and Edge preset overrides to subtitles or the on-demand `AdvancedStackModal`.
- **Isolated Desktop Scroll Shell**: On desktop (`lg: >= 1024px`), lock the outer shell (`lg:h-dvh lg:overflow-hidden`) and scroll strictly inside `<main>` (`lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-none lg:[scrollbar-gutter:stable]`), keeping `Header`, `TabsNav`, and `BottomNavDock` static (`lg:static`) outside the scroll container to prevent Chrome/Firefox sticky-compositor and `backdrop-filter` tremble. Preserve natural document scrolling on viewports `< 1024px` to protect mobile form space and virtual keyboards.
- **Single Authoritative Bottom Dock**: Stage controls (`Back` / `Next` / `Download ZIP`) and AGPL-3.0 attribution belong exclusively in `BottomNavDock.tsx`—never duplicate navigation buttons inside form bodies or add separate scroll-only ghost footers. Use a balanced desktop grid (`lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`) so the centered attribution text never shifts horizontally across steps.
- **Bounce-Free Viewport**: Preserve W3C `overscroll-behavior-y: none; overscroll-behavior-x: none;` on `html, body` in `src/index.css`.

---

## Mandatory Maintenance & Release Checklist

Before finalizing any change or PR:
- [ ] **Check Architecture Rules**: Does the change obey Directives 1–12 and avoid hardcoding Layer 3–6 apps?
- [ ] **Sync Documentation**: Were relevant files under `docs/` updated alongside [`package.json`](./package.json) and [`AboutModal.tsx`](./src/components/AboutModal.tsx) if dependencies, components, layers, or layout changed?
- [ ] **Bump Version & Changelogs**: Did you increment the app SemVer in `package.json`, `public/version.json`, and `src/config/eibDefaults.ts`, bump `cartridgeVersion` (if `cartridge/` changed) and `contractVersion` (only if cartridge-to-app contract capabilities changed), and update `CHANGELOG.md`, `AboutModal.tsx`, and `generateChangelogMarkdown()`?
- [ ] **Verify Subpath & Accessibility**: Are assets `./`-relative, modals bound to `useModalDismiss`, and keyboard focus states intact?
- [ ] **Verify Licenses**: Does every new source file start with `@license SPDX-License-Identifier: AGPL-3.0-only`?
- [ ] **Run Automated Checks**: Do `npm run lint` (`tsc --noEmit`), `npm test`, and `npm run build` all pass with zero errors?
