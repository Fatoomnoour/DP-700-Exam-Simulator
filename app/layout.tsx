import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"DP-700 Exam Simulator",description:"Professional Microsoft Fabric DP-700 practice and exam simulation"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><body>{children}</body></html>}
