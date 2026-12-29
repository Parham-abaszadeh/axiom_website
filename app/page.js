import FluidReveal from "@/components/FluidReveal";
import Hero from "@/components/Hero";
import Space3D from "@/components/Space3D";

export default function Home() {
  return (
    <main>
      <Space3D />
      <FluidReveal />
      <Hero />
      {/* محتوای سایت اینجا اضافه می‌شود (بعد از هیرو؛ اسکرول از صفحه‌ی دوم شروع می‌شود) */}
    </main>
  );
}
