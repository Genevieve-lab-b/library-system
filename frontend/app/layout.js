import "./globals.css";
import AppShell from "./components/AppShell";

export const metadata = {
  title: "Open Shelf — Community Library",
  description: "Discover books, manage your loans, and share the joy of reading.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
