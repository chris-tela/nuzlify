/**
 * App metadata: roadmap, bug reporting, credits, version
 */
import { useNavigate } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { DiscordCard } from '../components/DiscordCard';
import { PublicNav } from '../components/PublicNav';
import { openChangelog } from '../components/ChangelogModal';
import { APP_VERSION } from '../data/changelog';

const ROADMAP = {
  comingSoon: [
    'Stat trackers for runs',
    'Genlockes and randomizer mode support',
  ],
};

type CreditItem = string | { label: string; url: string };

const CREDITS: { category: string; items: CreditItem[] }[] = [
  { category: 'Data Sources', items: ['PokeAPI', 'PokemonDB', 'Bulbapedia'] },
  { category: 'Damage Calculator', items: ['Smogon — damage calculation formulas and type data'] },
  { category: 'Trainer Data', items: [{ label: 'Kinglers Calc', url: 'https://www.kinglercalc.com/' }] },
  { category: 'Pokemon Heart & Soul', items: [{ label: 'Heart & Soul Documentation', url: 'https://pokemonhns-development.github.io/pokehns-expansion-documentation/index.html' }, { label: 'pokehns-expansion', url: 'https://github.com/PokemonHnS-Development/pokehns-expansion' }] },
  { category: 'Pokemon Emerald Kaizo', items: [
    { label: 'Emerald Kaizo Mastersheet', url: 'https://docs.google.com/document/d/1Kp5N3TNFA5bPteFfbTHzn11QXVg4yVqH8HsMOSkefIU/edit' },
    { label: 'AI flags documentation', url: 'https://docs.google.com/document/d/1CzTIoDbwdOX2cvQN9yldL7zLXfKQtBy_UWuxccpJnAM/edit' },
    { label: 'HowLongToBeat — box art', url: 'https://howlongtobeat.com/game/112640' },
  ] },
  { category: 'Pokemon Run & Bun', items: [
    { label: 'Run & Bun documentation', url: 'https://drive.google.com/drive/folders/1M-PdZrACBkGPpceTanCq_ltbGNT24lR8' },
    { label: 'Run & Bun AI document (Croven)', url: 'https://docs.google.com/document/d/1wLCj8IeMRzZhb9db1klvD1Y3hMKa_Pb4f2siD83GnKc/edit' },
    { label: 'Run & Bun damage calc source', url: 'https://github.com/ForwardFeed/runbuncalc' },
    { label: 'Run & Bun box art (u/PraiseDannyWoodhead)', url: 'https://www.reddit.com/user/PraiseDannyWoodhead/' },
  ] },
  { category: 'Pokemon Renegade Platinum', items: [
    { label: 'Drayano — Renegade Platinum', url: 'https://pastebin.com/u/RenegadePlatinum' },
    { label: 'Community documentation sheet', url: 'https://docs.google.com/spreadsheets/d/1G3MNevhLmW1sKYluM4WT9TM1RqrTAi1c4lIdTfeU-Jg' },
    { label: 'u/xReamed — cover art', url: 'https://www.reddit.com/r/pokemon/comments/qryo1h/fanmade_box_art_for_the_rom_hack_renegade/' },
  ] },
  { category: 'Pokemon Blaze Black 2 / Volt White 2 Redux', items: [
    { label: 'AphexCubed + Drayano — Blaze Black 2 / Volt White 2 Redux', url: 'https://drive.google.com/drive/folders/1xGtMbYtM2JIsTGg9PeRBvr5NBghBUqJ5' },
    { label: "Zero's Redux wiki", url: 'https://smilingzero.github.io/BlazeBlack2ReduxWiki/' },
    { label: 'u/Ara1705 — cover art', url: 'https://www.reddit.com/r/PokemonROMhacks/comments/1c5sj8k/blaze_black_2_volt_white_2_redux_custom_boxarts/' },
  ] },
  { category: 'Pokemon Radical Red', items: [
    { label: 'soupercell and the Radical Red team — the hack and its boss sheets', url: 'https://discord.gg/radicalred' },
    { label: 'Apecio — Radical Red docs page', url: 'https://apescasio.fr/apecio/docs/' },
    { label: 'Radical Red Pokedex (JwowSquared)', url: 'https://github.com/JwowSquared/Radical-Red-Pokedex' },
    { label: 'Hardcore boss teams', url: 'https://docs.google.com/spreadsheets/d/1jDbKFA30xo8csPHZNLtsmqs781bW_Xb9mKoPYyE6KK8' },
    { label: 'Normal boss teams', url: 'https://docs.google.com/spreadsheets/d/1ES8L4OzeJ8rCuMWFNvrDaZKArqR7Vys2ytFxjx2pbwE' },
    { label: 'Encounter locations', url: 'https://docs.google.com/spreadsheets/d/15mUFUcN8250hRL7iUOJPX0s1rMcgVuJPuHANioL4o2o' },
    { label: 'Fan-made cover art, shared on Reddit', url: 'https://preview.redd.it/i-edited-three-pokemon-game-covers-as-a-gift-for-the-v0-l93cect1bdne1.png?width=1026&format=png&auto=webp&s=21300dc84ec8195b91b5c68a900e6f9cd926986a' },
  ] },
  { category: 'Pokemon Sacred Gold / Storm Silver', items: [
    { label: 'Drayano — Sacred Gold / Storm Silver and its v1.05 documentation', url: 'https://gbatemp.net/threads/pokemon-sacred-gold-storm-silver.327567/' },
    { label: 'Dynamic Dex — species, moves and encounters', url: 'https://ddex-chi.vercel.app/' },
    { label: 'Encounter tables', url: 'https://drive.google.com/file/d/1rC5eabzUupVCeHACo8L0f9dWSO_x8Js2/view' },
    { label: 'Community trainer sheet', url: 'https://docs.google.com/spreadsheets/d/18MIFbAkrqFfUrXruB_J2IBhQ_1Aj_cGwZ1mPlzSYcxg' },
    { label: 'Special events guide', url: 'https://www.emulatorhacks.com/2021/08/sacred-gold-and-storm-silver-special-events-legendaries.html' },
    { label: 'Fan-made cover art, posted on Reddit', url: 'https://www.reddit.com/search/?q=pokemon%20sacred%20gold%20storm%20silver%20renegade%20platinum%20cover' },
  ] },
  { category: 'Sprites', items: ['The Spriters Resource', 'PokemonDB Trainer Sprites'] },
  { category: 'Fonts', items: ['Press Start 2P — Google Fonts', 'Space Grotesk — Google Fonts'] },
  { category: 'Built With', items: ['React 19', 'FastAPI', 'TanStack Query', 'TypeScript'] },
];


export const InfoPage = () => {
  usePageMeta({
    title: 'About Nuzlify - Pokemon Nuzlocke Tracker',
    description:
      'Learn about Nuzlify, the online Nuzlocke tracker for Pokemon. See the roadmap, credits, and upcoming features.',
    canonical: 'https://nuzlify.com/info',
  });
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
        padding: '40px 20px',
      }}
    >
      <PublicNav />
      <div
        style={{
          maxWidth: '800px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '1.2rem',
              color: 'var(--color-text-primary)',
              margin: 0,
            }}
          >
            Info
          </h1>
          <button
            className="btn btn-outline"
            onClick={() => navigate(-1)}
            style={{ fontSize: '0.9rem', padding: '8px 16px' }}
          >
            {'<-'} Back
          </button>
        </div>

        {/* Changelog */}
        <div className="card" style={{ padding: '24px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '0.85rem',
              color: 'var(--color-text-primary)',
              margin: '0 0 8px 0',
            }}
          >
            Changelog
          </h2>
          <p
            style={{
              margin: '0 0 16px',
              fontSize: '0.8rem',
              color: 'var(--color-text-secondary)',
            }}
          >
            v{APP_VERSION}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={openChangelog}
            style={{ fontSize: '0.85rem', padding: '8px 16px' }}
          >
            What's New
          </button>
        </div>

        {/* Roadmap */}
        <div className="card" style={{ padding: '24px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '0.85rem',
              color: 'var(--color-text-primary)',
              margin: '0 0 20px 0',
            }}
          >
            Roadmap
          </h2>

          <div style={{ marginBottom: '16px' }}>
            <h3
              style={{
                fontSize: '0.95rem',
                fontWeight: 600,
                color: 'var(--color-pokemon-primary)',
                margin: '0 0 10px 0',
              }}
            >
              Coming Soon
            </h3>
            <ul
              style={{
                margin: 0,
                paddingLeft: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              {ROADMAP.comingSoon.map((item) => (
                <li
                  key={item}
                  style={{
                    fontSize: '0.9rem',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Report a Bug */}
        <div className="card" style={{ padding: '24px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '0.85rem',
              color: 'var(--color-text-primary)',
              margin: '0 0 20px 0',
            }}
          >
            Report a Bug
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
              gap: '20px',
            }}
          >
            {/* Discord */}
            <DiscordCard variant="compact" />
          </div>
        </div>

        {/* Credits */}
        <div className="card" style={{ padding: '24px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '0.85rem',
              color: 'var(--color-text-primary)',
              margin: '0 0 20px 0',
            }}
          >
            Credits
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
              gap: '16px',
            }}
          >
            {CREDITS.map((group) => (
              <div key={group.category}>
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'var(--color-text-secondary)',
                    marginBottom: '6px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                  }}
                >
                  {group.category}
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {group.items.map((item) => {
                    const label = typeof item === 'string' ? item : item.label;
                    const url = typeof item === 'string' ? null : item.url;
                    return (
                      <li
                        key={label}
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        {url ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'var(--color-pokemon-primary)', textDecoration: 'underline' }}
                          >
                            {label}
                          </a>
                        ) : (
                          label
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Disclaimer */}
        <div className="card" style={{ padding: '24px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '0.85rem',
              color: 'var(--color-text-primary)',
              margin: '0 0 20px 0',
            }}
          >
            Disclaimer
          </h2>
          <p
            style={{
              fontSize: '0.9rem',
              color: 'var(--color-text-primary)',
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            Nuzlify is an unofficial, fan-made tool and is not affiliated with, endorsed by, or sponsored by Nintendo, Game Freak, Creatures Inc., or The Pokémon Company. Pokémon and Pokémon character names are trademarks of Nintendo. All game data is sourced from community resources and is used for informational purposes only.
          </p>
        </div>
      </div>
    </div>
  );
};
