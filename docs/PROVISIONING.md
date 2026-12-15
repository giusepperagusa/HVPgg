# Technical Provisioning Architecture & Domain Workflows

This document details the infrastructure domain rules, generation mechanics, cryptographic storage workflows, and offline Progressive Web App (PWA) behavior implemented across **HVPgg Wizard**.

---

## 1. Environment Mode Duality (Free vs. Commercial)

HVPgg supports two distinct OS and artifact supply chains while keeping top-level UI labels version-agnostic:

| Behavior | Community Open Source (`free`) | Enterprise Production (`commercial`) |
|---|---|---|
| **Display OS Label** | `openSUSE Leap (Immutable Mode)` | `SUSE Linux Enterprise Micro` |
| **Base ISO Filename** | `leap-base.iso` | `sl-micro-base.iso` |
| **SCC Registration** | Bypassed (no keys required) | Injects SCC Registration Code, Email, and SCC URL (`https://scc.suse.com`) |
| **Repository Mirrors** | Public openSUSE Leap OSS & Update trees (`REPOSITORY_ENDPOINTS.openSuseLeap`) | Authenticated SUSE Customer Center repositories (`REPOSITORY_ENDPOINTS.sleMicro`) |
| **Bundled `.repo` Path** | `rpms/opensuse-leap.repo` | `rpms/sle-micro.repo` |
| **Container Registry** | `registry.opensuse.org` | `registry.suse.com` (via `podman login` in `build.sh`) |
| **Supportability Notice** | Community / Best-effort | Persistent advisory inside Step 01 reminding operators to verify actual commercial supportability directly with SUSE |

---

## 2. Embedded-etcd Quorum Topology Policy (Strictly 1 or 3 Nodes)

Kubernetes clusters (`RKE2` and `K3s`) utilizing embedded etcd rely on Raft consensus quorum (`⌊N/2⌋ + 1`):

- **2-Node Topologies Strictly Disallowed**: A 2-node cluster requires 2 out of 2 votes, providing **zero fault tolerance** and exposing the appliance to split-brain halts if either machine reboots.
- **Supported Scale Profiles**:
  1. **Single-Node Appliance (`1 Node`)**: Solo quorum (`1/1`) suitable for compact mini-PCs or single-server deployments.
  2. **High-Availability Quorum Cluster (`3 Nodes`)**: `2/3` quorum tolerating 1 complete node failure.
- **Unified Node Roles**: Every active node runs as a unified Control-Plane + Worker node (`role: 'master'`, `type: 'server'`) to avoid wasting dedicated hardware on non-workload masters at the edge.
- **Automatic Quorum Normalization**: In `src/utils/profileSerializer.ts`, `normalizeEIBConfig()` automatically upgrades legacy 2-node imported profiles to a valid 3-node HA quorum (`node2.enabled: true`, `node3.enabled: true`).

---

## 3. Multi-Node NMState Networking & Storage Target

- **NMState (`network/node<N>.yaml`)**: Each enabled node emits a declarative NMState YAML mapping:
  - `interfaces[].mac-address` & `name`: Physical NIC binding.
  - `interfaces[].ipv4.address[]`: Static IPv4 address + CIDR prefix length.
  - `routes.config[].next-hop-address`: Default gateway (`0.0.0.0/0`).
  - `dns-resolver.config.server[]`: Upstream DNS resolver array.
- **Unattended Target Disk**: Configured via `operatingSystem.installer.targetDevice` in `definition.yaml`, supporting NVMe (`/dev/nvme0n1`), SATA/SAS (`/dev/sda`), VirtIO (`/dev/vda`), or custom block paths.

---

## 4. Multi-Architecture & QEMU Cross-Compilation Emulation

- **Supported Architectures**: `x86_64` (AMD/Intel 64-bit) and `aarch64` (ARM64).
- **Dynamic Endpoint Switching**: Changing architecture in Step 01 swaps `baseIsoUrl` and expected `baseIsoSha256` from [`src/config/eibDefaults.ts`](../src/config/eibDefaults.ts).
- **Cross-Compilation Bootstrap (`build.sh`)**: If `TARGET_ARCH="aarch64"` and `HOST_ARCH="x86_64"`, `build.sh` automatically registers QEMU user-static `binfmt_misc` handlers prior to invoking EIB/Kiwi:
  ```bash
  sudo podman run --rm --privileged multiarch/qemu-user-static --reset -p yes
  ```

---

## 5. Containerized SUSE Kiwi Pre-Patch Pipeline

When enabled in Step 03 (*Security & Updates*):
1. `zipExporter.ts` adds `kiwi-config/config.xml` (Kiwi image description schema v7.4).
2. `build.sh` runs the `kiwi-builder` container image prior to Edge Image Builder to resolve latest security updates from upstream repositories and compile a freshly patched base ISO directly into `base-images/`.

---

## 6. Enterprise Corporate Proxy Layer

- Configurable `httpProxy`, `httpsProxy`, `noProxy`, and optional Basic Auth credentials in Step 03.
- Generated `build.sh` exports uppercase/lowercase proxy variables to the build host shell **and** forwards `-e HTTP_PROXY`, `-e HTTPS_PROXY`, and `-e NO_PROXY` flags into `podman run` executions.

---

## 7. Quickstart Execution Workflow (Build Host)

1. Verify `podman` (v4.4+), `curl`, `sha256sum`, `tar`, and `gzip` are installed on a modern Linux host.
2. Unpack the exported bundle and run the hardened builder:
   ```bash
   unzip eib-recipe-*.zip -d hvpgg-build/ && cd hvpgg-build/
   chmod +x build.sh
   ./build.sh
   ```
3. `build.sh` verifies ISO checksums strictly with `sha256sum --check --status`, executes Kiwi/EIB, and outputs `edge-image-<mode>-<k8s>-<arch>.iso`.

---

## 8. Profile Persistence, Web Crypto & Collision Resolution

- **Client-Side Storage**: Multi-profile state is stored in browser `localStorage` under neutral key `eib_profiles_v1` (with seamless fallback migration from legacy `suse_eib_profiles_v1`), avoiding any large binary blobs.
- **Human-Editable Commented YAML (`profileSerializer.ts`)**: Single profiles (`.eib-profile.yaml`) and multi-profile bundles serialize with explanatory inline field comments.
- **AES-256-GCM Encrypted Export (`profileCrypto.ts`)**: Passphrase encryption protects Kubernetes cluster tokens, root password hashes, and SCC registration codes using PBKDF2 (`100,000` SHA-256 iterations) + Web Crypto AES-256-GCM. Unencrypted exports trigger an explicit security confirmation warning.
- **Collision Diff & 3-Way Resolution (`ProfileConflictModal.tsx`)**: Importing a profile matching an existing ID or name opens a side-by-side field comparison diff offering *Overwrite Existing*, *Keep Both (Rename)*, or *Cancel*.

---

## 9. Static Hosting, Offline PWA & Update Lifecycle

- **Purely Static Deployment (`dist/`)**: Developed using **Google AI Studio**, the compiled application is completely static (`base: './'`) and can be hosted on any web site, subpath, or internal static server. An updated public instance is generally published shortly after each release at **[https://hvpgg-wizard.ai.studio/](https://hvpgg-wizard.ai.studio/)**.
- **Precaching (`vite-plugin-pwa`)**: All HTML, JS, CSS, SVG, and manifest assets are precached via Workbox (`sw.js`) with `updateViaCache: 'none'` so air-gapped workstations can compose and export appliances fully offline.
- **Live Online Update Detection (`PWAContext.tsx`)**: Polls `registration.update()` and cache-busted `./version.json` on boot, network reconnect (`online`), tab focus (`visibilitychange`), every 15 minutes, and manually via the header update button (automatically disabled with an explanatory tooltip when offline).
- **Safe Skip-Waiting**: Never auto-reloads mid-form; displays a non-disruptive prompt (`PWAUpdateNotification.tsx`) that sends `{ type: 'SKIP_WAITING' }` only when clicked.
- **Decoupled Recipe Cartridges (`cartridgeLoader.ts`)**: Low-level scripts (`build.sh`), Kiwi XML, Zypper `.repo` templates, and extra provisioning manifests live inside a universal `.zip` cartridge synced silently into IndexedDB from `./cartridge/hvpgg-cartridge.zip` or overridden locally via **Advanced Technical Stack**. See [`CARTRIDGE.md`](./CARTRIDGE.md).

---

## Related Documentation

- [Cartridge Authoring, Templating & Branching](./CARTRIDGE.md)
- [Security Policy](./SECURITY.md)
- [Project Mission & Evolutionary Lineage](./HISTORY.md)
- [The 6-Layer Value Stack Architecture](./LAYERS.md)
- [Tested Component Baselines & Defaults](./COMPONENTS.md)
- [Repository Layout & Module Mapping](./LAYOUT.md)
