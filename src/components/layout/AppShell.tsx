import React from 'react';
import { TopBar } from '@/components/layout/TopBar';
import { SideDrawer } from '@/components/layout/SideDrawer';
import { MobileBottomBar } from '@/components/layout/MobileBottomBar';
import { EditLabelsModal } from '@/components/labels/EditLabelsModal';
import { KeyboardShortcuts } from '@/components/layout/KeyboardShortcuts';
import { ShortcutsModal } from '@/components/layout/ShortcutsModal';
import { ReminderTicker } from '@/components/layout/ReminderTicker';
import { ToastBar } from '@/components/ui/ToastBar';

/**
 * Primary application shell combining TopBar, collapsible SideDrawer, main workspace, and MobileBottomBar.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-keep-bg text-keep-text">
      <KeyboardShortcuts />
      <TopBar />
      <div className="flex flex-1">
        <SideDrawer />
        <main className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-8 md:pb-12">
          <div className="mx-auto max-w-[1200px]">{children}</div>
        </main>
      </div>
      <EditLabelsModal />
      <ShortcutsModal />
      <ReminderTicker />
      <ToastBar />
      <MobileBottomBar />
    </div>
  );
}
