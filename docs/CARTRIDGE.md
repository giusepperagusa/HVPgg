# Recipe Cartridge Authoring, Templating & Branching Guide

This guide explains how **HVPgg Wizard** decouples low-level OS, SUSE Edge Image Builder (`EIB`), `SUSE Kiwi`, NMState, Zypper repository, and Bash runner implementation details from the web UI using a universal **`.zip` Recipe Cartridge** format.

---

## 1. Overview & Dual Update Model

A **Recipe Cartridge** is a self-contained `.zip` archive holding declarative OS/EIB defaults, reusable shell/YAML fragments, and workspace file templates. After the operator fills out user-controllable options across Steps 01–04, Step 05 (`TabExport.tsx` + `zipExporter.ts`) feeds `EIBConfigState` into the active cartridge to render and package the downloadable appliance `.zip` bundle.

HVPgg Wizard uses a hybrid **Option A + Option C** lifecycle:

| Mode | Source | How It Loads & Updates | When to Use |
|---|---|---|---|
| **Built-in Fallback** | Compiled into `src/config/builtinCartridge.ts` & precached `./cartridge/hvpgg-cartridge.zip` | Available synchronously on frame 1 and 100% offline/air-gapped | First boot or offline fallback |
| **Option A: Same-Origin Sync** | `./cartridge/version.json` + `./cartridge/hvpgg-cartridge.zip` on the hosting web server | Silently checks `version.json` (`no-store`), verifies SHA-256 & `contractVersion`, unpacks to IndexedDB without reloading the React app | Updating OS scripts/settings on self-hosted static deployments without UI rebuilds |
| **Option C: Local Override** | Operator-imported `.zip` inside **Advanced Technical Stack → Recipe Cartridge Engine** | Validated by dry-run render + YAML parse, stored in IndexedDB as `local-override` (pinned against automatic overwrites until reset) | Rapid Linux/SUSE systems testing against live `https://hvpgg-wizard.ai.studio/` or local PWAs without Node.js tooling |

> **Zero UI Impact**: Unless a cartridge requires brand-new user inputs (`contractVersion` bump), modifying `build.sh`, Kiwi XML packages, kernel args, systemd units, Zypper repos, or adding `combustion/` / `manifests/` files requires **zero edits to React components**.

---

## 2. Cartridge Directory Layout

Contributors edit native files inside the human-readable [`cartridge/`](../cartridge/) directory tree rather than JSON blobs:

```text
cartridge/
├── cartridge.yaml                   # Metadata, non-UI defaults, definition.yaml patches & file routing rules
├── files/                           # Workspace files mirrored into the exported appliance .zip
│   ├── build.sh                     # Templated Bash runner (chmod 755 preserved)
│   ├── README.md                    # Exported bundle quickstart guide
│   ├── kiwi-config/
│   │   └── config.xml               # Kiwi 7.4 image description (conditional on config.kiwiPrepatch)
│   ├── manifests/
│   │   ├── helm-charts.yaml         # Parameterized Helm chart declarations
│   │   └── custom-policy.yaml       # (Example) Any extra static K8s/Helm file copied verbatim
│   ├── rpms/
│   │   ├── opensuse-leap.repo       # Included when environmentMode == 'free'
│   │   └── sle-micro.repo           # Included when environmentMode == 'commercial'
│   └── combustion/                  # (Example) Arbitrary new subdirectories auto-included
│       └── 10-sysctl-tuning.sh      # Static script copied verbatim with executable 755 permissions
├── fragments/                       # Reusable snippets injected via {{@include "fragments/..."}}
│   ├── proxy-env.sh
│   ├── registry-auth.sh
│   ├── stage5-kiwi.sh
│   └── stage5-iso-fetch.sh
└── templates/                       # Multi-instance templates referenced via forEach rules
    └── nmstate-node.yaml.tmpl
```

### Automatic Static File Sweeping & Verbatim Safety
- **Verbatim by default**: Any file placed under `cartridge/files/` that is **not** marked `mode: "template"` in `cartridge.yaml` and does **not** end in `.tmpl` is copied **byte-for-byte verbatim** into the exported appliance `.zip`. Static Bash scripts (`${VAR}`), Ignition JSON, and Helm/Kubernetes manifests (`{{ .Values.foo }}`) are never altered by the template parser.
- **Opt-in `.tmpl` convention**: Files under `cartridge/files/` ending with `.tmpl` (e.g., `files/manifests/cilium-values.yaml.tmpl`) are rendered through the template engine and stripped of `.tmpl` in the exported bundle (`manifests/cilium-values.yaml`).
- **Executable Permissions**: `build.sh`, any `.sh` file, any file with POSIX executable bits inside the ZIP, or any rule specifying `unixPermissions: "755"` automatically receives executable mode `755` in the exported appliance `.zip`.

---

## 3. `cartridge.yaml` Manifest Schema

### Top-Level Fields

```yaml
cartridgeVersion: "1.5.0"          # SemVer string compared during updates
contractVersion: 1                 # Must be <= SUPPORTED_CARTRIDGE_CONTRACT_VERSION (1)
name: "HVPgg Official Recipe Cartridge"
description: "Human-readable description"
buildDate: "2026-12-14"
```

### `defaults` Section (Non-UI Implementation Settings)

Centralizes all low-level defaults hidden from the wizard forms:
- `baseImageFilenames`: `{ free, commercial }` (`leap-base.iso`, `sl-micro-base.iso`).
- `repoBundleFilenames`: `{ free, commercial }`.
- `containerImages`: `eib` (`free`, `commercialTemplate`), `kiwi` (`free`, `commercialTemplate`), and `qemuUserStatic`.
- `repositoryEndpoints`: `openSuseLeap` (`ossRepoTemplate`, `updateRepoTemplate`, `ossGpgKeyTemplate`, `updateGpgKeyTemplate`) and `sleMicro` (`poolRepoTemplate`, `updateRepoTemplate`, `kiwiProductSourceTemplate`).
- `osPackages`: Array injected into `definition.yaml` under `operatingSystem.packages.packageList`.
- `kiwiPackages`: `{ free: [...], commercial: [...] }` injected into `kiwi-config/config.xml`.
- `kernelArgs`: Array injected into `definition.yaml` under `operatingSystem.kernelArgs`.
- `systemdUnits`: Array of `{ name, enable }` injected into `definition.yaml` under `operatingSystem.systemd.units`.

### `definitionOverrides` (Structured `definition.yaml` Patching)

Because `definition.yaml` is synthesized as a typed object and serialized via `js-yaml`, raw YAML indentation bugs cannot occur. Any mapping inside `definitionOverrides` is deep-merged into the generated `definition.yaml` object:

```yaml
definitionOverrides:
  apiVersion: "1.0"
  operatingSystem:
    time:
      timezone: "UTC"
      ntp:
        forceWait: true
        pools:
          - "pool.ntp.org"
```

### `files` Routing Rules (File-Level Branching & Multi-Instance Loops)

Each entry in `files[]` controls how a cartridge source becomes one or more workspace files:

| Property | Type | Description |
|---|---|---|
| `source` | string | Path relative to `files/` (or `templates/...` for reusable multi-instance templates). |
| `output` | string | Output path inside the exported appliance `.zip`. Supports `{{@ ... }}` interpolation when paired with `forEach`. |
| `mode` | `'static' \| 'template' \| 'definition-yaml'` | Rendering strategy (`static` copies verbatim, `template` parses `{{@ ... }}`, `definition-yaml` builds & dumps `definition.yaml`). |
| `when` | string | Optional boolean condition evaluated against `CartridgeContext`. If `false`, the file is omitted from the workspace tree and `.zip`. |
| `forEach` | string | Collection path in `CartridgeContext` (e.g., `activeNodes`). Emits one output file per element, binding `item`, `@index`, `@first`, `@last`. |
| `description` | string | Label shown in Step 05's interactive Workspace Explorer (supports `{{@ ... }}`). |
| `directoryDescription` | string | Optional tooltip/description for the parent directory entry. |
| `unixPermissions` | string | Optional explicit mode (e.g. `"755"`). |

---

## 4. Template Substitution Syntax (`{{@ ... }}`)

The built-in engine (`src/utils/cartridgeTemplate.ts`) uses **`{{@ ... }}`** delimiters intentionally so it **never collides** with Bash `${VAR}` / `[[ ... ]]`, Helm/Go `{{ .Values }}`, or XML `<...>`. It runs strictly without `eval()` or `new Function()`, making it safe under strict Content Security Policies (CSP).

### Available Context Variables

| Context Path | Example Value | Description |
|---|---|---|
| `config.*` | `config.targetArch`, `config.versions.k8sEngine`, `config.proxy.enabled` | Full wizard `EIBConfigState` object (`src/types/eib.ts`). |
| `defaults.*` | `defaults.osPackages`, `defaults.containerImages.qemuUserStatic` | Non-UI `defaults` block from `cartridge.yaml`. |
| `isFree` / `isCommercial` | `true` / `false` | Shorthand booleans for `config.environmentMode`. |
| `isHaCluster` | `true` / `false` | `true` when 3-node HA quorum is enabled. |
| `edgeStream` | `"3.6"` | Major.minor container stream derived from `edgeGeneration` (e.g. `"3.6.3"` → `"3.6"`). |
| `osDisplayName` | `"openSUSE Leap (Immutable Mode)"` | Human-readable OS name for the selected mode. |
| `baseImageName` | `"leap-base.iso"` | Standardized base ISO filename. |
| `effectiveTargetDisk` | `"/dev/nvme0n1"` | Resolves `'custom'` to `config.customTargetDisk`. |
| `eibContainerImage` | `"registry.opensuse.org/..."` | Resolved EIB container image reference. |
| `kiwiContainerImage` | `"registry.opensuse.org/..."` | Resolved Kiwi container image reference. |
| `activeKiwiPackages` | `["patterns-base-transactional", ...]` | Mode-appropriate package list from `defaults.kiwiPackages`. |
| `activeNodes` | `[{ id: 'node1', hostname: ..., ... }]` | Enabled nodes enriched with `id` (`node1`/`node2`/`node3`) and `roleLabel`. |
| `proxyHttpUrl`, `proxyHttpsUrl`, `proxyEnvContainer`, `curlProxyFlag` | `"-e HTTP_PROXY=..."` | Pre-escaped proxy URLs and CLI flags when proxy is enabled. |
| `repos.*` | `repos.openSuseLeapOss`, `repos.sleMicroPool` | Rendered Zypper repository & GPG key URLs. |
| `appVersion` / `cartridgeVersion` | `"1.5.0"` | App SemVer and active cartridge SemVer. |

### Filters (`|`)

Chain filters cleanly after any expression:

| Filter | Input → Output Example | Purpose |
|---|---|---|
| `upper` | `{{@ config.environmentMode \| upper }}` → `FREE` | Uppercase string |
| `lower` | `{{@ config.versions.k8sEngine \| lower }}` → `rke2` | Lowercase string |
| `trim` | `{{@ config.sshAuthorizedKey \| trim }}` | Strip leading/trailing whitespace |
| `shellQuote` | `{{@ node.hostname \| shellQuote }}` → `'edge-node-01'` | POSIX single-quote escaping for Bash |
| `xmlEscape` | `{{@ pkg \| xmlEscape }}` | Escapes `&`, `<`, `>`, `"`, `'` for XML |
| `urlEncode` | `{{@ val \| urlEncode }}` | RFC 3986 percent-encoding |
| `yamlScalar` | `{{@ item.macAddress \| yamlScalar }}` → `'52:54:00:12:34:01'` | Safe YAML scalar serialization via `js-yaml` |
| `json` / `jsonPretty` | `{{@ config.helmCharts \| jsonPretty }}` | Compact or 2-space formatted JSON |
| `default:fallback` | `{{@ config.scc.email \| default:admin@local }}` | Fallback when null/undefined/empty |

---

## 5. Branching, Loops & Reusable Fragments

### Conditional Branching (`if` / `elif` / `else`)

Supported condition operators:
- Boolean negation & grouping: `!`, `( ... )`
- Logical operators: `&&`, `||`
- Comparisons: `==`, `!=`, `in` (against arrays like `['aarch64', 'arm64']` or scope lists)

```bash
{{@if config.versions.k8sEngine == 'rke2' && config.versions.cniPlugin == 'cilium'}}
log_info "Configuring RKE2 with Cilium eBPF networking..."
{{@elif config.versions.k8sEngine == 'k3s'}}
log_info "Configuring lightweight K3s cluster..."
{{@else}}
log_info "Configuring standard cluster ({{@ config.versions.k8sEngine }})"
{{@/if}}
```

### Selecting Reusable Fragments (`{{@include "..."}}`)

Keep large scripts clean by extracting conditional sections into `cartridge/fragments/`:

```bash
{{@if config.kiwiPrepatch}}
{{@include "fragments/stage5-kiwi.sh"}}
{{@else}}
{{@include "fragments/stage5-iso-fetch.sh"}}
{{@/if}}
```

Included fragments have full access to the same `CartridgeContext`, filters, nested `{{@if}}` blocks, and even nested `{{@include}}` calls (with automatic cycle detection up to depth 16).

### Loops (`{{@each ... as ...}}`)

Iterate over arrays with automatic `@index`, `@first`, and `@last` loop bindings:

```xml
  <packages type="image">
{{@each activeKiwiPackages as pkg}}
    <package name="{{@ pkg | xmlEscape }}"/>
{{@/each}}
  </packages>
```

### Standalone Control-Line Whitespace Trimming

Any line containing **only** optional indentation plus a control tag (`{{@if ...}}`, `{{@elif ...}}`, `{{@else}}`, `{{@/if}}`, `{{@each ...}}`, `{{@/each}}`, `{{@include "..."}}`) has its own surrounding horizontal whitespace and single trailing newline stripped automatically so generated Bash scripts and XML stay clean without stray blank lines.

---

## 6. Authoring, Local Testing & CI Workflow

### Fast Test Loop for Systems Engineers (No Node.js Needed)

1. Obtain the starting archive: click **Component Engine** → **Download Active (.zip)** inside **Advanced Technical Stack**, or clone the `cartridge/` directory.
2. Edit files natively (`files/build.sh`, `files/kiwi-config/config.xml`, `fragments/*.sh`, or drop new files in `files/combustion/`).
3. Lint shell scripts locally with `bash -n files/build.sh` or `shellcheck`.
4. Zip the directory cleanly (`cd cartridge && zip -r ../my-cartridge.zip .`).
5. Open any running **HVPgg Wizard** instance (including `https://hvpgg-wizard.ai.studio/` or your offline PWA), open **Advanced Technical Stack**, and click **Load Cartridge (.zip)** (`Option C`).
   - The browser immediately runs a dry-run synthesis and YAML check before activating.
   - Step 05's Workspace Explorer updates live; click **Generate & Download Secure ZIP** to test `./build.sh` on your Linux build host.
6. Click **Reset to Built-in** when finished testing.

### Repository Pack & Automated CI Checks

In repository development and GitHub Actions (`.github/workflows/release.yml`):

```bash
npm run cartridge:pack   # Compiles cartridge/ -> public/cartridge/hvpgg-cartridge.zip, version.json & builtinCartridge.ts
npm test                 # Tests every mode/arch/kiwi/proxy permutation, parses YAML/XML, and checks build.sh with `bash -n`
npm run build            # Automatically runs prebuild (cartridge:pack) + Vite + Workbox PWA bundle
```

`pretest` and `prebuild` run `cartridge:pack` automatically so `./cartridge/`, `public/cartridge/hvpgg-cartridge.zip`, and the offline built-in fallback never drift out of sync.

---

## Related Documentation

- [Repository Layout & Exported Bundle Structure](./LAYOUT.md)
- [Technical Provisioning & Domain Workflows](./PROVISIONING.md)
- [Development, Rebuild & CI/CD Release Guide](./DEVELOPMENT.md)
- [Tested Component Baselines & Defaults](./COMPONENTS.md)
- [Contributing Guide](./CONTRIBUTING.md)
- [Developer & AI Constitution](../AGENTS.md)
