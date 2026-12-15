# Development, Re-Creation & CI/CD Release Guide

This guide covers local development, verification workflows, rebuilding the codebase from scratch, CI/CD release automation, and official upstream documentation links.

---

## 1. Local Development & Verification Commands

| Command | Action | Purpose |
|---|---|---|
| `npm install` | Install dependencies | Populates `node_modules` from `package-lock.json` |
| `npm run dev` | Start Vite dev server | Runs on `http://0.0.0.0:3000` |
| `npm run cartridge:pack` | Run `tsx scripts/pack-cartridge.ts` | Packs `./cartridge/` into `public/cartridge/*.zip`, `version.json`, and `builtinCartridge.ts` |
| `npm run lint` | Run `tsc --noEmit` | Strict static TypeScript analysis with zero build emit |
| `npm test` | Run `tsx --test src/utils/*.test.ts` | Executes unit test suite (`eibGenerator.test.ts` & `profileSerializer.test.ts`) |
| `npm run build` | Run `vite build` | Packs cartridge (`prebuild`) and produces relative-path production assets in `dist/` |

---

## 2. How to Re-Create the Application From Scratch

Follow these steps to initialize an identical clean project from zero:

1. **Initialize React SPA on Vite & Tailwind CSS v4**:
   ```bash
   npm install react react-dom lucide-react jszip js-yaml
   npm install -D vite @vitejs/plugin-react @tailwindcss/vite tailwindcss vite-plugin-pwa tsx typescript autoprefixer esbuild @types/node @types/react @types/react-dom @types/js-yaml
   ```

2. **Configure Universal Subpath Build (`vite.config.ts`)**:
   - Set `base: './'` so all compiled assets resolve cleanly at root (`/`) or any subpath (`/apps/hvpgg/`).
   - Register `react()`, `tailwindcss()`, and `VitePWA({ registerType: 'prompt', manifest: false, ... })` (configured for manual controlled skip-waiting).

3. **Configure Entry HTML (`index.html`)**:
   - Use relative asset references (`./icon.svg`, `./apple-touch-icon.png`, `./manifest.webmanifest`).
   - Load SRI-pinned CDN scripts for `jszip` and `js-yaml` (see [COMPONENTS.md](./COMPONENTS.md#browser-cdn-libraries-with-subresource-integrity-sri)).
   - Configure `"id": "./"`, `"start_url": "./"`, and `"scope": "./"` in `public/manifest.webmanifest`.

4. **Implement Centralized Defaults, Pure Generators & Unit Tests**:
   - Author [`src/config/eibDefaults.ts`](../src/config/eibDefaults.ts) first as the single source of truth.
   - Define strict models in [`src/types/eib.ts`](../src/types/eib.ts) and [`src/types/profile.ts`](../src/types/profile.ts).
   - Implement pure generators in [`src/utils/eibGenerator.ts`](../src/utils/eibGenerator.ts), profile encryption/normalization in `src/utils/profileSerializer.ts` & `profileCrypto.ts`, and ZIP compilation in `zipExporter.ts`.
   - Write and verify unit tests using `node:test` and `node:assert/strict` (`npm test`).

5. **Assemble Responsive Accessible UI Components**:
   - Build [`src/components/Header.tsx`](../src/components/Header.tsx), [`src/components/TabsNav.tsx`](../src/components/TabsNav.tsx), [`src/components/BottomNavDock.tsx`](../src/components/BottomNavDock.tsx), the 5 wizard step views, and all modals wired with `useModalDismiss` (`Escape` key exit).
   - Add `overscroll-behavior: none` in [`src/index.css`](../src/index.css) to prevent elastic bounce scrolling.

---

## 3. Continuous Integration, Static Hosting & GitHub Releases

**HVPgg Wizard** was developed using **Google AI Studio** and compiles to purely static web assets (`dist/`) with relative path resolution (`base: './'`). As a result, it can be hosted directly on any web site, static object bucket, CDN, or subpath without any server-side backend.

An updated hosted version is generally made available shortly after each release is published at:
- **[https://hvpgg-wizard.ai.studio/](https://hvpgg-wizard.ai.studio/)**

Automated workflows live in [`.github/workflows/release.yml`](../.github/workflows/release.yml). On pushes to `main`, `v*` version tags, or manual `workflow_dispatch`:
1. Installs dependencies on `ubuntu-24.04` (Node.js 22).
2. Runs static type checking (`npm run lint`) and unit tests (`npm test`).
3. Compiles the production bundle (`npm run build`).
4. Packages distribution tarballs and standalone cartridge:
   - `hvpgg-wizard-dist-v${VERSION}.tar.gz` (compiled static web app from `dist/`, ready to deploy on any web site)
   - `hvpgg-wizard-src-v${VERSION}.tar.gz` (complete clean source tree)
   - `hvpgg-cartridge-v${CARTRIDGE_VERSION}.zip` (standalone universal recipe cartridge importable via `AdvancedStackModal`)
5. Extracts release notes matching `## [${VERSION}]` from `CHANGELOG.md` and publishes a GitHub Release.

---

## 4. Official Upstream References

- **SUSE Edge Official Documentation**: [https://documentation.suse.com/edge/](https://documentation.suse.com/edge/)
- **SUSE Edge Image Builder (EIB) GitHub Repository**: [https://github.com/suse-edge/edge-image-builder](https://github.com/suse-edge/edge-image-builder)
- **NMState Declarative Network State Manager**: [https://nmstate.io/](https://nmstate.io/)
- **openSUSE Leap Portal**: [https://en.opensuse.org/Portal:Leap](https://en.opensuse.org/Portal:Leap)
- **SUSE Linux Enterprise Micro**: [https://www.suse.com/products/micro/](https://www.suse.com/products/micro/)
- **SUSE KIWI Image System**: [https://osinside.github.io/kiwi/](https://osinside.github.io/kiwi/)

---

## Related Documentation

- [Cartridge Authoring, Templating & Branching](./CARTRIDGE.md)
- [Contributing Guide](./CONTRIBUTING.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Security Policy](./SECURITY.md)
- [Developer & AI Constitution](../AGENTS.md)
- [Repository Layout & Module Mapping](./LAYOUT.md)
- [Tested Component Baselines & Defaults](./COMPONENTS.md)
