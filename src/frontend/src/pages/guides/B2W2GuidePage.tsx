import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import { TABLE_OF_CONTENTS } from './b2w2Data';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/black-2-white-2';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';
const coverArt = '/images/games/black2.webp';

export function B2W2GuidePage() {
  usePageMeta({
    title: 'Pokemon Black 2 & White 2 Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Black 2 and White 2. Guaranteed encounters, gym leader teams, Elite Four strategies, starter recommendations, and key encounter tips for your BW2 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/black-2-white-2',
    ogImage: 'https://nuzlify.com/images/games/black2.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Black 2 & White 2 Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Black 2 and White 2 with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-26',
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
      buildGuideBreadcrumb('Pokemon Black 2 & White 2 Nuzlocke Guide', 'black-2-white-2'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('black-2');


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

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
          alt="Pokemon Black 2 cover art"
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
          Black 2 & White 2<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="black-2" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Black 2 and White 2 are set two years after Black and White. Unlike the first games, the regional Pokedex includes Pokemon from earlier generations from the start. Levels below are for Normal Mode.
        </Paragraph>
        <Paragraph>
          Elesa's Volt Switch team, Drayden's Haxorus and Champion Iris's mixed team are the main walls.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {[
            { name: 'Tepig', id: 498, types: ['Fire'], verdict: 'Recommended' as const, desc: 'Emboar (Fire/Fighting) hits Burgh\'s Bug types, Clay\'s Excadrill and Grimsley\'s Bisharp super effectively.' },
            { name: 'Oshawott', id: 501, types: ['Water'], verdict: 'Solid' as const, desc: 'Samurott has balanced stats, and Water moves hit all of Clay\'s team super effectively.' },
            { name: 'Snivy', id: 495, types: ['Grass'], verdict: 'Challenging' as const, desc: 'Serperior is fast but has low attacking stats. Roxie, Burgh and Skyla all resist Grass.' },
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

        <GuaranteedEncounters data={guaranteed} slug="black-2-white-2">
          <Tip>
            <strong>Special spots:</strong> rustling grass, dust clouds, rippling water and flying shadows appear at random while you walk around. Only the encounter on that spot is guaranteed, not the ordinary grass next to it.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Cheren" badge="Basic Badge" />
        <Paragraph>
          Cheren's Patrat and Lillipup both have Work Up and Bite. His ace is a Level 13 Lillipup.
        </Paragraph>
        <Tip>
          <strong>Key encounter:</strong> Riolu, Azurill, Psyduck and Mareep are all in Floccesy Ranch. Fighting moves hit both of Cheren's Pokemon super effectively.
        </Tip>
        <GuideRouteCard routeName="floccesy-ranch-outer" gameName="black-2" />
        {findTrainer('Leader Cheren') && (
          <TrainerCard trainer={findTrainer('Leader Cheren')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Roxie" badge="Toxic Badge" />
        <Paragraph>
          Roxie's Whirlipede has Venoshock, which doubles in power against a poisoned target, and Poison Point, which can poison Pokemon that touch it. Koffing has Levitate and Smog.
        </Paragraph>
        <Tip>
          <strong>Key encounter:</strong> Magnemite (Virbank Complex) is immune to Poison moves, and its Steel type can't be poisoned. Psychic moves hit both super effectively.
        </Tip>
        <GuideRouteCard routeName="virbank-complex-outer" gameName="black-2" />
        {findTrainer('Leader Roxie') && (
          <TrainerCard trainer={findTrainer('Leader Roxie')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Burgh" badge="Insect Badge" />
        <Paragraph>
          Burgh's Swadloon and Leavanny are Bug/Grass and take 4x damage from Fire and Flying. Dwebble (Bug/Rock) has Sturdy, so it survives any single hit from full HP.
        </Paragraph>
        <Tip>
          <strong>Key encounter:</strong> Growlithe is in Virbank Complex, before this gym. Darumaka appears in the Desert Resort and on Route 4 after Burgh.
        </Tip>
        <GuideRouteCard routeName="desert-resort" gameName="black-2" />
        {findTrainer('Leader Burgh') && (
          <TrainerCard trainer={findTrainer('Leader Burgh')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Elesa" badge="Bolt Badge" />
        <Paragraph>
          All three of Elesa's Pokemon have Volt Switch. Emolga is Electric/Flying, so Ground moves can't touch it. Zebstrika's Motor Drive raises its Speed when an Electric move hits it, and Flaaffy has Thunder Wave.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Sandile (Desert Resort, Route 4) is immune to Electric moves and hits Flaaffy and Zebstrika super effectively. Emolga needs Rock or Ice moves.
        </Tip>
        <GuideRouteCard routeName="unova-route-4" gameName="black-2" />
        {findTrainer('Leader Elesa') && (
          <TrainerCard trainer={findTrainer('Leader Elesa')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Clay" badge="Quake Badge" />
        <Paragraph>
          Clay has Krokorok (Intimidate), Sandslash and Excadrill (Ground/Steel, Sand Force). Excadrill has Rock Slide and Metal Claw.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Water moves hit all three super effectively, and Grass moves hit Krokorok and Sandslash. Roselia is in Lostlorn Forest. Fire and Fighting moves also hit Excadrill super effectively.
        </Tip>
        <GuideRouteCard routeName="lostlorn-forest" gameName="black-2" />
        {findTrainer('Leader Clay') && (
          <TrainerCard trainer={findTrainer('Leader Clay')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Skyla" badge="Jet Badge" />
        <Paragraph>
          Skyla has Swoobat, Skarmory and Swanna. Skarmory (Steel/Flying) is weak only to Fire and Electric. Swanna (Water/Flying) takes 4x damage from Electric.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Electric moves hit all three super effectively. Rock moves hit Swoobat and Swanna but not Skarmory, and Ice moves hit only Swoobat. Joltik is in Chargestone Cave.
        </Tip>
        <GuideRouteCard routeName="chargestone-cave-1f" gameName="black-2" />
        {findTrainer('Leader Skyla') && (
          <TrainerCard trainer={findTrainer('Leader Skyla')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Drayden" badge="Legend Badge" />
        <Paragraph>
          Drayden's whole team has Dragon Tail, which forces you to switch. Haxorus has Mold Breaker and Dragon Dance. Flygon has Levitate, so Ground moves don't affect it, and Druddigon has Sheer Force.
        </Paragraph>
        <Tip>
          <strong>Warning:</strong> Ice moves hit all three super effectively, and Flygon takes 4x. Knock out Haxorus before it uses Dragon Dance.
        </Tip>
        {findTrainer('Leader Drayden') && (
          <TrainerCard trainer={findTrainer('Leader Drayden')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Marlon" badge="Wave Badge" />
        <Paragraph>
          Marlon's Carracosta has Sturdy and Shell Smash, which sharply raises its Attack and Speed. Jellicent (Water/Ghost) has Recover, and Wailord has Rollout and Bounce.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Grass and Electric moves hit all three super effectively, and Grass does 4x to Carracosta. Dark and Ghost moves also hit Jellicent super effectively.
        </Tip>
        {findTrainer('Leader Marlon') && (
          <TrainerCard trainer={findTrainer('Leader Marlon')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four" />
        <Paragraph>
          You can challenge the Elite Four in any order. Marlon's ace is Level 51, and the Elite Four are Level 56 to 58.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Shauntal, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Shauntal's ace is Chandelure. Dark types resist her Ghost moves, but Golurk's Earthquake and Brick Break and Chandelure's Fire Blast still hurt them.
        </Paragraph>
        {findTrainer('Elite Four Shauntal') && (
          <TrainerCard trainer={findTrainer('Elite Four Shauntal')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Grimsley, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting moves hit all four super effectively, and do 4x to Bisharp. Scrafty (Dark/Fighting) takes only 2x from Fighting and Flying moves. Liepard has Fake Out, and Krookodile has Intimidate, Earthquake and Crunch.
        </Paragraph>
        {findTrainer('Elite Four Grimsley') && (
          <TrainerCard trainer={findTrainer('Elite Four Grimsley')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Caitlin, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Dark types are immune to Caitlin's Psychic moves, but Reuniclus's Focus Blast hits them super effectively. Gothitelle has Calm Mind, Psychic, Shadow Ball and Thunderbolt, so knock it out before it sets up.
        </Paragraph>
        {findTrainer('Elite Four Caitlin') && (
          <TrainerCard trainer={findTrainer('Elite Four Caitlin')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Marshal, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Flying and Psychic moves hit all four of Marshal's Pokemon super effectively. If Mienshao's Hi Jump Kick misses, Mienshao takes damage, so Protect and Ghost types punish it. Conkeldurr has Guts and Bulk Up.
        </Paragraph>
        {findTrainer('Elite Four Marshal') && (
          <TrainerCard trainer={findTrainer('Elite Four Marshal')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="champion" title="Champion Iris" />
        <Paragraph>
          Iris has Hydreigon, Druddigon, Aggron, Archeops, Lapras and Haxorus at Level 57 to 59, so no single type covers her team.
        </Paragraph>
        <Tip>
          <strong>Priority target:</strong> Haxorus holds a Focus Sash and has Dragon Dance, Dual Chop and Earthquake. The Sash lets it survive one hit from full HP, so plan two hits, a multi-hit move or a priority move.
        </Tip>
        <Paragraph>
          Ice moves hit Hydreigon, Druddigon, Archeops and Haxorus super effectively. Lapras is on Village Bridge, and Vanilluxe is in Giant Chasm.
        </Paragraph>
        <GuideRouteCard routeName="village-bridge" gameName="black-2" />
        {findTrainer('Champion Iris') && (
          <TrainerCard trainer={findTrainer('Champion Iris')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Consider the Set battle style.</strong> With Shift, the default, the game asks if you want to switch whenever the opponent sends out a new Pokemon. Set skips that free switch.
          </Tip>
          <Tip>
            <strong>Drilbur is in Relic Passage.</strong> You reach it after Clay's gym. It evolves into Excadrill (Ground/Steel).
          </Tip>
          <Tip>
            <strong>Check Hidden Grottos.</strong> Pokemon found in them can have their Hidden Abilities.
          </Tip>
          <Tip>
            <strong>Audino comes from shaking grass.</strong> Rustling grass often holds Audino, which gives a lot of experience.
          </Tip>
          <Tip>
            <strong>Prepare for Iris's Haxorus.</strong> Its Focus Sash means one hit won't take it out from full HP.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="black-2-white-2" />
      <AppFooter />
    </div>
  );
}
