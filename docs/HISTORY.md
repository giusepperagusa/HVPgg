# HVPgg Project Mission & Evolutionary Lineage

This document is the canonical reference for the goals, scope, and evolutionary history of **HVPgg** (**Hardware to Value Project "green generation"**) and its provisioning frontend, **HVPgg Wizard**.

---

## 1. Mission & Target Audience

**HVPgg** provides an opinionated, complete, ready-to-be-used on-premises (hardware-based) IT infrastructure appliance tailored for **Small-Medium**—and especially **Small-to-very-very-Small**—business enterprises.

- **Minimal Technical Burden**: Target organizations typically operate with minimal-to-nonexistent internal IT teams or outsource IT completely. Their focus is exclusively on the business value produced rather than maintaining complex infrastructure.
- **Hardware-to-Value Philosophy**: Transform 1 or 3 physical machines into a self-contained, resilient, turnkey business IT environment running best-of-breed open source software, configured and booted automatically from a single compiled appliance image.

---

## 2. Project vs. Wizard Scope Distinction

To maintain clean architectural boundaries, the codebase distinguishes between two closely related entities:

| Scope | Name | Responsibility |
|---|---|---|
| **Overarching Platform & Stack** | **HVPgg** (*Hardware to Value Project "green generation"*) | Encompasses software curation, declarative configuration templates, the 6-layer infrastructure stack, and the resulting installed on-premises business appliances (which operate autonomously once installed). |
| **Browser Provisioning Tool** | **HVPgg Wizard** | The stateless, static client-side Progressive Web App (PWA)—developed using **Google AI Studio**—that gathers minimal user-known parameters (hardware count, resource tier, network IPs, commercial status) and compiles an executable Edge Image Builder (EIB) + Kiwi provisioning workspace ZIP. It can be hosted on any web site; an updated release is generally available shortly after publication at [https://hvpgg-wizard.ai.studio/](https://hvpgg-wizard.ai.studio/). |

---

## 3. Evolutionary Lineage (`HVP` → `HVPng` → `HVPgg`)

HVPgg represents the third generation of an ongoing architectural evolution toward zero-friction SMB infrastructure:

### Generation 1: `HVP` (*Heretic oVirt Project*)
- **Era & Stack**: Pre-Kubernetes era built on legacy virtualization (`oVirt` / `KVM`), traditional shared storage technologies, and a Microsoft Active Directory-based identity infrastructure.
- **Limitation**: Heavy operational footprint, lack of cloud-native declarative immutability, and legacy virtualization overhead unsuitable for compact 1–3 node SMB deployments.

### Generation 2: `HVPng` (*Heretic oVirt Project "next generation"*)
- **Era & Stack**: Transitioned toward containerization by combining a heterogeneous mix of technologies (such as Fedora CoreOS paired with `K3s`).
- **Limitation**: Suffered from overly broad scope, fragmented ecosystem integration across disparate distributions, and high technical expertise demands placed on end-users.

### Generation 3: `HVPgg` (*Hardware to Value Project "green generation"*)
- **Era & Stack**: The unified, SUSE-technology-flavoured evolution (the **"green"** moniker nodding to SUSE's chameleon heritage).
- **Breakthrough**: Combines an immutable transactional OS (`openSUSE Leap` in immutable mode or `SLE Micro`), containerized automated image assembly (`SUSE Kiwi` + `Edge Image Builder`), and a tightly opinionated Kubernetes foundation (`RKE2` / `K3s` with 1-node solo or 3-node embedded-etcd HA quorum) to deliver a complete, ready-to-go 6-layer value stack with minimal user decisions.

---

## Related Documentation

- [The 6-Layer Value Stack Architecture](./LAYERS.md)
- [Tested Component Baselines & Defaults](./COMPONENTS.md)
- [Technical Provisioning & Domain Workflows](./PROVISIONING.md)
- [Repository Layout & Module Mapping](./LAYOUT.md)
- [Developer & AI Constitution](../AGENTS.md)
