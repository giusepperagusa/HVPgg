# Recipe Cartridge Authoring, Templating & Branching Guide

This guide explains how **HVPgg Wizard** decouples low-level OS, SUSE Edge Image Builder (`EIB`), `KIWI NG`, NMState, Zypper repository, and Bash runner implementation details from the web UI using a universal **`.zip` Recipe Cartridge** format.

---

## 1. Overview & Dual Update Model

A **Recipe Cartridge** is a self-contained `.zip` archive holding declarative OS/EIB defaults, reusable shell/YAML fragments, binary or text overlays, and workspace file templates. After the operator fills out user-controllable options across Steps 01–04, Step 05 (`TabExport.tsx` + `zipExporter.ts`) feeds `EIBConfigState` into the active cartridge to render and package the downloadable appliance `.zip` bundle.

HVPgg Wizard uses a hybrid **Option A + Option C** lifecycle:

| Mode | Source | How It Loads & Updates | When to Use |
|---|---|---|---|
| **Built-in Fallback** | Compiled into `src/config/builtinCartridge.ts` & precached `./cartridge/hvpgg-cartridge.zip` | Available synchronously on frame 1 and 100% offline/air-gapped | First boot or offline fallback |
| **Option A: Same-Origin Sync** | `./cartridge/version.json` + `./cartridge/hvpgg-cartridge.zip` on the hosting web server | Silently checks `version.json` (`no-store`), verifies SHA-256 & `contractVersion`, unpacks to IndexedDB without reloading the React app | Updating OS scripts/settings on self-hosted static deployments without UI rebuilds |
| **Option C: Local Override** | Operator-imported `.zip` inside **Advanced Technical Stack → Recipe Cartridge Engine** | Validated by dry-run render + YAML syntax check, stored in IndexedDB as `local-override` (pinned against automatic overwrites until reset) | Rapid Linux/SUSE systems testing against live `https://hvpgg-wizard.ai.studio/` or local PWAs without Node.js tooling |

> **Zero UI Impact**: Unless a cartridge requires brand-new user inputs (`contractVersion` bump), modifying `build.sh`, `definition.yaml` structure, KIWI XML/scripts/overlays, kernel args, systemd units, Zypper repos, or adding `custom/` / `os-files/` / `certificates/` / `manifests/` assets requires **zero edits to React components**.

---

## 2. Official Upstream Documentation (EIB, KIWI NG & NMState)

When customizing low-level image builder structures beyond the default HVPgg layout, consult the official upstream specifications:

- **SUSE Edge Documentation (Edge Image Builder & SUSE Edge Architecture)**:
  https://documentation.suse.com/edge/
- **SUSE Edge 3.6 Release Notes & Component Baselines**:
  https://documentation.suse.com/suse-edge/3.6/html/edge/release-notes.html
- **Upstream SUSE Edge Image Builder Repository (Directory Conventions, Schema & Examples)**:
  https://github.com/suse-edge/edge-image-builder
- **KIWI NG Documentation (`config.xml`, `config.sh`, `images.sh`, `root/` Overlay & Image Types)**:
  https://osinside.github.io/kiwi/
- **NMState Declarative Networking Schema**:
  https://nmstate.io/

---

## 3. Cartridge Directory Layout & Official EIB / KIWI Subfolders

Contributors edit native files inside the human-readable [`cartridge/`](../cartridge/) directory tree rather than JSON blobs. Any optional EIB or KIWI subdirectory placed under `cartridge/files/` is automatically preserved into the exported workspace `.zip`:

```text
cartridge/
├── cartridge.yaml                   # Metadata, non-UI defaults, definition.yaml strategy & file routing rules
├── files/                           # Workspace tree mirrored into the exported appliance .zip
│   ├── build.sh                     # Templated Bash runner (chmod 755 preserved; detects .iso and .raw)
│   ├── README.md                    # Exported bundle quickstart guide
│   ├── definition.yaml.tmpl         # (Optional) Full-control templated EIB definition when overriding JS builder
│   │
│   ├── kiwi-config/                 # Mounted into KIWI container as /kiwi-input (--description /kiwi-input)
│   │   ├── config.xml               # KIWI 7.4 image description (conditional on config.kiwiPrepatch)
│   │   ├── config.sh                # (Optional) Post-install chroot customization script (gate with `when`)
│   │   ├── images.sh                # (Optional) Pre-packaging cleanup/image hook script (gate with `when`)
│   │   └── root/                    # (Optional) KIWI rootfs overlay tree copied into the base image
│   │       └── etc/...
│   │
│   ├── custom/                      # (Optional) EIB custom scripts & auxiliary files
│   │   ├── scripts/
│   │   │   └── 10-sysctl-tuning.sh  # Auto-swept verbatim with executable 755 permissions
│   │   └── files/
│   │       └── appliance-banner.txt # Referenced by custom/scripts/ inside EIB
│   ├── os-files/                    # (Optional) EIB OS filesystem overlay (copied to target rootfs)
│   │   └── etc/systemd/journald.conf.d/size.conf
│   ├── certificates/                # (Optional) Custom CA / registry PEM & CRT certificates for EIB
│   │   └── corp-root-ca.pem
│   ├── manifests/                   # EIB Kubernetes manifests / Helm declarations (or kubernetes/manifests/)
│   │   ├── helm-charts.yaml
│   │   └── custom-policy.yaml       # Static K8s/Helm YAML copied verbatim ({{ .Values.* }} untouched)
│   ├── kubernetes/                  # (Optional) Extended EIB kubernetes/ directory (helm/charts/*.tgz, values)
│   │   └── helm/
│   │       ├── charts/my-app-1.0.0.tgz
│   │       └── values/my-app-values.yaml
│   ├── rpms/                        # EIB Zypper repositories, GPG keys & local RPM packages
│   │   ├── opensuse-leap.repo       # Included when environmentMode == 'free'
│   │   ├── sle-micro.repo           # Included when environmentMode == 'commercial'
│   │   ├── gpg-keys/corp.asc        # (Optional) Additional repo signing keys
│   │   └── custom-driver.rpm        # (Optional) Binary .rpm passed through byte-for-byte
│   └── network/                     # Optional host networking overrides (e.g. configure-network.sh)
│
├── fragments/                       # Reusable snippets injected via {{@include "fragments/..."}}
│   ├── proxy-env.sh
│   ├── registry-auth.sh
│   ├── stage5-kiwi.sh
│   └── stage5-iso-fetch.sh
└── templates/                       # Multi-instance templates referenced via forEach rules
    └── nmstate-node.yaml.tmpl
```

> **EIB Convention Note (`custom/scripts/` vs `combustion/`)**: In SUSE Edge Image Builder, user-supplied provisioning scripts belong under `custom/scripts/` (and supporting data files under `custom/files/` or `os-files/`), not a `combustion/` folder inside the EIB build directory—EIB itself synthesizes the final Ignition/Combustion artifacts from `custom/scripts/`, `os-files/`, and `definition.yaml`.

### Automatic File Sweeping, Binary Assets & POSIX Permissions

- **Text Verbatim by Default**: Any UTF-8 text file placed under `cartridge/files/` that is **not** marked `mode: "template"` in `cartridge.yaml` and does **not** end in `.tmpl` is copied **byte-for-byte verbatim** into the exported appliance `.zip`. Static Bash scripts (`${VAR}`), Ignition JSON, and Helm/Kubernetes manifests (`{{ .Values.foo }}`) are never touched by the template parser.
- **Opt-in `.tmpl` Convention**: Files under `cartridge/files/` ending with `.tmpl` (e.g., `files/manifests/cilium-values.yaml.tmpl` or `files/custom/scripts/20-banner.sh.tmpl`) are rendered through the template engine and stripped of `.tmpl` in the exported bundle (`manifests/cilium-values.yaml`, `custom/scripts/20-banner.sh`).
- **Native Binary Pass-Through**: Binary assets under `files/` (such as `.rpm`, `.tgz`, `.tar.gz`, `.gz`, `.xz`, `.zst`, `.png`, `.der`, `.p12`, or any file with NUL bytes / non-UTF-8 bytes) are automatically detected and copied byte-for-byte into the exported workspace `.zip` (never corrupted by UTF-8 string decoding). Attempting to apply `mode: "template"` to a binary file fails validation cleanly.
- **Exact POSIX Permissions (`755`, `600`, `400`, etc.)**:
  - Standard `.sh` files and `build.sh` automatically receive `755` unless overridden.
  - Non-default ZIP POSIX modes (such as `755`, `750`, `700`, `600`, `400`) are preserved when packing, importing, and exporting—useful for private keys, credential snippets, or `/etc/sudoers.d/` files under `os-files/` or `kiwi-config/root/`.
  - You can also force an exact octal mode in `cartridge.yaml` via `unixPermissions: "600"`.

### Gating Extra KIWI Files (`when: "config.kiwiPrepatch"`)

Files placed under `cartridge/files/kiwi-config/` that have **no rule** in `cartridge.yaml` are swept into every exported workspace `.zip`—even when **KIWI Pre-Patch** is disabled in Step 03. To include `config.sh`, `images.sh`, or `root/` files *only* when KIWI pre-patching is active, add rules in `cartridge.yaml`:

```yaml
files:
  - source: "kiwi-config/config.sh"
    output: "kiwi-config/config.sh"
    mode: "static"
    unixPermissions: "755"
    when: "config.kiwiPrepatch"
    description: "KIWI post-install chroot customization script"

  - source: "kiwi-config/root/etc/motd"
    output: "kiwi-config/root/etc/motd"
    mode: "template"
    when: "config.kiwiPrepatch"
    description: "KIWI rootfs overlay /etc/motd"
```

---

## 4. `cartridge.yaml` Manifest Schema

### Top-Level Fields

```yaml
cartridgeVersion: "1.6.0"          # SemVer string compared during updates
contractVersion: 1                 # Set to 1 for standard recipes, or 2 when using v2 features (<= SUPPORTED_CARTRIDGE_CONTRACT_VERSION = 2)
name: "HVPgg Official Recipe Cartridge"
description: "Human-readable description"
buildDate: "2026-12-15"
```

> **Contract Version (`1` vs `2`)**: Keep `contractVersion: 1` if your cartridge only uses text templates/static overrides so it stays compatible with v1.5.0+ wizard deployments. Set `contractVersion: 2` whenever your cartridge embeds binary `.rpm`/`.tgz` assets, relies on restrictive POSIX modes (`600`/`400`), uses dynamic/`null` `definitionOverrides`, or provides a templated `files/definition.yaml`—this prevents v1.5.0 instances from silently mis-rendering those features.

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

### Customizing `definition.yaml`: Two Strategies & Their Tradeoffs

HVPgg Wizard supports **both** structured merging (`definitionOverrides`) and full-control templating (`files/definition.yaml`), so you can choose the right balance of safety vs. total freedom:

#### Strategy A (Recommended Default): `mode: "definition-yaml"` + Dynamic `definitionOverrides`

Keep `mode: "definition-yaml"` in `cartridge.yaml`. The wizard builds the typed EIB object (automatically picking up all UI fields and safely serializing via `js-yaml`) and deep-merges `definitionOverrides` on top:

```yaml
definitionOverrides:
  apiVersion: "1.2"
  image:
    imageType: "{{@if config.targetArch == 'aarch64'}}raw{{@else}}iso{{@/if}}"
  operatingSystem:
    time:
      timezone: "UTC"
      ntp:
        forceWait: true
        pools:
          - "pool.ntp.org"
  # Set any generated top-level or nested key to null to delete it (e.g. OS-only non-K8s image):
  # kubernetes: null
```

- **Dynamic string values**: Any string inside `definitionOverrides` containing `{{@ ... }}` is evaluated against `CartridgeContext` before merging.
- **Explicit key deletion (`null`)**: Setting a key to YAML `null` deletes that key from the generated `definition.yaml` (e.g., `kubernetes: null` to build a bare immutable OS appliance without Kubernetes).
- **Tradeoff**: `deepMergeObjects` replaces arrays wholesale (`kernelArgs`, `packageList`, `systemd.units`) rather than appending single items—to selectively append/filter array items dynamically, use Strategy B.

#### Strategy B (Extreme Customizations): Full-Control `files/definition.yaml` (`mode: "template"`)

Replace the `definition.yaml` rule in `cartridge.yaml` with `mode: "template"` (or create `files/definition.yaml.tmpl` and remove the `definition-yaml` rule):

```yaml
files:
  - source: "definition.yaml.tmpl"
    output: "definition.yaml"
    mode: "template"
    description: "Fully custom templated SUSE EIB definition.yaml"
```

Inside `cartridge/files/definition.yaml.tmpl`, you control the entire document—top-level key order, inline comments, conditional sections, custom `kubernetes.nodes` mappings, `rawConfiguration`, `selinux`, `fips`, or selective array loops (`{{@each defaults.osPackages as pkg}}`).

> **Tradeoffs & Safeguards of Strategy B**:
> 1. **Syntax Check Only**: On import and export, the wizard runs `yaml.load(...)` on the rendered output to catch broken indentation or unquoted scalars immediately—always quote untrusted or secret strings with `| yamlScalar`. However, the browser does **not** validate against EIB's upstream Go schema (that validation happens when the `eib` container runs).
> 2. **Upgrade Ownership**: Unlike Strategy A, a full `definition.yaml.tmpl` owns emitting every UI-configured field (`operatingSystem.users`, `kubernetes`, `helm`, `embeddedArtifactRegistry`, `scc`). If a future wizard update adds a new UI setting under the same `contractVersion`, a custom template will not include it until you update the template.

### `files` Routing Rules (File-Level Branching & Multi-Instance Loops)

Each entry in `files[]` controls how a cartridge source becomes one or more workspace files:

| Property | Type | Description |
|---|---|---|
| `source` | string | Path relative to `files/` (or `templates/...` for reusable multi-instance templates). |
| `output` | string | Output path inside the exported appliance `.zip`. Supports `{{@ ... }}` interpolation when paired with `forEach` (e.g. `network/{{@ item.hostname }}.yaml`). |
| `mode` | `'static' \| 'template' \| 'definition-yaml'` | Rendering strategy (`static` copies verbatim or binary bytes, `template` parses `{{@ ... }}`, `definition-yaml` builds typed object + `definitionOverrides`). |
| `when` | string | Optional boolean condition evaluated against `CartridgeContext`. If `false`, the file is omitted from the workspace tree and `.zip`. |
| `forEach` | string | Collection path in `CartridgeContext` (e.g., `activeNodes`). Emits one output file per element, binding `item`, `@index`, `@first`, `@last`. |
| `description` | string | Label shown in Step 05's interactive Workspace Explorer (supports `{{@ ... }}`). |
| `directoryDescription` | string | Optional tooltip/description for the parent directory entry. |
| `unixPermissions` | string | Optional explicit octal mode (e.g. `"755"`, `"600"`, `"400"`). |

For example, switching NMState filenames from `node1.yaml` to hostname-matched `<hostname>.yaml` (EIB's upstream matching convention) requires only a one-line edit in `cartridge.yaml`:

```yaml
  - source: "templates/nmstate-node.yaml.tmpl"
    output: "network/{{@ item.hostname }}.yaml"
    mode: "template"
    forEach: "activeNodes"
```

---

## 5. Template Substitution Syntax (`{{@ ... }}`)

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
| `appVersion` / `cartridgeVersion` | `"1.6.0"` | App SemVer and active cartridge SemVer. |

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

## 6. Branching, Loops & Reusable Fragments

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

## 7. Limitations, Caveats & Extreme Customizations

Understand these boundaries before designing heavily customized or non-standard cartridges:

1. **UI Input Surface Is Fixed by `contractVersion` (`2`)**:
   - Cartridges can reinterpret, reformat, or ignore any wizard input (`EIBConfigState`), switch EIB `apiVersion` or `imageType` (`iso` ↔ `raw`), or skip Kubernetes (`kubernetes: null`), **but cannot invent brand-new UI form fields**. Adding new user-editable wizard widgets still requires a React update and `contractVersion` bump.
2. **Browser Memory & IndexedDB Size Envelope for Binary Assets**:
   - Although `.rpm`, `.tgz`, and tarballs pass through byte-for-byte, the entire cartridge `.zip` is cached in browser IndexedDB (`hvpgg-cartridge-store`) and exported in browser RAM via `JSZip`. Keep embedded binaries lightweight (small local RPMs, Helm chart `.tgz` archives, configs, keys). **Never** embed multi-GB base ISOs or huge container tarballs inside a cartridge `.zip`; fetch or pull large artifacts inside `build.sh` instead.
3. **POSIX Permissions vs. Ownership (`chown`) & Symlinks**:
   - Standard ZIP entries preserve Unix permission bits (`755`, `600`, `400`) but **not** Unix UID/GID ownership or POSIX symlinks reliably across platforms. If files under `os-files/` or `kiwi-config/root/` require non-root ownership or symlinks inside the final appliance, create them explicitly in `custom/scripts/*.sh` or `kiwi-config/config.sh`.
4. **Required Core `defaults` Contract Keys**:
   - `cartridge.yaml` validation still requires the core `defaults` structure (`baseImageFilenames`, `containerImages.{eib,kiwi}`, `repositoryEndpoints.{openSuseLeap,sleMicro}`) because `buildCartridgeContext` populates standard template variables (`repos.*`, `baseImageName`, `eibContainerImage`, `kiwiContainerImage`) from them—even if your custom `build.sh` or `definition.yaml.tmpl` ignores some of them.
5. **Client-Side Validation Scope vs. Container Runtime Validation**:
   - Importing a cartridge verifies `cartridge.yaml` schema, template syntax, dry-run rendering, and valid YAML parsing (`yaml.load`) on `definition.yaml` and NMState files (`npm test` also runs `bash -n` on `build.sh`). Upstream EIB Go schema compliance and KIWI NG XML schema rules are validated at build time when `build.sh` executes the `eib` and `kiwi` containers.
6. **Exported Bundle Filename & Empty Directories**:
   - `zipExporter.ts` always names the downloaded user bundle `eib-recipe-<mode>-<k8s>-<arch>-<timestamp>.zip` regardless of `definition.yaml` overrides (for example, even for an OS-only `kubernetes: null` cartridge).
   - Empty directories under `cartridge/files/` are not materialized in the workspace `.zip` unless they contain at least one file (or `build.sh` creates them with `mkdir -p`).

---

## 8. Authoring, Local Testing & CI Workflow

### Fast Test Loop for Systems Engineers (No Node.js Needed)

1. Obtain the starting archive: click **Component Engine** → **Download Active (.zip)** inside **Advanced Technical Stack**, or clone the `cartridge/` directory.
2. Edit files natively (`files/build.sh`, `files/kiwi-config/config.xml`, `files/definition.yaml.tmpl`, `fragments/*.sh`, or drop new files in `files/custom/scripts/`, `files/os-files/`, `files/certificates/`, etc.).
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
npm test                 # Tests every mode/arch/kiwi/proxy permutation, binary/perm preservation, YAML/XML & bash -n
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
