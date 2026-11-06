import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Enterprise IT Support Copilot | Agentic RAG",
  description:
    "Autonomous Enterprise IT Support Agent powered by LangGraph, Pinecone, OpenAI, and Tavily web search.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors duration-200">
        <Providers>
          <div className="relative min-h-screen bg-mesh-light dark:bg-mesh-dark flex flex-col">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}

