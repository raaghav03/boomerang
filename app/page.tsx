"use client";

import dynamic from "next/dynamic";

/** Everything lives in this browser, so the app only runs there. */
const App = dynamic(() => import("@/components/app").then((module) => module.App), { ssr: false });

export default function Home() {
  return (
    <main className="min-h-dvh bg-paper text-ink sm:grid sm:place-items-center sm:bg-[#e4dccf]">
      <div className="relative h-dvh w-full overflow-hidden bg-paper sm:h-[min(860px,calc(100dvh-3rem))] sm:w-[420px] sm:rounded-[48px] sm:shadow-[0_40px_90px_-30px_#4a2f1a80]"><App /></div>
    </main>
  );
}
