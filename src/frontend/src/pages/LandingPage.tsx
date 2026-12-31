/**
 * Public front door: hero, four feature rows (route maps first), the extras grid,
 * the supported games wall and a closing call to action.
 * Styles live in LandingPage.css, scoped under `.lp`.
 */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import routeMapShot from '../images/landing/route-map.webp';
import saveImportShot from '../images/landing/save-import.webp';
import trainerShot from '../images/landing/trainer.webp';
import calculatorShot from '../images/landing/calculator.webp';
import routeMapShotLight from '../images/landing/route-map-light.webp';
import saveImportShotLight from '../images/landing/save-import-light.webp';
import trainerShotLight from '../images/landing/trainer-light.webp';
import calculatorShotLight from '../images/landing/calculator-light.webp';
import { DiscordCard } from '../components/DiscordCard';
import { AppFooter } from '../components/AppFooter';
import { romhackFor } from '../utils/romhackMeta';
import './LandingPage.css';

/* ------------------------------------------------------------------ */
/*  Small pieces                                                       */
/* ------------------------------------------------------------------ */

const delay = (ms: number) => ({ '--lp-delay': `${ms}ms` }) as CSSProperties;

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 8h9.5M8.5 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <span className="lp-check" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.5 6.2 5 8.5l4.5-5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Fades its children in the first time they scroll into view. */
function Reveal({
  children,
  className = '',
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Without IntersectionObserver (old browsers, tests) just show the content.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`lp-reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={delay(delayMs)}
    >
      {children}
    </div>
  );
}

/** Primary call to action: sign up, or straight back to the dashboard when signed in. */
function StartButton() {
  const { isAuthenticated } = useAuth();
  return (
    <Link to={isAuthenticated ? '/dashboard' : '/login'} className="lp-btn lp-btn-primary">
      {isAuthenticated ? 'Go to Dashboard' : 'Start a Run'}
      <ArrowIcon />
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Content                                                            */
/* ------------------------------------------------------------------ */

interface Feature {
  id: string;
  eyebrow: string;
  title: string;
  lede: string;
  points: { strong: string; rest: string }[];
  image: string;
  /** The same screenshot taken in light mode. */
  imageLight: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  narrow?: boolean;
  link?: { to: string; label: string };
}

const features: Feature[] = [
  {
    id: 'feature-route-maps',
    eyebrow: 'Route maps',
    title: 'See your whole run on the region map.',
    lede: 'Every route, town and cave on the real region map, coloured by how your run went there.',
    points: [
      {
        strong: 'Flip between Map and List',
        rest: ' on the Routes page. The list runs in the order you reach each place in the game.',
      },
      {
        strong: 'Show catches',
        rest: ' to put each Pokémon on the route where you caught it.',
      },
      {
        strong: 'Your next location is marked,',
        rest: ' so you always know where to head.',
      },
    ],
    image: routeMapShot,
    imageLight: routeMapShotLight,
    imageAlt:
      'Routes page switched to Map view for a Pokémon Black run, with Show catches on: each caught Pokémon sits on its route, and Route 6’s encounters are open beside the map',
    imageWidth: 2000,
    imageHeight: 1360,
    link: { to: '/maps', label: 'Browse route maps' },
  },
  {
    id: 'feature-save-import',
    eyebrow: 'Save import',
    title: 'Drop your save & fill in your run automatically.',
    lede: 'Upload your save and have your run loaded in story order: what you caught on each route, where you’ve been, the gyms you’ve cleared, and what’s next.',
    points: [
      { strong: 'Gen 1–6 saves', rest: ' are supported.' },
      {
        strong: 'Every catch is matched',
        rest: ' to the route you found it on.',
      },
      {
        strong: 'Update from a newer save',
        rest: ' and new catches are added while the rest stay put.',
      },
    ],
    image: saveImportShot,
    imageLight: saveImportShotLight,
    imageAlt:
      'Save import listing a Pokémon Black run route by route, with each catch, Seen routes and the Trio Badge',
    imageWidth: 1200,
    imageHeight: 667,
    narrow: true,
  },
  {
    id: 'feature-battle-prep',
    eyebrow: 'Trainer scouting',
    title: 'Scout every trainer before battle.',
    lede: 'We have data for every trainer in the game: full teams, moves, abilities, natures and IVs, in the order you’ll fight them.',
    points: [
      {
        strong: 'Picks up where you are:',
        rest: ' the list starts after the last badge your run has.',
      },
      {
        strong: 'Filter to the fights that matter,',
        rest: ' or search for one Pokémon across every trainer.',
      },
      { strong: 'Every trainer', rest: ' can be imported into the damage calculator.' },
    ],
    image: trainerShot,
    imageLight: trainerShotLight,
    imageAlt:
      'Elite Four Shauntal’s team with Cofagrigus and Jellicent, showing moves, abilities, natures, battle stats and IVs',
    imageWidth: 1600,
    imageHeight: 1053,
  },
  {
    id: 'feature-damage-calculator',
    eyebrow: 'Damage calculator',
    title: 'A damage calculator built in your run.',
    lede: 'See what KOs you, and what you KO, before you send anything out.',
    points: [
      { strong: 'Uses your real Pokémon:', rest: ' imported IVs, EVs, natures and held items.' },
      { strong: 'Abilities, items, crits,', rest: ' field effects and stat stages all count.' },
      { strong: 'A full matchup grid', rest: ' lines up your whole team against theirs.' },
    ],
    image: calculatorShot,
    imageLight: calculatorShotLight,
    imageAlt:
      'Damage calculator: Starmie against Shauntal’s Chandelure, with Surf and Hydro Pump shown as one-hit KOs',
    imageWidth: 1300,
    imageHeight: 1633,
    narrow: true,
    link: { to: '/damage-calculator', label: 'Try the calculator' },
  },
];

const extras: { title: string; body: string; icon: ReactNode }[] = [
  {
    title: 'Encounter log',
    body: 'Log every catch and miss route by route, with each route’s full encounter table and rates.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
        <path d="M3.5 12h17" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      </svg>
    ),
  },
  {
    title: 'Team synergy',
    body: 'See your team’s weaknesses and resistances, and which of your Pokémon covers the next big fight.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: 'Gym badges',
    body: 'Track the badges you’ve earned and preview every gym battle still to come.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: 'IV and EV calculator',
    body: 'Work out your Pokémon’s IVs and EVs from their stats, including the DVs of the Gen 1 and 2 games.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 20V10M10 20V4M16 20v-7M22 20H2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    title: 'Nuzlocke guides',
    body: 'Gym-by-gym team advice for every supported game, written for Nuzlocke rules.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15ZM4 20.5A2.5 2.5 0 0 0 6.5 23H20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: 'Installs on your phone',
    body: 'Add Nuzlify to your home screen and it opens full screen.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" stroke="currentColor" strokeWidth="2" />
        <path d="M10.5 18h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
];

const officialGames: [string, string][] = [
  ['red', 'Red'],
  ['blue', 'Blue'],
  ['yellow', 'Yellow'],
  ['gold', 'Gold'],
  ['silver', 'Silver'],
  ['crystal', 'Crystal'],
  ['ruby', 'Ruby'],
  ['sapphire', 'Sapphire'],
  ['emerald', 'Emerald'],
  ['firered', 'FireRed'],
  ['leafgreen', 'LeafGreen'],
  ['diamond', 'Diamond'],
  ['pearl', 'Pearl'],
  ['platinum', 'Platinum'],
  ['heartgold', 'HeartGold'],
  ['soulsilver', 'SoulSilver'],
  ['black', 'Black'],
  ['white', 'White'],
  ['black2', 'Black 2'],
  ['white2', 'White 2'],
  ['x', 'X'],
  ['y', 'Y'],
  ['omega-ruby', 'Omega Ruby'],
  ['alpha-sapphire', 'Alpha Sapphire'],
  ['sun', 'Sun'],
  ['moon', 'Moon'],
  ['ultra-sun', 'Ultra Sun'],
  ['ultra-moon', 'Ultra Moon'],
  ['brilliant-diamond', 'Brilliant Diamond'],
  ['shining-pearl', 'Shining Pearl'],
];

const romHacks: [string, string][] = [
  ['unbound', 'Unbound'],
  ['heart-and-soul', 'Heart & Soul'],
  ['emerald-kaizo', 'Emerald Kaizo'],
  ['run-and-bun', 'Run & Bun'],
  ['renegade-platinum', 'Renegade Platinum'],
  ['blaze-black-2-redux', 'Blaze Black 2 Redux'],
  ['volt-white-2-redux', 'Volt White 2 Redux'],
  ['odyssey', 'Odyssey'],
  ['radical-red', 'Radical Red'],
  ['sacred-gold', 'Sacred Gold'],
  ['storm-silver', 'Storm Silver'],
];

const GAME_COUNT = officialGames.length + romHacks.length;

function GameWall({ label, games }: { label: string; games: [string, string][] }) {
  return (
    <div className="lp-games-group">
      <p className="lp-games-label">{label}</p>
      <ul className="lp-games">
        {games.map(([file, name]) => (
          <li key={file} className="lp-game">
            {romhackFor(file) && !romhackFor(file)?.coverArt ? (
              // No box art chosen yet: the name stands in for it.
              <span className="lp-game-name" title={`Pokémon ${name}`}>{name}</span>
            ) : (
              <img
                src={`/images/games/${file}.webp`}
                alt={`Pokémon ${name}`}
                title={`Pokémon ${name}`}
                width={72}
                height={72}
                loading="lazy"
                decoding="async"
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FeatureRow({ feature, index }: { feature: Feature; index: number }) {
  const flipped = index % 2 === 1;
  return (
    <article id={feature.id} className={`lp-feature ${flipped ? 'is-flipped' : ''}`}>
      <Reveal className="lp-feature-copy">
        <p className="lp-eyebrow">
          <span className="lp-eyebrow-num">{String(index + 1).padStart(2, '0')}</span>
          {feature.eyebrow}
        </p>
        <h2 className="lp-h2">{feature.title}</h2>
        <p className="lp-lede">{feature.lede}</p>
        <ul className="lp-points">
          {feature.points.map((point) => (
            <li key={point.strong}>
              <CheckIcon />
              <span>
                <strong>{point.strong}</strong>
                {point.rest}
              </span>
            </li>
          ))}
        </ul>
        {feature.link && (
          <Link to={feature.link.to} className="lp-link">
            {feature.link.label}
            <ArrowIcon />
          </Link>
        )}
      </Reveal>
      <Reveal className={`lp-feature-media ${feature.narrow ? 'is-narrow' : ''}`} delayMs={80}>
        {/* Both shots are in the markup; CSS shows the one for the current theme.
            The hidden one is display:none, so lazy loading never fetches it. */}
        <div className="lp-frame">
          <img
            className="lp-shot-dark"
            src={feature.image}
            alt={feature.imageAlt}
            width={feature.imageWidth}
            height={feature.imageHeight}
            loading="lazy"
            decoding="async"
          />
          <img
            className="lp-shot-light"
            src={feature.imageLight}
            alt={feature.imageAlt}
            width={feature.imageWidth}
            height={feature.imageHeight}
            loading="lazy"
            decoding="async"
          />
        </div>
      </Reveal>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/*  Main LandingPage                                                   */
/* ------------------------------------------------------------------ */
export const LandingPage = () => {
  usePageMeta({
    title: 'Nuzlocke Tracker - Pokémon Nuzlocke Run Tracker | Nuzlify',
    description:
      'Nuzlocke tracker for Pokémon. Track encounters, manage your team, scout trainers, and import save files. Official games from Red and Blue through Brilliant Diamond and Shining Pearl, plus Unbound, Heart & Soul, Emerald Kaizo, Run & Bun, Renegade Platinum, Blaze Black 2 / Volt White 2 Redux, Odyssey, Radical Red, and Sacred Gold / Storm Silver.',
    canonical: 'https://nuzlify.com/',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Nuzlify - Nuzlocke Tracker',
        url: 'https://nuzlify.com',
        description:
          'Nuzlocke tracker for Pokémon. Track your Nuzlocke runs with save file import, trainer scouting, route encounters, and team management. Supports official games from Gen 1 through Gen 8 (Brilliant Diamond and Shining Pearl), and ROM hacks including Unbound, Heart & Soul, Emerald Kaizo, Run & Bun, Renegade Platinum, Blaze Black 2 / Volt White 2 Redux, Odyssey, Radical Red, and Sacred Gold / Storm Silver.',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        featureList: [
          'Nuzlocke run tracking',
          'Save file import (Gen 1-6)',
          'Region route maps',
          'Trainer battle scouting',
          'Route encounter logging',
          'Team synergy analysis',
          'IV/DV calculator',
          'Damage calculator',
          'Gym badge tracking',
        ],
        screenshot: 'https://nuzlify.com/cover.png',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Nuzlify',
        url: 'https://nuzlify.com',
        logo: 'https://nuzlify.com/favicon-32x32.png',
        sameAs: ['https://discord.gg/6SWTENNcaM', 'https://github.com/chris-tela/nuzlify'],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Nuzlify',
        url: 'https://nuzlify.com',
      },
    ],
  });

  return (
    <div className="lp">
      <div className="lp-container">
        <header className="lp-header">
          <Link to="/" className="lp-brand">
            <img src="/icon-192x192.png" alt="" width={28} height={28} />
            Nuzlify
          </Link>
          <nav className="lp-nav" aria-label="Main">
            <Link to="/maps">Route Maps</Link>
            <Link to="/guides">Guides</Link>
            <Link to="/damage-calculator">Damage Calc</Link>
            <Link to="/faq">FAQ</Link>
          </nav>
        </header>
      </div>

      <main>
        <section className="lp-hero">
          <div className="lp-container">
            <h1 className="lp-enter" style={delay(60)}>
              Pokémon <span>Nuzlocke</span> Tracker
            </h1>

            <p className="lp-hero-sub lp-enter" style={delay(120)}>
              Nuzlify is a tracker for your Pokémon Nuzlocke runs. Log the encounter on each route,
              manage your team, scout the trainers ahead and check damage before a fight, all in one
              place.
            </p>

            <div className="lp-hero-actions lp-enter" style={delay(180)}>
              <StartButton />
            </div>

            <ul className="lp-proof lp-enter" style={delay(320)}>
              <li>
                <strong>{GAME_COUNT} games</strong> supported
              </li>
              <li>
                <strong>Gen 1 to 8</strong> plus ROM hacks
              </li>
              <li>
                <strong>Save import</strong> for Gen 1 to 6
              </li>
            </ul>
          </div>
        </section>

        <section className="lp-section" aria-label="Features">
          <div className="lp-container">
            {features.map((feature, i) => (
              <FeatureRow key={feature.id} feature={feature} index={i} />
            ))}
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-container">
            <Reveal className="lp-section-head">
              <h2 className="lp-h2">Everything else a run needs</h2>
              <p className="lp-lede">The small tools that save you a trip to the wiki mid-run.</p>
            </Reveal>
            <Reveal delayMs={60}>
              <div className="lp-extras">
                {extras.map((extra) => (
                  <div key={extra.title} className="lp-extra">
                    <span className="lp-extra-icon">{extra.icon}</span>
                    <h3>{extra.title}</h3>
                    <p>{extra.body}</p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-container">
            <Reveal className="lp-section-head">
              <h2 className="lp-h2">Track Nuzlocke runs across every game</h2>
              <p className="lp-lede">
                Every main-series game from Red and Blue to Ultra Sun and Ultra Moon, plus Brilliant
                Diamond, Shining Pearl and the most popular ROM hacks.
              </p>
            </Reveal>
            <Reveal delayMs={60}>
              <GameWall label="Main series" games={officialGames} />
              <GameWall label="ROM hacks" games={romHacks} />
              <p className="lp-games-names">
                Nuzlify supports Pokémon Red, Blue, Yellow, Gold, Silver, Crystal, Ruby, Sapphire,
                Emerald, FireRed, LeafGreen, Diamond, Pearl, Platinum, HeartGold, SoulSilver, Black,
                White, Black 2, White 2, X, Y, Omega Ruby, Alpha Sapphire, Sun, Moon, Ultra Sun,
                Ultra Moon, Brilliant Diamond, Shining Pearl, Pokémon Unbound, Pokémon Heart &amp;
                Soul, Pokémon Emerald Kaizo, Pokémon Run & Bun, Pokémon Renegade Platinum, Pokémon Blaze Black 2 Redux,
                Pokémon Volt White 2 Redux, Pokémon Odyssey, Pokémon Radical Red,
                Pokémon Sacred Gold, and Pokémon Storm Silver.
              </p>
              <Link to="/guides/run-and-bun" className="lp-link">
                New: the Pokémon Run &amp; Bun Nuzlocke guide, with every boss team and level cap
                <ArrowIcon />
              </Link>
            </Reveal>
          </div>
        </section>

        <section className="lp-container">
          <Reveal className="lp-final">
            <h2 className="lp-h2">Ready to start your Nuzlocke?</h2>
            <p className="lp-lede">
              Pick your game, choose a starter, and log your first encounter in under a minute.
            </p>
            <div className="lp-hero-actions">
              <StartButton />
              <Link to="/guides" className="lp-btn lp-btn-ghost">
                View guides
              </Link>
            </div>
          </Reveal>
        </section>

        <DiscordCard variant="hero" />
      </main>

      <footer className="lp-footer">
        <AppFooter />
      </footer>
    </div>
  );
};
