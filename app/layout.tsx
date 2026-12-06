import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: "مدرستي | مدرسة بهتيم الثانوية بنين",
 description: "المنصة الرقمية لمدرسة بهتيم الثانوية بنين - إدارة شرق شبرا الخيمة التعليمية",
 applicationName: "MADRASATI",
 icons: { icon: "/images/school-logo.webp" }
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
