import Link from "next/link";
import { Reveal } from "./Reveal";

type Props = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
  action?: { label: string; href: string };
  as?: "h1" | "h2";
  size?: "h1" | "h2";
  className?: string;
};

export function SectionHeading({ eyebrow, title, subtitle, align = "left", action, as = "h2", size = "h2", className = "" }: Props) {
  const Tag = as;
  const centered = align === "center";
  return (
    <Reveal className={`${centered ? "mx-auto text-center" : ""} ${className}`}>
      <div className={`flex flex-col gap-6 ${!centered && action ? "md:flex-row md:items-end md:justify-between" : ""}`}>
        <div className={centered ? "mx-auto max-w-4xl" : "max-w-4xl"}>
          {eyebrow && <p className="t-eyebrow mb-5">{eyebrow}</p>}
          <Tag className={size === "h1" ? "t-h1" : "t-h2"}>{title}</Tag>
          {subtitle && (
            <p className={`t-lead mt-5 text-muted ${centered ? "mx-auto max-w-2xl" : "max-w-2xl"}`}>{subtitle}</p>
          )}
        </div>
        {action?.label && (
          <div className={centered ? "flex justify-center" : "shrink-0"}>
            <Link href={action.href || "/"} className="link-arrow">
              {action.label}
            </Link>
          </div>
        )}
      </div>
    </Reveal>
  );
}
