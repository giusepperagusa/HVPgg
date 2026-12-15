/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Cartridge Context Provider
 * Manages the active declarative .zip recipe cartridge across:
 * - Synchronous built-in seed (frame 1 & offline guaranteed)
 * - Same-origin ./cartridge/hvpgg-cartridge.zip live updates in IndexedDB (Option A)
 * - Operator-imported custom local .zip overrides in IndexedDB (Option C)
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as yaml from 'js-yaml';
import { INITIAL_CONFIG_STATE } from '../config/eibDefaults';
import { getBuiltinCartridgeSeed } from '../config/builtinCartridge';
import { LoadedCartridge } from '../types/cartridge';
import { usePWA } from './PWAContext';
import {
  buildWorkspaceTreeWithCartridge,
  clearStoredCartridgeFromDb,
  fetchSameOriginCartridgeUpdate,
  getActiveCartridge,
  parseCartridgeZip,
  readStoredCartridgeFromDb,
  renderDefinitionYamlWithCartridge,
  saveCartridgeToDb,
  serializeCartridgeToZipBytes,
  setActiveCartridge,
  subscribeActiveCartridge,
} from '../utils/cartridgeLoader';
import { generateChangelogMarkdown, generateLicenseText } from '../utils/eibGenerator';

export interface CartridgeContextType {
  cartridge: LoadedCartridge;
  isSyncing: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  importLocalCartridgeZip: (file: File) => Promise<boolean>;
  exportActiveCartridgeZip: () => Promise<void>;
  checkCartridgeUpdate: (isManual?: boolean) => Promise<boolean>;
  resetToBuiltinCartridge: () => Promise<void>;
  clearMessages: () => void;
}

const CartridgeContext = createContext<CartridgeContextType | null>(null);

export const CartridgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isOnline, lastUpdateCheck } = usePWA();
  const [cartridge, setCartridgeState] = useState<LoadedCartridge>(() => getActiveCartridge());
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return subscribeActiveCartridge((updated) => {
      setCartridgeState(updated);
    });
  }, []);

  const appFooterFiles = {
    changelog: generateChangelogMarkdown(),
    license: generateLicenseText(),
  };

  const checkCartridgeUpdate = useCallback(
    async (isManual = false): Promise<boolean> => {
      if (!navigator.onLine) {
        if (isManual) {
          setErrorMessage(null);
          setStatusMessage('Offline mode: using cached local cartridge.');
        }
        return false;
      }

      if (isManual) {
        setIsSyncing(true);
        setErrorMessage(null);
        setStatusMessage('Checking for recipe cartridge updates...');
      }

      try {
        const res = await fetchSameOriginCartridgeUpdate(
          getActiveCartridge(),
          INITIAL_CONFIG_STATE,
          {
            changelog: generateChangelogMarkdown(),
            license: generateLicenseText(),
          }
        );

        if (res.updated && res.cartridge) {
          setActiveCartridge(res.cartridge);
          setStatusMessage(res.message);
          setErrorMessage(null);
          return true;
        }

        if (isManual) {
          setStatusMessage(res.message);
        }
        return false;
      } catch (err) {
        if (isManual) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to check cartridge updates.'
          );
          setStatusMessage(null);
        }
        return false;
      } finally {
        if (isManual) setIsSyncing(false);
      }
    },
    []
  );

  // Hydrate stored cartridge from IndexedDB on startup, then check same-origin update
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await readStoredCartridgeFromDb();
      if (!cancelled && stored) {
        setActiveCartridge(stored);
      }
      if (!cancelled && navigator.onLine) {
        await checkCartridgeUpdate(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [checkCartridgeUpdate]);

  // Piggyback silently on PWA online / manual update check events
  useEffect(() => {
    if (isOnline && lastUpdateCheck) {
      void checkCartridgeUpdate(false);
    }
  }, [isOnline, lastUpdateCheck, checkCartridgeUpdate]);

  const importLocalCartridgeZip = useCallback(async (file: File): Promise<boolean> => {
    setIsSyncing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const parsed = await parseCartridgeZip(bytes, 'local-override');

      // Validate by dry-running full synthesis & YAML parsing before activation
      const defYaml = renderDefinitionYamlWithCartridge(INITIAL_CONFIG_STATE, parsed);
      yaml.load(defYaml);
      const tree = buildWorkspaceTreeWithCartridge(INITIAL_CONFIG_STATE, parsed, appFooterFiles);
      if (tree.length === 0) {
        throw new Error('Cartridge produced an empty workspace tree.');
      }

      await saveCartridgeToDb(parsed);
      setActiveCartridge(parsed);
      setStatusMessage(
        `Loaded local cartridge v${parsed.manifest.cartridgeVersion} (${file.name}, SHA-256 ${parsed.sha256.slice(0, 12)}...).`
      );
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to import cartridge ZIP archive.'
      );
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const exportActiveCartridgeZip = useCallback(async (): Promise<void> => {
    setErrorMessage(null);
    const current = getActiveCartridge();
    const bytes = await serializeCartridgeToZipBytes(current);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hvpgg-cartridge-v${current.manifest.cartridgeVersion}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage(
      `Downloaded active cartridge v${current.manifest.cartridgeVersion} (.zip) for inspection or editing.`
    );
  }, []);

  const resetToBuiltinCartridge = useCallback(async (): Promise<void> => {
    setIsSyncing(true);
    setErrorMessage(null);
    try {
      await clearStoredCartridgeFromDb();
      const builtin = getBuiltinCartridgeSeed();
      setActiveCartridge(builtin);
      setStatusMessage(
        `Reset to built-in cartridge v${builtin.manifest.cartridgeVersion}.`
      );
      if (navigator.onLine) {
        await checkCartridgeUpdate(false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to reset cartridge.'
      );
    } finally {
      setIsSyncing(false);
    }
  }, [checkCartridgeUpdate]);

  const clearMessages = useCallback(() => {
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  return (
    <CartridgeContext.Provider
      value={{
        cartridge,
        isSyncing,
        statusMessage,
        errorMessage,
        importLocalCartridgeZip,
        exportActiveCartridgeZip,
        checkCartridgeUpdate,
        resetToBuiltinCartridge,
        clearMessages,
      }}
    >
      {children}
    </CartridgeContext.Provider>
  );
};

export const useCartridge = (): CartridgeContextType => {
  const ctx = useContext(CartridgeContext);
  if (!ctx) {
    throw new Error('useCartridge must be used within a CartridgeProvider');
  }
  return ctx;
};
