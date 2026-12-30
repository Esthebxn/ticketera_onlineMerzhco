# Backend API de BrillaFest

API Express conectada a la base local `Merz_anuncios` de MariaDB/MySQL.

## Iniciar en desarrollo

Para iniciar la API, el panel y la web, ejecuta `npm.cmd run dev` desde la carpeta principal `MerzPublicidad`. El comando comprueba la conexión con MariaDB antes de abrir la web.

Para desarrollar solo la API con recarga automática, ejecuta `npm.cmd run dev --prefix backend`. Comprueba su estado en [el puerto 4000](http://127.0.0.1:4000/api/health).

La web pública usa `/api` y `/uploads` a través de Vite. El panel se abre en la dirección de la web con `/panel-anuncios/`. Así ambos comparten origen.

## Acceso local al panel

En desarrollo (`NODE_ENV=development`), el panel omite el inicio de sesiÃ³n desde localhost. La API asigna la cuenta administradora existente solo a solicitudes locales; fuera de desarrollo sigue requiriendo autenticaciÃ³n.

## Incluye

- Registro e inicio de sesi�n con hash bcrypt y JWT.
- Permisos de usuario y administraci�n; limitaci�n de intentos de acceso.
- CRUD de eventos, categor�as y partidos.
- Subida de im�genes JPEG, PNG, WebP y GIF, m�ximo 8 MB, metadatos en MySQL y archivos en `backend/uploads`.
- Pedidos con precios comprobados en el servidor y pago opcional mediante Culqi.
- Gesti�n de textos de portada y pie de p�gina.

Las credenciales locales est�n en `backend/.env`, ignorado por Git. Usa `npm.cmd run seed:admin --prefix backend` para crear la cuenta administradora configurada all�. `npm.cmd run seed:demo --prefix backend` carga eventos de ejemplo �nicamente cuando las tablas est�n vac�as.
