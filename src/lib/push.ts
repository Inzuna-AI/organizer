// Web Push im Browser: Unterstützung prüfen, Berechtigung anfragen, Subscription anlegen/entfernen.
// Versendet wird von GitHub Actions im Daten-Repo (scripts/notify.mjs).

export type PushSupport = 'ok' | 'dev' | 'no-key' | 'ios-not-installed' | 'unsupported'

export interface SubscriptionData {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export function vapidKey(): string {
  return (import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '').trim()
}

export function isIos(): boolean {
  const ua = navigator.userAgent
  // iPadOS meldet sich als Mac, hat aber Touch
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

/** Läuft die App vom Home-Bildschirm (nicht im Browser-Tab)? */
export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function pushSupport(): PushSupport {
  // Der Service Worker wird nur im Build registriert (main.tsx)
  if (!import.meta.env.PROD) return 'dev'
  if (!vapidKey()) return 'no-key'
  if (isIos() && !isStandalone()) return 'ios-not-installed'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return 'ok'
}

export function permission(): NotificationPermission | 'unsupported' {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false
  const x = new Uint8Array(a)
  return x.length === b.length && x.every((v, i) => v === b[i])
}

/** Bricht nach `ms` mit `message` ab, damit „Wird aktiviert …“ nicht ewig stehen bleibt. */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

function registration(): Promise<ServiceWorkerRegistration> {
  return withTimeout(
    navigator.serviceWorker.ready,
    10_000,
    'Der Service Worker ist nicht bereit. Bitte die App neu laden.',
  )
}

export function isSamsungInternet(): boolean {
  return /SamsungBrowser/i.test(navigator.userAgent)
}

/** Anleitung, wenn der Browser keine Abfrage zeigt, passend zum Browser */
export function permissionHelp(): string {
  if (isSamsungInternet()) {
    return (
      'Samsung Internet hat keine Abfrage gezeigt. Bitte erlauben: Samsung Internet öffnen → Menü ☰ → ' +
      'Einstellungen → Websites und Downloads → Website-Berechtigungen bzw. Benachrichtigungen → ' +
      '„Websites dürfen fragen“ einschalten und diese Seite erlauben. Außerdem in den Handy-Einstellungen → ' +
      'Apps → Samsung Internet → Benachrichtigungen einschalten. Dann die App neu öffnen und es noch einmal ' +
      'versuchen. Klappt es weiterhin nicht: die App in Chrome öffnen, dort zum Startbildschirm hinzufügen ' +
      'und Benachrichtigungen dort aktivieren.'
    )
  }
  return (
    'Es kam keine Abfrage zur Berechtigung. Bitte im Browser bei dieser Seite Benachrichtigungen erlauben ' +
    '(Chrome: ⋮ → Einstellungen → Website-Einstellungen → Benachrichtigungen) und es dann noch einmal versuchen.'
  )
}

/**
 * Berechtigung anfragen. Chrome und vor allem Samsung Internet zeigen die Abfrage manchmal nur „leise“
 * oder gar nicht; dann bleibt das Promise offen. Deshalb: alte (Callback-) und neue (Promise-) Form
 * zugleich, nebenbei den Stand abfragen (falls die Erlaubnis anders erteilt wird), und nach 30 s aufgeben.
 */
function requestPermission(): Promise<NotificationPermission> {
  if (Notification.permission !== 'default') return Promise.resolve(Notification.permission)
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (p: NotificationPermission) => {
      if (settled) return
      settled = true
      clearInterval(poll)
      clearTimeout(timer)
      resolve(p)
    }
    const poll = setInterval(() => {
      if (Notification.permission !== 'default') finish(Notification.permission)
    }, 500)
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      clearInterval(poll)
      reject(new Error(permissionHelp()))
    }, 30_000)
    try {
      const result = Notification.requestPermission((p) => finish(p))
      // Ältere Browser liefern undefined (nur Callback)
      result?.then(finish, () => undefined)
    } catch {
      // Manche Browser kennen nur eine Form; der Abfrage-Takt fängt das Ergebnis trotzdem
    }
  })
}

function toData(sub: PushSubscription): SubscriptionData {
  const json = sub.toJSON()
  return { endpoint: sub.endpoint, keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' } }
}

/**
 * Berechtigung anfragen und anmelden. Muss direkt aus einem Tipp heraus aufgerufen werden,
 * sonst lehnt iOS die Anfrage ab.
 */
export async function subscribe(): Promise<SubscriptionData> {
  const result = await requestPermission()
  if (result !== 'granted') {
    throw new Error(
      result === 'denied'
        ? 'Benachrichtigungen sind blockiert. Bitte in den Einstellungen des Browsers bzw. Handys erlauben.'
        : 'Benachrichtigungen wurden nicht erlaubt.',
    )
  }
  const reg = await registration()
  const key = keyBytes(vapidKey())
  let sub = await reg.pushManager.getSubscription()
  // Anmeldung mit einem alten Schlüssel ersetzen
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await withTimeout(sub.unsubscribe(), 10_000, 'Die alte Anmeldung ließ sich nicht entfernen. Bitte noch einmal versuchen.')
    sub = null
  }
  sub ??= await withTimeout(
    reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }),
    20_000,
    `Die Anmeldung beim Push-Dienst antwortet nicht. Bitte prüfen, ob ${isSamsungInternet() ? 'Samsung Internet' : 'Chrome'} ` +
      'in den Android-Einstellungen Benachrichtigungen senden darf und der Energiesparmodus aus ist, dann noch einmal versuchen.',
  )
  return toData(sub)
}

/** Aktuelle Anmeldung dieses Browsers (ohne nachzufragen) */
export async function currentSubscription(): Promise<SubscriptionData | null> {
  if (pushSupport() !== 'ok' || permission() !== 'granted') return null
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub ? toData(sub) : null
}

export async function unsubscribe(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  await sub?.unsubscribe()
}

/** Tipp auf eine Benachrichtigung bei offener App: Der Service Worker schickt das Ziel. */
export function listenForNavigation(): void {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
    const msg = e.data as { type?: string; url?: string } | null
    if (msg?.type === 'navigate' && msg.url) window.location.href = msg.url
  })
}

/**
 * Zahl am App-Symbol setzen (0 = entfernen). iPhone: nur vom Homescreen und mit erlaubten
 * Benachrichtigungen (ab iOS 16.4). Browser ohne Badging-API ignorieren es still.
 */
export function setAppBadge(count: number): void {
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>
    clearAppBadge?: () => Promise<void>
  }
  if (!nav.setAppBadge || permission() !== 'granted') return
  const done = count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge?.()
  done?.catch(() => undefined)
}
