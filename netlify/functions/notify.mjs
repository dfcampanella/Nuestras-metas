// Función programada de Netlify: corre cada hora y manda los avisos de la mañana y de la noche.
// Variables de entorno en Netlify: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, FIREBASE_SERVICE_ACCOUNT (JSON completo).
import * as webpush from 'web-push';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const NAMES = { franco: 'Franco', macarena: 'Macarena', pareja: 'Pareja' };

function localNow(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const key = `${p.year}-${p.month}-${p.day}`;
  const dow = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  return { key, dow, hour: +p.hour };
}
const scheduled = (g, k, dow) => g.kind !== 'task' && g.start <= k && g.end >= k && (g.days || []).includes(dow);
const list = arr => arr.length <= 3 ? arr.join(', ') : arr.slice(0, 3).join(', ') + ` y ${arr.length - 3} más`;

function buildMessage(type, goals, profiles, now) {
  const mine = goals.filter(g => profiles.includes(g.owner));
  const today = mine.filter(g => scheduled(g, now.key, now.dow));
  const tasks = mine.filter(g => g.kind === 'task' && !g.done && g.due <= now.key);
  if (type === 'm') {
    const items = [...today.map(g => g.title), ...tasks.map(t => t.title)];
    if (!items.length) return null;
    return { title: 'Hoy te toca', body: list(items), tag: 'metas-m' };
  }
  const red = today.filter(g => !(g.checks || {})[now.key]);
  const items = [...red.map(g => g.title), ...tasks.map(t => t.title)];
  if (!today.length && !tasks.length) return null;
  if (!items.length) return { title: '¡Día completo! 🔥', body: 'Cumpliste todo lo de hoy. La racha sigue.', tag: 'metas-e' };
  return { title: `Te ${items.length === 1 ? 'queda 1' : 'quedan ' + items.length} en rojo`, body: list(items) + '. ¿Llegás a marcarlo?', tag: 'metas-e' };
}

export default async () => {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, FIREBASE_SERVICE_ACCOUNT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !FIREBASE_SERVICE_ACCOUNT) {
    console.log('Faltan variables de entorno; no se envía nada.');
    return new Response('missing env', { status: 200 });
  }
  if (!getApps().length) initializeApp({ credential: cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)) });
  const db = getFirestore();
  webpush.setVapidDetails('https://nuestras-metas.netlify.app', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const subs = await db.collectionGroup('subs').get();
  const goalsByHouse = new Map();
  let sent = 0;
  for (const s of subs.docs) {
    const d = s.data();
    const now = localNow(d.tz || 'America/Argentina/Buenos_Aires');
    const type = now.hour === d.morning ? 'm' : now.hour === d.evening ? 'e' : null;
    if (!type) continue;
    const mark = `${now.key}-${type}`;
    if (d.last === mark) continue;
    const house = s.ref.parent.parent.id;
    if (!goalsByHouse.has(house)) {
      const g = await db.collection('households').doc(house).collection('goals').get();
      goalsByHouse.set(house, g.docs.map(x => x.data()));
    }
    const msg = buildMessage(type, goalsByHouse.get(house), d.profiles || [], now);
    await s.ref.update({ last: mark });
    if (!msg) continue;
    try {
      await webpush.sendNotification(d.sub, JSON.stringify({ ...msg, url: '/#semana' }));
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await s.ref.delete();
      else console.log('Error enviando', e.statusCode, e.body);
    }
  }
  console.log(`Avisos enviados: ${sent}`);
  return new Response(`ok ${sent}`);
};

export const config = { schedule: '@hourly' };
