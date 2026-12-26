import type { Metadata } from "next";
import "./globals.css";
import { BocProvider } from "@/lib/boc-context";
import { Sidebar } from "@/components/sidebar";
import { LangSelect } from "@/components/lang-select";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "Book of Changes",
  description:
    "I Ching (Book of Changes) divination with AI analysis - Next.js + Snowflake",
  icons: {
    icon: "/assets/donation.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <BocProvider>
          <div className="flex min-h-screen">
            {/* Sidebar - Streamlit st.sidebar with st.navigation groups */}
            <Sidebar />

            {/* Main pane - Streamlit app view with translucent overlay */}
            <main className="flex-1 boc-main-pane">
              {/* Top-right language selectbox (app.py top_right column) */}
              <div className="flex justify-end mb-2">
                <LangSelect />
              </div>
              <AppShell>{children}</AppShell>
            </main>
          </div>
        </BocProvider>
      </body>
    </html>
  );
}
