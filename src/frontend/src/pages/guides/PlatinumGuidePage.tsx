import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './platinumData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/platinum';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function PlatinumGuidePage() {
  usePageMeta({
    title: 'Pokemon Platinum Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Platinum. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 4 Sinnoh Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/platinum',
    ogImage: 'https://nuzlify.com/images/games/platinum.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Platinum Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Platinum with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Platinum Nuzlocke Guide', 'platinum'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('platinum');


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
            src="/images/games/platinum.webp"
            alt="Pokemon Platinum cover art"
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
          Pokemon Platinum<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="platinum" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Platinum is the third version of Diamond and Pearl. It changes the gym order, gives Gym Leaders and the Elite Four new teams, adds the Distortion World and Giratina, and expands the regional Pokedex.
        </Paragraph>
        <Paragraph>
          Each move is now physical or special on its own, regardless of type. Infernape can use Close Combat off its Attack and Flamethrower off its Special Attack, so match each Pokemon's moves to its stronger attacking stat.
        </Paragraph>
        <Paragraph>
          Fantina is now the third gym and Maylene the fourth. The bigger regional Pokedex adds Houndour, Magmar and Eevee, which gives you more Fire options than Diamond and Pearl.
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
              Infernape (Fire/Fighting) is fast and strong in both attacking stats, so it can use Close Combat and Flamethrower.
            </p>
          </div>
          {/* Turtwig */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Turtwig" pokeId={387} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Turtwig
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Torterra (Grass/Ground) is bulky and has high Attack. It is immune to Electric moves but takes 4x damage from Ice.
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
              Empoleon (Water/Steel) resists 11 types, is immune to Poison, and is weak only to Ground, Electric and Fighting.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="platinum">
          <Tip>
            <strong>Time of day matters:</strong> "day" runs from 10 AM to 8 PM on the DS clock. Outside those hours other Pokemon join the table and the guarantee is gone.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Roark" badge="Coal Badge" />
        <Paragraph>
          Water, Grass and Fighting moves hit all three of Roark's Rock types super effectively, and Geodude and Onix take 4x from Water and Grass. Cranidos has high Attack and low Defense.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Piplup and Turtwig cover the whole gym. With Chimchar, catch Machop (Route 207), Budew (Route 204) or Psyduck (Oreburgh Gate).
        </Tip>
        <GuideRouteCard routeName="oreburgh-gate-1f" gameName="platinum" generation={4} />
        {findTrainer('Leader Roark') && (
          <TrainerCard trainer={findTrainer('Leader Roark')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Gardenia" badge="Forest Badge" />
        <Paragraph>
          Gardenia's ace, Roserade, has Magical Leaf, Grass Knot, Stun Spore and Poison Sting. Grass Knot hits heavier Pokemon harder. Her other Pokemon are Turtwig and Cherrim.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire and Flying moves hit all three super effectively. Starly is on Routes 201 to 204, and Zubat is in Oreburgh Gate and on Route 203.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-203" gameName="platinum" generation={4} />
        {findTrainer('Leader Gardenia') && (
          <TrainerCard trainer={findTrainer('Leader Gardenia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Fantina" badge="Relic Badge" />
        <Paragraph>
          Fantina has Duskull, Haunter and Mismagius. Duskull has Will-O-Wisp, Haunter has Hypnosis and Sucker Punch, and Mismagius has Shadow Ball, Psybeam and Confuse Ray.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ghost moves hit all three super effectively, and Normal types are immune to Ghost moves. Murkrow and Stunky can't be caught in Platinum, so you won't have a Dark type yet.
        </Tip>
        <GuideRouteCard routeName="lost-tower-1f" gameName="platinum" generation={4} />
        {findTrainer('Leader Fantina') && (
          <TrainerCard trainer={findTrainer('Leader Fantina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Maylene" badge="Cobble Badge" />
        <Paragraph>
          Maylene's Lucario (Steel/Fighting) is weak to Fire, Fighting and Ground. It has Drain Punch, Metal Claw, Bone Rush and Force Palm. Meditite has Fake Out and Confusion.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Flying moves hit Meditite and Machoke super effectively. Ground and Fire moves are best against Lucario. Ponyta is on Route 207.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-207" gameName="platinum" generation={4} />
        {findTrainer('Leader Maylene') && (
          <TrainerCard trainer={findTrainer('Leader Maylene')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Wake" badge="Fen Badge" />
        <Paragraph>
          Crasher Wake's Floatzel is fast and has Aqua Jet, which moves first. Gyarados has Intimidate, and Quagsire (Water/Ground) is immune to Electric moves and takes 4x damage from Grass.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Grass moves hit Quagsire (4x) and Floatzel super effectively, and Electric moves hit Gyarados (4x) and Floatzel. Shinx is on Routes 203 and 204, and Budew on Route 204.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-204-south-towards-jubilife-city" gameName="platinum" generation={4} />
        {findTrainer('Leader Wake') && (
          <TrainerCard trainer={findTrainer('Leader Wake')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Byron" badge="Mine Badge" />
        <Paragraph>
          Byron's Bastiodon (Rock/Steel) has very high Defense and takes 4x damage from Ground and Fighting. Steelix has Earthquake and Ice Fang. Magneton has Thunderbolt and Flash Cannon.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ground moves hit all three super effectively, doing 4x to Bastiodon and Magneton. Fire moves hit Steelix and Magneton. Houndour is on Route 214.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-214" gameName="platinum" generation={4} />
        {findTrainer('Leader Byron') && (
          <TrainerCard trainer={findTrainer('Leader Byron')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Candice" badge="Icicle Badge" />
        <Paragraph>
          Candice has Sneasel, Piloswine, Abomasnow and Froslass. Abomasnow's Snow Warning sets Hail, which damages non-Ice types each turn and raises Froslass's evasion through Snow Cloak. Froslass is Ice/Ghost, so Normal and Fighting moves don't affect it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit Sneasel, Abomasnow and Froslass super effectively, and Abomasnow takes 4x. Water, Grass, Fighting and Steel moves hit Piloswine. Rock and Steel moves also hit Froslass.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-216" gameName="platinum" generation={4} />
        {findTrainer('Leader Candice') && (
          <TrainerCard trainer={findTrainer('Leader Candice')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Volkner" badge="Beacon Badge" />
        <Paragraph>
          Volkner has Jolteon, Raichu, Luxray and Electivire. Electivire's Motor Drive and Jolteon's Volt Absorb absorb Electric moves. Luxray has Fire Fang and Ice Fang, and Electivire has Fire Punch.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ground types are immune to all four's Electric moves and hit them super effectively. Avoid using Electric moves here.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-222" gameName="platinum" generation={4} />
        {findTrainer('Leader Volkner') && (
          <TrainerCard trainer={findTrainer('Leader Volkner')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          Volkner's Electivire is Level 50, the Elite Four starts at 49, and Cynthia's Garchomp is Level 62.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Aaron, <TypeBadgeInline type="Bug" />
        </h3>
        <Paragraph>
          Aaron's Yanmega has Speed Boost and Air Slash. Scizor (Bug/Steel) takes 4x damage from Fire. Drapion is Poison/Dark, not Bug, and is weak only to Ground. Heracross has Megahorn, Close Combat and Stone Edge.
        </Paragraph>
        {findTrainer('Elite Four Aaron') && (
          <TrainerCard trainer={findTrainer('Elite Four Aaron')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bertha, <TypeBadgeInline type="Ground" />
        </h3>
        <Paragraph>
          Bertha's ace, Rhyperior, has Lightningrod, Rock Wrecker and Megahorn. Hippowdon has Sand Stream. Gliscor (Ground/Flying) takes 4x damage from Ice and carries three elemental Fangs.
        </Paragraph>
        <Tip>
          <strong>Key counters:</strong> Water moves hit Golem, Hippowdon and Rhyperior super effectively, and Grass does 4x to Whiscash and Golem. Ice moves hit Gliscor (4x), Hippowdon and Golem.
        </Tip>
        {findTrainer('Elite Four Bertha') && (
          <TrainerCard trainer={findTrainer('Elite Four Bertha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Flint, <TypeBadgeInline type="Fire" />
        </h3>
        <Paragraph>
          Flint's team is all Fire: Houndoom (Fire/Dark), Flareon, Rapidash, Infernape and Magmortar. Infernape has Flare Blitz, Mach Punch, ThunderPunch and Earthquake. Magmortar has Thunderbolt and SolarBeam.
        </Paragraph>
        <Tip>
          <strong>Key counters:</strong> Water and Ground moves hit all five super effectively. Water types need to watch for Magmortar's Thunderbolt and SolarBeam, and Rapidash's SolarBeam.
        </Tip>
        {findTrainer('Elite Four Flint') && (
          <TrainerCard trainer={findTrainer('Elite Four Flint')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lucian, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Lucian's ace, Gallade (Psychic/Fighting), has Drain Punch, Psycho Cut, Leaf Blade and Stone Edge. Bronzong (Steel/Psychic) has Levitate, leaving Fire as its only weakness. Mr. Mime has Reflect and Light Screen.
        </Paragraph>
        <Tip>
          <strong>Key counters:</strong> Dark types are immune to Psychic moves, but Gallade's Drain Punch and Alakazam's Focus Blast hit them super effectively. Bug moves hit Mr. Mime, Espeon and Alakazam super effectively.
        </Tip>
        {findTrainer('Elite Four Lucian') && (
          <TrainerCard trainer={findTrainer('Elite Four Lucian')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Cynthia
        </h3>
        <Paragraph>
          Cynthia has Spiritomb, Roserade, Togekiss, Lucario, Milotic and Garchomp. Garchomp (Level 62) has Dragon Rush, Earthquake, Flamethrower and Giga Impact and takes 4x damage from Ice. Spiritomb (Ghost/Dark) has no weaknesses in Gen 4. Roserade has Toxic, and Lucario has Aura Sphere and ExtremeSpeed.
        </Paragraph>
        <Tip>
          <strong>Key strategy:</strong> An Ice move is the cleanest answer to Garchomp, and Weavile's Ice Shard moves first. Use strong neutral moves on Spiritomb. Togekiss has Air Slash and Aura Sphere.
        </Tip>
        {findTrainer('Champion Cynthia') && (
          <TrainerCard trainer={findTrainer('Champion Cynthia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival Barry takes the starter that is strong against yours. His last battle before the Elite Four is at the Pokemon League, with a team of Level 47 to 51.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> His starter is the main threat. Staraptor has Intimidate and Close Combat, so Rock and Steel types don't wall it. Heracross has Close Combat and Rock Slide, and Snorlax has Body Slam, Crunch, Earthquake and Rest.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 6').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Check move categories.</strong> A Pokemon's stronger attacking stat should match its moves' categories. Waterfall is physical and Shadow Ball is special.
          </Tip>
          <Tip>
            <strong>Plan an Ice move for Cynthia's Garchomp.</strong> Sneasel and Snover are on Routes 216 and 217. Sneasel evolves into Weavile when it levels up at night holding a Razor Claw.
          </Tip>
          <Tip>
            <strong>Spiritomb has no weaknesses.</strong> It is Ghost/Dark, and Fairy doesn't exist in Gen 4. Use your strongest neutral attacks.
          </Tip>
          <Tip>
            <strong>Gible is in Wayward Cave.</strong> The cave is under the Cycling Road, and Gible lives in the part you reach by bike.
          </Tip>
          <Tip>
            <strong>Fire types beyond Chimchar.</strong> Ponyta is on Routes 206, 207 and 210, and Houndour is on Route 214.
          </Tip>
          <Tip>
            <strong>Riley gives you a Riolu Egg.</strong> He hands it over on Iron Island. Riolu evolves into Lucario with high friendship during the day.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="platinum" />
      <AppFooter />
    </div>
  );
}
