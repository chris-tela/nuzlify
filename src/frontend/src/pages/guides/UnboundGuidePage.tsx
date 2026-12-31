import { useState } from 'react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { GuideRouteCard } from './GuideRouteCard';
import { TABLE_OF_CONTENTS, LEVEL_CAPS } from './unboundData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/unbound';
import { SpriteImg, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const DIFFICULTIES = ['Difficult', 'Expert', 'Insane'] as const;
type Difficulty = typeof DIFFICULTIES[number];

export function UnboundGuidePage() {
  const [difficulty, setDifficulty] = useState<Difficulty>('Difficult');

  usePageMeta({
    title: 'Pokemon Unbound Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Unbound. Guaranteed encounters, gym leader teams for Difficult, Expert, and Insane difficulties, Elite Four strategies, starter analysis, and tips for surviving the Borrius region.',
    canonical: 'https://nuzlify.com/guides/unbound',
    ogImage: 'https://nuzlify.com/images/games/unbound.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Unbound Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Unbound with guaranteed encounters, gym leader teams, difficulty breakdowns, and strategies.',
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
      buildGuideBreadcrumb('Pokemon Unbound Nuzlocke Guide', 'unbound'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('unbound', difficulty);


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
            src="/images/games/unbound.webp"
            alt="Pokemon Unbound cover art"
            style={{
              width: '180px',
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
          Pokemon Unbound<br />Nuzlocke Guide
        </h1>
      </section>

      {/* Main content */}
      <main style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '0 24px 64px',
      }}>
        <article>
        {/* Difficulty toggle */}
        <div className="card" style={{ padding: '12px 16px', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            Showing teams for:
          </span>
          <div style={{ display: 'flex', gap: '6px' }}>
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                style={{
                  fontSize: '0.78rem',
                  padding: '5px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '2px solid var(--color-pokemon-primary)',
                  backgroundColor: difficulty === d ? 'var(--color-pokemon-primary)' : 'transparent',
                  color: difficulty === d ? '#FFF' : 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  fontWeight: 700,
                  transition: 'all 0.15s ease',
                }}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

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

        <StartNuzlockeButton gameVersion="unbound" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Pokemon Unbound is a GBA hack set in the Borrius region, with Pokemon from every generation and Mega Evolution. You fight Team Shadow, led by Zeph.
        </Paragraph>
        <Paragraph>
          Unbound has four difficulties: Vanilla, Difficult, Expert and Insane. They change trainer teams, AI and item access. On Expert and above, boss Pokemon have held items and EV spreads.
        </Paragraph>
        <Paragraph>
          Every gym has a battlefield effect, such as fog, an Inverse Battle or Pokemon devolving instead of fainting.
        </Paragraph>

        <SectionHeading id="difficulty" title="Difficulty Modes" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', margin: '16px 0' }}>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Vanilla</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Similar to official Pokemon games. Standard AI, smaller boss teams, lower level caps. Good for a first Nuzlocke or casual play.
            </p>
          </div>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Difficult</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Smarter AI with better team compositions. Higher level caps and tighter resource management. The recommended starting point for experienced Nuzlockers.
            </p>
          </div>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Expert</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Competitive-grade teams with held items, coverage moves, and Mega Evolutions. AI predicts switches and exploits type matchups.
            </p>
          </div>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Insane</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              The ultimate challenge. Perfect teams, ruthless AI, and brutal restrictions. Near-impossible Nuzlocke experience.
            </p>
          </div>
        </div>
        <Tip>
          Level caps in this guide use the format Vanilla / Difficult and above. Use the toggle above to switch between the Difficult, Expert and Insane teams.
        </Tip>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          You choose Beldum, Gible or Larvitar, all at Level 10, and your rival takes one of the others: Gible if you pick Beldum, Larvitar if you pick Gible, and Beldum if you pick Larvitar.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Gible" pokeId={443} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Gible</div>
            <StarterTypes types={['Dragon', 'Ground']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Garchomp is one of the most dominant offensive threats in any Pokemon game. Gets Fire Fang early for Gym 1 (Grass), and Dragon/Ground STAB coverage is nearly unresisted. The safest Nuzlocke pick.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Beldum" pokeId={374} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Beldum</div>
            <StarterTypes types={['Steel', 'Psychic']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Metagross has 9 resistances and 1 immunity with excellent bulk and power. Steel/Psychic typing provides consistent defensive utility. Slow to get going (Beldum only learns Take Down) but pays off massively.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Larvitar" pokeId={246} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Larvitar</div>
            <StarterTypes types={['Rock', 'Ground']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Tyranitar is extremely powerful with Sand Stream, but Larvitar is 4x weak to Grass, Gym 1 is a Grass gym. Many common weaknesses (Water, Fighting, Ground, Steel, Grass). High risk, high reward.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="unbound" />

        <SectionHeading id="gym-1" title="Gym 1: Mirskle (Grass)" levelCap={`${LEVEL_CAPS['gym-1'].vanilla}/${LEVEL_CAPS['gym-1'].difficult}`} />
        <Paragraph>
          Mirskle's Dresco Town gym is a Double Battle. Her team mixes Grass and Fairy types, led by Floette and Gloom.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> Fog lowers every Pokemon's accuracy by 40%. Defog removes it, and moves that never miss, like Swift and Aerial Ace, ignore it.</Tip>
        <Tip><strong>Key strategy:</strong> Fire, Ice, Poison and Flying moves hit her Grass types super effectively, and Poison and Steel moves hit her Fairy types. Larvitar takes 4x damage from Grass.</Tip>
        <GuideRouteCard routeName="route 1" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="route 2" gameName="unbound" generation={10} />
        {findTrainer('1. Mirskle') && <TrainerCard trainer={findTrainer('1. Mirskle')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-2" title="Gym 2: Vega (Dark)" levelCap={`${LEVEL_CAPS['gym-2'].vanilla}/${LEVEL_CAPS['gym-2'].difficult}`} />
        <Paragraph>
          Vega's Crater Town gym uses Dark types, including Weavile, Absol and Honchkrow. On Insane her Absol is a Mega Absol.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> Negative emotions damage the active Pokemon by about 6% of its max HP each turn. Dark, Psychic and Ghost types are immune, as are Pokemon with Oblivious, Unaware or Magic Guard.</Tip>
        <Tip><strong>Key strategy:</strong> Fighting, Bug and Fairy moves hit Dark types super effectively, but Honchkrow is Dark/Flying, so Fighting and Bug moves do only neutral damage to it. Weavile has Ice Shard.</Tip>
        <GuideRouteCard routeName="route 3" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="route 4" gameName="unbound" generation={10} />
        {findTrainer('2. Vega') && <TrainerCard trainer={findTrainer('2. Vega')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-3" title="Gym 3: Alice (Flying)" levelCap={`${LEVEL_CAPS['gym-3'].vanilla}/${LEVEL_CAPS['gym-3'].difficult}`} />
        <Paragraph>
          Alice's Blizzard City gym uses Flying types, including Gliscor, which takes 4x from Ice, and Crobat. On Expert she has a Mega Pinsir.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> A Tailwind doubles the Speed of every Flying type on the field. On higher difficulties, Strong Winds also weaken super effective hits on Flying types.</Tip>
        <Tip><strong>Key strategy:</strong> Ice moves hit most of her team, and do 4x to Gliscor. Electric moves hit most of the team too, but Gliscor is immune to them.</Tip>
        <GuideRouteCard routeName="route 5" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="icicle cave" gameName="unbound" generation={10} />
        {findTrainer('3. Alice') && <TrainerCard trainer={findTrainer('3. Alice')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-4" title="Gym 4: Mel (Normal)" levelCap={`${LEVEL_CAPS['gym-4'].vanilla}/${LEVEL_CAPS['gym-4'].difficult}`} />
        <Paragraph>
          Mel's Fallshore City gym is an Inverse Battle, where type matchups are reversed.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> In an Inverse Battle, super effective hits become not very effective and the reverse. Fighting moves do less damage to Normal types, and Ghost moves now hit them.</Tip>
        <Tip><strong>Key strategy:</strong> Moves that are normally weak against Normal types, Rock, Steel and Ghost, are your best attacks here.</Tip>
        <GuideRouteCard routeName="route 6" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="route 7" gameName="unbound" generation={10} />
        {findTrainer('4. Mel') && <TrainerCard trainer={findTrainer('4. Mel')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="maxima" title="Successor Maxima" levelCap={`${LEVEL_CAPS['maxima'].vanilla}/${LEVEL_CAPS['maxima'].difficult}`} />
        <Paragraph>
          Between the fourth and fifth gyms, Successor Maxima battles you at Tarmigan Mansion. Beating her gives you the Mega Keystone, so you can Mega Evolve for the rest of the game.
        </Paragraph>
        <Tip>Maxima's team is as strong as a gym leader's, so prepare as you would for a gym.</Tip>
        {findTrainer('Successor Maxima') && <TrainerCard trainer={findTrainer('Successor Maxima')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-5" title="Gym 5: Galavan (Electric)" levelCap={`${LEVEL_CAPS['gym-5'].vanilla}/${LEVEL_CAPS['gym-5'].difficult}`} />
        <Paragraph>
          Galavan's Dehara City gym is a Double Battle. His team includes Bronzong with Trick Room, Alolan Golem, Lanturn and a Mega Ampharos.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> Electric and Steel types on the field float, so they are immune to Ground moves. Gravity turns this off.</Tip>
        <Tip><strong>Key strategy:</strong> His whole team is Electric or Steel, so all of it floats. Gravity lets your Ground moves hit again. Fire moves hit Bronzong and do 4x to Escavalier, and Water moves hit Alolan Golem.</Tip>
        <GuideRouteCard routeName="route 8" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="frost mountain" gameName="unbound" generation={10} />
        {findTrainer('5. Galavan') && <TrainerCard trainer={findTrainer('5. Galavan')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-6" title="Gym 6: Big Mo (Fighting)" levelCap={`${LEVEL_CAPS['gym-6'].vanilla}/${LEVEL_CAPS['gym-6'].difficult}`} />
        <Paragraph>
          Big Mo's Antisis City gym uses Fighting types, and its field disables your Flying, Psychic and Fairy moves.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> The game disables whichever of Flying, Psychic or Fairy moves is most common in your moveset. Ties go Flying, then Psychic, then Fairy.</Tip>
        <Tip><strong>Key strategy:</strong> Ghost types are immune to Fighting moves, and Poison types resist them. His team also has non-Fighting types like Mudsdale, Snorlax and Wailord.</Tip>
        <GuideRouteCard routeName="route 11" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="route 12" gameName="unbound" generation={10} />
        {findTrainer('6. Big Mo') && <TrainerCard trainer={findTrainer('6. Big Mo')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-7" title="Gym 7: Tessy (Water)" levelCap={`${LEVEL_CAPS['gym-7'].vanilla}/${LEVEL_CAPS['gym-7'].difficult}`} />
        <Paragraph>
          Tessy's Polder Town gym changes each Pokemon's type to match its first two moves, for both sides, and it rains during the battle.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> Each Pokemon sent out takes the types of its first two moves.</Tip>
        <Tip><strong>Key strategy:</strong> Reorder your moves before the battle so your first two give you useful types. Her Pokemon change type too, so check their first two moves on the trainer cards.</Tip>
        <GuideRouteCard routeName="route 15" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="route 16" gameName="unbound" generation={10} />
        {findTrainer('7. Tessy') && <TrainerCard trainer={findTrainer('7. Tessy')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="gym-8" title="Gym 8: Benjamin (Bug)" levelCap={`${LEVEL_CAPS['gym-8'].vanilla}/${LEVEL_CAPS['gym-8'].difficult}`} />
        <Paragraph>
          Benjamin's Redwood Village gym makes Pokemon devolve instead of fainting, so a Scizor comes back as Scyther. Mega Evolution doesn't count as a stage.
        </Paragraph>
        <Tip><strong>Gimmick:</strong> A Pokemon that would faint devolves instead, and you have to knock out every stage. A devolved Pokemon can't use moves that need its evolved form.</Tip>
        <Tip><strong>Key strategy:</strong> Fire moves hit his Bug types super effectively, but Araquanid's Water Bubble halves Fire damage, and Drapion and Flygon aren't Bug types. Conserve PP and healing items.</Tip>
        <GuideRouteCard routeName="route 18" gameName="unbound" generation={10} />
        <GuideRouteCard routeName="redwood forest" gameName="unbound" generation={10} />
        {findTrainer('8. Benjamin') && <TrainerCard trainer={findTrainer('8. Benjamin')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="elite-four" title="Elite Four & Champion" levelCap={`${LEVEL_CAPS['elite-four'].vanilla}/${LEVEL_CAPS['elite-four'].difficult}`} />
        <Paragraph>
          Each Elite Four member has a battlefield effect, and Jax ends the League with a Double Battle. Plan your items across all five fights.
        </Paragraph>

        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          E4 Moleman, Ground
        </h3>
        <Paragraph>
          Moleman's fight is a Double Battle in a permanent Vicious Sandstorm. Excadrill and Sandslash have Sand Rush, and Landorus-Therian has Intimidate.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Water and Grass moves hit most of his team super effectively. Quagsire's Water Absorb takes Water moves, so use Grass on it. Flygon, Gliscor and Landorus aren't hit by Ground moves.</Tip>
        {findTrainer('Elite Four Moleman') && <TrainerCard trainer={findTrainer('Elite Four Moleman')!} defaultExpanded hideActions movesLayout="2x2" />}

        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          E4 Elias, Ghost
        </h3>
        <Paragraph>
          Elias's field has a Shadowy Veil. Mimikyu's Disguise absorbs one hit, Aegislash has King's Shield, and Mega Banette has Prankster.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Dark types resist Ghost moves and hit Ghost types super effectively. Don't use contact moves into King's Shield, which lowers the attacker's Attack.</Tip>
        {findTrainer('Elite Four Elias') && <TrainerCard trainer={findTrainer('Elite Four Elias')!} defaultExpanded hideActions movesLayout="2x2" />}

        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          E4 Arabella, Fairy
        </h3>
        <Paragraph>
          Arabella's field has permanent Misty Terrain, which halves Dragon damage and prevents status on grounded Pokemon. Ribombee opens with Sticky Web and both screens, and Mega Mawile has Huge Power.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Poison moves hit all of her team but Mega Mawile super effectively, and Mawile (Steel/Fairy) is immune to them, so use Fire or Ground on it. Knock out Ribombee quickly, and use priority or fast special attackers on Mega Mawile.</Tip>
        {findTrainer('Elite Four Arabella') && <TrainerCard trainer={findTrainer('Elite Four Arabella')!} defaultExpanded hideActions movesLayout="2x2" />}

        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          E4 Penny, Dragon
        </h3>
        <Paragraph>
          Penny's fight is a Double Battle with a double-rainbow field. Mega Sceptile has Technician, and her team includes Kommo-o, Hydreigon, Goodra and Latias.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Ice moves hit all six super effectively and do 4x to Mega Sceptile. Fairy moves do 4x to Kommo-o and Hydreigon.</Tip>
        {findTrainer('Elite Four Penny') && <TrainerCard trainer={findTrainer('Elite Four Penny')!} defaultExpanded hideActions movesLayout="2x2" />}

        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          Champion Jax
        </h3>
        <Paragraph>
          Jax's fight is a Double Battle. Mega Salamence has Aerilate, Hitmontop has Fake Out and Intimidate, Gastrodon's Storm Drain draws in Water moves, and Magnezone holds an Air Balloon.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Moves that hit both opponents, like Rock Slide and Earthquake, matter in doubles. Ice moves do 4x to Mega Salamence. Knock out Gastrodon early so your Water moves can hit.</Tip>
        {findTrainer('Pokemon Trainer Jax') && <TrainerCard trainer={findTrainer('Pokemon Trainer Jax')!} defaultExpanded hideActions movesLayout="2x2" />}

        <SectionHeading id="shadows" title="The Shadows" />
        <Paragraph>
          Team Shadow is led by Zeph, with admins Marlon and Ivory. You face them at Cinder Volcano, Thundercap Mountain, Route 9 and the Shadow Base, and later fight the Light of Ruin at Crystal Peak.
        </Paragraph>
        {findTrainer('Team Shadow Admin Marlon & Team Shadow Grunt') && <TrainerCard trainer={findTrainer('Team Shadow Admin Marlon & Team Shadow Grunt')!} hideActions movesLayout="2x2" />}
        {findTrainer('Team Shadow Admin Ivory') && <TrainerCard trainer={findTrainer('Team Shadow Admin Ivory')!} hideActions movesLayout="2x2" />}
        {findAllTrainers('Team Shadow Boss Zeph').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        {findTrainer('Team Shadow Admin Ivory & Team Shadow Grunt') && <TrainerCard trainer={findTrainer('Team Shadow Admin Ivory & Team Shadow Grunt')!} hideActions movesLayout="2x2" />}
        {findTrainer('Team Shadow Admin Marlon') && <TrainerCard trainer={findTrainer('Team Shadow Admin Marlon')!} hideActions movesLayout="2x2" />}
        {findTrainer('Ex Shadow Admin Marlon 3') && <TrainerCard trainer={findTrainer('Ex Shadow Admin Marlon 3')!} hideActions movesLayout="2x2" />}
        <Tip>Marlon's Zapdos at Thundercap Mountain is Level 39 on Difficult and Level 41 on Expert. Rock and Ice moves hit it super effectively, and Lightning Rod draws in its Electric moves.</Tip>

        {/* Light of Ruin */}
        {findTrainer('Team Light of Ruin Agent Vega & Grunt') && <TrainerCard trainer={findTrainer('Team Light of Ruin Agent Vega & Grunt')!} hideActions movesLayout="2x2" />}
        {findAllTrainers('Team Light of Ruin Leader Aklove').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        {findTrainer('Team Light of Ruin Admin Ivory 3') && <TrainerCard trainer={findTrainer('Team Light of Ruin Admin Ivory 3')!} hideActions movesLayout="2x2" />}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival battles you at Frozen Heights, Icicle Cave, Frost Mountain, Route 12 and Cootes Bog, with a team that depends on your starter. The teams for your starter are shown below.
        </Paragraph>
        <Tip><strong>Prepare for every rival battle.</strong> Save first and reach the level cap.</Tip>
        {findAllTrainers('Rival').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <Tip><strong>Read the gimmick before each gym.</strong> Each gym's field effect changes how the battle works, especially Mel's Inverse Battle and Tessy's type changes.</Tip>
        <Tip><strong>Get the Mega Keystone.</strong> Beating Maxima at Tarmigan Mansion unlocks Mega Evolution, and many later bosses use it.</Tip>
        <Tip><strong>Plan the Elite Four as one run.</strong> Moleman's sandstorm wears your team down, Arabella's Sticky Web lowers Speed, and Jax's fight is a Double Battle.</Tip>
        <Tip><strong>EV training helps on higher difficulties.</strong> Boss Pokemon on Expert and Insane have EV spreads.</Tip>
        <Tip><strong>Benjamin's gym takes extra knockouts.</strong> Every Pokemon devolves instead of fainting, so bring high-PP moves and healing.</Tip>
        <Tip><strong>Big Mo disables your counters.</strong> Your most common Flying, Psychic or Fairy moves are turned off. Ghost types and Pokemon that resist Fighting still work.</Tip>
        </article>
      </main>

      <RelatedLinks currentSlug="unbound" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
