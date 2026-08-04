/*
 * عامل الخدمة (Service Worker).
 *
 * القاعدة الحاكمة هنا: **ممنوع نعرض أرقام قديمة من الكاش.**
 *
 * ده نظام فلوس — رصيد عامل أو رصيد مخزن من ساعة ممكن يكون اتغيّر،
 * ولو عرضناه للمستخدم وهو فاكره حالي، ممكن يصرف على أساسه. فالصفحات
 * والبيانات كلها **شبكة بس**: لو مفيش نت، بنوريه صفحة بتقول «مفيش نت»
 * بدل ما نوريه رقم.
 *
 * اللي بيتخزّن في الكاش هو الحاجات الثابتة اللي شكلها مايتغيرش:
 * الأيقونات والشعار وملفات البناء اللي اسمها فيه بصمة (hash) — دي
 * آمنة لأن أي تغيير فيها بيغيّر اسمها.
 */

const VERSION = "v1";
const SHELL = `alharm-shell-${VERSION}`;
const ASSETS = `alharm-assets-${VERSION}`;

/** صفحة بتظهر لما المستخدم يفتح شاشة وهو من غير نت */
const OFFLINE_URL = "/offline.html";

const PRECACHE = [
  OFFLINE_URL,
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/logo-mark.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL && k !== ASSETS)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** الملفات اللي اسمها فيه بصمة البناء — نفس الاسم = نفس المحتوى دايمًا */
function isImmutableAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/_next/image") ||
    /\.(png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // POST وغيره — الحركات المالية. تعدّي على الشبكة زي ما هي، وممنوع
  // تتخزّن ولا تترد من الكاش.
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // نطاقات تانية (Supabase مثلاً) — سيبها للشبكة. البيانات دي لحظية
  // ومالهاش لازمة في الكاش.
  if (url.origin !== self.location.origin) return;

  // ملفات ثابتة: من الكاش لو موجودة، وإلا من الشبكة ونخزّنها
  if (isImmutableAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(ASSETS).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // الصفحات: شبكة بس. لو مفيش نت، صفحة «مفيش نت» — مش نسخة قديمة.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((r) => r ?? Response.error()),
      ),
    );
  }

  // أي حاجة تانية (بيانات) بتعدّي للشبكة من غير ما نتدخّل
});
