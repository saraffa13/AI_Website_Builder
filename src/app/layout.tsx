import "@fontsource-variable/inter/index.css";
import "./globals.css";
export const metadata = { title: "BuildFlow AI" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
