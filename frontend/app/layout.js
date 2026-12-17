import "./globals.css";
import { AuthProvider } from "@/hooks/useAuth";

export const metadata = {
  title: "Buddy AI — Your AI. Your Voice. Your Buddy.",
  description:
    "Public multi-user BYOK AI assistant platform. Connect your own Groq, OpenAI, or Ollama provider and chat securely.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-buddy-bg text-slate-100">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
