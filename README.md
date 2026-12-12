# BrillaFest — desarrollo local

Este repositorio contiene la web pública, el panel independiente y una API conectada a MariaDB/MySQL.

## Iniciar los servicios

Abre tres terminales en `MerzPublicidad` y ejecuta uno por terminal:

```powershell
npm.cmd run dev
npm.cmd run dev --prefix dashboard
npm.cmd run dev --prefix backend
```

Abre la dirección que Vite imprima para la web pública y agrega `/panel-anuncios/` para entrar al panel. En la configuración normal, el sitio es `http://localhost:5173` y el panel `http://localhost:5173/panel-anuncios/`. El API responde en `http://localhost:4000/api/health`.

## Base de datos

La base local se llama `Merz_anuncios`. El API usa el usuario local `merz_app`; sus claves están en `backend/.env`, archivo excluido de Git. La cuenta de administración inicial también se configura ahí. En Workbench puedes abrir el esquema `Merz_anuncios`.

## Panel y API

El panel está en `dashboard/`, con Vite, dependencias y build propios. Los cambios de eventos, partidos, categorías, afiches y textos se guardan en MySQL y la web pública los lee desde el API. Las imágenes cargadas quedan en `backend/uploads` y sus metadatos en MySQL.

Registro, inicio de sesión y pedidos pendientes usan la base de datos. Para cobrar de verdad aún falta integrar una pasarela de pago.

# ticketera_onlineMerzhco
