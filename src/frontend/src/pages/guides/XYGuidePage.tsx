import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './xyData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/x-y';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function XYGuidePage() {
  usePageMeta({
    title: 'Pokemon X & Y Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon X & Y. Guaranteed encounters, gym leader teams, Elite Four strategies, Mega Evolution tips, Fairy type matchups, and key encounter advice for your Gen 6 Kalos Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/x-y',
    ogImage: 'https://nuzlify.com/images/games/x.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon X & Y Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon X & Y with guaranteed encounters, gym leader teams, Mega Evolution strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
      },
      buildGuideBreadcrumb('Pokemon X & Y Nuzlocke Guide', 'x-y'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('x');


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  const findAllTrainers = (name: string): Trainer[] => {
    if (!trainers) return [];
    return trainers.filter(t => t.trainer_name === name);
  };

  return (
    <div style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '100vh' }}>
      <PublicNav />
      <BackToGuides />

      {/* Hero */}
      <section style={{
        textAlign: 'center',
        padding: '48px 24px 32px',
        maxWidth: '800px',
        margin: '0 auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginBottom: '20px' }}>
          <img
            src="/images/games/x.webp"
            alt="Pokemon X cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/y.webp"
            alt="Pokemon Y cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
        </div>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Pokemon X & Y<br />Nuzlocke Guide
        </h1>
      </section>

      {/* Main content */}
      <main style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '0 24px 64px',
      }}>
        <article>
        {/* Table of Contents */}
        <nav
          className="card"
          style={{ marginBottom: '32px', padding: '16px 20px' }}
        >
          <div style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.65rem',
            color: 'var(--color-text-secondary)',
            marginBottom: '10px',
            textTransform: 'uppercase',
          }}>
            Contents
          </div>
          <ol style={{
            margin: 0,
            paddingLeft: '20px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '4px 16px',
          }}>
            {TABLE_OF_CONTENTS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  style={{
                    color: 'var(--color-pokemon-primary)',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    lineHeight: 1.8,
                  }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {isLoading && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-text-secondary)' }}>
            Loading trainer data...
          </div>
        )}

        <StartNuzlockeButton gameVersion="x" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          X and Y start Gen 6 in the Kalos region. They add the Fairy type, which is immune to Dragon, resists Fighting, Bug and Dark, and is weak to Poison and Steel. They also add Mega Evolution, a boost one Pokemon can use per battle.
        </Paragraph>
        <Paragraph>
          After Viola's gym, her sister Alexa gives you the Exp. Share, which splits experience across your whole party. You can turn it off for a harder run.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Froakie */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Froakie" pokeId={656} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Froakie
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Greninja (Water/Dark) is very fast. Water moves hit Grant's Amaura super effectively, and Dark types are immune to Olympia's Psychic moves.
            </p>
          </div>
          {/* Fennekin */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Fennekin" pokeId={653} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Fennekin
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Delphox (Fire/Psychic) has high Special Attack. Fire moves hit Ramos, Valerie's Mawile and Wulfric super effectively, but Grant's Rock types are a problem.
            </p>
          </div>
          {/* Chespin */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chespin" pokeId={650} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Chespin
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Chesnaught (Grass/Fighting) has high Defense. It has six weaknesses, including a 4x weakness to Flying, and Fire, Ice, Poison, Psychic and Fairy also hit it super effectively.
            </p>
          </div>
        </div>
        <Tip>
          <strong>Bonus starter:</strong> Professor Sycamore gives you Bulbasaur, Charmander or Squirtle in Lumiose City. After the Tower of Mastery he also gives you its Mega Stone, and Charmander's is a Charizardite.
        </Tip>

        <GuaranteedEncounters data={guaranteed} slug="x-y" />

        <SectionHeading id="gym-1" title="Gym 1: Viola" badge="Bug Badge" />
        <Paragraph>
          Viola has Surskit (Bug/Water) and Vivillon (Bug/Flying). Vivillon has Infestation, which traps and damages you for several turns. Electric moves hit Surskit super effectively, and Fire does only neutral damage to it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Rock moves do 4x to Vivillon and hit Surskit super effectively. Flying moves from Fletchling (Routes 2 and 3) hit Surskit super effectively, and Pikachu (Santalune Forest, Route 3) covers both.
        </Tip>
        <GuideRouteCard routeName="santalune-forest" gameName="x" generation={6} />
        {findTrainer('Leader Viola') && (
          <TrainerCard trainer={findTrainer('Leader Viola')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Grant" badge="Cliff Badge" />
        <Paragraph>
          Grant has a Level 25 Amaura (Rock/Ice) and a Level 25 Tyrunt (Rock/Dragon). Amaura takes 4x damage from Fighting and Steel. Tyrunt is weak to Fighting, Ground, Steel, Ice, Dragon and Fairy.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fighting and Steel moves hit both super effectively. Honedge is on Route 6. Water moves hit Amaura super effectively but only do neutral damage to Tyrunt.
        </Tip>
        <GuideRouteCard routeName="kalos-route-6" gameName="x" generation={6} />
        {findTrainer('Leader Grant') && (
          <TrainerCard trainer={findTrainer('Leader Grant')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Korrina" badge="Rumble Badge" />
        <Paragraph>
          Korrina's gym has Mienfoo, Machoke and her ace, Hawlucha (Fighting/Flying), with Flying Press. Afterward she battles you at the Tower of Mastery with a Mega Lucario, then gives you the Mega Ring and a Lucario.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Flying, Psychic and Fairy moves hit Mienfoo and Machoke super effectively. Hawlucha is weak to Flying, Psychic, Electric, Ice and Fairy. Wobbuffet is in Reflection Cave, and Eevee is on Route 10.
        </Tip>
        <GuideRouteCard routeName="reflection-cave" gameName="x" generation={6} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Leader Korrina').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="gym-4" title="Gym 4: Ramos" badge="Plant Badge" />
        <Paragraph>
          Ramos has Jumpluff, Weepinbell and Gogoat. Gogoat's Sap Sipper absorbs Grass moves and raises its Attack. Weepinbell (Grass/Poison) is weak to Psychic, Ice, Fire and Flying.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire and Ice moves hit all three super effectively, and Ice does 4x to Jumpluff. Flying moves hit Weepinbell and Gogoat but only do neutral damage to Jumpluff.
        </Tip>
        <GuideRouteCard routeName="kalos-route-12" gameName="x" generation={6} />
        {findTrainer('Leader Ramos') && (
          <TrainerCard trainer={findTrainer('Leader Ramos')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Clemont" badge="Voltage Badge" />
        <Paragraph>
          Clemont has Emolga (Electric/Flying), Magneton and Heliolisk. Emolga is immune to Ground moves. Magneton (Electric/Steel) takes 4x damage from Ground and 2x from Fire and Fighting. Heliolisk's Dry Skin heals it when Water moves hit it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ground moves hit Magneton and Heliolisk super effectively but can't touch Emolga, which needs Rock or Ice moves. Golett is on Route 10, and Bunnelby, from Routes 2 and 3, becomes Diggersby at Level 20.
        </Tip>
        <GuideRouteCard routeName="kalos-route-10" gameName="x" generation={6} />
        {findTrainer('Leader Clemont') && (
          <TrainerCard trainer={findTrainer('Leader Clemont')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Valerie" badge="Fairy Badge" />
        <Paragraph>
          Valerie has Mawile (Steel/Fairy), Mr. Mime (Psychic/Fairy) and her ace, Sylveon. Mawile's Steel type makes it immune to Poison. Mr. Mime has Light Screen and Reflect, and Sylveon has Charm.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Steel types resist Fairy moves, and Steel and Poison moves hit Mr. Mime and Sylveon super effectively. Fire and Ground moves hit Mawile super effectively. Dragon moves don't affect Fairy types.
        </Tip>
        <GuideRouteCard routeName="kalos-route-15" gameName="x" generation={6} />
        {findTrainer('Leader Valerie') && (
          <TrainerCard trainer={findTrainer('Leader Valerie')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Olympia" badge="Psychic Badge" />
        <Paragraph>
          Olympia has Sigilyph (Psychic/Flying, Magic Guard), Slowking (Water/Psychic) and her ace, Meowstic. Slowking has Calm Mind and Power Gem, and Meowstic has Calm Mind, Fake Out and Shadow Ball.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Dark types are immune to Psychic moves and hit back super effectively. Absol and Inkay are on Route 8, and Pancham (Route 5) evolves into Pangoro. Slowking is weak to Electric, Grass, Bug, Ghost and Dark.
        </Tip>
        <GuideRouteCard routeName="kalos-route-8" gameName="x" generation={6} />
        {findTrainer('Leader Olympia') && (
          <TrainerCard trainer={findTrainer('Leader Olympia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Wulfric" badge="Iceberg Badge" />
        <Paragraph>
          Wulfric has Abomasnow (Level 56), Cryogonal (Level 55) and Avalugg (Level 59), well above Olympia's Level 48 ace. Abomasnow's Snow Warning sets Hail. Cryogonal has high Special Defense and low Defense, and Avalugg is the reverse.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit all three super effectively and do 4x to Abomasnow. Use special attacks on Avalugg and physical attacks on Cryogonal. Steel types resist Ice moves.
        </Tip>
        <GuideRouteCard routeName="kalos-route-19" gameName="x" generation={6} />
        {findTrainer('Leader Wulfric') && (
          <TrainerCard trainer={findTrainer('Leader Wulfric')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          You can challenge the Elite Four in any order. They are Level 63 to 65, and Champion Diantha's ace, Gardevoir, is Level 68 and Mega Evolves.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Malva, <TypeBadgeInline type="Fire" />
        </h3>
        <Paragraph>
          Malva has Pyroar, Torkoal, Chandelure and Talonflame. Water and Rock moves hit all four super effectively, and Ground moves hit all but Talonflame. Chandelure (Fire/Ghost) is immune to Normal and Fighting moves. Talonflame has Brave Bird and Flare Blitz, and Torkoal has Curse and Stone Edge.
        </Paragraph>
        {findTrainer('Elite Four Malva') && (
          <TrainerCard trainer={findTrainer('Elite Four Malva')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Siebold, <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Electric moves hit all four of Siebold's Pokemon super effectively and do 4x to Gyarados. Grass moves do 4x to Barbaracle (Rock/Water) but only neutral damage to Gyarados. Gyarados has Dragon Dance, and Starmie has Dazzling Gleam and Psychic.
        </Paragraph>
        {findTrainer('Elite Four Siebold') && (
          <TrainerCard trainer={findTrainer('Elite Four Siebold')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Wikstrom, <TypeBadgeInline type="Steel" />
        </h3>
        <Paragraph>
          Wikstrom has Klefki, Scizor, Probopass and Aegislash. Fire moves hit Klefki and Aegislash super effectively, do 4x to Scizor, and do only neutral damage to Probopass. Ground moves do 4x to Probopass and hit Klefki and Aegislash super effectively. Aegislash's Stance Change switches it between a defensive Shield Forme and an offensive Blade Forme.
        </Paragraph>
        {findTrainer('Elite Four Wikstrom') && (
          <TrainerCard trainer={findTrainer('Elite Four Wikstrom')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Drasna, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves hit all four of Drasna's Pokemon super effectively and do 4x to Altaria and Noivern. Fairy moves hit Druddigon, Altaria and Noivern super effectively but only do neutral damage to Dragalge (Poison/Dragon). Noivern is fast and has Flamethrower.
        </Paragraph>
        {findTrainer('Elite Four Drasna') && (
          <TrainerCard trainer={findTrainer('Elite Four Drasna')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Diantha, <TypeBadgeInline type="Normal" /> <TypeBadgeInline type="Fairy" />
        </h3>
        <Paragraph>
          Diantha has Hawlucha, Tyrantrum, Aurorus, Gourgeist, Goodra and Gardevoir. Gardevoir Mega Evolves and has Moonblast, Psychic, Shadow Ball and Thunderbolt. Tyrantrum (Rock/Dragon) is weak to Fighting, Ground, Steel, Ice, Dragon and Fairy.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> Steel and Poison types resist Moonblast and hit Gardevoir super effectively, but its Shadow Ball and Psychic punish some of them. Plan your Gardevoir answer before you start.
        </Tip>
        {findTrainer('Champion Diantha') && (
          <TrainerCard trainer={findTrainer('Champion Diantha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="lysandre" title="Lysandre" />
        <Paragraph>
          Lysandre battles you three times. In the last one, at Team Flare's Secret HQ, his Level 53 Gyarados Mega Evolves into Mega Gyarados (Water/Dark) with Mold Breaker. He also has Mienfoo or Mienshao, Murkrow or Honchkrow, and Pyroar.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Electric moves do 4x to his regular Gyarados but only 2x to Mega Gyarados. Fairy, Fighting, Grass, Electric and Bug moves hit Mega Gyarados super effectively. Fighting and Water moves hit Pyroar, and Electric, Ice, Rock and Fairy moves hit Honchkrow.
        </Tip>
        {findTrainer('Team Flare Lysandre', 1) && (
          <TrainerCard trainer={findTrainer('Team Flare Lysandre', 1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Flare Lysandre', 2) && (
          <TrainerCard trainer={findTrainer('Team Flare Lysandre', 2)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Flare Boss Lysandre') && (
          <TrainerCard trainer={findTrainer('Team Flare Boss Lysandre')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>The Exp. Share can be turned off.</strong> It shares experience with your whole party. Turning it off makes the game harder.
          </Tip>
          <Tip>
            <strong>You can Mega Evolve one Pokemon per battle.</strong> Korrina gives you Lucario and the Mega Ring, and Sycamore gives you your Kanto starter's Mega Stone.
          </Tip>
          <Tip>
            <strong>Steel types matter against Fairy.</strong> Steel resists Fairy moves and hits Fairy types super effectively.
          </Tip>
          <Tip>
            <strong>Grind before Wulfric.</strong> Olympia's ace is Level 48 and Wulfric's is Level 59.
          </Tip>
          <Tip>
            <strong>Honedge is on Route 6.</strong> Its final evolution, Aegislash (Steel/Ghost), is immune to Normal, Fighting and Poison moves.
          </Tip>
          <Tip>
            <strong>Super Training raises stats without battles.</strong> It raises effort values with no risk to your Pokemon.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="x-y" />
      <AppFooter />
    </div>
  );
}
