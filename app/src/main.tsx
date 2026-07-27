import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AppBuilderProvider } from '@unifyapps/app-builder-sdk'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'

// Code-builder preview only: load the visual select/edit bridge. The flag is
// baked in by the preview build (VITE_SELECT_MODE=1); a real deploy build drops
// this branch entirely, so the bridge is tree-shaken out and never ships.
if (import.meta.env.VITE_SELECT_MODE === '1') {
  void import('@/lib/selectionBridge').then((m) => m.initSelectionBridge())
}

// Preview builds are served from the ENGINE's origin, so the SDK's relative
// /api calls need the backend's base URL. The engine bakes it in at preview
// build time (VITE_ENTITY_API_BASE, from PLATFORM_ENTITY_API_BASE); unset
// (prod: deploy build, same-origin with the backend) keeps relative /api.
const entityApiBase = import.meta.env.VITE_ENTITY_API_BASE || undefined

// The app's application / interface id — the SAME value as this build's code-builder
// session id. AppBuilderProvider uses it to resolve the interface and its PUBLIC/PRIVATE
// `security.type` (which decides whether the app needs sign-in). `c_a6f06bbdc9f9` is a
// PLACEHOLDER the app-builder agent MUST replace with the real id during every build.
const APPLICATION_ID = `c_a6f06bbdc9f9`

// Root providers live here, not in App.tsx — the builder owns App.tsx (routes)
// and would otherwise have to re-add these every time. Tooltips and toasts
// (sonner) work anywhere in the tree without per-app wiring. AppBuilderProvider
// mounts TanStack Query so the @unifyapps/app-builder-sdk data hooks work anywhere
// below it (see the unifyapps-sdk skill); it's inert if the app does no backend CRUD.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppBuilderProvider baseUrl={entityApiBase} interfaceId={APPLICATION_ID}>
      <TooltipProvider>
        <App />
        <Toaster />
      </TooltipProvider>
    </AppBuilderProvider>
  </StrictMode>,
)
