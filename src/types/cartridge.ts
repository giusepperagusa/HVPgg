/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Cartridge architecture types and contracts.
 * Decouples OS, EIB, Kiwi, and shell provisioning templates from the UI layer.
 */

import { EnvironmentMode } from './eib';

export const SUPPORTED_CARTRIDGE_CONTRACT_VERSION = 2;

export interface CartridgeSystemdUnit {
  name: string;
  enable: boolean;
}

export interface CartridgeDefaults {
  baseImageFilenames: Record<EnvironmentMode, string>;
  repoBundleFilenames: Record<EnvironmentMode, string>;
  containerImages: {
    eib: {
      free: string;
      commercialTemplate: string;
    };
    kiwi: {
      free: string;
      commercialTemplate: string;
    };
    qemuUserStatic: string;
  };
  repositoryEndpoints: {
    openSuseLeap: {
      ossRepoTemplate: string;
      updateRepoTemplate: string;
      ossGpgKeyTemplate: string;
      updateGpgKeyTemplate: string;
    };
    sleMicro: {
      poolRepoTemplate: string;
      updateRepoTemplate: string;
      kiwiProductSourceTemplate: string;
    };
  };
  osPackages: string[];
  kiwiPackages: {
    free: string[];
    commercial: string[];
  };
  kernelArgs: string[];
  systemdUnits: CartridgeSystemdUnit[];
}

export interface CartridgeFileRule {
  /** Path inside the cartridge tree (under files/ or templates/). */
  source: string;
  /** Output path (or template string when forEach is set) inside the exported workspace ZIP. */
  output?: string;
  /** File synthesis mode. Defaults to 'static' (or 'template' if templated is true). */
  mode?: 'static' | 'template' | 'definition-yaml';
  /** Optional condition expression evaluated against CartridgeContext (e.g. "config.kiwiPrepatch"). */
  when?: string;
  /** Optional collection path in CartridgeContext to emit one file per item (e.g. "activeNodes"). */
  forEach?: string;
  /** Optional human-readable description shown in Step 05 Workspace Explorer. */
  description?: string;
  /** Optional POSIX permissions (e.g. "755", "600", "400"). Overrides ZIP entry mode bits. */
  unixPermissions?: string;
  /** Whether to create parent directory entry description in workspace tree. */
  directoryDescription?: string;
}

export interface CartridgeManifest {
  cartridgeVersion: string;
  contractVersion: number;
  name: string;
  description: string;
  buildDate?: string;
  defaults: CartridgeDefaults;
  /** Optional structural defaults/patches merged into definition.yaml before YAML serialization (supports {{@ ... }} in string values and null to delete keys). */
  definitionOverrides?: Record<string, unknown>;
  /** Optional explicit rules for files/templates. Static files under files/ without rules are included automatically. */
  files?: CartridgeFileRule[];
}

export interface CartridgeBinaryEntry {
  content: string;
  isBinary?: boolean;
  binaryBytes?: Uint8Array;
  binaryBase64?: string;
  unixPermissions?: string;
}

export interface LoadedCartridge {
  manifest: CartridgeManifest;
  /** Files under files/ keyed by relative path (without leading "files/"). */
  files: Record<string, CartridgeBinaryEntry>;
  /** Reusable fragments under fragments/ keyed by path relative to cartridge root (e.g. "fragments/stage5-kiwi.sh"). */
  fragments: Record<string, string>;
  /** Templates under templates/ keyed by path relative to cartridge root (e.g. "templates/nmstate-node.yaml.tmpl"). */
  templates: Record<string, CartridgeBinaryEntry>;
  sha256: string;
  source: 'builtin' | 'remote' | 'local-override';
  loadedAt: string;
  rawZipBytes?: Uint8Array;
}

export interface CartridgeVersionMetadata {
  cartridgeVersion: string;
  contractVersion: number;
  sha256: string;
  buildDate: string;
  releaseNotes?: string;
}
