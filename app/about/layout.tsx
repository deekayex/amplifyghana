import { Metadata } from "next";

// TEMPORARY - testing whether an existing, already-reachable route streams
// metadata to <body> purely from having an async generateMetadata, with zero
// Suspense anywhere in its tree. Revert once diagnosed.
export async function generateMetadata(): Promise<Metadata> {
  await new Promise((resolve) => setTimeout(resolve, 50));
  return {
    title: "About Us | Amplify Ghana",
    openGraph: { title: "DEBUG About Us OG Title" },
  };
}

export default async function AboutLayout({ children }) {
  return <>{children}</>;
}
