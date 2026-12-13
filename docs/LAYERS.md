# The 6-Layer HVPgg Value Stack Architecture

**HVPgg** orchestrates a complete, integrated on-premises business IT environment organized into six progressive architectural layers. This structure is modeled declaratively in [`src/config/eibDefaults.ts`](../src/config/eibDefaults.ts) (`HVP_VALUE_STACK_LAYERS`) and presented interactively in Stage 04 (*Value Stack*) of **HVPgg Wizard**.

> **Design Rule for Future Contributors & AI Assistants**:
> Third-party software selections for **Layers 3 through 6** MUST NOT be decided, assumed, or hardcoded in advance. Maintainers must keep the architecture open, modular, and extensible until explicit software selections and configuration templates are provided per layer.

---

## Architecture Overview

| Layer | Name | Category | Current Status | Responsibility & Core Capabilities |
|---|---|---|---|---|
| **Layer 1** | **Operating System & Appliance Engine** | Core Infrastructure | `active` | Immutable, transactional host OS (`openSUSE Leap` in immutable mode or `SLE Micro`) built via containerized `SUSE Kiwi` + `EIB`. Provides Btrfs read-only rootfs, atomic updates, automated reboot snapshots, and zero runtime OS maintenance. |
| **Layer 2** | **Cloud-Native Kubernetes Foundation** | Core Infrastructure | `active` | Embedded-etcd Kubernetes (`RKE2` or `K3s`) enforcing strict 1-node (solo) or 3-node (HA Raft quorum) unified control-plane + worker topology. Includes CNI (`Cilium`/`Calico`/`Canal`/`Flannel`), distributed block storage (`Longhorn`), ingress/VIP load balancing (`MetalLB`, `Ingress-NGINX`), air-gapped OCI artifact caching, and foundation hooks for backup & monitoring. |
| **Layer 3** | **Identity & Access Management (OIDC)** | Platform Services | `modular-ready` | Centralized OpenID Connect (OIDC) / OAuth2 identity provider delivering Single Sign-On (SSO), Multi-Factor Authentication (MFA), unified directory accounts, and RBAC across all upper-layer business applications. *(Specific software TBD)* |
| **Layer 4** | **Cloud Workspace & Collaboration Suite** | Business Applications | `modular-ready` | Self-hosted private cloud workspace offering shared file storage & sync, collaborative team spaces, real-time messaging/chat, web-based Office document editing (Word/Excel/PowerPoint compatible), and unified content search. *(Specific software TBD)* |
| **Layer 5** | **Business ERP & Core Data Services** | Business Applications | `modular-ready` | Complete turnkey Enterprise Resource Planning (ERP) covering accounting, invoicing, CRM, purchasing, and inventory—pre-wired with managed relational database, message broker/queue, and in-memory key-value store services. *(Specific software TBD)* |
| **Layer 6** | **Modern Device Management (MDM)** | Fleet Operations | `modular-ready` | Centralized endpoint and fleet management platform covering company PCs, laptops, and mobile devices (smartphones/tablets) with zero-touch enrollment, security baselines, remote policies, and compliance health monitoring. *(Specific software TBD)* |

---

## Core Provisioning Boundary

In the current version of **HVPgg Wizard**, **Layers 1 and 2** are actively generated into the downloadable Edge Image Builder (`definition.yaml`, `manifests/helm-charts.yaml`, `network/*.yaml`, `kiwi-config/config.xml`, `build.sh`) workspace bundle, while **Layers 3–6** are structurally staged as modular slots ready to ingest curated manifests and templates as each layer is finalized.

---

## Related Documentation

- [Project Mission & Evolutionary Lineage](./HISTORY.md)
- [Tested Component Baselines & Defaults](./COMPONENTS.md)
- [Technical Provisioning & Domain Workflows](./PROVISIONING.md)
- [Developer & AI Constitution](../AGENTS.md)
