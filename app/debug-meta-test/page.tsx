import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  await new Promise((resolve) => setTimeout(resolve, 50));
  return {
    title: "Debug Meta Test",
    openGraph: { title: "Debug Meta Test OG Title" },
  };
}

export default async function DebugMetaTestPage() {
  await new Promise((resolve) => setTimeout(resolve, 50));
  return <div>debug meta test page</div>;
}
