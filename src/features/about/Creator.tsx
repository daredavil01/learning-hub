// The creator, from `author` in roadmap.yaml. `CreatorCard` is the compact landing version;
// `CreatorSection` is the full /about#creator block (bio + every link).
import { useHub } from '../../app/hub.tsx';
import { Link } from '../../app/router.tsx';
import { Icon } from '../../ui/index.ts';

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** Monogram on a 3×3 cell tile, echoing the logo. */
export function Monogram({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <span className={`ab-mono ab-mono-${size}`} aria-hidden="true">
      <span className="ab-mono-cells">{Array.from({ length: 9 }, (_, i) => <span key={i} />)}</span>
      <span className="ab-mono-text">{initials(name)}</span>
    </span>
  );
}

const ext = <span className="visually-hidden"> (opens in a new tab)</span>;

export function CreatorCard({ title }: { title: string }) {
  const { data } = useHub();
  const { author } = data;
  const first = author.name.split(/\s+/)[0];
  return (
    <section className="ab-creator-card card" aria-labelledby="lg-creator-h">
      <Monogram name={author.name} />
      <div className="ab-creator-body">
        <p className="eyebrow">{title}</p>
        <h2 id="lg-creator-h" className="h3">{author.name}</h2>
        <p className="ab-creator-role">{author.role}</p>
        <p className="muted">{author.bio[0]}</p>
        <ul className="ab-chips list-plain">
          {author.links.slice(0, 4).map((l) => (
            <li key={l.url}><a href={l.url} target="_blank" rel="noopener me" className="ab-chip">{l.label}<Icon name="arrow-up-right" size={12} />{ext}</a></li>
          ))}
          <li><Link to="/about#creator" className="ab-chip ab-chip-more">More about {first}<Icon name="arrow-right" size={12} /></Link></li>
        </ul>
      </div>
    </section>
  );
}

export function CreatorSection() {
  const { data } = useHub();
  const { author } = data;
  return (
    <section id="creator" className="ab-creator" aria-labelledby="ab-creator-h">
      <div className="ab-creator-main">
        <p className="eyebrow">Created by</p>
        <div className="ab-creator-id">
          <Monogram name={author.name} size="lg" />
          <div>
            <h2 id="ab-creator-h" className="ab-creator-name">{author.name}</h2>
            <p className="ab-creator-role">{author.role}</p>
          </div>
        </div>
        <div className="ab-bio">
          {author.bio.map((p) => <p key={p}>{p}</p>)}
        </div>
      </div>
      <nav className="ab-links" aria-label={`${author.name}: links`}>
        <ul className="list-plain">
          {author.links.map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noopener me" className="ab-link">
                <span className="ab-link-text">
                  <span className="ab-link-label">{l.label}</span>
                  {l.note && <span className="ab-link-note">{l.note}</span>}
                </span>
                <Icon name="arrow-up-right" size={16} />
                {ext}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
