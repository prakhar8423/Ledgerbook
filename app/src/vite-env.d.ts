/// <reference types="vite/client" />

interface ImportMetaEnv {
  // baked to "1" only in the code-builder preview build (see vite.config.ts)
  readonly VITE_SELECT_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
