# Nuestras metas

App web instalable (PWA) de metas, hábitos y tareas en pareja: perfiles Franco / Macarena / Pareja,
ejes (Personal, Profesional, Académico, Salud), tablero semanal rojo/verde, rachas, métricas,
balance mensual con medallas, tema claro/oscuro y notificaciones diarias.

## Cómo está armada

- `public/`: la web estática que publica Netlify (sin paso de build).
  - `config.js`: configuración pública de Firebase y clave pública de notificaciones.
  - `firebase.js`: SDK de Firebase 13.4.0 empaquetado (Firestore).
  - `sw.js`: service worker (funciona sin internet y recibe las notificaciones).
- `netlify/functions/notify.mjs`: función programada (cada hora) que manda el aviso de la mañana
  (lo que toca hoy) y el de la noche (lo que quedó en rojo), a la hora que eligió cada celular.
- `firestore.rules`: reglas de seguridad para pegar en Firebase.

Los datos viven en Firestore en `households/{hash del código de pareja}/goals` y `/subs`.

## Puesta en marcha

1. **Firebase**: crear proyecto, activar Firestore y pegar el `firebaseConfig` en `public/config.js`.
   En Firestore > Reglas, pegar el contenido de `firestore.rules` y publicar.
2. **Cuenta de servicio** (para las notificaciones): Firebase > Configuración del proyecto >
   Cuentas de servicio > Generar nueva clave privada. Se descarga un JSON.
3. **Netlify**: Add new site > Import from Git > GitHub > `nuestras-metas`. Sin comando de build;
   el directorio de publicación sale de `netlify.toml`.
4. En Netlify > Site configuration > Environment variables, crear:
   - `VAPID_PUBLIC_KEY`: la misma que está en `public/config.js`.
   - `VAPID_PRIVATE_KEY`: la clave privada (se entrega aparte, no va en el repo).
   - `FIREBASE_SERVICE_ACCOUNT`: el contenido completo del JSON del paso 2.
   Después, Deploys > Trigger deploy.
5. En cada celular: abrir la web, agregarla a la pantalla de inicio, entrar con el mismo código de
   pareja y, en Configuración, tocar "Activar avisos".
