import { Mail, MapPin } from "lucide-react";
import { Github, Instagram, Linkedin, Youtube } from "@/components/icons/brands";
import { chapter } from "@/data/chapter";
import { AppLink } from "./PageTransition";
import { Wordmark } from "./Wordmark";

const socials = [
  { href: chapter.socials.linkedin, label: "LinkedIn", Icon: Linkedin },
  { href: chapter.socials.instagram, label: "Instagram", Icon: Instagram },
  { href: chapter.socials.github, label: "GitHub", Icon: Github },
  { href: chapter.socials.youtube, label: "YouTube", Icon: Youtube },
];
const activeSocials = socials.filter((s) => Boolean(s.href));
const hasContact = Boolean(chapter.email || chapter.room || activeSocials.length > 0);
const pages = [["Home", "/"], ["Events", "/events"], ["Gallery", "/gallery"], ["Team", "/team"], ["My Pass", "/my-pass"]] as const;

/** Contact details and links come from data/chapter.ts. Blank ones are omitted. */
export function Footer() {
  return (
    <footer data-fade className="relative mt-24 overflow-hidden rounded-t-[2.5rem] border-t border-white bg-white/88 shadow-[0_-30px_80px_-50px_rgb(0_98_155/0.45)] sm:rounded-t-[4rem]">
      <div className="mx-auto max-w-[84rem] px-5 pt-14 sm:px-8 sm:pt-20">
        <div className={hasContact ? "grid gap-12 md:grid-cols-[1.5fr_1fr_1fr]" : "grid gap-12 md:grid-cols-[1.5fr_1fr]"}>
          <div>
            <p className="max-w-sm font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] text-ink sm:text-3xl">
              IEEE Computational Intelligence Society
            </p>
            {chapter.college && <p className="mt-3 text-ink-soft">{chapter.college}</p>}
          </div>
          <nav aria-label="Footer">
            <ul className="space-y-3 font-display text-xl font-semibold">
              {pages.map(([label, href]) => (
                <li key={href}><AppLink href={href} className="text-ink transition-colors hover:text-cobalt">{label}</AppLink></li>
              ))}
            </ul>
          </nav>
          {hasContact && (
            <div>
              {(chapter.email || chapter.room) && (
                <ul className="space-y-3 text-ink-soft">
                  {chapter.email && (
                    <li className="flex items-start gap-2.5">
                      <Mail aria-hidden className="mt-1 size-4 shrink-0 text-azure" />
                      <a href={`mailto:${chapter.email}`} className="hover:text-cobalt">{chapter.email}</a>
                    </li>
                  )}
                  {chapter.room && (
                    <li className="flex items-start gap-2.5"><MapPin aria-hidden className="mt-1 size-4 shrink-0 text-azure" /> {chapter.room}</li>
                  )}
                </ul>
              )}
              {activeSocials.length > 0 && (
                <ul className="mt-6 flex gap-2.5">
                  {activeSocials.map(({ href, label, Icon }) => (
                    <li key={label}>
                      <a href={href} target="_blank" rel="noreferrer" aria-label={label} className="grid size-11 place-items-center rounded-full bg-cobalt text-white transition-colors hover:bg-amber">
                        <Icon className="size-4.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="mt-14 flex flex-col justify-between gap-2 text-sm text-ink-muted sm:flex-row">
          <p>© {new Date().getFullYear()} IEEE CIS. The IEEE and CIS names and marks belong to IEEE.</p>
          <a href="https://cis.ieee.org" target="_blank" rel="noreferrer" className="hover:text-cobalt">IEEE CIS worldwide</a>
        </div>
      </div>
      <div className="mt-8 h-[17.5vw] 2xl:h-[16.5rem]"><Wordmark /></div>
    </footer>
  );
}
