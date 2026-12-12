import "./style.css";
export const metadata = { title: "Мој преглед · Демо" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mk">
      <body>{children}</body>
    </html>
  );
}
