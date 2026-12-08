# Frontend Treidad Wiki

Interfaz de lectura para el compendio de **Treidad** (React 19 + Vite + Tailwind CSS v4).

## Desarrollo local

Con la API corriendo en `http://localhost:5500`:

```bash
npm install
npm run dev
```

El servidor de desarrollo corre en `http://localhost:3000` y redirige `/api/*` hacia `http://localhost:5500` mediante el proxy de [vite.config.js](./vite.config.js).

## Configuración para Render / Producción

Todas las peticiones usan [src/config/api.js](./src/config/api.js). Para apuntar al backend desplegado en Render, crea un `.env.production` (o define la variable de entorno en tu plataforma de hosting):

```env
VITE_API_URL=https://tu-api-treidad.onrender.com
```

*(Sin `/api/v1` ni barra final; el frontend agrega `/api/v1` automáticamente).*

## Scripts

- `npm run dev` — Servidor de desarrollo con HMR
- `npm run build` — Compilación para producción (`dist/`)
- `npm run preview` — Vista previa del build
- `npm run lint` — Verificación con `oxlint`
