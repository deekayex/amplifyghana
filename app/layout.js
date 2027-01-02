import "./globals.css";

export const metadata = {
  title: "Amplify GH Admin",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
