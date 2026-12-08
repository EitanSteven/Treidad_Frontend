// Centraliza la URL base de la API para cambiar fácilmente entre local y Render.
// En desarrollo sin VITE_API_URL usa '/api/v1' (resuelto por el proxy de vite.config.js).
// En producción (Render/Vercel/Netlify), define VITE_API_URL=https://tu-api.onrender.com
const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')

export const API_BASE_URL = rawApiUrl ? `${rawApiUrl}/api/v1` : '/api/v1'

export const STORAGE_PUBLIC_BASE = (
  import.meta.env.VITE_STORAGE_PUBLIC_URL ||
  'https://gewvejrtnjhggnnecfzu.supabase.co/storage/v1/object/public/lore-images'
)
  .trim()
  .replace(/\/+$/, '')
