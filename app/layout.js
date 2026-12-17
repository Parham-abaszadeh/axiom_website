import "./globals.css";

export const metadata = { title: "axiom", description: "طراحی وب‌سایت و توسعه نرم‌افزار" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#02040f" };

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
