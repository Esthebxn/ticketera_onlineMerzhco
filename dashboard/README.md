# Panel Administrativo de Anuncios

Proyecto Vite independiente ubicado en `dashboard/`, al nivel raíz de `MerzPublicidad`.

## Desarrollo local

Desde la carpeta principal, inicia tres terminales:

```powershell
npm.cmd run dev
npm.cmd run dev --prefix dashboard
npm.cmd run dev --prefix backend
```

Abre el sitio público y agrega `/panel-anuncios/` a su dirección. Con los puertos predeterminados será `http://localhost:5173/panel-anuncios/`. La configuración de Vite envía `/panel-anuncios`, `/api` y `/uploads` a sus servicios correspondientes.

El panel permite actualizar únicamente **Colecciones**, **Categorías**, **Catálogo de eventos** y **Slider**. Los partidos se editan en Colecciones. Los interruptores controlan cada ubicación por separado.
