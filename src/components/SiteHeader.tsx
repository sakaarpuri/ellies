import Link from "next/link";
import Image from "next/image";
import { navItems, site } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-mark" aria-label={`${site.name} home`}>
          <Image
            className="site-logo header-logo"
            src="/images/eb-logo.jpg"
            alt=""
            width={40}
            height={40}
            priority
            unoptimized
          />
          <span>Ellie&apos;s Botanics</span>
        </Link>
        <nav className="desktop-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <a className="header-contact" href="/consultation">
          Consult a doctor
        </a>
        <details className="mobile-nav">
          <summary aria-label="Open menu">
            <span />
            <span />
          </summary>
          <nav aria-label="Mobile navigation">
            {navItems.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
