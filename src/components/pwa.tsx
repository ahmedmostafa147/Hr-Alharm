"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * تسجيل عامل الخدمة.
 *
 * لازم يتسجّل من المتصفح بعد ما الصفحة تشتغل — مفيش طريقة تانية.
 * بيتسجّل مرة واحدة لكل تبويب، والمتصفح بيتولى التحديث بعد كده.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // بننتظر load عشان التسجيل ما يزاحمش تحميل الصفحة نفسها
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        // فشل التسجيل مش بيوقف البرنامج — بيفضل شغّال أونلاين عادي
        console.error("ماقدرش يسجّل عامل الخدمة:", err);
      });
    };

    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register);
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * مخزن بره React لحدث التثبيت.
 *
 * المتصفح بيبعت `beforeinstallprompt` مرة واحدة وبيحصل ده ساعات قبل
 * ما الكومبوننت يشتغل، فبنمسكه بدري ونحتفظ بيه هنا.
 */
let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** آيفون: ثابت طول عمر الصفحة، فمفيش حاجة نشترك فيها */
const noopSubscribe = () => () => {};

function readIsIOS() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window)
  );
}

/**
 * الوضع المتثبّت. بيتغيّر فعلاً وقت التشغيل — لما المستخدم يثبّت
 * التطبيق وهو فاتح الصفحة — فبنشترك في التغيير بدل ما نقراه مرة.
 */
function subscribeStandalone(cb: () => void) {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function readStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // سفاري على آيفون بيستعمل الخاصية دي بدل display-mode
    ("standalone" in navigator &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

/**
 * زرار «ثبّت التطبيق».
 *
 * بيظهر بس لما المتصفح يقول إن التثبيت متاح. آيفون مابيبعتش الحدث ده
 * أصلاً — فبنوري تعليمات بدل زرار مايشتغلش.
 */
export function InstallButton({ className = "" }: { className?: string }) {
  const available = useSyncExternalStore(
    subscribe,
    () => deferred !== null,
    () => false,
  );
  const [iosHint, setIosHint] = useState(false);
  const isIOS = useSyncExternalStore(noopSubscribe, readIsIOS, () => false);
  const standalone = useSyncExternalStore(
    subscribeStandalone,
    readStandalone,
    () => false,
  );

  // متثبّت خلاص — مفيش داعي لأي زرار
  if (standalone) return null;

  if (isIOS) {
    return (
      <div className={className}>
        <button
          type="button"
          className="btn text-[13px] w-full"
          onClick={() => setIosHint((v) => !v)}
          aria-expanded={iosHint}
        >
          ثبّت التطبيق
        </button>
        {iosHint && (
          <p className="text-[12px] text-muted mt-2 leading-relaxed">
            على الآيفون: دوس زرار المشاركة{" "}
            <span aria-hidden>⬆︎</span> تحت، وبعدين{" "}
            <strong>«إضافة إلى الشاشة الرئيسية»</strong>.
          </p>
        )}
      </div>
    );
  }

  if (!available) return null;

  return (
    <button
      type="button"
      className={`btn text-[13px] ${className}`}
      onClick={async () => {
        const p = deferred;
        if (!p) return;
        await p.prompt();
        await p.userChoice;
        deferred = null;
        emit();
      }}
    >
      ثبّت التطبيق
    </button>
  );
}
