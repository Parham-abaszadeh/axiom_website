import localFont from "next/font/local";
import "./globals.css";

// Space Grotesk (فونتِ هیرو). فایل در app/fonts است؛ وزن‌ها از ۳۰۰ تا ۷۰۰ از همین یک فایل می‌آیند
const grotesk = localFont({
  src: "./fonts/SpaceGrotesk-Variable.ttf",
  variable: "--font-grotesk",
  weight: "300 700",
  display: "swap",
});

export const metadata = { title: "axiom", description: "طراحی وب‌سایت و توسعه نرم‌افزار" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#02040f" };

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl" className={grotesk.variable}>
      <body>{children}</body>
    </html>
  );
}
