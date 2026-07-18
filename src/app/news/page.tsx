import { SiteFooter, SiteHeader } from "@/components/site-header";
import { news } from "@/lib/content";

export default function NewsPage() { return <div className="page-shell"><SiteHeader /><main className="inner-page"><div className="eyebrow">From the association</div><h1>News & updates.</h1><p className="lead">The latest announcements from the KCA committee and tournament desk.</p><div className="news-grid" style={{ marginTop: 35 }}>{news.map((item) => <article className="news-card" key={item.title}><div className="news-image" /><div className="news-content"><small>{item.label} · {item.date}</small><h3>{item.title}</h3><p>{item.body}</p></div></article>)}</div></main><SiteFooter /></div>; }
