import { createContext, useContext } from 'react'

export const AtlasContext = createContext(null)

export function useAtlas() {
  const ctx = useContext(AtlasContext)
  if (!ctx) {
    throw new Error('useAtlas debe usarse dentro de AtlasProvider')
  }
  return ctx
}
