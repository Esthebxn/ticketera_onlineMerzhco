# Backend API de BrillaFest

API Express conectada a la base local `Merz_anuncios` de MariaDB/MySQL.

## Iniciar en desarrollo

Desde la carpeta principal `MerzPublicidad`, inicia el API en una terminal:

```powershell
npm.cmd run dev --prefix backend
```

En otras dos terminales inicia la web y el panel:

```powershell
npm.cmd run dev
npm.cmd run dev --prefix dashboard
```

La web p�blica usa `/api` y `/uploads` a trav�s de Vite. El panel se abre en la direcci�n de la web con `/panel-anuncios/`; as� ambos comparten sesi�n y origen.

## Acceso local al panel

En desarrollo (`NODE_ENV=development`), el panel omite el inicio de sesiÃ³n desde localhost. La API asigna la cuenta administradora existente solo a solicitudes locales; fuera de desarrollo sigue requiriendo autenticaciÃ³n.

## Incluye

- Registro e inicio de sesi�n con hash bcrypt y JWT.
- Permisos de usuario y administraci�n; limitaci�n de intentos de acceso.
- CRUD de eventos, categor�as y partidos.
- Subida de im�genes JPEG, PNG, WebP y GIF, m�ximo 8 MB, metadatos en MySQL y archivos en `backend/uploads`.
- Pedidos pendientes con transacci�n SQL; requiere integrar una pasarela para cobrar.
- Gesti�n de textos de portada y pie de p�gina.

Las credenciales locales est�n en `backend/.env`, ignorado por Git. Usa `npm.cmd run seed:admin --prefix backend` para crear la cuenta administradora configurada all�. `npm.cmd run seed:demo --prefix backend` carga eventos de ejemplo �nicamente cuando las tablas est�n vac�as.
