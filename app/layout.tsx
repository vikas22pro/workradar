import type { Metadata } from "next";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "WorkRadar",
  description: "Your team's work from Slack, Jira, GitHub and email, ranked and summarised in one place.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
