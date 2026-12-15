# Contributing to HVPgg & HVPgg Wizard

Thank you for your interest in contributing to **HVPgg** (*Hardware to Value Project "green generation"*) and **HVPgg Wizard**. Community contributions—from bug reports and baseline checksum updates to UI refinements and documentation improvements—help make turnkey on-premises infrastructure simpler for small businesses.

---

## 1. Community Standards

All participants in this project agree to abide by our **[Code of Conduct](./CODE_OF_CONDUCT.md)**. Please read it before opening discussions, filing issues, or submitting pull requests.

---

## 2. Standard GitHub Communication & Collaboration Channels

All collaboration, issue tracking, and contributions take place through standard GitHub tools and channels on this repository:

| Activity | GitHub Channel | Notes |
|---|---|---|
| **Questions, Proposals & Design Discussions** | **GitHub Discussions** | Share hardware scenarios, architecture suggestions, or ask questions before starting major work. Code of Conduct incidents are also reported here. |
| **Bug Reports & Feature Requests** | **GitHub Issues** | Include your HVPgg Wizard version, browser/OS, node topology (`1` or `3` nodes), environment mode (`free` or `commercial`), and steps to reproduce. |
| **Code & Documentation Contributions** | **GitHub Pull Requests (PRs)** | Fork the repository, create a focused feature branch, and submit a PR against `main` linking any relevant Issue or Discussion. |
| **Security Vulnerabilities** | **GitHub Security Advisories** | **Never** disclose security flaws in public Issues or Discussions—follow [`SECURITY.md`](./SECURITY.md) to report privately via GitHub's Security tab. |

---

## 3. Before You Write Code

Please review our centralized project documentation before modifying source files:

1. **Architecture & Directives**: Read [`AGENTS.md`](../AGENTS.md) *(symlinked as [`CLAUDE.md`](../CLAUDE.md))* carefully. Every PR must uphold all 12 architectural directives—especially:
   - **Client-Side Only**: No backend servers, databases, or telemetry.
   - **Single Source of Truth**: Centralize all OS URLs, versions, checksums, and images in [`src/config/eibDefaults.ts`](../src/config/eibDefaults.ts) (see [`COMPONENTS.md`](./COMPONENTS.md)).
   - **Roadmap Scope Discipline**: Do not invent or hardcode Layer 3–6 third-party applications until explicitly specified in the roadmap (see [`LAYERS.md`](./LAYERS.md)).
   - **Accessibility & Clean UI**: Ensure full keyboard operability, ARIA labels, `useModalDismiss` (`Esc` key close) on every dialog, and zero duplicate buttons/dependencies.
2. **Domain & Layout Orientation**: Familiarize yourself with [`HISTORY.md`](./HISTORY.md), [`LAYOUT.md`](./LAYOUT.md), [`PROVISIONING.md`](./PROVISIONING.md), and [`CARTRIDGE.md`](./CARTRIDGE.md) (for editing `build.sh`, Kiwi XML, Zypper repos, or cartridge templates without changing UI code).

---

## 4. Pull Request Workflow & Verification

Follow [`DEVELOPMENT.md`](./DEVELOPMENT.md) to configure your local environment, then verify every PR before submission:

1. **Branch cleanly** from an up-to-date `main` branch (`git checkout -b fix/my-change` or `feat/my-feature`).
2. **Preserve Licensing**: Every new source file must include the `@license SPDX-License-Identifier: AGPL-3.0-only` header.
3. **Sync Versions & Changelogs**: Follow Directive 4 in [`AGENTS.md`](../AGENTS.md) and update [`CHANGELOG.md`](../CHANGELOG.md), `package.json`, `public/version.json`, `src/config/eibDefaults.ts`, `AboutModal.tsx`, and `generateChangelogMarkdown()` in `src/utils/eibGenerator.ts` as appropriate.
4. **Run All Verification Checks Locally**:
   ```bash
   npm run lint    # Strict TypeScript type-checking (tsc --noEmit)
   npm test        # Unit test suite (tsx --test src/utils/*.test.ts)
   npm run build   # Production Vite + PWA bundle compilation
   ```
5. **Submit the Pull Request**: Provide a clear description of *what* changed, *why*, and confirm all automated checks pass.

---

## 5. Contributor Licensing

By submitting a contribution (code, documentation, or assets) to this repository, you agree that your work will be licensed under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** as specified in [`LICENSE`](../LICENSE).

---

## Related Documentation

- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Security Policy](./SECURITY.md)
- [Engineering & AI Constitution](../AGENTS.md)
- [Development, Rebuild & CI/CD Guide](./DEVELOPMENT.md)
