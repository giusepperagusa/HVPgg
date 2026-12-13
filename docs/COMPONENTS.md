# Tested Component Baselines, Defaults Hub & Dependencies

All built-in parameters, version presets, download URLs, expected ISO SHA-256 checksums, container image URIs, Zypper repository templates, kernel arguments, and default manifests are centralized in a single source of truth:

- **[`src/config/eibDefaults.ts`](../src/config/eibDefaults.ts)**

> **Maintenance Principle**: No hardcoded URLs, checksums, OS point versions, or tool tags may be scattered across UI components or generator functions. Every adjustment for new upstream releases (e.g., future SUSE Edge generations or point releases) must happen cleanly in `src/config/eibDefaults.ts` (`EDGE_VERSION_PRESETS`) and be reflected here.

---

## 1. Tested SUSE Edge Reference Matrix

HVPgg Wizard tracks upstream **SUSE Edge** validated baselines (per the [SUSE Edge 3.6 Release Notes](https://documentation.suse.com/suse-edge/3.6/html/edge/release-notes.html)) while keeping top-level UI modes version-agnostic (`openSUSE Leap (Immutable Mode)` and `SUSE Linux Enterprise Micro`). Specific version numbers are confined to configuration state and the on-demand **Advanced Stack Overrides** modal (`AdvancedStackModal.tsx`).

| Component | SUSE Edge 3.6.3 (Current Default) | SUSE Edge 3.6.2 (Previous Stable) |
|---|---|---|
| **EIB Tooling Engine** | `v1.3.4` (`edge/3.6` stream) | `v1.3.4` (`edge/3.6` stream) |
| **Free Mode Base OS** | `openSUSE Leap (Immutable Mode)` (`16.1`) | `openSUSE Leap (Immutable Mode)` (`16.1`) |
| **Commercial Mode Base OS** | `SUSE Linux Enterprise Micro` (`6.2`) | `SUSE Linux Enterprise Micro` (`6.2`) |
| **Default RKE2 Version** | `v1.35.9+rke2r1` | `v1.35.8+rke2r1` |
| **Default K3s Version** | `v1.35.9+k3s1` | `v1.35.8+k3s1` |
| **Validated CNI Plugins** | `cilium`, `calico`, `canal`, `flannel` | `cilium`, `calico`, `canal`, `flannel` |
| **Pre-bundled Helm Charts** | MetalLB `0.15.3`, Longhorn `1.11.3`, Ingress-NGINX `4.15.1` | MetalLB `0.15.3`, Longhorn `1.11.2`, Ingress-NGINX `4.15.1` |
| **Recommended OCI Images** | `rancher/pause:3.10`, `rancher/mirrored-coredns-coredns:1.14.6`, `quay.io/cilium/cilium:v1.20.2`, `longhornio/longhorn-manager:v1.11.3` | `rancher/pause:3.10`, `rancher/mirrored-coredns-coredns:1.14.6`, `quay.io/cilium/cilium:v1.19.6`, `longhornio/longhorn-manager:v1.11.2` |

---

## 2. Container Tooling Images

Configured in `CONTAINER_IMAGES` within `src/config/eibDefaults.ts`:

- **Edge Image Builder (Free Mode)**: `registry.opensuse.org/isv/suse/edge/eib/containerfile/suse/edge-image-builder:latest`
- **Edge Image Builder (Commercial Mode)**: `registry.suse.com/edge/${generation}/edge-image-builder:latest`
- **SUSE Kiwi Builder (Free Mode)**: `registry.opensuse.org/virtualization/appliances/images/kiwi:latest`
- **SUSE Kiwi Builder (Commercial Mode)**: `registry.suse.com/edge/${generation}/kiwi-builder:latest`
- **ARM64 Cross-Emulation Registration**: `multiarch/qemu-user-static`

---

## 3. Baseline OS Packages, Systemd & Kernel Flags

- **EIB `operatingSystem.packages`**: `curl`, `jq`, `vim`, `bind-utils`, `iptables`, `iproute2`, `ethtool`, `conntrack-tools`, `tar`, `gzip`, `nmstate`.
- **Kiwi `openSUSE Leap Immutable` Packages**: `patterns-base-transactional`, `transactional-update`, `btrfsprogs`, `snapper`, `kernel-default`, `combustion`, `ignition`, `NetworkManager`, `nmstate`, `podman`, `curl`, `jq`.
- **Kiwi `SLE Micro` Packages**: `patterns-microos-base`, `kernel-default`, `combustion`, `ignition`, `NetworkManager`, `nmstate`, `podman`, `curl`, `jq`.
- **Kernel Arguments**: `console=ttyS0,115200`, `console=tty0`, `ignition.firstboot=1`, `systemd.journald.forward_to_console=1`.
- **Enabled Systemd Units**: `sshd.service`, `NetworkManager.service`.

---

## 4. Application Runtime & Build Dependencies

In accordance with the **Minimal Dependencies Policy**, unused packages are strictly pruned. The active dependency catalog below mirrors [`package.json`](../package.json) and the in-app catalog in [`src/components/AboutModal.tsx`](../src/components/AboutModal.tsx):

### Production Dependencies
| Package | Purpose |
|---|---|
| `react`, `react-dom` (`^19.0.1`) | Core reactive UI rendering runtime |
| `lucide-react` (`^0.546.0`) | Tree-shakeable crisp SVG icon suite |
| `jszip` (`^3.10.2`) | In-browser workspace `.zip` archive compilation |
| `js-yaml` (`^5.5.0`) | YAML parsing and serialization for recipes & profiles |
| `vite` (`^8.3.0`), `@vitejs/plugin-react` (`^6.1.1`), `@tailwindcss/vite` (`^4.3.3`) | Frontend build & styling pipeline |

### Browser CDN Libraries with Subresource Integrity (SRI)
Defined in [`index.html`](../index.html) with cryptographic integrity hashes:
- `jszip@3.10.1`: `sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG`
- `js-yaml@4.1.0`: `sha384-+pxiN6T7yvpryuJmE1gM9PX7yQit15auDb+ZwwvJOd/4be2Cie5/IuVXgQb/S9du`

### Development & Verification Dependencies
- `typescript` (`^7.0.2`), `tsx` (`^4.21.0`), `tailwindcss` (`^4.3.3`), `autoprefixer` (`^10.4.21`), `esbuild` (`^0.28.0`), `vite-plugin-pwa` (`^2.0.0`), and TypeScript definitions (`@types/js-yaml`, `@types/node`, `@types/react`, `@types/react-dom`).

---

## Related Documentation

- [6-Layer Value Stack Architecture](./LAYERS.md)
- [Technical Provisioning & Domain Workflows](./PROVISIONING.md)
- [Repository Layout & Module Mapping](./LAYOUT.md)
- [Development, Rebuild & CI/CD Guide](./DEVELOPMENT.md)
