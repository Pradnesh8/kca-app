import { SiteFooter, SiteHeader } from "@/components/site-header";
import { committee } from "@/lib/content";

export default function CommitteePage() { return <div className="page-shell"><SiteHeader /><main className="inner-page"><div className="eyebrow">The people behind the season</div><h1>Committee.</h1><p className="lead">A local team keeping registration, verification and tournament operations clear for every player.</p><section className="panel"><h2>Association contacts</h2><ul className="list">{committee.map((person) => <li key={person.role}><span><b>{person.role}</b><br /><small>{person.name}</small></span><span aria-hidden>↗</span></li>)}</ul></section></main><SiteFooter /></div>; }
