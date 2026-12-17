"use client";
import { useEffect, useRef } from "react";
import { createFluidReveal } from "./fluidEngine.js";

// بوم تمام‌صفحه: عکس زیر لایه‌ی تیره است و ماوس مثل آب آن را کنار می‌زند. تنظیمات در config.js
export default function FluidReveal() {
  const ref = useRef(null);

  useEffect(() => {
    const fx = createFluidReveal(ref.current);
    return () => fx.dispose();
  }, []);

  return <canvas ref={ref} className="fluid" aria-hidden="true" />;
}
