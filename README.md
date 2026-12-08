# Frontend Treidad Wiki

Interfaz de lectura para el compendio de **Treidad** (React 19 + Vite + Tailwind CSS v4).

- **Producción (GitHub Pages):** `https://eitansteven.github.io/Treidad_Frontend/`
- **Backend (Render):** `https://api-wiki-treidad.onrender.com`

## Desarrollo local

Con la API corriendo en `http://localhost:5500`:

```bash
npm install
npm run dev
```

El servidor de desarrollo corre en `http://localhost:3000` y redirige `/api/*` hacia `http://localhost:5500` mediante el proxy de [vite.config.js](./vite.config.js).

## Configuración de API y GitHub Pages

Todas las peticiones usan [src/config/api.js](./src/config/api.js):
- En desarrollo (`npm run dev`), `base` es `/` y usa `/api/v1` vía proxy local.
- En producción (`npm run build`), `base` es `/Treidad_Frontend/` y usa `VITE_API_URL` definido en [.env.production](./.env.production) (o en la variable `VITE_API_URL` de GitHub Actions).
- [public/404.html](./public/404.html) e [index.html](./index.html) manejan la redirección SPA para que recargar subrutas como `/Treidad_Frontend/kingdoms/acnil` funcione en GitHub Pages.

## Despliegue

Cada push a `main` ejecuta [.github/workflows/deploy.yml](./.github/workflows/deploy.yml) y publica `./dist` en GitHub Pages.
En GitHub, asegúrate de tener habilitado **Settings → Pages → Source: GitHub Actions**.

## Scripts

- `npm run dev` — Servidor de desarrollo con HMR
- `npm run build` — Compilación para producción (`dist/`)
- `npm run preview` — Vista previa del build
- `npm run lint` — Verificación con `oxlint`


### Ver Web: https://eitansteven.github.io/Treidad_Frontend/
