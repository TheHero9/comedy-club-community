import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Page, PageHeading } from "@/components/shell/Page";
import type { Copy } from "@/lib/copy";
import { formatDate } from "@/lib/format";
import { LEGAL_UPDATED, type Inline, type LegalDocument } from "@/lib/legal";

/**
 * One legal document (`/privacy`, `/terms`), server-rendered.
 *
 * ⚖️ The text comes from `lib/legal.ts`, never from JSX here, so the two
 * languages stay side by side in one file. This component only lays it out:
 * a title, the date, a contents list (both documents are long on a phone) and
 * the sections at a reading width.
 *
 * Internal links use `<Link>`; everything else (mailto:, youtube.com, the
 * authorities) is a plain anchor that opens normally.
 */
export function LegalPage({
  doc,
  copy,
  icon,
}: {
  doc: LegalDocument;
  copy: Copy;
  icon: LucideIcon;
}) {
  return (
    <Page className="max-w-[760px]">
      <PageHeading title={doc.title} icon={icon} />
      <p className="mt-2 font-mono text-[12px] text-subtle-foreground">
        {copy.legal.updated(formatDate(LEGAL_UPDATED, copy.common.months))}
      </p>

      <nav
        aria-label={copy.legal.contents}
        className="mt-5 rounded-xl border border-border bg-card px-4 py-3"
      >
        <h2 className="text-eyebrow">{copy.legal.contents}</h2>
        <ol className="mt-2 flex flex-col gap-1.5 text-small">
          {doc.sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="text-muted-foreground outline-none hover:text-foreground"
              >
                {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-7 flex flex-col gap-7">
        {doc.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-20">
            <h2 className="text-h2">{section.heading}</h2>
            {section.blocks.map((block, index) =>
              "p" in block ? (
                <p key={index} className="text-body mt-2.5 text-muted-foreground">
                  <Inlines parts={block.p} />
                </p>
              ) : (
                <ul
                  key={index}
                  className="text-body mt-2.5 flex list-disc flex-col gap-2 ps-5 text-muted-foreground marker:text-faint-foreground"
                >
                  {block.list.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <Inlines parts={item} />
                    </li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </div>
    </Page>
  );
}

function Inlines({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((part, index) => {
        if (typeof part === "string") return <span key={index}>{part}</span>;
        return part.href.startsWith("/") ? (
          <Link
            key={index}
            href={part.href}
            className="break-words text-primary-text underline underline-offset-2 outline-none"
          >
            {part.text}
          </Link>
        ) : (
          <a
            key={index}
            href={part.href}
            className="break-words text-primary-text underline underline-offset-2 outline-none"
            {...(part.href.startsWith("http")
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
          >
            {part.text}
          </a>
        );
      })}
    </>
  );
}
