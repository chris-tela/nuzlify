import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './gsData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/gold-silver';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function GSGuidePage() {
  usePageMeta({
    title: 'Pokemon Gold & Silver Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Gold & Silver. Guaranteed encounters, all 16 gym leaders, Elite Four strategies, Champion Lance, Pkmn Trainer Red, and key encounter advice for your Gen 2 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/gold-silver',
    ogImage: 'https://nuzlify.com/images/games/gold.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Gold & Silver Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Gold & Silver with guaranteed encounters, all 16 gym leaders, Elite Four, Champion Lance, and Pkmn Trainer Red strategies.',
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
      buildGuideBreadcrumb('Pokemon Gold & Silver Nuzlocke Guide', 'gold-silver'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('gold');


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
            src="/images/games/gold.webp"
            alt="Pokemon Gold cover art"
            style={{
              width: '140px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/silver.webp"
            alt="Pokemon Silver cover art"
            style={{
              width: '140px',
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
          Pokemon Gold & Silver<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="gold" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Gold and Silver add held items, a day and night cycle, the Steel and Dark types, and separate Special Attack and Special Defense stats. After the eight Johto gyms and the Elite Four, you travel to Kanto for eight more.
        </Paragraph>
        <Paragraph>
          The Kanto Gym Leaders are Level 33 to 58, and the final battle, Red on Mt. Silver, is Level 73 to 81. Expect to grind before both.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {[
            { name: 'Cyndaquil', id: 155, types: ['Fire'], verdict: 'Recommended' as const, desc: 'Typhlosion is fast and has high Special Attack. Fire moves hit Bugsy, Jasmine and Pryce super effectively.' },
            { name: 'Totodile', id: 158, types: ['Water'], verdict: 'Solid' as const, desc: 'Feraligatr is bulky and has high Attack. Water moves hit the Steelix and Piloswine of the sixth and seventh Gym Leaders super effectively.' },
            { name: 'Chikorita', id: 152, types: ['Grass'], verdict: 'Challenging' as const, desc: 'Meganium is bulky but weak to the Flying and Bug types of the first two Gym Leaders, and many later opponents resist Grass.' },
          ].map((starter) => (
            <div
              key={starter.name}
              className="card"
              style={{ padding: '14px', textAlign: 'center' }}
            >
              <SpriteImg name={starter.name} pokeId={starter.id} size={64} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
                {starter.name}
              </div>
              <StarterTypes types={starter.types} />
              <StarterVerdict verdict={starter.verdict} />
              <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
                {starter.desc}
              </p>
            </div>
          ))}
        </div>
        <Tip>
          <strong>Rival's starter:</strong> Your rival steals the starter that is strong against yours from Professor Elm's lab. If you pick Cyndaquil, he has Totodile.
        </Tip>

        <GuaranteedEncounters data={guaranteed} slug="gold-silver" />

        <SectionHeading id="gym-1" title="Gym 1: Falkner" badge="Zephyr Badge" />
        <Paragraph>
          Falkner's Pidgey and Pidgeotto have Mud-Slap, which lowers your accuracy, and Pidgeotto has Gust. Rock and Electric moves hit both super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude (Dark Cave, off Route 31) resists Flying moves and learns Rock Throw at Level 11. Mareep (Route 32) learns ThunderShock at Level 9.
        </Tip>
        <GuideRouteCard routeName="dark-cave-violet-city-entrance" gameName="gold" generation={2} />
        {findTrainer('Leader Falkner') && (
          <TrainerCard trainer={findTrainer('Leader Falkner')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Bugsy" badge="Hive Badge" />
        <Paragraph>
          Bugsy's Scyther is the threat. Fury Cutter starts at 10 power and doubles with each hit, up to 160.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire, Flying and Rock moves hit Scyther super effectively. Cyndaquil's Ember works, and Geodude's Rock Throw does 4x damage. Fury Cutter's power resets when it misses.
        </Tip>
        <GuideRouteCard routeName="ilex-forest" gameName="gold" generation={2} />
        {findTrainer('Leader Bugsy') && (
          <TrainerCard trainer={findTrainer('Leader Bugsy')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Whitney" badge="Plain Badge" />
        <Paragraph>
          Whitney's Miltank uses Rollout, a Rock move that doubles in power on each of its five turns (30, 60, 120, 240, 480). Attract stops male Pokemon from attacking half the time, Milk Drink heals it, and Stomp can make you flinch. Clefairy has Metronome and Encore.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Female Pokemon are immune to Attract. The Machop you get in Goldenrod (for a Drowzee) is a Fighting type, which resists Rollout and hits Miltank super effectively. Geodude also resists Rollout and has high Defense. Gastly (Sprout Tower) is immune to Stomp but not to Rollout.
        </Tip>
        <GuideRouteCard routeName="johto-route-34" gameName="gold" generation={2} />
        {findTrainer('Leader Whitney') && (
          <TrainerCard trainer={findTrainer('Leader Whitney')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Morty" badge="Fog Badge" />
        <Paragraph>
          Morty's Gengar has Shadow Ball, Mean Look, Hypnosis and Dream Eater. Mean Look stops you from switching out. Normal types are immune to his Ghost moves, including Shadow Ball, Lick and Night Shade.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> A Normal type with Bite, a Dark move, is immune to his attacks and hits his Ghost types super effectively.
        </Tip>
        <GuideRouteCard routeName="burned-tower-1f" gameName="gold" generation={2} />
        {findTrainer('Leader Morty') && (
          <TrainerCard trainer={findTrainer('Leader Morty')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Chuck" badge="Storm Badge" />
        <Paragraph>
          Chuck's Poliwrath has Hypnosis, Surf and DynamicPunch, which always confuses. It also has Mind Reader, which makes its next move sure to hit. Primeape has Karate Chop, Fury Swipes and Rage.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Psychic and Flying moves hit both super effectively, and neither has a Rock or Electric move. Bill gives you an Eevee in Goldenrod after you meet him in Ecruteak, and it can evolve into Espeon.
        </Tip>
        <GuideRouteCard routeName="cianwood-city" gameName="gold" generation={2} />
        {findTrainer('Leader Chuck') && (
          <TrainerCard trainer={findTrainer('Leader Chuck')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Jasmine" badge="Mineral Badge" />
        <Paragraph>
          Jasmine's Steelix (Steel/Ground) has high Defense and is weak to Water, Fire, Fighting and Ground. It has Iron Tail, and Sunny Day to weaken Water moves. Her two Magnemite have Thunderbolt and Thunder Wave and take 4x damage from Ground moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit all three super effectively, and Sunny Day powers them up. Ground types such as Quagsire or Graveler also work. Steelix is immune to Electric moves, and all three resist Grass.
        </Tip>
        <GuideRouteCard routeName="olivine-city" gameName="gold" generation={2} />
        {findTrainer('Leader Jasmine') && (
          <TrainerCard trainer={findTrainer('Leader Jasmine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Pryce" badge="Glacier Badge" />
        <Paragraph>
          Seel and Dewgong both have Rest. Piloswine (Ice/Ground) has Blizzard and Mist.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Electric moves hit Seel and Dewgong super effectively but don't affect Piloswine. Water, Grass, Fighting, Fire and Steel moves hit Piloswine super effectively. Water types such as Feraligatr resist Ice moves.
        </Tip>
        <GuideRouteCard routeName="johto-route-44" gameName="gold" generation={2} />
        {findTrainer('Leader Pryce') && (
          <TrainerCard trainer={findTrainer('Leader Pryce')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Clair" badge="Rising Badge" />
        <Paragraph>
          Clair's three Dragonair all have Thunder Wave and DragonBreath, plus Surf, Thunderbolt or Ice Beam. Kingdra (Water/Dragon) is weak only to Dragon and has Hyper Beam and SmokeScreen.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ice moves hit the Dragonair super effectively but only do neutral damage to Kingdra. Use your strongest neutral attacks on Kingdra, and bring Paralyze Heals for Thunder Wave.
        </Tip>
        <GuideRouteCard routeName="dragons-den" gameName="gold" generation={2} />
        {findTrainer('Leader Clair') && (
          <TrainerCard trainer={findTrainer('Leader Clair')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="kanto-gyms" title="Kanto Gym Leaders" />
        <Paragraph>
          After the Elite Four you can travel to Kanto and fight its eight Gym Leaders, Level 33 to 58. Janine has replaced Koga, who is now in the Elite Four.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lt. Surge, <TypeBadgeInline type="Electric" />
        </h3>
        <Paragraph>
          Ground types are immune to all of Lt. Surge's Electric moves. Both Electrode have Explosion, and Magneton combines Lock-On with Zap Cannon.
        </Paragraph>
        {findTrainer('Leader Lt. Surge') && (
          <TrainerCard trainer={findTrainer('Leader Lt. Surge')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Sabrina, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Sabrina has Espeon, Mr. Mime and Alakazam. Dark types are immune to their Psychic, and Bug and Dark moves hit them super effectively. Mr. Mime can Baton Pass its Barrier boosts.
        </Paragraph>
        {findTrainer('Leader Sabrina') && (
          <TrainerCard trainer={findTrainer('Leader Sabrina')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Erika, <TypeBadgeInline type="Grass" />
        </h3>
        <Paragraph>
          Fire, Ice and Flying moves hit all four of Erika's Grass types super effectively. Bellossom and Victreebel use Sunny Day with Synthesis, and Bellossom has SolarBeam.
        </Paragraph>
        {findTrainer('Leader Erika') && (
          <TrainerCard trainer={findTrainer('Leader Erika')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Janine, <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Psychic moves hit all five of Janine's Poison types super effectively. Ground moves hit both Weezing, which have Explosion, but not Crobat. Crobat and Venomoth have Confuse Ray or Supersonic.
        </Paragraph>
        {findTrainer('Leader Janine') && (
          <TrainerCard trainer={findTrainer('Leader Janine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Misty, <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Misty's Starmie is fast and has Ice Beam and Recover, and Lapras has Perish Song. Grass moves hit all four. Electric moves hit three of them but don't affect Quagsire, which takes 4x damage from Grass.
        </Paragraph>
        {findTrainer('Leader Misty') && (
          <TrainerCard trainer={findTrainer('Leader Misty')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Brock, <TypeBadgeInline type="Rock" />
        </h3>
        <Paragraph>
          Grass moves do 4x damage to all five of Brock's Rock types, and Fighting and Ground moves hit all five super effectively. Omastar and Kabutops are part Water, so Water moves only do neutral damage to them.
        </Paragraph>
        {findTrainer('Leader Brock') && (
          <TrainerCard trainer={findTrainer('Leader Brock')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Blaine, <TypeBadgeInline type="Fire" />
        </h3>
        <Paragraph>
          Water and Ground moves hit Blaine's three Fire types super effectively and do 4x to Magcargo. Rapidash (Level 50) has Fire Blast, and Magmar has Sunny Day.
        </Paragraph>
        {findTrainer('Leader Blaine') && (
          <TrainerCard trainer={findTrainer('Leader Blaine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Blue, <TypeBadgeInline type="Normal" />
        </h3>
        <Paragraph>
          Blue has Pidgeot, Alakazam, Rhydon, Gyarados, Exeggutor and Arcanine at Level 54 to 58, so no single type covers his team. Electric moves do 4x to Gyarados, and Water and Grass moves do 4x to Rhydon.
        </Paragraph>
        {findTrainer('Leader Blue') && (
          <TrainerCard trainer={findTrainer('Leader Blue')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four" />
        <Paragraph>
          Clair's Kingdra is Level 40, and the Elite Four and Lance are Level 40 to 50.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Will, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Dark types are immune to Will's Psychic moves. Both Xatu have Confuse Ray, and Jynx has Lovely Kiss. Dark moves hit all five super effectively.
        </Paragraph>
        {findTrainer('Elite Four Will') && (
          <TrainerCard trainer={findTrainer('Elite Four Will')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Koga, <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Psychic moves hit four of Koga's five Pokemon super effectively. Forretress (Bug/Steel) has Explosion and takes 4x damage from Fire. Muk has Minimize and Acid Armor, and Crobat, Muk and Venomoth have Toxic.
        </Paragraph>
        {findTrainer('Elite Four Koga') && (
          <TrainerCard trainer={findTrainer('Elite Four Koga')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bruno, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Psychic and Flying moves hit Bruno's four Fighting types super effectively, and Water and Grass moves do 4x to Onix. Machamp has Cross Chop and Rock Slide, and Hitmonchan has Ice Punch, Fire Punch and ThunderPunch.
        </Paragraph>
        {findTrainer('Elite Four Bruno') && (
          <TrainerCard trainer={findTrainer('Elite Four Bruno')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Karen, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting moves hit Umbreon and Houndoom super effectively. Gengar is weak to Psychic, Ground, Ghost and Dark and has Destiny Bond. Her ace, Houndoom, has Flamethrower and Crunch.
        </Paragraph>
        {findTrainer('Elite Four Karen') && (
          <TrainerCard trainer={findTrainer('Elite Four Karen')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="champion" title="Champion Lance" />
        <Paragraph>
          Lance has three Dragonite, Gyarados, Charizard and Aerodactyl. Ice moves do 4x to the Dragonite and hit Aerodactyl super effectively. All six have Hyper Beam, and his Level 50 Dragonite has Outrage and Fire Blast.
        </Paragraph>
        <Tip>
          <strong>Key threat:</strong> Lapras covers most of the team: Ice moves for the Dragonite, Water moves for Charizard and Aerodactyl, and Electric moves for Gyarados.
        </Tip>
        <Paragraph>
          Gyarados uses Rain Dance to power up its Surf. Rock moves do 4x to Charizard. Aerodactyl is fast and has Rock Slide.
        </Paragraph>
        {findTrainer('Champion Lance') && (
          <TrainerCard trainer={findTrainer('Champion Lance')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival (Victory Road)" />
        <Paragraph>
          In Victory Road your rival has Sneasel, Golbat, Magneton, Haunter and Kadabra at Level 34 to 36, and his fully evolved starter at Level 38.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark moves hit Kadabra and Haunter super effectively. Bring a counter for his starter: Grass or Electric for Feraligatr, Water for Typhlosion, Fire for Meganium. Ground moves do 4x to Magneton.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 5').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="red" title="Pkmn Trainer Red" />
        <Paragraph>
          Red waits at the top of Mt. Silver with Pikachu (Level 81), Espeon (73), Snorlax (75), and Venusaur, Charizard and Blastoise (77).
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> Snorlax has Amnesia, Rest, Snore and Body Slam, and Fighting moves hit it super effectively. Pikachu has Thunderbolt and Thunder but is frail. Dark types are immune to Espeon's Psychic. For the starters, bring Electric or Grass for Blastoise, Water, Electric or Rock for Charizard, and Fire, Ice, Flying or Psychic for Venusaur.
        </Tip>
        <Paragraph>
          The Mt. Silver grind is the biggest challenge. Kanto wild Pokemon top out around level 30, but Mt. Silver has level 40-50 wild Pokemon. The VS Seeker equivalent (phone rematches) and the Elite Four can be refought for experience. This is a marathon, budget time for grinding.
        </Paragraph>
        {findTrainer('Pokémon Trainer Red') && (
          <TrainerCard trainer={findTrainer('Pokémon Trainer Red')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Prepare for Whitney's Miltank.</strong> Bring a female Pokemon so Attract fails, and a Fighting, Rock, Ground or Steel type to resist Rollout. Switching out resets Rollout's power.
          </Tip>
          <Tip>
            <strong>Use the Repel trick.</strong> With Repel active, wild Pokemon lower in level than the first Pokemon in your party don't appear, so you can skip low-level encounters.
          </Tip>
          <Tip>
            <strong>The red Gyarados is a set encounter.</strong> It is Level 30 at the Lake of Rage. Decide before the run whether it counts as that area's encounter.
          </Tip>
          <Tip>
            <strong>Bill's Eevee gives you options.</strong> Bill gives it to you in Goldenrod after you meet him in Ecruteak. Espeon covers Chuck, and Umbreon is immune to Psychic moves.
          </Tip>
          <Tip>
            <strong>Grind before Red.</strong> His team is Level 73 to 81. Rematching trainers by phone and fighting the Elite Four again both give experience.
          </Tip>
          <Tip>
            <strong>Dark and Steel are new types.</strong> Dark is immune to Psychic and hits it super effectively. Steel resists 11 types and is immune to Poison. Skarmory is Silver only, on Route 45.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="gold-silver" />
      <AppFooter />
    </div>
  );
}
