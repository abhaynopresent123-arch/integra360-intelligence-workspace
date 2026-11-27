import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ServiceArt,type ArtKind } from "@/components/ui/ServiceArt";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { sessionQuery } from "@/lib/session";

const NAV = [
  { to: "/services", label: "Services" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

function WorkspaceButton({ onClick }: { onClick?: () => void }) {
  const { data: email } = useQuery(sessionQuery);
  return email ? (
    <Button asChild size="sm">
      <Link to="/workspace" {...(onClick ? { onClick } : {})}>
        My work area
      </Link>
    </Button>
  ) : (
    <Button asChild size="sm" variant="outline">
      <Link to="/auth" {...(onClick ? { onClick } : {})}>
        Owner / partner login
      </Link>
    </Button>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" aria-label="Integra360 home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-5 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                {item.label}
              </Link>
            ))}
            <a href="/#free-tools" className="text-sm text-muted-foreground hover:text-foreground">Free tools</a>
            <a href="/#ask-integra360" className="text-sm text-primary hover:underline">Ask Integra360</a>
            <WorkspaceButton />
          </nav>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="border-t border-border/70 px-5 py-4 lg:hidden">
            <ul className="flex flex-col gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="block rounded-md px-2 py-3 text-base text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li><a href="/#free-tools" onClick={()=>setOpen(false)} className="block rounded-md px-2 py-3 text-base text-muted-foreground">Free tools</a></li>
              <li><a href="/#ask-integra360" onClick={()=>setOpen(false)} className="block rounded-md px-2 py-3 text-base text-primary">Ask Integra360</a></li>
              <li className="pt-3">
                <WorkspaceButton onClick={() => setOpen(false)} />
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border/70 bg-surface-deep">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs font-display text-xl italic text-muted-foreground">
              One place for work and business support.
            </p>
            <address className="mt-4 not-italic text-sm text-muted-foreground space-y-1"><p>Operated by Ranjeet Consultancy</p><p>Panchwati nagar, Rajgir Nalanda 803116, India</p><p><a className="break-all hover:underline" href="mailto:abhaynopresent123@gmail.com">abhaynopresent123@gmail.com</a></p><p><a href="tel:+918210650120" className="hover:underline">+91 8210650120</a></p></address>
          </div>
          <div>
            <h2 className="eyebrow">Useful links</h2>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li><a href="/#free-tools" className="hover:text-foreground">Free tools</a></li>
              {NAV.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="hover:text-foreground">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="eyebrow">Partners</h2>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link to="/auth" className="hover:text-foreground">
                  Owner / partner login
                </Link>
              </li>
              <li>Only approved users can log in.</li>
              <li><a href="/about#privacy" className="hover:text-foreground">Privacy notice</a></li>
              <li><a href="/about#terms" className="hover:text-foreground">Website terms</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border/50">
          <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-muted-foreground">
            © {new Date().getFullYear()} Integra360 Consulting &amp; Intelligence.
          </p>
        </div>
      </footer>
    </div>
  );
}

export function PageHero({ eyebrow, title, intro, art }: { eyebrow: string; title: string; intro: string; art?:ArtKind }) {
  return (
    <section className="bg-blueprint border-b border-border/70">
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        {art&&<ServiceArt kind={art} className="mb-5 size-20 sm:size-24"/>}
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] md:text-6xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">{intro}</p>
      </div>
    </section>
  );
}
