import { GlassLink } from "@/components/GlassLink";

export default function NotFound() {
  return (
    <section className="container-x flex min-h-[80svh] flex-col items-center justify-center pt-[var(--header-h)] text-center">
      <p className="t-eyebrow mb-5">404</p>
      <h1 className="t-h1 max-w-[14ch]">This frame is out of focus.</h1>
      <p className="t-lead mt-6 text-muted">The page you were looking for doesn&apos;t exist.</p>
      <div className="mt-10">
        <GlassLink href="/" material="tinted" className="bg-ink text-paper">
          Back home
        </GlassLink>
      </div>
    </section>
  );
}
