/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 * 
 * HVPgg Wizard — Interactive Appliance Builder for HVPgg
 * (Hardware to Value Project "green generation")
 */

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Header } from './components/Header';
import { TabsNav, WizardTab } from './components/TabsNav';
import { BottomNavDock } from './components/BottomNavDock';
import { TabDeploymentScale } from './components/TabDeploymentScale';
import { TabApplianceIdentity } from './components/TabApplianceIdentity';
import { TabSecurityAutomation } from './components/TabSecurityAutomation';
import { TabValueStackRoadmap } from './components/TabValueStackRoadmap';
import { TabExport } from './components/TabExport';
import { AdvancedStackModal } from './components/AdvancedStackModal';
import { AboutModal } from './components/AboutModal';
import { DocsModal } from './components/DocsModal';
import { ProfileManagerModal } from './components/ProfileManagerModal';
import { ProfileConflictModal } from './components/ProfileConflictModal';
import { PWAProvider } from './context/PWAContext';
import { CartridgeProvider } from './context/CartridgeContext';
import { PWAUpdateNotification } from './components/PWAUpdateNotification';
import { useTheme } from './hooks/useTheme';
import { useProfiles } from './hooks/useProfiles';
import { INITIAL_CONFIG_STATE, EIBConfigState } from './types/eib';
import { EIBProfile, ProfileConflictResolution } from './types/profile';
import { exportWorkspaceZip } from './utils/zipExporter';

export default function App() {
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const [config, setConfig] = useState<EIBConfigState>(INITIAL_CONFIG_STATE);
  const [currentTab, setCurrentTab] = useState<WizardTab>('deployment');
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);
  const [isProfileManagerOpen, setIsProfileManagerOpen] = useState(false);
  const [isAdvancedStackOpen, setIsAdvancedStackOpen] = useState(false);
  const [conflictModalData, setConflictModalData] = useState<{
    existing: EIBProfile;
    candidate: EIBProfile;
    resolve: (resolution: ProfileConflictResolution) => void;
  } | null>(null);

  const mainRef = useRef<HTMLElement>(null);

  // Reset scroll position to the top of the step form when navigating stages
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0 });
    }
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0 });
    }
  }, [currentTab]);

  // Profiles management hook
  const {
    profiles,
    activeProfile,
    activeProfileId,
    saveCurrentAsNewProfile,
    updateActiveProfileFromForm,
    updateProfileMetadata,
    loadProfile,
    deleteProfile,
    duplicateProfile,
    findExistingProfileConflict,
    commitImportedProfile,
    exportProfileToFile,
    exportAllProfilesBundle,
  } = useProfiles(config, setConfig);

  const handleConflictDetected = useCallback(
    (
      existing: EIBProfile,
      candidate: EIBProfile,
      resolveCallback: (resolution: ProfileConflictResolution) => void
    ) => {
      setConflictModalData({
        existing,
        candidate,
        resolve: resolveCallback,
      });
    },
    []
  );

  // Track completed tabs for wizard progress checkmarks
  const completedTabs = useMemo<Record<WizardTab, boolean>>(() => {
    return {
      deployment: !!config.targetArch && !!config.versions.k8sEngine,
      identity: !!config.nodes.node1.hostname && !!config.nodes.node1.ipAddress,
      security: true,
      roadmap: true,
      export: true,
    };
  }, [config]);

  const handleQuickExport = async () => {
    try {
      await exportWorkspaceZip(config);
    } catch (err) {
      console.error('Quick export failed:', err);
    }
  };

  return (
    <PWAProvider>
      <CartridgeProvider>
      <div className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
        {/* PWA Floating Update & Offline Alerts */}
        <PWAUpdateNotification />

        {/* Global Application Header */}
        <Header
          environmentMode={config.environmentMode}
          themeMode={themeMode}
          activeProfileName={activeProfile?.name}
          onOpenProfiles={() => setIsProfileManagerOpen(true)}
          onThemeChange={setThemeMode}
          onOpenDocs={() => setIsDocsOpen(true)}
          onOpenAbout={() => setIsAboutOpen(true)}
          onQuickExport={handleQuickExport}
        />

      {/* Wizard Step Navigation */}
      <TabsNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        completedTabs={completedTabs}
      />

      {/* Main Form Body (sole vertical scroll region on desktop >= 1024px) */}
      <main
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-none lg:[scrollbar-gutter:stable] outline-none"
      >
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {currentTab === 'deployment' && (
            <TabDeploymentScale
              config={config}
              onChange={setConfig}
              onOpenAdvancedStack={() => setIsAdvancedStackOpen(true)}
            />
          )}

          {currentTab === 'identity' && (
            <TabApplianceIdentity
              config={config}
              onChange={setConfig}
            />
          )}

          {currentTab === 'security' && (
            <TabSecurityAutomation
              config={config}
              onChange={setConfig}
              onOpenAdvancedStack={() => setIsAdvancedStackOpen(true)}
            />
          )}

          {currentTab === 'roadmap' && (
            <TabValueStackRoadmap
              config={config}
            />
          )}

          {currentTab === 'export' && (
            <TabExport
              config={config}
            />
          )}
        </div>
      </main>

      {/* Integrated Sticky Stage Navigation & Unified Footer */}
      <BottomNavDock
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenAbout={() => setIsAboutOpen(true)}
        onQuickExport={handleQuickExport}
      />

      {/* Modals */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
      <DocsModal isOpen={isDocsOpen} onClose={() => setIsDocsOpen(false)} />
      <AdvancedStackModal
        isOpen={isAdvancedStackOpen}
        onClose={() => setIsAdvancedStackOpen(false)}
        config={config}
        onChange={setConfig}
      />
      
      {/* Profile Management Modal */}
      <ProfileManagerModal
        isOpen={isProfileManagerOpen}
        onClose={() => setIsProfileManagerOpen(false)}
        profiles={profiles}
        activeProfile={activeProfile}
        activeProfileId={activeProfileId}
        onSaveCurrentAsNew={saveCurrentAsNewProfile}
        onUpdateActiveProfile={updateActiveProfileFromForm}
        onUpdateProfileMetadata={updateProfileMetadata}
        onLoadProfile={loadProfile}
        onDeleteProfile={deleteProfile}
        onDuplicateProfile={duplicateProfile}
        findExistingProfileConflict={findExistingProfileConflict}
        onCommitImportedProfile={commitImportedProfile}
        onExportProfile={exportProfileToFile}
        onExportAllBundle={exportAllProfilesBundle}
        onConflictDetected={handleConflictDetected}
      />

      {/* Collision Diff Comparison & Resolution Modal */}
      {conflictModalData && (
        <ProfileConflictModal
          isOpen={!!conflictModalData}
          existingProfile={conflictModalData.existing}
          importedProfile={conflictModalData.candidate}
          onResolve={(res) => {
            conflictModalData.resolve(res);
            setConflictModalData(null);
          }}
          onCancel={() => {
            conflictModalData.resolve({ action: 'cancel' });
            setConflictModalData(null);
          }}
        />
      )}
      </div>
      </CartridgeProvider>
    </PWAProvider>
  );
}
