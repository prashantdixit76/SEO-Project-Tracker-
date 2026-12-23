import "./globals.css";

export const metadata = {
  title: "SEO Project CRM",
  description: "Personal CRM to manage SEO projects, tasks, daily work logs and monthly reports.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
