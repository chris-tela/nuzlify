import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './rbData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/red-blue';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';
const coverArt = '/images/games/red.webp';

export function RBGuidePage() {
  usePageMeta({
    title: 'Pokemon Red & Blue Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Red and Blue. Guaranteed encounters, gym leader teams, Elite Four strategies, starter recommendations, and key encounter tips for your Gen 1 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/red-blue',
    ogImage: 'https://nuzlify.com/images/games/red.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Red & Blue Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Red and Blue with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Red & Blue Nuzlocke Guide', 'red-blue'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('red');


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
          alt="Pokemon Red cover art"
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
          Red & Blue<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="red" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Gen 1 plays differently from later games. There are no abilities or held items, and one Special stat covers both special attack and special defense. Ghost moves have no effect on Psychic types, and Bug, the type that hits Psychic super effectively, has few strong moves.
        </Paragraph>
        <Paragraph>
          A Pokemon's chance to land a critical hit depends on its base Speed, so fast Pokemon such as Persian and Dugtrio land them often. Focus Energy is bugged and lowers your critical hit chance.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {[
            { name: 'Bulbasaur', id: 1, types: ['Grass', 'Poison'], verdict: 'Recommended' as const, desc: 'Grass moves hit Brock and Misty super effectively, and Grass resists Lt. Surge\'s Electric moves. Razor Leaf is 8 times as likely as a normal move to land a critical hit.' },
            { name: 'Squirtle', id: 7, types: ['Water'], verdict: 'Solid' as const, desc: 'Water moves beat Brock, Blaine and Giovanni. Blastoise can learn Ice Beam by TM for Dragon and Grass types.' },
            { name: 'Charmander', id: 4, types: ['Fire'], verdict: 'Challenging' as const, desc: 'Charmander is at a disadvantage against Brock and Misty, so you need other Pokemon for both fights. Charizard later has Slash, which lands critical hits often.' },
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

        <GuaranteedEncounters data={guaranteed} slug="red-blue" />

        <SectionHeading id="gym-1" title="Gym 1: Brock" badge="Boulder Badge" />
        <Paragraph>
          Brock's Geodude and Onix resist Normal and Fire moves and take 4x damage from Water and Grass moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> If you picked Charmander, use a special attacker: Geodude and Onix have a base Special of only 30. Caterpie (Viridian Forest) evolves into Butterfree, whose Confusion deals neutral damage to them.
        </Tip>
        <GuideRouteCard routeName="viridian-forest" gameName="red" generation={1} />
        {findTrainer('Brock') && (
          <TrainerCard trainer={findTrainer('Brock')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Misty" badge="Cascade Badge" />
        <Paragraph>
          Misty's Starmie is fast, and its base Special of 100 makes its BubbleBeam hit hard and helps it take special hits.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Oddish (Red) and Bellsprout (Blue) on Routes 24 and 25 resist Water and have Grass moves. Pikachu (Viridian Forest) has ThunderShock. Abra (Routes 24 and 25) only knows Teleport until it evolves into Kadabra.
        </Tip>
        <GuideRouteCard routeName="kanto-route-24" gameName="red" generation={1} />
        <GuideRouteCard routeName="kanto-route-25" gameName="red" generation={1} />
        {findTrainer('Misty') && (
          <TrainerCard trainer={findTrainer('Misty')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Lt. Surge" badge="Thunder Badge" />
        <Paragraph>
          Lt. Surge's Raichu has Thunderbolt, and Pikachu has Thunder Wave. Ground types are immune to Electric moves.
        </Paragraph>
        <Tip>
          <strong>Key encounter:</strong> Diglett (Diglett's Cave, east of Vermilion) is immune to Electric moves and learns Dig at Level 19. Its high Speed also gives it a high critical hit chance.
        </Tip>
        <GuideRouteCard routeName="digletts-cave" gameName="red" generation={1} />
        {findTrainer('Surge') && (
          <TrainerCard trainer={findTrainer('Surge')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Erika" badge="Rainbow Badge" />
        <Paragraph>
          Fire, Ice and Flying moves hit all three of Erika's Pokemon super effectively. Victreebel and Vileplume have Sleep Powder. In Gen 1, sleep lasts 1 to 7 turns and a Pokemon can't move on the turn it wakes up.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Growlithe (Red) and Vulpix (Blue) are on Routes 7 and 8. Charmander's line and Flying types such as Pidgeotto also hit her team super effectively.
        </Tip>
        <GuideRouteCard routeName="kanto-route-8" gameName="red" generation={1} />
        {findTrainer('Erika') && (
          <TrainerCard trainer={findTrainer('Erika')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Koga" badge="Soul Badge" />
        <Paragraph>
          Muk has Minimize, and Weezing has Toxic and Selfdestruct. Switching out turns bad poison into regular poison.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Psychic and Ground moves hit all four super effectively. Kadabra, Drowzee (Route 11) and Dugtrio all work.
        </Tip>
        <GuideRouteCard routeName="kanto-route-11" gameName="red" generation={1} />
        {findTrainer('Koga') && (
          <TrainerCard trainer={findTrainer('Koga')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Sabrina" badge="Marsh Badge" />
        <Paragraph>
          Psychic types have no good counter in Gen 1. Ghost moves have no effect on them, Bug moves are weak, and the Dark type doesn't exist. Her Alakazam has 135 base Special and 120 base Speed, and both Kadabra and Alakazam have Recover.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Use strong physical attacks. Snorlax (Routes 12 and 16) has high HP and can learn Body Slam and Earthquake. Alakazam and Kadabra have low Defense.
        </Tip>
        <GuideRouteCard routeName="kanto-route-12" gameName="red" generation={1} />
        {findTrainer('Sabrina') && (
          <TrainerCard trainer={findTrainer('Sabrina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Blaine" badge="Volcano Badge" />
        <Paragraph>
          Blaine's Arcanine has Fire Blast and Take Down. Water, Ground and Rock moves hit his whole team super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Lapras is a gift in Silph Co. and can learn Surf and Ice Beam. Magikarp from the Old Rod evolves into Gyarados.
        </Tip>
        <GuideRouteCard routeName="kanto-route-19" gameName="red" generation={1} />
        {findTrainer('Blaine') && (
          <TrainerCard trainer={findTrainer('Blaine')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Giovanni" badge="Earth Badge" />
        <Paragraph>
          Giovanni's Rhydon has Fissure and Horn Drill, which knock out in one hit if they land. Rhyhorn and Rhydon take 4x damage from Water and Grass moves and have a low Special stat. Dugtrio is fast and has Slash.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Water moves hit his whole team super effectively. Lapras, Blastoise, or Vaporeon (from the Eevee in Celadon City) all work. Grass moves don't hit Nidoqueen and Nidoking hard, since they are part Poison.
        </Tip>
        <GuideRouteCard routeName="celadon-city" gameName="red" generation={1} />
        {findTrainer('Giovanni 3') && (
          <TrainerCard trainer={findTrainer('Giovanni 3')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four" />
        <Paragraph>
          Giovanni's ace is Level 50. The Elite Four's Pokemon are Level 53 to 62, and the Champion's are 59 to 65.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lorelei, <TypeBadgeInline type="Ice" /> <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Electric moves hit Dewgong, Cloyster, Slowbro and Lapras super effectively. Lapras has Blizzard, Hydro Pump, Body Slam and Confuse Ray. Dewgong can heal with Rest.
        </Paragraph>
        {findTrainer('Elite 4 Lorelei') && (
          <TrainerCard trainer={findTrainer('Elite 4 Lorelei')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bruno, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Psychic moves hit Bruno's three Fighting types super effectively, and Water and Grass moves do 4x damage to both Onix. Machamp has Fissure. Hitmonchan has Ice Punch and ThunderPunch.
        </Paragraph>
        {findTrainer('Elite 4 Bruno') && (
          <TrainerCard trainer={findTrainer('Elite 4 Bruno')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Agatha, <TypeBadgeInline type="Ghost" /> <TypeBadgeInline type="Poison" />
        </h3>
        <Paragraph>
          Psychic moves hit all five of Agatha's Pokemon super effectively. Ground moves hit everything except Golbat, which is part Flying. Her first Gengar and Haunter have Hypnosis and Dream Eater, so bring Awakenings.
        </Paragraph>
        {findTrainer('Elite 4 Agatha') && (
          <TrainerCard trainer={findTrainer('Elite 4 Agatha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lance, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves do 4x damage to Dragonite and hit both Dragonair and Aerodactyl super effectively, but only do neutral damage to Gyarados. Electric moves do 4x to Gyarados. All five have Hyper Beam, and in Gen 1 it skips its recharge turn if it knocks your Pokemon out.
        </Paragraph>
        {findTrainer('Elite 4 Lance') && (
          <TrainerCard trainer={findTrainer('Elite 4 Lance')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="champion" title="Champion Rival" />
        <Paragraph>
          Your rival always has Pidgeot, Alakazam and Rhydon. The other three are his starter and two of Exeggutor, Gyarados and Arcanine.
        </Paragraph>
        <Tip>
          <strong>Key threat:</strong> Alakazam has 135 base Special and 120 base Speed but low Defense, so hit it with strong physical moves.
        </Tip>
        <Paragraph>
          Type diversity is essential. Water and Grass moves do 4x to Rhydon, and Electric, Ice and Rock moves hit Pidgeot super effectively. Lapras with Ice Beam and Thunderbolt covers much of the team.
        </Paragraph>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Champion').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Psychic types are strong in Gen 1.</strong> Abra (Routes 24 and 25) and Drowzee (Route 11) give you Psychic types that few opponents can answer.
          </Tip>
          <Tip>
            <strong>Critical hits depend on Speed.</strong> The chance is half the attacker's base Speed out of 256, and Slash, Razor Leaf, Karate Chop and Crabhammer are 8 times as likely to crit. Fast Pokemon such as Dugtrio, Persian and Electrode crit often.
          </Tip>
          <Tip>
            <strong>Don't use Focus Energy.</strong> In Gen 1 it divides your critical hit chance by 4 instead of raising it.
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
      <RelatedLinks currentSlug="red-blue" />
      <AppFooter />
    </div>
  );
}
