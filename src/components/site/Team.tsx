import type { Content } from "@/lib/types";
import { Media } from "@/components/Media";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

export function Team({ team }: { team: Content["team"] }) {
  if (!team.members.length) return null;
  return (
    <section className="section-y border-t hairline">
      <div className="container-x">
        <SectionHeading eyebrow={team.eyebrow} title={team.title} subtitle={team.subtitle} className="mb-12 md:mb-16" />
        <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 lg:grid-cols-4 md:gap-x-5">
          {team.members.map((p, i) => (
            <Reveal as="li" key={i} delay={(i % 4) * 0.06}>
              <div className="relative aspect-[3/4] overflow-hidden rounded-[14px] grayscale-[15%]">
                <Media media={p.photo} fill sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" alt={p.name} />
              </div>
              <p className="mt-4 text-[17px] font-medium tracking-[-0.02em]">{p.name}</p>
              <p className="text-[14px] text-muted">{p.role}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
