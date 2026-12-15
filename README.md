# HVPgg — Hardware to Value Project ("green generation")

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-emerald.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![PWA Ready](https://img.shields.io/badge/PWA-Compliant-blue.svg)](https://web.dev/progressive-web-apps/)
[![Lineage: HVPgg](https://img.shields.io/badge/Lineage-HVP_%E2%86%92_HVPng_%E2%86%92_HVPgg-emerald.svg)](./docs/HISTORY.md)

> ### ⚠️ IMPORTANT NOTICE & DISCLAIMER
> **Independent Community Tool — Not an Official SUSE Product**:
> This project is an independent, community-driven tool and is **neither affiliated with, sponsored by, nor officially endorsed by SUSE**.
> - **No Official Support Path**: There is **neither explicit nor implied support path** provided by SUSE or the maintainers of this tool.
> - **Verification of Commercial Supportability**: Even when using official SUSE Customer Center (SCC) credentials, registration codes, or commercial repositories (e.g. for SLE Micro), the **actual supportability of any resulting build artifacts, images, and deployed systems must be verified directly with SUSE** under your applicable enterprise subscription agreements.
> - **Trademarks & Attributions**: "SUSE", "SUSE Linux Enterprise", "SLE Micro", "Rancher", and "openSUSE" are trademarks or registered trademarks of SUSE LLC or its affiliates. References to "SUSE EIB" or related projects are made strictly for descriptive attribution and compatibility purposes.

**HVPgg** (**Hardware to Value Project "green generation"**) provides an opinionated, turnkey on-premises IT infrastructure appliance for Small-to-very-very-Small Business enterprises that have minimal-to-nonexistent IT teams or outsource IT completely, enabling them to focus on business value rather than infrastructure plumbing.

**HVPgg Wizard** is the stateless, purely **static** client-side Progressive Web App (PWA)—developed using **Google AI Studio**—that collects minimal, practical user parameters and compiles an automated Edge Image Builder (`EIB`) + `SUSE Kiwi` provisioning bundle (`.zip`) for 1-node or 3-node clusters. Because it compiles entirely to static browser assets, it **can be hosted on any web site** or subpath; an updated version is also generally made available shortly after each release is published at **[https://hvpgg-wizard.ai.studio/](https://hvpgg-wizard.ai.studio/)**.

---

## Documentation Index

All detailed architectural, domain, baseline, and engineering documentation is centralized under [`docs/`](./docs/) to eliminate duplication:

| Document | Topic & Scope |
|---|---|
| **[`docs/HISTORY.md`](./docs/HISTORY.md)** | Project mission, `HVPgg` vs. `HVPgg Wizard` scope distinction, and evolutionary lineage (`HVP` → `HVPng` → `HVPgg`). |
| **[`docs/LAYERS.md`](./docs/LAYERS.md)** | The 6-Layer HVPgg Value Stack specification (`active` infrastructure core + `modular-ready` business application layers). |
| **[`docs/COMPONENTS.md`](./docs/COMPONENTS.md)** | Tested SUSE Edge component baselines (`3.6` / `3.5`), centralized settings hub ([`src/config/eibDefaults.ts`](./src/config/eibDefaults.ts)), and dependency catalog. |
| **[`docs/LAYOUT.md`](./docs/LAYOUT.md)** | Complete repository layout, source module mapping, and exported workspace `.zip` bundle structure. |
| **[`docs/CARTRIDGE.md`](./docs/CARTRIDGE.md)** | Recipe cartridge `.zip` architecture, authoring directory tree, `{{@ ... }}` templating, branching & fragment includes. |
| **[`docs/PROVISIONING.md`](./docs/PROVISIONING.md)** | Provisioning mechanics: Free/Commercial duality, 1/3-node Raft quorum, NMState, ARM64 QEMU emulation, Kiwi, proxy, AES-GCM profile crypto, and PWA updates. |
| **[`docs/DEVELOPMENT.md`](./docs/DEVELOPMENT.md)** | Local dev/test/build workflow, re-creation from scratch, CI/CD release pipeline, and official upstream links. |
| **[`docs/CONTRIBUTING.md`](./docs/CONTRIBUTING.md)** | Guidelines for contributing via standard GitHub Discussions, Issues, and Pull Requests. |
| **[`docs/CODE_OF_CONDUCT.md`](./docs/CODE_OF_CONDUCT.md)** | Contributor Covenant 3.0 community standards and incident reporting via GitHub channels. |
| **[`docs/SECURITY.md`](./docs/SECURITY.md)** | Supported version policy (latest release only) and private GitHub Security Advisory reporting. |
| **[`AGENTS.md`](./AGENTS.md)** *(symlink: [`CLAUDE.md`](./CLAUDE.md))* | Engineering constitution, inviolable directives, accessibility/UI standards, and release checklist for human & AI maintainers. |
| **[`CHANGELOG.md`](./CHANGELOG.md)** | Chronological release notes adhering to Keep a Changelog & SemVer. |

---

## Quick Overview

1. **Build the Provisioning Bundle**: Open **HVPgg Wizard**, configure hardware scale (1 or 3 nodes), network identity, proxy/update preferences, and download the compiled workspace `.zip`.
2. **Compile Appliance Image on Build Host**:
   ```bash
   unzip eib-recipe-*.zip -d hvpgg-build/ && cd hvpgg-build/
   chmod +x build.sh && ./build.sh
   ```
   See [`docs/PROVISIONING.md`](./docs/PROVISIONING.md) for host prerequisites (`podman`, `curl`, `sha256sum`) and workflow details.

---

## Community, Contributing & Security

- **Contributing & Governance**: Please review our [`Code of Conduct`](./docs/CODE_OF_CONDUCT.md) and [`Contributing Guide`](./docs/CONTRIBUTING.md) before opening GitHub Discussions, Issues, or Pull Requests.
- **Security Policy**: Only the latest released version is supported. Report vulnerabilities privately via GitHub Security Advisories as detailed in [`docs/SECURITY.md`](./docs/SECURITY.md).

---

## License

This program is free software: you can redistribute it and/or modify it under the terms of the **GNU Affero General Public License** as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

See the [LICENSE](./LICENSE) file for full license terms.
