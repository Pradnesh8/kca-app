import Link from "next/link";
import { association } from "@/lib/content";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="KCA home">
        <span className="brand-mark">KCA</span>
        <span>{association.name}</span>
      </Link>
      <nav className="nav" aria-label="Main navigation">
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/news">News</Link>
        <Link href="/committee">Committee</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/sign-in" className="button button-primary">Sign in</Link>
      </nav>
      <div className="mobile-nav"><Link href="/sign-in" className="button button-light">Sign in</Link><Link href="/register" className="button button-primary">Register</Link></div>
    </header>
  );
}

export function SiteFooter() {
  return <footer className="footer"><div className="footer-inner"><div><div className="brand"><span className="brand-mark">KCA</span><span>{association.name}</span></div><p>{association.tagline} Built for the players, captains and organisers who keep local cricket moving.</p></div><div className="footer-links"><Link href="/news">News</Link><Link href="/committee">Committee</Link><Link href="/contact">Contact</Link><Link href="/sign-in">Player login</Link></div></div><div className="footer-bottom">© 2026 {association.name} · {association.location}</div></footer>;
}
