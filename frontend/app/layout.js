import "./globals.css";
import { AuthProvider } from "@/hooks/useAuth";

export const metadata = {
  title: "Buddy AI — Your AI. Your Voice. Your Buddy.",
  description:
    "Your personal AI workspace. Bring your own Groq, OpenAI, or Ollama key for streaming chat, hands-free voice, image studio, and app creation.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-buddy-bg text-buddy-text">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
