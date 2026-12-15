// Configuración pública de la app (no es secreta: viaja dentro de la web).
// firebaseConfig: copiar el bloque que da Firebase en Configuración del proyecto > Tus apps.
export const firebaseConfig = {
  apiKey: "AIzaSyCyZziEXYJqv8TOnWoDUMts2D5z8q0sFso",
  authDomain: "nuestras-metas-ce3a0.firebaseapp.com",
  projectId: "nuestras-metas-ce3a0",
  storageBucket: "nuestras-metas-ce3a0.firebasestorage.app",
  messagingSenderId: "913295093541",
  appId: "1:913295093541:web:0dbc6ca1fd6848283074cc"
};

// Clave pública para las notificaciones (la privada va en Netlify como VAPID_PRIVATE_KEY).
export const VAPID_PUBLIC_KEY = 'BMg6ChogTSHdHjPWiwkGLYhKqCgQ1ayM-DZGO0vZddwH0tqq6mab_iN6GBClD3-IDVgjBVzhjCprK9QOMByaS3Q';
