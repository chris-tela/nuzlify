import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './hgssData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/heartgold-soulsilver';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function HGSSGuidePage() {
  usePageMeta({
    title: 'Pokemon HeartGold & SoulSilver Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon HeartGold & SoulSilver. Guaranteed encounters, gym leader teams, Elite Four strategies, key encounters, Kanto postgame, and Pkmn Trainer Red tips for your Gen 4 Johto Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/heartgold-soulsilver',
    ogImage: 'https://nuzlify.com/images/games/heartgold.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon HeartGold & SoulSilver Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon HeartGold & SoulSilver with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon HeartGold & SoulSilver Nuzlocke Guide', 'heartgold-soulsilver'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('heartgold');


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
            src="/images/games/heartgold.webp"
            alt="Pokemon HeartGold cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/soulsilver.webp"
            alt="Pokemon SoulSilver cover art"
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
          Pokemon HeartGold & SoulSilver<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="heartgold" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          HeartGold and SoulSilver are the Gen 4 remakes of Gold and Silver. After the eight Johto gyms and the Elite Four you travel to Kanto for eight more Gym Leaders, and Red waits at the top of Mt. Silver.
        </Paragraph>
        <Paragraph>
          Each move is now physical or special on its own, regardless of type. Feraligatr's Waterfall uses its high Attack, and Gengar's Shadow Ball uses its Special Attack.
        </Paragraph>
        <Paragraph>
          The Kanto Gym Leaders are Level 44 to 60, and Red's team is Level 80 to 88.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Cyndaquil */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Cyndaquil" pokeId={155} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Cyndaquil
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Typhlosion is fast and has high Special Attack, and it learns Eruption at Level 57. Fire moves hit Bugsy, Jasmine and Pryce super effectively.
            </p>
          </div>
          {/* Totodile */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Totodile" pokeId={158} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Totodile
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Feraligatr has high Attack, which physical Water moves such as Waterfall now use. Dragon Dance is an Egg Move, so it needs breeding.
            </p>
          </div>
          {/* Chikorita */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chikorita" pokeId={152} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Chikorita
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Meganium is bulky but weak to the Flying and Bug types of the first two gyms, and many later opponents resist Grass.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="heartgold-soulsilver" />

        <SectionHeading id="gym-1" title="Gym 1: Falkner" badge="Zephyr Badge" />
        <Paragraph>
          Falkner's Pidgeotto has Roost and Gust. Rock, Electric and Ice moves hit both of his Pokemon super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude is on Route 46, reached from Route 29, and in Dark Cave. It resists Flying moves. A boy in Violet City trades his Onix for a Bellsprout, which lives on Routes 31 and 32. Mareep is on Route 32.
        </Tip>
        <GuideRouteCard routeName="johto-route-31" gameName="heartgold" generation={4} />
        {findTrainer('Leader Falkner') && (
          <TrainerCard trainer={findTrainer('Leader Falkner')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Bugsy" badge="Hive Badge" />
        <Paragraph>
          Bugsy's Scyther holds a Sitrus Berry and has U-turn, Quick Attack and Focus Energy. Technician powers up Quick Attack. Rock moves do 4x damage to it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude resists Quick Attack, and Rock moves do 4x to Scyther. Fire and Flying moves also hit it super effectively.
        </Tip>
        <GuideRouteCard routeName="ilex-forest" gameName="heartgold" generation={4} />
        {findTrainer('Leader Bugsy') && (
          <TrainerCard trainer={findTrainer('Leader Bugsy')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Whitney" badge="Plain Badge" />
        <Paragraph>
          Whitney's Miltank has Rollout, a Rock move that doubles in power on each of its five turns, plus Attract, Stomp and Milk Drink. It holds a Lum Berry, and its Scrappy ability lets Stomp hit Ghost types.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> A boy in the Goldenrod Department Store trades his Machop for a Drowzee from Routes 34 or 35. Fighting types resist Rollout and hit Miltank super effectively. Female Pokemon are immune to Attract. Geodude resists Rollout, and switching out resets its power.
        </Tip>
        <GuideRouteCard routeName="johto-route-35" gameName="heartgold" generation={4} />
        {findTrainer('Leader Whitney') && (
          <TrainerCard trainer={findTrainer('Leader Whitney')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Morty" badge="Fog Badge" />
        <Paragraph>
          Morty's Gengar has Shadow Ball, Hypnosis, Mean Look and Sucker Punch, and his Haunters have Hypnosis, Curse or Sucker Punch. Normal types are immune to Ghost moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Dark types resist Ghost moves and hit back super effectively. Bill gives you an Eevee in Goldenrod after you meet him in Ecruteak, and Umbreon is its Dark evolution. A Normal type with Bite is immune to Shadow Ball. Psychic types take super effective damage from Sucker Punch.
        </Tip>
        <GuideRouteCard routeName="burned-tower-1f" gameName="heartgold" generation={4} />
        {findTrainer('Leader Morty') && (
          <TrainerCard trainer={findTrainer('Leader Morty')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Chuck" badge="Storm Badge" />
        <Paragraph>
          Chuck's Poliwrath (Water/Fighting) has Hypnosis, Surf, Body Slam and Focus Punch. It can put you to sleep and then use Focus Punch freely. Primeape has Rock Slide.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Flying and Psychic moves hit both super effectively. Flying types should watch for Primeape's Rock Slide. Grass and Electric moves also hit Poliwrath super effectively.
        </Tip>
        <GuideRouteCard routeName="johto-route-42" gameName="heartgold" generation={4} />
        {findTrainer('Leader Chuck') && (
          <TrainerCard trainer={findTrainer('Leader Chuck')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Jasmine" badge="Mineral Badge" />
        <Paragraph>
          Jasmine's Steelix has Iron Tail, Rock Throw, Sandstorm and Screech. It is weak to Fire, Water, Fighting and Ground. Her two Magnemite have Thunderbolt and Thunder Wave and take 4x damage from Ground moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit all three super effectively. Ground types such as Quagsire hit all three super effectively too. Steelix is immune to Electric moves.
        </Tip>
        <GuideRouteCard routeName="olivine-city" gameName="heartgold" generation={4} />
        {findTrainer('Leader Jasmine') && (
          <TrainerCard trainer={findTrainer('Leader Jasmine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Pryce" badge="Glacial Badge" />
        <Paragraph>
          Pryce's Piloswine (Ice/Ground) has Blizzard, Ice Fang, Mud Bomb and Hail. Dewgong has Rest, Sleep Talk and Ice Shard.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Electric moves hit Seel and Dewgong super effectively but don't affect Piloswine. Fighting moves hit Dewgong and Piloswine super effectively, and Fire, Water, Grass and Steel moves also hit Piloswine super effectively.
        </Tip>
        <GuideRouteCard routeName="ice-path-1f" gameName="heartgold" generation={4} />
        {findTrainer('Leader Pryce') && (
          <TrainerCard trainer={findTrainer('Leader Pryce')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Clair" badge="Rising Badge" />
        <Paragraph>
          Clair has Gyarados, two Dragonair and Kingdra. Both Dragonair have Thunder Wave and Dragon Pulse, plus Aqua Tail or Fire Blast. Kingdra (Water/Dragon) is weak only to Dragon and has Hydro Pump, Dragon Pulse, Hyper Beam and SmokeScreen.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Ice moves hit the Dragonair super effectively. Use your strongest neutral attacks on Kingdra, or a Dragon move. Electric moves do 4x damage to Gyarados.
        </Tip>
        <GuideRouteCard routeName="dragons-den" gameName="heartgold" generation={4} />
        {findTrainer('Leader Clair') && (
          <TrainerCard trainer={findTrainer('Leader Clair')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="kanto-gyms" title="Kanto Gym Leaders" />
        <Paragraph>
          After the Elite Four you can travel to Kanto. Its Gym Leaders are Level 44 to 60. Trainer rematches by phone and fights against the Elite Four again both give experience.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lt. Surge, <TypeBadgeInline type="Electric" />
        </h3>
        <Paragraph>
          Ground types are immune to all of Lt. Surge's Electric moves. His Pokemon use Double Team and Thunder Wave, and one Electrode has Selfdestruct.
        </Paragraph>
        {findTrainer('Leader Surge') && (
          <TrainerCard trainer={findTrainer('Leader Surge')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Sabrina, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Dark types are immune to Sabrina's Psychic moves. Espeon has Shadow Ball and Calm Mind, and Alakazam has Energy Ball.
        </Paragraph>
        {findTrainer('Leader Sabrina') && (
          <TrainerCard trainer={findTrainer('Leader Sabrina')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Misty, <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Grass moves hit all four of Misty's Pokemon super effectively, and Quagsire takes 4x damage from them. Electric moves don't affect Quagsire. Lapras and Starmie have Ice Beam.
        </Paragraph>
        {findTrainer('Leader Misty') && (
          <TrainerCard trainer={findTrainer('Leader Misty')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Erika, <TypeBadgeInline type="Grass" />
        </h3>
        <Paragraph>
          Fire, Ice, Flying and Poison moves hit Erika's Grass types super effectively. Tangela has Sleep Powder, and Victreebel and Bellossom use Sunny Day with Synthesis.
        </Paragraph>
        {findTrainer('Leader Erika') && (
          <TrainerCard trainer={findTrainer('Leader Erika')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Janine, <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Janine has replaced Koga. Psychic moves hit her Crobat, Weezing, Ariados and Venomoth super effectively. Steel types are immune to Poison moves, and Weezing has Toxic and Explosion.
        </Paragraph>
        {findTrainer('Leader Janine') && (
          <TrainerCard trainer={findTrainer('Leader Janine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Brock, <TypeBadgeInline type="Rock" />
        </h3>
        <Paragraph>
          Water and Grass moves do 4x damage to Graveler, Rhyhorn and Onix. Kabutops has Aqua Jet and Giga Drain.
        </Paragraph>
        {findTrainer('Leader Brock') && (
          <TrainerCard trainer={findTrainer('Leader Brock')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Blaine, <TypeBadgeInline type="Fire" />
        </h3>
        <Paragraph>
          Water and Ground moves do 4x damage to Magcargo. All three of Blaine's Pokemon hold White Herbs and use Overheat, and Rapidash has Flare Blitz.
        </Paragraph>
        {findTrainer('Leader Blaine') && (
          <TrainerCard trainer={findTrainer('Leader Blaine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Blue, Mixed Team
        </h3>
        <Paragraph>
          Blue has Exeggutor, Rhydon, Machamp, Gyarados, Arcanine and Pidgeot at Level 52 to 60, so no single type covers his team. Machamp has No Guard with DynamicPunch, which always hits and confuses. Gyarados has Dragon Dance.
        </Paragraph>
        {findTrainer('Leader Blue') && (
          <TrainerCard trainer={findTrainer('Leader Blue')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          The Elite Four and Lance are Level 40 to 50.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Will, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Dark types are immune to Will's Psychic moves, and Dark moves hit all five super effectively. His Xatu have Confuse Ray, and Jynx has Lovely Kiss and Ice Punch.
        </Paragraph>
        {findTrainer('Elite Four Will') && (
          <TrainerCard trainer={findTrainer('Elite Four Will')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Koga, <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Forretress sets Toxic Spikes and has Explosion. Psychic moves hit four of Koga's five Pokemon super effectively, and Fire does 4x to Forretress. Ground moves hit only Muk super effectively and don't affect Crobat.
        </Paragraph>
        {findTrainer('Elite Four Koga') && (
          <TrainerCard trainer={findTrainer('Elite Four Koga')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bruno, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Bruno has Hitmontop, Hitmonlee, Hitmonchan, Onix and Machamp. Machamp has No Guard with Cross Chop and Rock Slide, so its moves never miss. Hitmonchan has Ice Punch, ThunderPunch and Fire Punch. Flying and Psychic moves hit his four Fighting types super effectively, and Water and Grass do 4x to Onix.
        </Paragraph>
        {findTrainer('Elite Four Bruno') && (
          <TrainerCard trainer={findTrainer('Elite Four Bruno')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Karen, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting moves hit Umbreon and Houndoom super effectively. Umbreon is bulky and has Confuse Ray and Payback. Houndoom has Nasty Plot, Dark Pulse, Flamethrower and Crunch. Gengar has Focus Blast and Destiny Bond.
        </Paragraph>
        {findTrainer('Elite Four Karen') && (
          <TrainerCard trainer={findTrainer('Elite Four Karen')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Lance, <TypeBadgeInline type="Dragon" /> <TypeBadgeInline type="Flying" />
        </h3>
        <Paragraph>
          Lance's three Dragonite each carry one of Thunder, Blizzard or Fire Blast, plus Dragon Rush or Outrage. Aerodactyl has Rock Slide and Thunder Fang, Charizard has Air Slash and Dragon Claw, and Gyarados has Waterfall and Ice Fang.
        </Paragraph>
        <Tip>
          <strong>Counters:</strong> Ice moves do 4x damage to the Dragonite and hit Aerodactyl super effectively. Each Dragonite's coverage move can punish the type you bring for it: Thunder against Water/Ice, and Fire Blast against Ice or Steel. Electric moves do 4x to Gyarados.
        </Tip>
        {findTrainer('Champion Lance') && (
          <TrainerCard trainer={findTrainer('Champion Lance')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival (Silver)" />
        <Paragraph>
          Your rival Silver stole his starter from Professor Elm's lab, so it is strong against yours. In Victory Road he has Sneasel, Golbat, Magneton, Kadabra and Haunter at Level 36 to 38, and his fully evolved starter at Level 40.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> His starter is the main threat. Fighting moves do 4x damage to Sneasel, Ground moves do 4x to Magneton, and Dark moves hit Kadabra and Haunter super effectively.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 5').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        {findTrainer('Eusine') && (
          <>
            <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
              Eusine
            </h3>
            <Paragraph>
              Eusine battles you in Cianwood City. His Drowzee and Haunter have Hypnosis, and Electrode has Thunder.
            </Paragraph>
            <TrainerCard trainer={findTrainer('Eusine')!} defaultExpanded={false} hideActions movesLayout="2x2" />
          </>
        )}

        <SectionHeading id="red" title="Pkmn Trainer Red" />
        <Paragraph>
          Red waits at the top of Mt. Silver after you have all 16 badges. His Pikachu is Level 88 and holds a Light Ball, which doubles the power of its moves. Lapras (80), Snorlax (82), and Venusaur, Charizard and Blastoise (84) complete the team.
        </Paragraph>
        <Tip>
          <strong>Counters:</strong> Pikachu has Volt Tackle, Thunderbolt, Iron Tail and Quick Attack. Snorlax has Giga Impact, Crunch, Shadow Ball and Blizzard. Lapras has Blizzard and Psychic, and Charizard has Flare Blitz and Air Slash. Ground types are immune to Pikachu's Electric moves, Fighting moves hit Snorlax and Lapras super effectively, and Ice moves hit Venusaur super effectively.
        </Tip>
        {findTrainer('Pkmn Trainer Red') && (
          <TrainerCard trainer={findTrainer('Pkmn Trainer Red')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Prepare for Whitney's Miltank.</strong> Get the Machop trade in Goldenrod and bring female Pokemon so Attract fails. Ghost types don't help: Scrappy lets Stomp hit them.
          </Tip>
          <Tip>
            <strong>Geodude comes early.</strong> It is on Route 46 before the first gym. It resists Flying moves and Rollout.
          </Tip>
          <Tip>
            <strong>Fire types are version exclusive.</strong> Growlithe (HeartGold) and Vulpix (SoulSilver) are on Routes 36 and 37. Without Cyndaquil, check these routes before Jasmine and Pryce.
          </Tip>
          <Tip>
            <strong>Bill's Eevee gives you options.</strong> Umbreon handles Morty and Will, and Espeon handles Chuck and Koga.
          </Tip>
          <Tip>
            <strong>Kanto wild Pokemon are low level.</strong> Use trainer rematches and the Elite Four rematch for experience before Blue and Red.
          </Tip>
          <Tip>
            <strong>Dragon Dance Feraligatr needs breeding.</strong> Totodile learns Dragon Dance only as an Egg Move.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="heartgold-soulsilver" />
      <AppFooter />
    </div>
  );
}
