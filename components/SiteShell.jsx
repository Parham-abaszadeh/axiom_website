"use client";
import { useEffect, useState } from "react";
import AxiomSplash from "./AxiomSplash";
import FluidReveal from "./FluidReveal";
import Space3D from "./Space3D";

const BACKGROUND_IMAGES = ["/space.jpg", "/space2.jpg"]; // هر پس‌زمینه‌ی جدید را اینجا هم اضافه کنید

// اول اسپلش نمایش داده می‌شود؛ سایت (پس‌زمینه‌ی سه‌بعدی و افکت ماوس) بعد از پایان آن بالا می‌آید.
export default function SiteShell({ children }) {
  const [ready, setReady] = useState(false);
  // تصاویر پس‌زمینه در حین اسپلش دانلود می‌شوند تا بعدش معطلی نباشد
  useEffect(() => { BACKGROUND_IMAGES.forEach((src) => { new Image().src = src; }); }, []);
  return (
    <>
      {!ready && <AxiomSplash duration={12000} showOncePerSession={false} onComplete={() => setReady(true)} />}
      {ready && (
        <>
          <Space3D />
          <FluidReveal />
          {children}
        </>
      )}
    </>
  );
}
