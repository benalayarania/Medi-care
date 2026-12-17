import { useSyncExternalStore } from 'react'

/** Small hash router: works on any static host, and the back button behaves as expected. */
const read = () => window.location.hash.slice(1) || '/'

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const usePath = () => useSyncExternalStore(subscribe, read)
export const navigate = (path: string) => {
  window.location.hash = path
}
