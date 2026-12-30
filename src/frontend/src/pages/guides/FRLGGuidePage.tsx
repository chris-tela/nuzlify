import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './frlgData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/firered-leafgreen';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const coverArtFR = '/images/games/firered.webp';
const coverArtLG = '/images/games/leafgreen.webp';

export function FRLGGuidePage() {
  usePageMeta({
    title: 'Pokemon FireRed & LeafGreen Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon FireRed & LeafGreen. Guaranteed encounters, gym leader teams, Elite Four strategies, Gen 3 mechanics, abilities, and key encounter advice for your FRLG Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/firered-leafgreen',
    ogImage: 'https://nuzlify.com/images/games/firered.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon FireRed & LeafGreen Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon FireRed & LeafGreen with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon FireRed & LeafGreen Nuzlocke Guide', 'firered-leafgreen'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('firered');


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
            src={coverArtFR}
            alt="Pokemon FireRed cover art"
            style={{
              width: '140px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src={coverArtLG}
            alt="Pokemon LeafGreen cover art"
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
          Pokemon FireRed & LeafGreen<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="firered" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          FireRed and LeafGreen remake Red and Blue with Gen 3 mechanics, so Pokemon have abilities and natures. Some wild Pokemon depend on your version: Oddish is FireRed only and Bellsprout is LeafGreen only.
        </Paragraph>
        <Paragraph>
          In Gen 3 a move's type decides whether it is physical or special. Fire, Water, Grass, Electric, Ice, Psychic, Dragon and Dark moves are special. Normal, Fighting, Flying, Poison, Ground, Rock, Bug, Ghost and Steel moves are physical. So Bite uses Special Attack, Shadow Ball uses Attack, and Gyarados's high Attack does nothing for its Water moves.
        </Paragraph>
        <Paragraph>
          Compared with Red and Blue, FRLG adds the Sevii Islands, move tutors, and the Vs. Seeker for trainer rematches. Gym Leader teams and moves are different too.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Pokemon" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Bulbasaur */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Bulbasaur" pokeId={1} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Bulbasaur
            </div>
            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', marginBottom: '6px' }}>
              <TypeBadgeInline type="Grass" />
              <TypeBadgeInline type="Poison" />
            </div>
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Grass moves hit Brock and Misty super effectively, and Grass resists Lt. Surge's Electric moves. Bulbasaur learns Sleep Powder at Level 15, which helps you catch Pokemon.
            </p>
          </div>

          {/* Squirtle */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Squirtle" pokeId={7} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Squirtle
            </div>
            <StarterTypes types={['Water']} />
            <span style={{
              display: 'inline-block',
              fontSize: '0.65rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: '#2980B9',
              color: '#FFF',
              marginBottom: '8px',
            }}>
              Solid Pick
            </span>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Water moves beat Brock, Blaine and Giovanni. Squirtle resists Misty's Water moves but is weak to Erika's Grass types. Blastoise can learn Ice Beam for Dragon and Grass types.
            </p>
          </div>

          {/* Charmander */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Charmander" pokeId={4} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Charmander
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Charmander is at a disadvantage against Brock and Misty. It learns Metal Claw at Level 13, which hits Brock's Rock types super effectively.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="firered-leafgreen" />

        <SectionHeading id="gym-1" title="Gym 1: Brock" badge="Boulder Badge" />
        <Paragraph>
          Brock's Geodude and Onix are Rock/Ground, so Water and Grass moves do 4x damage. Onix has Rock Tomb, which lowers your Speed.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Mankey (Route 22) is a Fighting type, and Fighting moves are super effective on Rock types. Charmander's Metal Claw (Level 13) also hits both super effectively.
        </Tip>
        <GuideRouteCard routeName="kanto-route-22" gameName="firered" generation={3} />
        {findTrainer('Leader Brock') && (
          <TrainerCard trainer={findTrainer('Leader Brock')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Misty" badge="Cascade Badge" />
        <Paragraph>
          Misty's Starmie is fast, has Recover, and attacks with Water Pulse, which can confuse, and Swift, which never misses. Natural Cure heals its status when it switches out.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Oddish (FireRed) and Bellsprout (LeafGreen) on Routes 24 and 25 resist Water and have Grass moves. Pikachu is a 5% encounter in Viridian Forest. Abra (Routes 24 and 25) only knows Teleport until it evolves into Kadabra.
        </Tip>
        <GuideRouteCard routeName="kanto-route-24" gameName="firered" generation={3} />
        <GuideRouteCard routeName="kanto-route-25" gameName="firered" generation={3} />
        {findTrainer('Leader Misty') && (
          <TrainerCard trainer={findTrainer('Leader Misty')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Lt. Surge" badge="Thunder Badge" />
        <Paragraph>
          All three of Lt. Surge's Pokemon have Shock Wave, which never misses. Pikachu and Raichu also have Thunder Wave, and their Static can paralyze Pokemon that touch them. Ground types are immune to Electric moves.
        </Paragraph>
        <Tip>
          <strong>Key encounter:</strong> Diglett (Diglett's Cave) is a fast Ground type and evolves into Dugtrio at Level 26. Geodude (Mt. Moon) is Rock/Ground and also immune to Electric moves.
        </Tip>
        <GuideRouteCard routeName="digletts-cave" gameName="firered" generation={3} />
        {findTrainer('Leader Surge') && (
          <TrainerCard trainer={findTrainer('Leader Surge')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Erika" badge="Rainbow Badge" />
        <Paragraph>
          All three of Erika's Pokemon heal with Giga Drain. Vileplume has Sleep Powder and Stun Spore, Victreebel has Stun Spore and PoisonPowder, and Tangela has PoisonPowder and Ingrain.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire and Flying moves hit all three super effectively. Pidgeotto learns Wing Attack at Level 27, and Spearow evolves into Fearow. Psychic moves hit Vileplume and Victreebel super effectively.
        </Tip>
        <GuideRouteCard routeName="celadon-city" gameName="firered" generation={3} />
        {findTrainer('Leader Erika') && (
          <TrainerCard trainer={findTrainer('Leader Erika')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Koga" badge="Soul Badge" />
        <Paragraph>
          All four of Koga's Pokemon have Toxic. Both Koffing have Selfdestruct, and Koffing and Weezing have Levitate, so Ground moves can't hit them. Muk stalls with Minimize and Acid Armor.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Psychic moves hit all four super effectively. Ground moves only hit Muk. Ghost types are immune to Selfdestruct, Rock and Steel types resist it, and Poison resists Grass and Bug moves.
        </Tip>
        <GuideRouteCard routeName="kanto-route-12" gameName="firered" generation={3} />
        {findTrainer('Leader Koga') && (
          <TrainerCard trainer={findTrainer('Leader Koga')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Sabrina" badge="Marsh Badge" />
        <Paragraph>
          Sabrina's Alakazam has Calm Mind, Recover and Psychic, and Synchronize passes poison, paralysis and burn back to you. Mr. Mime can Calm Mind and Baton Pass the boosts to a teammate.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark, Ghost and Bug moves hit her Psychic types super effectively. Bite from Gyarados or Arcanine is a Dark move. Alakazam and Kadabra have low Defense, so strong physical moves work too.
        </Tip>
        <GuideRouteCard routeName="kanto-route-8" gameName="firered" generation={3} />
        {findTrainer('Leader Sabrina') && (
          <TrainerCard trainer={findTrainer('Leader Sabrina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Blaine" badge="Volcano Badge" />
        <Paragraph>
          All four of Blaine's Pokemon have Fire Blast. Growlithe and Arcanine have Intimidate, which lowers your Attack when they come in, and Ponyta and Rapidash have Flash Fire, which makes them immune to Fire moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Water moves are special in Gen 3, so Intimidate doesn't weaken them. Surf from Blastoise, Starmie, Gyarados or Lapras (a gift in Silph Co.) handles the gym. Ground moves also work, but Intimidate weakens them.
        </Tip>
        <GuideRouteCard routeName="cinnabar-island" gameName="firered" generation={3} />
        {findTrainer('Leader Blaine') && (
          <TrainerCard trainer={findTrainer('Leader Blaine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Giovanni" badge="Earth Badge" />
        <Paragraph>
          All five of Giovanni's Pokemon have Earthquake. Nidoqueen and Nidoking have Poison Point, which can poison Pokemon that touch them. Both Rhyhorn take 4x damage from Water and Grass moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Water moves hit his whole team super effectively. Grass moves work on Dugtrio and both Rhyhorn but not on Nidoqueen and Nidoking, which are part Poison. Flying types and Levitate users are immune to Earthquake.
        </Tip>
        <GuideRouteCard routeName="kanto-route-22" gameName="firered" generation={3} />
        {findTrainer('Leader Giovanni') && (
          <TrainerCard trainer={findTrainer('Leader Giovanni')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four" />
        <Paragraph>
          Giovanni's ace is Level 50, and the Elite Four's Pokemon are Level 51 to 60.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lorelei, <TypeBadgeInline type="Ice" /> <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Electric moves hit Dewgong, Cloyster, Slowbro and Lapras super effectively. Lapras has Water Absorb, so Water moves heal it. Jynx has Lovely Kiss, which puts your Pokemon to sleep.
        </Paragraph>
        {findTrainer('Elite Four Lorelei') && (
          <TrainerCard trainer={findTrainer('Elite Four Lorelei')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bruno, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Psychic and Flying moves hit Bruno's three Fighting types super effectively, and Water and Grass moves do 4x damage to both Onix. Machamp has Bulk Up, and Guts raises its Attack by 50% if it has a status condition, so don't burn or poison it.
        </Paragraph>
        {findTrainer('Elite Four Bruno') && (
          <TrainerCard trainer={findTrainer('Elite Four Bruno')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Agatha, <TypeBadgeInline type="Ghost" /> <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Psychic moves hit all five of Agatha's Pokemon super effectively. Gengar and Haunter have Levitate and Golbat is part Flying, so only Arbok can be hit by Ground moves. Haunter has Hypnosis and Dream Eater, and her last Gengar has Hypnosis and Nightmare.
        </Paragraph>
        {findTrainer('Elite Four Agatha') && (
          <TrainerCard trainer={findTrainer('Elite Four Agatha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lance, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves do 4x damage to Dragonite and hit both Dragonair super effectively. Dragonite has Outrage, Wing Attack and Hyper Beam. Electric moves do 4x damage to Gyarados, and Water and Rock moves hit Aerodactyl super effectively.
        </Paragraph>
        {findTrainer('Elite Four Lance') && (
          <TrainerCard trainer={findTrainer('Elite Four Lance')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="champion" title="Champion Rival" />
        <Paragraph>
          Your rival's Champion team always has Pidgeot, Alakazam and Rhydon. The other three are their starter and two of Exeggutor, Gyarados and Arcanine. Alakazam has 120 base Speed and 135 Special Attack.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> Alakazam has low Defense, so hit it with a strong physical move. Water and Grass moves do 4x damage to Rhydon. Electric, Rock and Ice moves hit Pidgeot super effectively.
        </Tip>
        <Paragraph>
          Lapras with Ice Beam, Thunderbolt and Surf hits most of the team super effectively.
        </Paragraph>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Champion Blue').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Check abilities.</strong> Intimidate on Gyarados, Levitate on Gengar and Guts on Machamp change how a Pokemon plays. Snorlax has either Immunity or Thick Fat.
          </Tip>
          <Tip>
            <strong>Watch for Levitate.</strong> Koffing, Weezing, Gastly, Haunter and Gengar all have Levitate, so Earthquake won't hit them. Bring Psychic moves for Koga and Agatha.
          </Tip>
          <Tip>
            <strong>Use the Vs. Seeker.</strong> A woman in the Vermilion City Pokemon Center gives it to you. It lets you rematch trainers on a route for experience without using up encounters.
          </Tip>
          <Tip>
            <strong>Nidoking covers a lot.</strong> Nidoran (male) is on Route 3, and a Moon Stone is in Mt. Moon. Nidoking can learn Earthquake, Thunderbolt and Ice Beam by TM.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="firered-leafgreen" />
      <AppFooter />
    </div>
  );
}
