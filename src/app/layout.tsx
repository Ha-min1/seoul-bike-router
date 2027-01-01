import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "seoul-bike-router | 따릉이 자전거 길찾기",
  description: "가까운 따릉이 대여소를 찾아 자전거 길찾기로 연결해요.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              `(function(){try{var saved=localStorage.getItem("theme");document.documentElement.classList.add(saved==="light"?"light":"dark")}catch(e){document.documentElement.classList.add("dark")}})();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
