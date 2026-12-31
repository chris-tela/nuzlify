import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './bwData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/black-white';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function BWGuidePage() {
  usePageMeta({
    title: 'Pokemon Black & White Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Black & White. Guaranteed encounters, gym leader teams, N & Ghetsis strategies, starter analysis, and key encounter advice for your Gen 5 Unova Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/black-white',
    ogImage: 'https://nuzlify.com/images/games/black.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Black & White Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Black & White with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Black & White Nuzlocke Guide', 'black-white'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('black');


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
            src="/images/games/black.webp"
            alt="Pokemon Black cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/white.webp"
            alt="Pokemon White cover art"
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
          Pokemon Black & White<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="black" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Black and White start Gen 5. Until you finish the main story, only Pokemon new to Unova appear, so every encounter is a species from this generation.
        </Paragraph>
        <Paragraph>
          TMs no longer break after one use, so you can teach the same TM to your whole team. Team Plasma is the villain team, with N as its public face and Ghetsis behind him.
        </Paragraph>
        <Paragraph>
          After the Elite Four you fight N and then Ghetsis back to back with no chance to heal. Champion Alder is fought only after the story.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Tepig */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Tepig" pokeId={498} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Tepig
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Emboar (Fire/Fighting) has high Attack and HP. Its two types hit Burgh's Bug types and Brycen's Ice types super effectively.
            </p>
          </div>
          {/* Oshawott */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Oshawott" pokeId={501} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Oshawott
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Samurott stays pure Water with balanced stats. Water moves hit Clay's Krokorok and Excadrill super effectively.
            </p>
          </div>
          {/* Snivy */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Snivy" pokeId={495} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Snivy
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Serperior is very fast but has low attacking stats, and Grass is weak to Burgh's Bug types and Skyla's Flying types.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="black-white">
          <Tip>
            <strong>Special spots:</strong> rustling grass, dust clouds, rippling water and flying shadows appear at random while you walk around. Only the encounter on that spot is guaranteed, not the ordinary grass next to it.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Cilan / Chili / Cress" badge="Trio Badge" />
        <Paragraph>
          The Striaton leader you face is the one whose type beats your starter: Chili (Fire) if you chose Snivy, Cress (Water) for Tepig, and Cilan (Grass) for Oshawott. Each has a Level 12 Lillipup and a Level 14 elemental monkey.
        </Paragraph>
        <Tip>
          <strong>Free counter:</strong> A girl in the Dreamyard gives you the monkey that beats your Gym Leader: Panpour if you chose Snivy, Pansage for Tepig, and Pansear for Oshawott.
        </Tip>
        <GuideRouteCard routeName="dreamyard-b1f" gameName="black" generation={5} />
        {findTrainer('Leader Chili') && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {['Leader Cilan', 'Leader Chili', 'Leader Cress'].map((name) => {
              const trainer = findTrainer(name);
              return trainer ? <TrainerCard key={name} trainer={trainer} defaultExpanded={name === 'Leader Chili'} hideActions movesLayout="2x2" /> : null;
            })}
          </div>
        )}

        <SectionHeading id="gym-2" title="Gym 2: Lenora" badge="Basic Badge" />
        <Paragraph>
          Lenora's Herdier has Intimidate, and her Watchog has Hypnosis and Crunch. Both have Retaliate, which doubles in power if one of her Pokemon fainted the turn before, so Watchog's Retaliate hits hard right after Herdier falls.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fighting moves hit both super effectively. Timburr is in Pinwheel Forest's outer area, along with Sawk in Black and Throh in White.
        </Tip>
        <GuideRouteCard routeName="pinwheel-forest-outside" gameName="black" generation={5} />
        {findTrainer('Leader Lenora') && (
          <TrainerCard trainer={findTrainer('Leader Lenora')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Burgh" badge="Insect Badge" />
        <Paragraph>
          Burgh's Leavanny (Bug/Grass) takes 4x damage from Fire and Flying. Dwebble (Bug/Rock) has Smack Down, and Whirlipede (Bug/Poison) has Poison Tail. Rock moves hit all three super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Darumaka is on Route 4 and in the Desert Resort and has Hustle. Pidove (Route 3, Pinwheel Forest) evolves into Tranquill. Tepig's line handles Leavanny and Whirlipede.
        </Tip>
        <GuideRouteCard routeName="unova-route-4" gameName="black" generation={5} />
        {findTrainer('Leader Burgh') && (
          <TrainerCard trainer={findTrainer('Leader Burgh')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Elesa" badge="Bolt Badge" />
        <Paragraph>
          Elesa's two Emolga (Electric/Flying) are immune to Ground moves and have Volt Switch and Aerial Ace. Her ace, Zebstrika, has Flame Charge, which raises its Speed, and Lightningrod, which absorbs Electric moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Rock and Ice moves hit Emolga super effectively. Roggenrola is in Wellspring Cave and Dwebble in the Desert Resort. Sandile (Route 4) is immune to Electric moves and hits Zebstrika super effectively but can't hit Emolga with Ground moves.
        </Tip>
        <GuideRouteCard routeName="desert-resort" gameName="black" generation={5} />
        {findTrainer('Leader Elesa') && (
          <TrainerCard trainer={findTrainer('Leader Elesa')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Clay" badge="Quake Badge" />
        <Paragraph>
          Clay's ace, Excadrill (Ground/Steel), has Sand Rush, Rock Slide and Hone Claws. Krokorok (Ground/Dark) has Moxie, and Palpitoad (Water/Ground) takes 4x damage from Grass.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Water moves hit Krokorok and Excadrill super effectively, and Grass moves hit Krokorok and do 4x to Palpitoad. Ducklett appears in the shadows on Driftveil Drawbridge. Cottonee (Black) and Petilil (White) are in Pinwheel Forest. Fire and Fighting moves also hit Excadrill super effectively.
        </Tip>
        <GuideRouteCard routeName="driftveil-drawbridge" gameName="black" generation={5} />
        {findTrainer('Leader Clay') && (
          <TrainerCard trainer={findTrainer('Leader Clay')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Skyla" badge="Jet Badge" />
        <Paragraph>
          Skyla's Flying types are weak to Electric, Ice and Rock. Swanna (Water/Flying), her ace, takes 4x damage from Electric. Swoobat has Unaware and Heart Stamp, and Unfezant has Air Slash.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Joltik is in Chargestone Cave, and Galvantula's Compound Eyes raises Thunder's accuracy to 91%. Emolga is in Route 5's shaking grass.
        </Tip>
        <GuideRouteCard routeName="chargestone-cave-1f" gameName="black" generation={5} />
        {findTrainer('Leader Skyla') && (
          <TrainerCard trainer={findTrainer('Leader Skyla')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Brycen" badge="Freeze Badge" />
        <Paragraph>
          Brycen's Beartic has Icicle Crash and Swagger. Cryogonal has high Special Defense and low Defense, so physical attacks work best on it. Vanillish has Acid Armor and Mirror Shot.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire, Fighting, Rock and Steel moves hit all three super effectively. Darmanitan, Darumaka's evolution, and Emboar both hit hard here.
        </Tip>
        <GuideRouteCard routeName="twist-mountain-b1f-3f" gameName="black" generation={5} />
        {findTrainer('Leader Brycen') && (
          <TrainerCard trainer={findTrainer('Leader Brycen')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Drayden / Iris" badge="Legend Badge" />
        <Paragraph>
          You face Drayden in Black and Iris in White, with the same three Pokemon: Fraxure, Druddigon and Haxorus. Haxorus and Fraxure both have Dragon Dance. Drayden's Druddigon has Rough Skin, which damages Pokemon that make contact with it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ice and Dragon moves hit all three super effectively. Vanillite is in Cold Storage and on Route 6. Knock out Haxorus before it uses Dragon Dance.
        </Tip>
        <GuideRouteCard routeName="dragonspiral-tower-outside" gameName="black" generation={5} />
        {findTrainer('Leader Drayden') && (
          <TrainerCard trainer={findTrainer('Leader Drayden')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="n-ghetsis" title="N & Ghetsis" />
        <Paragraph>
          After the Elite Four, N's Castle rises. N battles you with his legendary dragon, and Ghetsis challenges you right after with no chance to heal.
        </Paragraph>
        <Tip>
          <strong>N's team:</strong> You catch the other legendary dragon just before N's battle, and you can use it against him. N also has Zoroark, which disguises itself with Illusion, plus Carracosta, Vanilluxe, Archeops and Klinklang.
        </Tip>
        {findTrainer('N 5') && (
          <TrainerCard trainer={findTrainer('N 5')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        <Tip>
          <strong>Ghetsis:</strong> Ghetsis's Hydreigon (Dragon/Dark) is Level 54 with Dragon Pulse, Surf, Fire Blast and Focus Blast. Deino's line doesn't reach Hydreigon until Level 64. Cofagrigus has Mummy, which replaces the ability of any Pokemon that makes contact with it, and Eelektross has Levitate, so it has no weaknesses.
        </Tip>
        {findTrainer('Team Plasma Ghetsis') && (
          <TrainerCard trainer={findTrainer('Team Plasma Ghetsis')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          You can challenge the Elite Four in any order: Shauntal (Ghost), Grimsley (Dark), Caitlin (Psychic) and Marshal (Fighting). Their Pokemon are Level 48 to 50.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Shauntal, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Normal types are immune to Shauntal's Ghost moves, and Dark types resist them. Her ace, Chandelure (Ghost/Fire), has Fire Blast and Psychic. Cofagrigus has Mummy and Will-O-Wisp, Golurk has Curse and Earthquake, and Jellicent's Cursed Body can disable the move you hit it with.
        </Paragraph>
        {findTrainer('Elite Four Shauntal') && (
          <TrainerCard trainer={findTrainer('Elite Four Shauntal')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Grimsley, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting moves hit all four of Grimsley's Pokemon super effectively, and do 4x to Bisharp. Lowering Bisharp's stats triggers Defiant and raises its Attack, so keep Intimidate away from it. Scrafty's Moxie raises its Attack every time it knocks something out. Krookodile has Intimidate and Earthquake.
        </Paragraph>
        {findTrainer('Elite Four Grimsley') && (
          <TrainerCard trainer={findTrainer('Elite Four Grimsley')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Marshal, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Marshal's Conkeldurr has Sheer Force, Hammer Arm and Stone Edge, and Mienshao has Jump Kick, U-turn and Rock Slide. Flying and Psychic moves hit all four super effectively. Sigilyph (Psychic/Flying) is in the Desert Resort.
        </Paragraph>
        {findTrainer('Elite Four Marshal') && (
          <TrainerCard trainer={findTrainer('Elite Four Marshal')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Caitlin, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Dark types are immune to Caitlin's Psychic moves, but Reuniclus has Focus Blast. Reuniclus has Magic Guard, and Musharna has Reflect. Sigilyph has Ice Beam, and Gothitelle has Calm Mind and Thunderbolt.
        </Paragraph>
        {findTrainer('Elite Four Caitlin') && (
          <TrainerCard trainer={findTrainer('Elite Four Caitlin')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Alder, <TypeBadgeInline type="Bug" />
        </h3>
        <Paragraph>
          Alder is fought only after the story, with Level 75 to 77 Pokemon. His ace, Volcarona (Bug/Fire), has Quiver Dance, which raises Special Attack, Special Defense and Speed, and takes 4x damage from Rock. He also has Accelgor, Escavalier, Bouffalant, Druddigon and Vanilluxe.
        </Paragraph>
        {findTrainer('Champion Alder') && (
          <TrainerCard trainer={findTrainer('Champion Alder')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rivals" title="Rivals" />
        <Paragraph>
          Black and White give you two rivals, Cheren and Bianca. Both fight you several times with teams built around their starters.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Cheren
        </h3>
        <Paragraph>
          Cheren's last battle before the Elite Four is on Route 10. His team is Level 43 to 45, and every Pokemon holds an item.
        </Paragraph>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Cheren 7').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bianca
        </h3>
        <Paragraph>
          Bianca's last battle before the Elite Four is on Route 8, with a team of Level 38 to 40.
        </Paragraph>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Bianca 5').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Only Unova Pokemon until the postgame.</strong> Drilbur (Wellspring Cave) becomes Excadrill, Darumaka becomes Darmanitan, Sandile becomes Krookodile and Joltik becomes Galvantula.
          </Tip>
          <Tip>
            <strong>TMs are reusable.</strong> Teach Earthquake or Ice Beam to as many Pokemon as you like.
          </Tip>
          <Tip>
            <strong>Save your best for Ghetsis.</strong> You can't heal between N and Ghetsis, so beat N without spending your strongest Pokemon or best items.
          </Tip>
          <Tip>
            <strong>Audino comes from shaking grass.</strong> Rustling grass often holds Audino, which gives a lot of experience.
          </Tip>
          <Tip>
            <strong>Plan an answer to Hydreigon.</strong> Ghetsis's Level 54 Hydreigon takes super effective damage from Fighting, Ice, Dragon and Bug moves.
          </Tip>
          <Tip>
            <strong>Drilbur is in Wellspring Cave.</strong> It evolves into Excadrill (Ground/Steel) at Level 31.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="black-white" />
      <AppFooter />
    </div>
  );
}
