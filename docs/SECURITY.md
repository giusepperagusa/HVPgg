# Security Policy

## 1. Supported Versions

**Only the latest released version** of **HVPgg Wizard** is actively supported with security updates, dependency patches, and bug fixes.

| Version | Supported |
|---|---|
| **Latest Release** *(see [`package.json`](../package.json) & [`CHANGELOG.md`](../CHANGELOG.md))* | :white_check_mark: **Supported** |
| Older Releases | :x: Not Supported |

Because **HVPgg Wizard** is distributed as a stateless Progressive Web App (PWA) and purely static bundle (hostable on any web site), users and operators should always upgrade to the latest release—either via the in-app **Check Updates** action, by accessing the live hosted instance generally updated shortly after each release at **[https://hvpgg-wizard.ai.studio/](https://hvpgg-wizard.ai.studio/)**, or by redeploying the latest static distribution artifact.

---

## 2. Reporting a Vulnerability

We take security reports seriously. **Please do NOT report security vulnerabilities through public GitHub Issues, Discussions, or Pull Requests.**

To report a potential security vulnerability privately, use **standard GitHub security reporting channels**:

1. Navigate to the repository's **Security** tab on GitHub.
2. Click **Advisories** → **Report a vulnerability** (GitHub Private Vulnerability Reporting).
3. Provide as much detail as possible to help maintainers reproduce and assess the issue:
   - Affected component or generated file (e.g., `build.sh`, `profileCrypto.ts`, `definition.yaml`, SRI asset loading).
   - Exact **HVPgg Wizard** version involved.
   - Step-by-step reproduction instructions or proof-of-concept.
   - Potential impact and any suggested remediation.

Maintainers will acknowledge reports via the GitHub Security Advisory thread, evaluate severity, and coordinate remediation and disclosure strictly for the latest version.

---

## 3. Security Architecture & Scope Boundaries

For technical context on built-in protections, see [`PROVISIONING.md`](./PROVISIONING.md) and [`AGENTS.md`](../AGENTS.md):

- **Zero Server Attack Surface**: HVPgg Wizard executes 100% in the browser with zero backend servers, databases, or telemetry endpoints.
- **Supply-Chain Integrity**: External CDN scripts use pinned versions with Subresource Integrity (`sha384-...`) hashes, and generated `build.sh` scripts strictly validate downloaded base ISOs with `sha256sum --check --status` before image assembly.
- **Credential Protection**: Exported profiles support optional client-side passphrase encryption using Web Crypto PBKDF2 (100,000 SHA-256 iterations) + AES-256-GCM (`src/utils/profileCrypto.ts`).
- **Upstream Software Disclaimer**: HVPgg Wizard generates declarative recipes for upstream SUSE Edge / openSUSE / Kubernetes tooling. Vulnerabilities originating strictly within upstream projects (`openSUSE Leap`, `SLE Micro`, `Edge Image Builder`, `KIWI`, `RKE2`, `K3s`, or third-party Helm charts) should be reported directly to those respective upstream vendors or communities.

---

## Related Documentation

- [Contributing Guide](./CONTRIBUTING.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Engineering & AI Constitution](../AGENTS.md)
- [Technical Provisioning & Domain Workflows](./PROVISIONING.md)
