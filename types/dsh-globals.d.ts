import type * as ReactNamespace from 'react';
import type * as ReactDOMNamespace from 'react-dom';

declare global {
  /** Host factory binding injected by build.mjs (window.__ModuleLoader__ factory). */
  const React: typeof ReactNamespace;
  const ReactDOM: typeof ReactDOMNamespace;
  /** Inlined stylesheet text injected by build.mjs. */
  const DSHST_CSS: string;
  interface Window {
    /** DEV-only Dev Lab state shared by the debug panel helpers. */
    __dshstDevPanelState?: any;
  }
}

export {};
