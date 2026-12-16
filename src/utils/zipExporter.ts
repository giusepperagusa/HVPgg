/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 * 
 * ZIP Exporter module for SUSE Edge Image Builder Workspace Bundles.
 * Uses JSZip (supporting both bundled and CDN window.JSZip fallbacks) and
 * delegates recipe file synthesis to the active declarative Cartridge.
 */

import JSZip from 'jszip';
import { EIBConfigState } from '../types/eib';
import {
  buildWorkspaceTreeWithCartridge,
  getActiveCartridge,
  WorkspaceFilePreview,
} from './cartridgeLoader';
import {
  generateChangelogMarkdown,
  generateLicenseText,
} from './eibGenerator';

export type { WorkspaceFilePreview };

/**
 * Builds an in-memory preview of all files that will be included in the exported ZIP.
 */
export function buildWorkspaceTree(config: EIBConfigState): WorkspaceFilePreview[] {
  return buildWorkspaceTreeWithCartridge(config, getActiveCartridge(), {
    changelog: generateChangelogMarkdown(),
    license: generateLicenseText(),
  });
}

/**
 * Compiles and triggers download of the structured ZIP workspace bundle.
 */
export async function exportWorkspaceZip(config: EIBConfigState): Promise<{ filename: string; sizeBytes: number }> {
  const ZipConstructor =
    (typeof window !== 'undefined' && (window as unknown as { JSZip?: typeof JSZip }).JSZip) || JSZip;
  const zip = new ZipConstructor();

  const files = buildWorkspaceTree(config);

  for (const item of files) {
    if (item.type === 'file') {
      const permissions =
        item.unixPermissions || (item.path === 'build.sh' ? '755' : undefined);
      const options = permissions ? { unixPermissions: permissions } : undefined;
      if (item.isBinary && item.binaryBytes) {
        zip.file(item.path, item.binaryBytes, options);
      } else if (item.content !== undefined) {
        zip.file(item.path, item.content, options);
      }
    } else if (item.type === 'directory') {
      zip.folder(item.path.replace(/\/$/, ''));
    }
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `eib-recipe-${config.environmentMode}-${config.versions.k8sEngine}-${config.targetArch}-${timestamp}.zip`;

  // Trigger browser download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return {
    filename,
    sizeBytes: blob.size,
  };
}
