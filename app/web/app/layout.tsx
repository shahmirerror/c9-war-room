import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "./style.css";
import "./draft.css";
import "./pool.css";
export const metadata = {
  title: "C9 War Room · Draft Stress Tester",
  description:
    "Explore opponent responses from historical League of Legends drafts.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
