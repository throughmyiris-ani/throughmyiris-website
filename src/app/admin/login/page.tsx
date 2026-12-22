import { Suspense } from "react";
import { getImageProps } from "next/image";
import { LoginForm } from "@/components/admin/LoginForm";

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="flex min-h-svh items-center justify-center px-5 py-16">
      <div className="w-full max-w-[400px]">
        <div className="mb-10 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img {...getImageProps({ src: "/brand/logo.png", alt: "", width: 88, height: 88, quality: 85 }).props} className="mb-6 h-[88px] w-[88px]" />
          <h1 className="font-display text-[34px] leading-tight tracking-[-0.01em]">Studio admin</h1>
          <p className="mt-2 text-[15px] text-[#6e6e73]">Sign in to manage your website.</p>
        </div>
        <Suspense fallback={<div className="h-[260px] rounded-[22px] bg-white" />}>
          <LoginFormWithNext searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginFormWithNext({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "";
  return <LoginForm next={next} />;
}
