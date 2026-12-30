import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './yellowData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/yellow';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';
const coverArt = '/images/games/yellow.webp';

export function YellowGuidePage() {
  usePageMeta({
    title: 'Pokemon Yellow Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Yellow. Guaranteed encounters, gym leader teams, Elite Four strategies, Pikachu starter tips, and key encounter advice for your Gen 1 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/yellow',
    ogImage: 'https://nuzlify.com/images/games/yellow.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Yellow Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Yellow with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Yellow Nuzlocke Guide', 'yellow'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('yellow');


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
          alt="Pokemon Yellow cover art"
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
          Pokemon Yellow<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="yellow" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          In Yellow you start with Pikachu, your rival starts with Eevee, and several Gym Leaders have different teams from Red and Blue. Gen 1 rules still apply: no abilities or held items, one Special stat, Ghost moves that don't affect Psychic types, and critical hits based on Speed.
        </Paragraph>
        <Paragraph>
          Your Pikachu always refuses to evolve. Its Electric moves have no effect on Brock's Rock/Ground types, so you need another Pokemon for the first gym.
        </Paragraph>

        <SectionHeading id="starter" title="Your Starter: Pikachu" />
        <div
          className="card"
          style={{ padding: '14px', textAlign: 'center', maxWidth: '320px', margin: '16px auto' }}
        >
          <SpriteImg name="Pikachu" pokeId={25} size={64} />
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
            Pikachu
          </div>
          <StarterTypes types={['Electric']} />
          <span style={{
            display: 'inline-block',
            fontSize: '0.65rem',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: '#E67E22',
            color: '#FFF',
            marginBottom: '8px',
          }}>
            Fixed Starter, Cannot Evolve
          </span>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
            Pikachu has 90 base Speed, which gives it a decent critical hit chance, but low bulk, and it can't evolve. Its Electric moves hit Water and Flying types super effectively, have no effect on Ground types, and are resisted by Grass types.
          </p>
        </div>
        <Tip>
          <strong>Gift starters:</strong> You can get all three Kanto starters as gifts: Bulbasaur in Cerulean City if Pikachu's friendship is high enough, Charmander on Route 24, and Squirtle in Vermilion City after you beat Lt. Surge. Decide before the run whether gifts count as encounters.
        </Tip>

        <GuaranteedEncounters data={guaranteed} slug="yellow" />

        <SectionHeading id="gym-1" title="Gym 1: Brock" badge="Boulder Badge" />
        <Paragraph>
          Brock's Geodude and Onix are Rock/Ground, so Pikachu's Electric moves don't affect them, and Water and Grass moves do 4x damage.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Nidoran (male) on Route 22 learns Double Kick at Level 12, and Mankey on Route 22 is a Fighting type. Fighting moves hit Rock types super effectively. Caterpie (Viridian Forest) evolves into Butterfree at Level 10 and learns Confusion, which does neutral damage to them.
        </Tip>
        <GuideRouteCard routeName="viridian-forest" gameName="yellow" generation={1} />
        <GuideRouteCard routeName="kanto-route-22" gameName="yellow" generation={1} />
        {findTrainer('Brock') && (
          <TrainerCard trainer={findTrainer('Brock')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Misty" badge="Cascade Badge" />
        <Paragraph>
          Misty's Starmie is fast and has BubbleBeam. Pikachu's Electric moves hit Staryu and Starmie super effectively, but Starmie's Speed and Special let it hit Pikachu hard first.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> The gift Bulbasaur in Cerulean City resists Water. Oddish and Bellsprout (Routes 24 and 25) also give you Grass types.
        </Tip>
        <GuideRouteCard routeName="kanto-route-24" gameName="yellow" generation={1} />
        <GuideRouteCard routeName="kanto-route-25" gameName="yellow" generation={1} />
        {findTrainer('Misty') && (
          <TrainerCard trainer={findTrainer('Misty')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Lt. Surge" badge="Thunder Badge" />
        <Paragraph>
          Lt. Surge only has a Level 28 Raichu, with Thunderbolt, Mega Punch and Mega Kick. Ground types are immune to Thunderbolt.
        </Paragraph>
        <Tip>
          <strong>Key encounter:</strong> Diglett (Diglett's Cave) is immune to Electric moves and learns Dig at Level 19. Its high Speed also gives it a high critical hit chance.
        </Tip>
        <GuideRouteCard routeName="digletts-cave" gameName="yellow" generation={1} />
        {findTrainer('Surge') && (
          <TrainerCard trainer={findTrainer('Surge')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Erika" badge="Rainbow Badge" />
        <Paragraph>
          Fire, Ice and Flying moves hit all three of Erika's Pokemon super effectively. Gloom and Weepinbell have Sleep Powder and Stun Spore, and Gloom has Petal Dance. In Gen 1, a Pokemon can't move on the turn it wakes up.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> The gift Charmander from Route 24 handles this gym. Pidgeotto's Flying moves and Butterfree's Psychic moves hit Gloom and Weepinbell super effectively.
        </Tip>
        <GuideRouteCard routeName="kanto-route-8" gameName="yellow" generation={1} />
        {findTrainer('Erika') && (
          <TrainerCard trainer={findTrainer('Erika')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Koga" badge="Soul Badge" />
        <Paragraph>
          Koga's three Venonat and Venomoth all have Toxic and Psychic, and two Venonat have Sleep Powder. They are Bug/Poison, so Fire, Flying, Rock and Psychic moves hit them super effectively, while Ground moves only do neutral damage.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Charmander's line, Pidgeotto, Drowzee (Route 11) and Abra (Routes 5 to 8) all hit the team super effectively.
        </Tip>
        <GuideRouteCard routeName="kanto-route-11" gameName="yellow" generation={1} />
        {findTrainer('Koga') && (
          <TrainerCard trainer={findTrainer('Koga')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Sabrina" badge="Marsh Badge" />
        <Paragraph>
          Sabrina's Abra, Kadabra and Alakazam are all Level 50. Ghost moves have no effect on Psychic types, Bug moves are weak, and the Dark type doesn't exist. Kadabra and Alakazam have Psychic and Recover.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Use strong physical attacks, since Kadabra and Alakazam have low Defense. Snorlax (Routes 12 and 16) has high HP and can learn Body Slam and Earthquake.
        </Tip>
        <GuideRouteCard routeName="kanto-route-12" gameName="yellow" generation={1} />
        {findTrainer('Sabrina') && (
          <TrainerCard trainer={findTrainer('Sabrina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Blaine" badge="Volcano Badge" />
        <Paragraph>
          Ninetales and Arcanine have Flamethrower, and Arcanine also has Fire Blast and Reflect. Ninetales has Confuse Ray. Water, Ground and Rock moves hit the whole team super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Lapras is a gift in Silph Co. and can learn Surf and Ice Beam. The gift Squirtle's line also handles this gym.
        </Tip>
        <GuideRouteCard routeName="kanto-route-19" gameName="yellow" generation={1} />
        {findTrainer('Blaine') && (
          <TrainerCard trainer={findTrainer('Blaine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Giovanni" badge="Earth Badge" />
        <Paragraph>
          Giovanni's Persian has 115 base Speed and Slash, so Slash lands a critical hit 255 times out of 256. Dugtrio, Nidoqueen, Nidoking and Rhydon all have Earthquake. Dugtrio has Fissure, Rhydon has Horn Drill, and the Nidos have Thunder.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Water moves hit all four Ground types super effectively and do 4x to Rhydon. Grass moves don't hit Nidoqueen and Nidoking hard, since they are part Poison. Lapras, Blastoise or Vaporeon (from the Eevee in Celadon City) all work.
        </Tip>
        <GuideRouteCard routeName="celadon-city" gameName="yellow" generation={1} />
        {findTrainer('Giovanni 3') && (
          <TrainerCard trainer={findTrainer('Giovanni 3')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four" />
        <Paragraph>
          Giovanni's aces are Level 55. The Elite Four's Pokemon are Level 53 to 62, and the Champion's are 59 to 65.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lorelei, <TypeBadgeInline type="Ice" /> <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Electric moves hit Dewgong, Cloyster, Slowbro and Lapras super effectively, so Pikachu helps here. Lapras has Blizzard, Hydro Pump, Body Slam and Confuse Ray. Jynx has Lovely Kiss, which puts your Pokemon to sleep.
        </Paragraph>
        {findTrainer('Elite 4 Lorelei') && (
          <TrainerCard trainer={findTrainer('Elite 4 Lorelei')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bruno, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Psychic moves hit Bruno's three Fighting types super effectively, and Water and Grass moves do 4x damage to both Onix. Hitmonchan has Ice Punch, Fire Punch and ThunderPunch.
        </Paragraph>
        {findTrainer('Elite 4 Bruno') && (
          <TrainerCard trainer={findTrainer('Elite 4 Bruno')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Agatha, <TypeBadgeInline type="Ghost" /> <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Psychic moves hit all five of Agatha's Pokemon super effectively. Ground moves hit everything except Golbat, which is part Flying. Haunter and her last Gengar have Hypnosis and Dream Eater, so bring Awakenings.
        </Paragraph>
        {findTrainer('Elite 4 Agatha') && (
          <TrainerCard trainer={findTrainer('Elite 4 Agatha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lance, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves do 4x damage to Dragonite and hit both Dragonair and Aerodactyl super effectively, but only do neutral damage to Gyarados. Dragonite has Blizzard, Fire Blast and Thunder. All five have Hyper Beam, and in Gen 1 it skips its recharge turn if it knocks your Pokemon out.
        </Paragraph>
        {findTrainer('Elite 4 Lance') && (
          <TrainerCard trainer={findTrainer('Elite 4 Lance')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="champion" title="Champion Rival" />
        <Paragraph>
          The results of your first two battles with your rival decide what his Eevee evolves into. His Champion team always has Sandslash, Alakazam and Exeggutor, plus two of Ninetales, Magneton and Cloyster, and Vaporeon, Jolteon or Flareon.
        </Paragraph>
        <Tip>
          <strong>Key threat:</strong> Alakazam has 135 base Special and 120 base Speed but low Defense, so hit it with strong physical moves. Exeggutor is weak to Fire, Ice, Flying, Poison and Bug moves, and Cloyster to Electric, Fighting, Grass and Rock.
        </Tip>
        <Paragraph>
          Type diversity is essential. Water, Grass and Ice moves hit Sandslash super effectively. Lapras with Ice Beam and Thunderbolt covers much of the team.
        </Paragraph>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Champion').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Pikachu can't evolve.</strong> Use it against Water and Flying types, and rely on your other Pokemon when its low bulk is a problem.
          </Tip>
          <Tip>
            <strong>Critical hits depend on Speed.</strong> The chance is half the attacker's base Speed out of 256, and Slash, Razor Leaf, Karate Chop and Crabhammer are 8 times as likely to crit. Fast Pokemon such as Dugtrio, Persian and Electrode crit often.
          </Tip>
          <Tip>
            <strong>Nidoking covers a lot.</strong> Nidoran (male) is on Route 22, and a Moon Stone in Mt. Moon evolves Nidorino. Nidoking can learn Earthquake, Thunderbolt and Ice Beam by TM.
          </Tip>
          <Tip>
            <strong>Sleep costs extra turns.</strong> A Pokemon can't move on the turn it wakes up, so Sleep Powder and Hypnosis are strong. Carry Awakenings.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="yellow" />
      <AppFooter />
    </div>
  );
}
