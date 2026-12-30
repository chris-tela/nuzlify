import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './crystalData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/crystal';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';
const coverArt = '/images/games/crystal.webp';

export function CrystalGuidePage() {
  usePageMeta({
    title: 'Pokemon Crystal Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Crystal. Guaranteed encounters, gym leader teams, Elite Four strategies, Eusine battle, Suicune encounter, and key encounter advice for your Gen 2 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/crystal',
    ogImage: 'https://nuzlify.com/images/games/crystal.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Crystal Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Crystal with guaranteed encounters, gym leader teams, strategies, Eusine battle, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Crystal Nuzlocke Guide', 'crystal'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('crystal');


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
        <img
          src={coverArt}
          alt="Pokemon Crystal cover art"
          style={{
            width: '160px',
            height: 'auto',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
            marginBottom: '20px',
          }}
        />
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Pokemon Crystal<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="crystal" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Crystal has the same Gym Leader teams as Gold and Silver. It adds the Odd Egg, a battle against Eusine in Cianwood City, a fixed Suicune encounter at Tin Tower, and a move tutor after the Hall of Fame.
        </Paragraph>
        <Paragraph>
          Gen 2 adds held items, a day and night cycle, the Steel and Dark types, and separate Special Attack and Special Defense stats. Move category still depends on type: Fire, Water, Grass, Electric, Ice, Psychic, Dragon and Dark moves are special. After Johto and the Elite Four come eight Kanto gyms and Red on Mt. Silver.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Pokemon" />
        <Paragraph>
          Your rival steals the starter that is strong against yours.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: '16px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Cyndaquil" pokeId={155} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Cyndaquil
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Typhlosion is fast and has high Special Attack, which suits Fire moves. Fire moves hit Bugsy, Jasmine and Pryce super effectively.
            </p>
          </div>

          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Totodile" pokeId={158} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Totodile
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Feraligatr is bulky, but its high Attack doesn't help its Water moves, which are special in Gen 2. Water moves hit Jasmine's Steelix and Pryce's Piloswine super effectively.
            </p>
          </div>

          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chikorita" pokeId={152} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Chikorita
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Meganium is bulky, but Falkner, Bugsy, Morty and Jasmine all resist Grass, and Falkner's and Bugsy's types hit it super effectively.
            </p>
          </div>
        </div>
        <Tip>
          <strong>Move tutor:</strong> After you enter the Hall of Fame, Bill's father outside the Goldenrod Game Corner teaches Flamethrower, Thunderbolt and Ice Beam for 4,000 coins each, on Wednesdays and Saturdays. Ice Punch, ThunderPunch and Fire Punch are TMs sold in the Goldenrod Department Store. All six moves are special in Gen 2.
        </Tip>

        <GuaranteedEncounters data={guaranteed} slug="crystal" />

        <SectionHeading id="gym-1" title="Gym 1: Falkner" badge="Zephyr Badge" />
        <Paragraph>
          Falkner's Pidgey and Pidgeotto have Mud-Slap, which lowers your accuracy, and Pidgeotto has Gust. Rock and Electric moves hit both super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude (Dark Cave, off Route 31) resists Flying moves and learns Rock Throw at Level 11. Mareep (Route 32) learns ThunderShock at Level 9.
        </Tip>
        <GuideRouteCard routeName="dark-cave-violet-city-entrance" gameName="crystal" generation={2} />
        {findTrainer('Leader Falkner') && (
          <TrainerCard trainer={findTrainer('Leader Falkner')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Bugsy" badge="Hive Badge" />
        <Paragraph>
          Bugsy's Scyther is the threat. Fury Cutter starts at 10 power and doubles with each hit, up to 160, and Scyther also has Quick Attack.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude resists Quick Attack, and Rock Throw does 4x damage to Scyther. Fire and Flying moves also hit it super effectively.
        </Tip>
        <GuideRouteCard routeName="ilex-forest" gameName="crystal" generation={2} />
        {findTrainer('Leader Bugsy') && (
          <TrainerCard trainer={findTrainer('Leader Bugsy')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Whitney" badge="Plain Badge" />
        <Paragraph>
          Whitney's Miltank uses Rollout, a Rock move that doubles in power on each of its five turns (30, 60, 120, 240, 480). Attract stops male Pokemon from attacking half the time, Milk Drink heals it, and Stomp can make you flinch.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Female Pokemon are immune to Attract. The Machop you get in Goldenrod (for a Drowzee) resists Rollout and hits Miltank super effectively. Geodude also resists Rollout. Gastly (Sprout Tower) is immune to Stomp but not to Rollout. Switching out resets Rollout's power.
        </Tip>
        <GuideRouteCard routeName="johto-route-34" gameName="crystal" generation={2} />
        {findTrainer('Leader Whitney') && (
          <TrainerCard trainer={findTrainer('Leader Whitney')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Morty" badge="Fog Badge" />
        <Paragraph>
          All four of Morty's Pokemon are Ghost/Poison: immune to Normal and Fighting moves, and weak to Psychic, Ground, Ghost and Dark. Gengar has Shadow Ball, Mean Look, Hypnosis and Dream Eater.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Normal types are immune to his Ghost moves, including Shadow Ball, Lick and Night Shade. Bill gives you an Eevee in Goldenrod after you meet him in Ecruteak, and it evolves into Umbreon with high friendship at night.
        </Tip>
        <GuideRouteCard routeName="burned-tower-1f" gameName="crystal" generation={2} />
        {findTrainer('Leader Morty') && (
          <TrainerCard trainer={findTrainer('Leader Morty')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="eusine" title="Eusine Battle" />
        <Paragraph>
          Eusine battles you in Cianwood City after Suicune runs from the town. His Drowzee and Haunter both have Hypnosis, and Drowzee also has Dream Eater.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark moves hit Drowzee and Haunter super effectively, and Dark types are immune to Drowzee's Psychic moves. Electrode is fast and has Thunder, so a Ground type handles it.
        </Tip>
        {findTrainer('Eusine') && (
          <TrainerCard trainer={findTrainer('Eusine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Chuck" badge="Storm Badge" />
        <Paragraph>
          Chuck's Poliwrath (Water/Fighting) has Hypnosis, Surf and DynamicPunch, which always confuses. Mind Reader makes its next move sure to hit. Primeape has Rage, which grows stronger each time it is hit.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Flying and Psychic moves hit both super effectively, and Flying types resist Fighting moves. Electric and Grass moves also hit Poliwrath super effectively.
        </Tip>
        <GuideRouteCard routeName="cianwood-city" gameName="crystal" generation={2} />
        {findTrainer('Leader Chuck') && (
          <TrainerCard trainer={findTrainer('Leader Chuck')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Jasmine" badge="Mineral Badge" />
        <Paragraph>
          Jasmine's Steelix (Steel/Ground) has high Defense, Iron Tail, Rock Throw and Sunny Day. Her two Magnemite have Thunderbolt and Thunder Wave and take 4x damage from Ground moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit all three super effectively, and Sunny Day powers them up. Water, Fighting and Ground moves also hit Steelix super effectively. Steelix is immune to Electric moves.
        </Tip>
        <GuideRouteCard routeName="olivine-city" gameName="crystal" generation={2} />
        {findTrainer('Leader Jasmine') && (
          <TrainerCard trainer={findTrainer('Leader Jasmine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Pryce" badge="Glacier Badge" />
        <Paragraph>
          Seel and Dewgong both have Rest. Piloswine (Ice/Ground) has Blizzard and Mist.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Electric moves hit Seel and Dewgong super effectively but don't affect Piloswine. Water, Grass, Fighting, Fire and Steel moves hit Piloswine super effectively. Machop is in Mt. Mortar.
        </Tip>
        <GuideRouteCard routeName="mt-mortar-1f" gameName="crystal" generation={2} />
        {findTrainer('Leader Pryce') && (
          <TrainerCard trainer={findTrainer('Leader Pryce')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Clair" badge="Rising Badge" />
        <Paragraph>
          Clair's three Dragonair are weak to Ice and Dragon, and all have Thunder Wave. Kingdra (Water/Dragon) is weak only to Dragon and has Surf, Hyper Beam and SmokeScreen.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ice moves hit the Dragonair super effectively but only do neutral damage to Kingdra. Lapras appears in Union Cave on Fridays. Use your strongest neutral attacks on Kingdra, and bring Paralyze Heals.
        </Tip>
        <GuideRouteCard routeName="dragons-den" gameName="crystal" generation={2} />
        {findTrainer('Leader Clair') && (
          <TrainerCard trainer={findTrainer('Leader Clair')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival (Victory Road)" />
        <Paragraph>
          In Victory Road your rival has Sneasel, Golbat, Magneton, Haunter and Kadabra at Level 34 to 36, and his fully evolved starter at Level 38.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark moves hit Kadabra and Haunter super effectively. Ground moves do 4x to Magneton, Fighting moves hit Sneasel super effectively, and Electric, Ice, Psychic and Rock moves hit Golbat super effectively.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 5').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          The Elite Four and Lance are Level 40 to 50.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Will, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Dark types are immune to Will's Psychic moves, and Dark moves hit all five super effectively. Both Xatu have Confuse Ray, and Jynx has Ice Punch and Lovely Kiss. Electric and Grass moves hit Slowbro super effectively.
        </Paragraph>
        {findTrainer('Elite Four Will') && (
          <TrainerCard trainer={findTrainer('Elite Four Will')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Koga, <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Psychic moves hit four of Koga's five Pokemon super effectively. Forretress (Bug/Steel) has Spikes and Explosion and takes 4x damage from Fire. Crobat is fast, and Crobat, Muk and Venomoth have Toxic.
        </Paragraph>
        {findTrainer('Elite Four Koga') && (
          <TrainerCard trainer={findTrainer('Elite Four Koga')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bruno, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Psychic and Flying moves hit Bruno's four Fighting types super effectively, but Hitmontop has Pursuit, a Dark move. Water and Grass moves do 4x to Onix. Machamp has Cross Chop and Rock Slide.
        </Paragraph>
        {findTrainer('Elite Four Bruno') && (
          <TrainerCard trainer={findTrainer('Elite Four Bruno')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Karen, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Umbreon is bulky and has Confuse Ray and Mean Look. Gengar has Curse and Destiny Bond. Houndoom, her ace, has Flamethrower and Crunch. Fighting moves hit Umbreon and Houndoom super effectively, and Water and Ground moves also hit Houndoom super effectively.
        </Paragraph>
        {findTrainer('Elite Four Karen') && (
          <TrainerCard trainer={findTrainer('Elite Four Karen')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Lance, <TypeBadgeInline type="Dragon" /> <TypeBadgeInline type="Flying" />
        </h3>
        <Paragraph>
          Lance has three Dragonite, Gyarados, Charizard and Aerodactyl. Ice moves do 4x to the Dragonite and hit Aerodactyl super effectively. Gyarados uses Rain Dance with Surf, and Electric moves do 4x to it. His Dragonite carry Blizzard, Thunder, and Outrage with Fire Blast.
        </Paragraph>
        <Tip>
          <strong>Key strategy:</strong> Lapras with Ice Beam and Thunderbolt covers most of the team. All six of Lance's Pokemon have Hyper Beam.
        </Tip>
        {findTrainer('Champion Lance') && (
          <TrainerCard trainer={findTrainer('Champion Lance')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="kanto-gyms" title="Kanto Gym Leaders" />
        <Paragraph>
          After the Elite Four you can travel to Kanto and fight its eight Gym Leaders. Blue's team reaches Level 58.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lt. Surge, <TypeBadgeInline type="Electric" />
        </h3>
        {findTrainer('Leader Lt. Surge') && (
          <TrainerCard trainer={findTrainer('Leader Lt. Surge')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Sabrina, <TypeBadgeInline type="Psychic" />
        </h3>
        {findTrainer('Leader Sabrina') && (
          <TrainerCard trainer={findTrainer('Leader Sabrina')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Erika, <TypeBadgeInline type="Grass" />
        </h3>
        {findTrainer('Leader Erika') && (
          <TrainerCard trainer={findTrainer('Leader Erika')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Janine, <TypeBadgeInline type="Poison" />
        </h3>
        {findTrainer('Leader Janine') && (
          <TrainerCard trainer={findTrainer('Leader Janine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Misty, <TypeBadgeInline type="Water" />
        </h3>
        {findTrainer('Leader Misty') && (
          <TrainerCard trainer={findTrainer('Leader Misty')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Brock, <TypeBadgeInline type="Rock" />
        </h3>
        {findTrainer('Leader Brock') && (
          <TrainerCard trainer={findTrainer('Leader Brock')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Blaine, <TypeBadgeInline type="Fire" />
        </h3>
        {findTrainer('Leader Blaine') && (
          <TrainerCard trainer={findTrainer('Leader Blaine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Blue, <TypeBadgeInline type="Normal" />
        </h3>
        <Paragraph>
          Blue has Pidgeot, Alakazam, Rhydon, Gyarados, Exeggutor and Arcanine, so no single type covers his team. Electric moves do 4x to Gyarados, and Water and Grass moves do 4x to Rhydon.
        </Paragraph>
        {findTrainer('Leader Blue') && (
          <TrainerCard trainer={findTrainer('Leader Blue')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="red" title="Pkmn Trainer Red" />
        <Paragraph>
          Red waits at the top of Mt. Silver with Pikachu (Level 81), Espeon (73), Snorlax (75), and Venusaur, Charizard and Blastoise (77). Pikachu has Thunderbolt and Thunder, and Snorlax has Amnesia, Rest, Snore and Body Slam.
        </Paragraph>
        <Tip>
          <strong>The grind is real.</strong> Fighting moves hit Snorlax super effectively, and Dark types are immune to Espeon's Psychic. For the starters, bring Electric or Grass for Blastoise, Water, Electric or Rock for Charizard, and Fire, Ice, Flying or Psychic for Venusaur.
        </Tip>
        {findTrainer('Pokémon Trainer Red') && (
          <TrainerCard trainer={findTrainer('Pokémon Trainer Red')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Prepare for Whitney's Miltank.</strong> Bring a female Pokemon so Attract fails, and a Fighting, Rock, Ground or Steel type to resist Rollout. Switching out resets Rollout's power.
          </Tip>
          <Tip>
            <strong>The Odd Egg is a gift.</strong> The Day Care Man on Route 34 gives it to you. It hatches into Pichu, Cleffa, Igglybuff, Tyrogue, Smoochum, Elekid or Magby, with a 14% chance of being Shiny in international copies.
          </Tip>
          <Tip>
            <strong>Suicune is a fixed encounter.</strong> After it flees from you around Johto, you can battle it at Tin Tower.
          </Tip>
          <Tip>
            <strong>Lapras appears on Fridays.</strong> It shows up in Union Cave's southernmost pool every Friday. If you haven't used your Union Cave encounter, wait for it.
          </Tip>
          <Tip>
            <strong>Bill's Eevee gives you options.</strong> Umbreon is immune to Psychic moves, and Dark moves hit Morty's Ghost types super effectively.
          </Tip>
          <Tip>
            <strong>Grind before Red.</strong> Lance's ace is Level 50 and Red's is Level 81. Rematching trainers by phone and fighting the Elite Four again both give experience.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="crystal" />
      <AppFooter />
    </div>
  );
}
