import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './dpData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/diamond-pearl';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function DPGuidePage() {
  usePageMeta({
    title: 'Pokemon Diamond & Pearl Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Diamond & Pearl. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 4 Sinnoh Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/diamond-pearl',
    ogImage: 'https://nuzlify.com/images/games/diamond.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Diamond & Pearl Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Diamond & Pearl with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Diamond & Pearl Nuzlocke Guide', 'diamond-pearl'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('diamond');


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
            src="/images/games/diamond.webp"
            alt="Pokemon Diamond cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/pearl.webp"
            alt="Pokemon Pearl cover art"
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
          Pokemon Diamond & Pearl<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="diamond" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Diamond and Pearl are the first Gen 4 games, set in Sinnoh. Many older Pokemon get new evolutions, such as Electivire, Magmortar, Togekiss and Weavile.
        </Paragraph>
        <Paragraph>
          Each move is now physical or special on its own, regardless of type. Fire Punch uses Attack and Flamethrower uses Special Attack, so match each Pokemon's moves to its stronger attacking stat.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Chimchar */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chimchar" pokeId={390} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Chimchar
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Infernape (Fire/Fighting) is fast and strong in both attacking stats. Its two types hit Byron's Steel and Candice's Ice types super effectively.
            </p>
          </div>
          {/* Piplup */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Piplup" pokeId={393} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Piplup
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Empoleon (Water/Steel) resists 11 types and is immune to Poison. Steel removes the Grass weakness of a pure Water type.
            </p>
          </div>
          {/* Turtwig */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Turtwig" pokeId={387} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Turtwig
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Solid" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Torterra (Grass/Ground) is bulky and slow, with high Attack. It takes 4x damage from Ice, which matters at Candice's gym.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="diamond-pearl">
          <Tip>
            <strong>Time of day matters:</strong> "day" runs from 10 AM to 8 PM on the DS clock. Outside those hours other Pokemon join the table and the guarantee is gone.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Roark" badge="Coal Badge" />
        <Paragraph>
          Roark's Geodude and Onix are Rock/Ground and take 4x damage from Water and Grass. His ace, Cranidos, has high Attack and low Defense.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Piplup's Water moves and Turtwig's Grass moves cover the whole gym. Chimchar evolves into Monferno (Fire/Fighting) at Level 14 and gets Mach Punch. Machop is on Route 207 and Budew on Route 204.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-207" gameName="diamond" generation={4} />
        {findTrainer('Leader Roark') && (
          <TrainerCard trainer={findTrainer('Leader Roark')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Gardenia" badge="Forest Badge" />
        <Paragraph>
          Gardenia's Grass types are weak to Fire, Flying, Ice, Poison and Bug. Her ace, Roserade, has Magical Leaf, Grass Knot, Stun Spore and Poison Sting.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Starly is on Routes 201 to 204, and Zubat is on Route 203 and in Oreburgh Mine. Flying moves hit all three of her Pokemon super effectively.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-203" gameName="diamond" generation={4} />
        {findTrainer('Leader Gardenia') && (
          <TrainerCard trainer={findTrainer('Leader Gardenia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Maylene" badge="Cobble Badge" />
        <Paragraph>
          Maylene's Lucario (Steel/Fighting) has Drain Punch, Metal Claw, Bone Rush and Force Palm. Machoke has Rock Tomb, and Meditite has Confusion.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire, Fighting and Ground moves hit Lucario super effectively, Flying moves hit Meditite and Machoke, and Psychic moves hit Machoke. Abra is on Route 203.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-209" gameName="diamond" generation={4} />
        {findTrainer('Leader Maylene') && (
          <TrainerCard trainer={findTrainer('Leader Maylene')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Crasher Wake" badge="Fen Badge" />
        <Paragraph>
          Crasher Wake's Gyarados has Intimidate, Dragon Rage and Brine. Quagsire (Water/Ground) is immune to Electric moves and takes 4x damage from Grass. Floatzel has Swift Swim and Ice Fang.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Shinx (Route 202) and its evolutions handle Gyarados and Floatzel, which take 4x and 2x damage from Electric. Grass moves hit Quagsire (4x) and Floatzel super effectively, and Budew is on Route 204.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-202" gameName="diamond" generation={4} />
        {findTrainer('Leader Wake') && (
          <TrainerCard trainer={findTrainer('Leader Wake')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Fantina" badge="Relic Badge" />
        <Paragraph>
          Fantina has Drifblim, Gengar and Mismagius. Drifblim has Minimize, Gengar has Shadow Claw and Poison Jab, and Mismagius has Shadow Ball, Psybeam and Magical Leaf. Gengar and Mismagius both have Confuse Ray.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Dark types resist Ghost moves and hit back super effectively. Murkrow (Diamond) and Misdreavus (Pearl) live in Eterna Forest, and Stunky is on Route 206 in Diamond. Ghost moves also hit her team super effectively, and Normal types are immune to her Ghost moves.
        </Tip>
        <GuideRouteCard routeName="eterna-forest" gameName="diamond" generation={4} />
        {findTrainer('Leader Fantina') && (
          <TrainerCard trainer={findTrainer('Leader Fantina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Byron" badge="Mine Badge" />
        <Paragraph>
          Byron's Bastiodon (Rock/Steel) has very high Defense and takes 4x damage from Fighting and Ground. Steelix is Steel/Ground, and Bronzor (Steel/Psychic) has Levitate, which makes it immune to Ground.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit Bronzor and Steelix super effectively. Water, Fighting and Ground moves hit Steelix and Bastiodon. Bastiodon holds a Chesto Berry and uses Iron Defense and Rest. Shellos is on Route 205.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-205-south-towards-floaroma-town" gameName="diamond" generation={4} />
        {findTrainer('Leader Byron') && (
          <TrainerCard trainer={findTrainer('Leader Byron')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Candice" badge="Icicle Badge" />
        <Paragraph>
          Candice has Snover, Sneasel, Medicham and Abomasnow. Snover and Abomasnow (Grass/Ice) have Snow Warning, which sets Hail, and take 4x damage from Fire. Medicham is Fighting/Psychic and has Ice Punch.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit Snover, Sneasel and Abomasnow super effectively. Riley gives you a Riolu Egg on Iron Island, and Lucario resists Ice moves. Hail damages everything that isn't Ice type each turn.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-216" gameName="diamond" generation={4} />
        {findTrainer('Leader Candice') && (
          <TrainerCard trainer={findTrainer('Leader Candice')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Volkner" badge="Beacon Badge" />
        <Paragraph>
          Volkner's team isn't all Electric. Octillery (Water) has Octazooka, Charge Beam, Bullet Seed and Aurora Beam. Ambipom (Normal) has Baton Pass, Nasty Plot and Agility. His ace, Luxray, has Thunder Fang and Crunch.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ground types are immune to Raichu's and Luxray's Electric moves. Fighting moves hit Ambipom super effectively, and Grass or Electric moves hit Octillery. Ambipom can Baton Pass Nasty Plot boosts to the next Pokemon.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-222" gameName="diamond" generation={4} />
        {findTrainer('Leader Volkner') && (
          <TrainerCard trainer={findTrainer('Leader Volkner')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          Volkner's Luxray is Level 49, Aaron's team starts at 53, and Cynthia's Garchomp is Level 66.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Aaron, <TypeBadgeInline type="Bug" />
        </h3>
        <Paragraph>
          Aaron's Drapion is Poison/Dark, not Bug, and is weak only to Ground. Heracross has Megahorn, Close Combat and Stone Edge. Vespiquen has Heal Order. Fire and Flying moves hit his four Bug types super effectively.
        </Paragraph>
        {findTrainer('Elite Four Aaron') && (
          <TrainerCard trainer={findTrainer('Elite Four Aaron')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bertha, <TypeBadgeInline type="Ground" />
        </h3>
        <Paragraph>
          Bertha's Sudowoodo is pure Rock. Quagsire and Whiscash (Water/Ground) are immune to Electric moves and take 4x damage from Grass. Grass moves hit all five super effectively, and Water moves hit Sudowoodo, Golem and Hippowdon. Hippowdon, her ace, has Sand Stream.
        </Paragraph>
        {findTrainer('Elite Four Bertha') && (
          <TrainerCard trainer={findTrainer('Elite Four Bertha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Flint, <TypeBadgeInline type="Fire" />
        </h3>
        <Paragraph>
          Only Rapidash and Infernape are Fire types. Steelix is Steel/Ground, Drifblim is Ghost/Flying, and Lopunny is Normal. Rapidash, Steelix and Lopunny use Sunny Day. Drifblim has Double Team and Baton Pass. Water and Ground moves hit Rapidash, Steelix and Infernape super effectively.
        </Paragraph>
        {findTrainer('Elite Four Flint') && (
          <TrainerCard trainer={findTrainer('Elite Four Flint')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lucian, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Lucian's Psychic types are weak to Bug, Ghost and Dark. Bronzong (Steel/Psychic) has Levitate, leaving Fire as its only weakness. Mr. Mime has Reflect and Light Screen. Medicham carries the three elemental punches, and Girafarig is immune to Ghost moves.
        </Paragraph>
        {findTrainer('Elite Four Lucian') && (
          <TrainerCard trainer={findTrainer('Elite Four Lucian')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Cynthia
        </h3>
        <Paragraph>
          Cynthia's ace, Garchomp (Dragon/Ground, Level 66), has Dragon Rush, Earthquake, Brick Break and Giga Impact and takes 4x damage from Ice. Spiritomb (Ghost/Dark) has no weaknesses in Gen 4. Milotic has Marvel Scale, Ice Beam and Mirror Coat. Lucario has Aura Sphere, which never misses. Gastrodon is Water/Ground.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> An Ice move is the cleanest answer to Garchomp. Spiritomb can only be beaten with neutral hits. Bring Grass for Gastrodon, which takes 4x damage from it, and Electric or Grass for Milotic.
        </Tip>
        {findTrainer('Champion Cynthia') && (
          <TrainerCard trainer={findTrainer('Champion Cynthia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival Barry takes the starter that is strong against yours. In his last battle, just before the Elite Four, his team is Level 48 to 53.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Staraptor has Intimidate and Close Combat. Heracross has Close Combat, Night Slash and Rock Slide. Snorlax has Rest, Crunch, Earthquake and Body Slam. Bring a counter for his starter.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Barry 5').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Chimchar is hard to replace.</strong> Ponyta is on Route 206 and later routes. Byron's and Candice's gyms both favor Fire.
          </Tip>
          <Tip>
            <strong>Get an Ice move for Cynthia's Garchomp.</strong> Snover and Sneasel are on Routes 216 and 217. Sneasel evolves into Weavile when it levels up at night holding a Razor Claw.
          </Tip>
          <Tip>
            <strong>Spiritomb and Drapion have few weaknesses.</strong> Spiritomb has none in Gen 4, and Drapion is weak only to Ground. Plan strong neutral attacks for both.
          </Tip>
          <Tip>
            <strong>Check move categories.</strong> A Pokemon's stronger attacking stat should match its moves' categories. Waterfall is physical and Surf is special.
          </Tip>
          <Tip>
            <strong>Shinx comes early.</strong> It is on Route 202. Luxray has Intimidate and learns Thunder Fang and Crunch.
          </Tip>
          <Tip>
            <strong>Riley gives you a Riolu Egg.</strong> He hands it over on Iron Island, before Candice's gym.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="diamond-pearl" />
      <AppFooter />
    </div>
  );
}
