declare module '*.css'

// Only what popup.web uses; react-dom comes without types here
declare module 'react-dom' {
  export function createPortal(children: import('react').ReactNode, container: Element): import('react').ReactPortal
}
