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
import { TABLE_OF_CONTENTS, LEVEL_CAPS, DIFFICULTIES, type Difficulty } from './bb2vw2ReduxData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/blaze-black-2-volt-white-2-redux';
import { SpriteImg, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

// Both versions share every boss; Blaze Black 2 Redux carries the shared rows.
const GAME = 'blaze-black-2-redux';
const SLUG = 'blaze-black-2-volt-white-2-redux';
// Redux updates species to their Gen 8 typings and adds the Fairy type.
const GEN = 8;

export function BB2VW2ReduxGuidePage() {
  const [difficulty, setDifficulty] = useState<Difficulty>('Challenge');

  usePageMeta({
    title: 'Pokemon Blaze Black 2 & Volt White 2 Redux Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Blaze Black 2 and Volt White 2 Redux. Guaranteed encounters, gym leader teams for Easy, Normal, and Challenge modes, level caps, Elite Four strategies, and starter analysis.',
    canonical: `https://nuzlify.com/guides/${SLUG}`,
    ogImage: 'https://nuzlify.com/images/games/blaze-black-2-redux.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Blaze Black 2 & Volt White 2 Redux Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Blaze Black 2 and Volt White 2 Redux with guaranteed encounters, gym leader teams per difficulty, level caps, and strategies.',
        datePublished: '2026-09-26',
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
      buildGuideBreadcrumb('Pokemon Blaze Black 2 & Volt White 2 Redux Nuzlocke Guide', SLUG),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers(GAME, difficulty.toLowerCase());


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  const findAllTrainers = (name: string, location?: string): Trainer[] => {
    if (!trainers) return [];
    return trainers.filter(t => t.trainer_name === name && (!location || t.location === location));
  };

  const cap = (id: string) => `${LEVEL_CAPS[id][difficulty]}`;

  const renderLeader = (name: string, expanded = true) => {
    const trainer = findTrainer(name);
    return trainer && <TrainerCard trainer={trainer} defaultExpanded={expanded} hideActions movesLayout="2x2" />;
  };

  const renderAll = (name: string, location?: string, expandFirst = true) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {findAllTrainers(name, location).map((trainer, i) => (
        <TrainerCard key={trainer.id} trainer={trainer} defaultExpanded={expandFirst && i === 0} hideActions movesLayout="2x2" />
      ))}
    </div>
  );

  const subHeading = (title: string) => (
    <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
      {title}
    </h3>
  );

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
          {['blaze-black-2-redux', 'volt-white-2-redux'].map((img) => (
            <img
              key={img}
              src={`/images/games/${img}.webp`}
              alt={`${img === 'blaze-black-2-redux' ? 'Blaze Black 2' : 'Volt White 2'} Redux cover art`}
              style={{
                width: '140px',
                height: 'auto',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-lg)',
              }}
            />
          ))}
        </div>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Blaze Black 2 &amp; Volt White 2 Redux<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion={GAME} />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Blaze Black 2 and Volt White 2 Redux is a remake of Drayano's original Black 2 and White 2 hack, made with Drayano. All 649 Pokemon can be caught, the Fairy type and the Gen 6 Steel type changes are added, and Pokemon have modern stats, typings and abilities.
        </Paragraph>
        <Paragraph>
          Every Pokemon can be fully evolved by the League. Trade evolutions use a new Link Cable item, Cut trees and Flash are gone, fishing always gets an encounter, and there are an EV trainer and a level trainer. All TMs are available by the League, Clay Tunnel opens early, fossils can be revived at the Desert Resort, and Hoenn leaders including Roxanne, Brawly and Winona return.
        </Paragraph>
        <Paragraph>
          Redux comes in two versions. Complete adds ability, moveset and type changes, such as Grass/Dragon Serperior and Technician Weavile. Classic keeps Pokemon as they are in Gen 8.
        </Paragraph>

        <SectionHeading id="difficulty" title="Difficulty Modes" />
        <Paragraph>
          After talking to the Key Bearer at the start, you choose one of three difficulties. The wiki recommends keeping one difficulty, because switching to a lower one for a Challenge mode battle can break scripts.
        </Paragraph>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px', margin: '16px 0' }}>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Easy</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Same teams as Normal, with lower levels and weaker AI. A relaxed way to see the new Unova.
            </p>
          </div>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Normal</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Equivalent to Renegade Platinum. Mostly Single Battles, with gym leaders starting on smaller teams and building up to six.
            </p>
          </div>
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Challenge</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Full teams of six from the first gym and a mix of Single, Double, and Triple Battles. Regular trainers scale with your badges (up to +7 levels), bosses don't use items, and you're healed before most important battles.
            </p>
          </div>
        </div>
        <Tip>
          Use the toggle above to switch teams and level caps between Easy, Normal and Challenge. Descriptions below are for Challenge unless noted. Challenge also has exclusive battles, including Lance and a Double Battle against Lenora and her husband.
        </Tip>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          Bianca gives you your starter. It holds an Oran Berry and has its first ability, which in Complete is Contrary for Snivy, Sheer Force for Tepig and Shell Armor for Oshawott. The typings below are Complete; in Classic the starters keep their usual types.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Tepig" pokeId={498} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Tepig</div>
            <StarterTypes types={['Fire', 'Ground']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Pignite and Emboar become Fire/Ground in Complete. Ground hits Roxie's Poison team, Fire hits Burgh's Bugs, and Ground is immune to most of Elesa's Electric attacks. Watch out for Clay and Marlon, since Water is 4x effective.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Oshawott" pokeId={501} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Oshawott</div>
            <StarterTypes types={['Water', 'Fighting']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Dewott and Samurott become Water/Fighting in Complete, which is great against Cheren's Normal types and Clay's Ground team. Roxie's Poison types resist Fighting, and Elesa and Skyla are bad matchups.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Snivy" pokeId={495} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Snivy</div>
            <StarterTypes types={['Grass', 'Dragon']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Servine and Serperior become Grass/Dragon, and Contrary turns Leaf Storm into a boost. It is strong against Elesa, Clay, and Marlon, but Roxie, Burgh, and Skyla all hit Grass super effectively early on.
            </p>
          </div>
        </div>
        <Tip>You can get more starters. The Kanto starters are in Virbank City, the Johto starters on the top floor of Castelia's Battle Company, the Hoenn starters in Anville Town and the Sinnoh starters in Driftveil City. An elemental monkey that your starter beats is a gift in Floccesy Town.</Tip>

        <GuaranteedEncounters data={guaranteed} slug="blaze-black-2-volt-white-2-redux">
          <Tip>
            <strong>Special spots:</strong> rustling grass, dust clouds and rippling water appear at random while you walk around. Only the encounter on that spot is guaranteed, not the ordinary grass next to it.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Cheren (Normal)" badge="Basic Badge" levelCap={cap('gym-1')} />
        <Paragraph>
          On Challenge, Cheren has six Pokemon at Level 13 to 14, and all of them have Work Up. Aipom has Skill Link, Double Hit and Fake Out, Lillipup has Retaliate, and Porygon has Trace. On Easy and Normal he has four.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fighting moves hit most of his team super effectively, and a Muscle Band is available before this gym. Knock his Pokemon out before Work Up boosts add up. Roxanne is an optional battle in Aspertia City with fossil Pokemon.</Tip>
        <GuideRouteCard routeName="route 19" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 20" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="floccesy ranch" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER CHEREN')}

        <SectionHeading id="gym-2" title="Gym 2: Roxie (Poison)" badge="Toxic Badge" levelCap={cap('gym-2')} />
        <Paragraph>
          Five of Roxie's six have Venoshock, which doubles in power against a poisoned target, and Trubbish sets Toxic Spikes, which poisons Pokemon as they switch in. Whirlipede has Speed Boost, and Trubbish has Aftermath and Explosion. Brycen battles you in Virbank after this with an Ice team.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Psychic moves hit all six super effectively. Steel types can't be poisoned. Knock out Trubbish before it sets Toxic Spikes, or switch in a grounded Poison type, which removes them.</Tip>
        <GuideRouteCard routeName="aspertia city" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="virbank city" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="virbank complex - outside" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="virbank complex - inside" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER ROXIE')}
        {renderLeader('BRYCEN', false)}

        <SectionHeading id="gym-3" title="Gym 3: Burgh (Bug)" badge="Insect Badge" levelCap={cap('gym-3')} />
        <Paragraph>
          On Challenge, Burgh's fight is a Double Battle. Masquerain has Intimidate and Soak, Vespiquen also has Intimidate, Heracross has Moxie and Helping Hand, and Leavanny has Swords Dance and a Focus Sash. Hugh battles you in the Castelia Sewers before this.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fire, Flying and Rock moves hit most of his team, and Fire does 4x to Escavalier. With two Intimidate users, special attackers work better. Soak turns your Pokemon pure Water, so be ready to switch.</Tip>
        <GuideRouteCard routeName="route 4" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="castelia sewers" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="castelia city gardens" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="relic passage" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER BURGH')}

        <SectionHeading id="gym-4" title="Gym 4: Elesa (Electric)" badge="Bolt Badge" levelCap={cap('gym-4')} />
        <Paragraph>
          On Challenge, Elesa's fight is a Triple Battle. Emolga, Electivire and Zebstrika have Motor Drive, Raichu and Stunfisk have Lightning Rod, and Lanturn has Volt Absorb, so your Electric moves get absorbed. Zebstrika has Flare Blitz and High Horsepower, and Lanturn has Tail Glow.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Ground types are the base of your team here, but Emolga is Flying and Raichu holds an Air Balloon, so Ground moves miss them. Stunfisk (Ground/Electric) is weak to Water, Grass, Ice and Ground. Moves that hit several opponents matter more in a Triple Battle.</Tip>
        <GuideRouteCard routeName="desert resort" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="relic castle" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 16" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="lostlorn forest" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 5" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER ELESA')}

        <SectionHeading id="gym-5" title="Gym 5: Clay (Ground)" badge="Quake Badge" levelCap={cap('gym-5')} />
        <Paragraph>
          Clay has Garchomp, Excadrill with an Air Balloon and Sand Rush, Mamoswine, Seismitoad with Water Absorb, Nidoking with Sheer Force and a Life Orb, and Torterra with Shell Smash and Rock Head Head Smash. Garchomp, Mamoswine and Seismitoad hold berries that halve one super effective hit.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Water, Grass and Ice moves hit most of his team. Ice does 4x to Garchomp and Torterra, and Grass does 4x to Seismitoad. Knock out Torterra before it uses Shell Smash, and pop Excadrill's Air Balloon before using Ground moves on it.</Tip>
        <GuideRouteCard routeName="driftveil drawbridge charizard bridge" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 6" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="clay tunnel" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER CLAY')}

        <SectionHeading id="gym-6" title="Gym 6: Skyla (Flying)" badge="Jet Badge" levelCap={cap('gym-6')} />
        <Paragraph>
          On Challenge, Skyla's fight is a Double Battle. Jumpluff has Prankster, so its Tailwind and Sleep Powder go first. Pidgeot has No Guard Hurricane, Aerodactyl has Head Smash and a Focus Sash, and Gliscor has Poison Heal. Colress battles you at Twist Mountain before her.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Electric, Rock and Ice moves hit most of her team. Knock out Jumpluff first to stop Tailwind and sleep. Gliscor is immune to Electric and takes 4x from Ice.</Tip>
        <GuideRouteCard routeName="mistralton cave" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="chargestone cave" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 7" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="celestial tower" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER SKYLA')}

        <SectionHeading id="gym-7" title="Gym 7: Drayden (Dragon)" badge="Legend Badge" levelCap={cap('gym-7')} />
        <Paragraph>
          Before Opelucid, Bianca battles you on Reversal Mountain with the three Unova starters, and Winona battles you in Opelucid. Drayden's fight is a Double Battle on Challenge, with Latias, Haxorus (Mold Breaker), Salamence (Intimidate, Dragon Dance), Flygon with Quiver Dance, Sceptile with Unburden and a Focus Sash, and Charizard.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Ice and Fairy moves work best. Haxorus holds a Haban Berry and Salamence a Yache Berry, which halve their first super effective hit. Latias has Tailwind. In Complete, Charizard is Fire/Dragon and takes neutral damage from Ice and Fairy, so use Rock or Ground on it. Flygon is Bug/Dragon and Sceptile is Grass/Dragon, so Ice does 4x to Sceptile.</Tip>
        <GuideRouteCard routeName="reversal mountain" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="strange house" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="undella bay" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 14" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="abundant shrine" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 13" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 12" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="village bridge" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 11" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 9" gameName={GAME} generation={GEN} />
        {renderLeader('BIANCA', false)}
        {renderLeader('LEADER DRAYDEN')}

        <SectionHeading id="gym-8" title="Gym 8: Marlon (Water)" badge="Wave Badge" levelCap={cap('gym-8')} />
        <Paragraph>
          Marlon's team is built around rain. Pelipper's Drizzle sets it, and Poliwrath, Ludicolo, Kabutops and Kingdra have Swift Swim. On Challenge this is a Double Battle, and Poliwrath has Lovely Kiss.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Electric and Grass moves hit most of his team, but Ludicolo takes neutral damage from Electric and resists Grass 4x, and Kingdra is weak only to Dragon and Fairy. Knock out Pelipper early or set your own weather to replace the rain.</Tip>
        <GuideRouteCard routeName="seaside cave" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 21" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 22" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="humilau city" gameName={GAME} generation={GEN} />
        {renderLeader('LEADER MARLON')}

        <SectionHeading id="elite-four" title="Elite Four & Champion Iris" levelCap={cap('elite-four')} />
        <Paragraph>
          On Challenge, each Elite Four member uses a different battle format. Hugh battles you in Victory Road first. On Easy and Normal, their teams top out at Level 75.
        </Paragraph>
        <GuideRouteCard routeName="giant's chasm" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 23" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="victory road" gameName={GAME} generation={GEN} />

        {subHeading('Shauntal, Ghost')}
        <Tip><strong>Strategy:</strong> Chandelure has Shadow Tag, so you can't switch out while it's in battle. Sableye has Prankster, Trick and Will-O-Wisp. Dark types resist most of Shauntal's moves.</Tip>
        {renderLeader('SHAUNTAL')}

        {subHeading('Grimsley, Dark')}
        <Tip><strong>Strategy:</strong> Krookodile sets Stealth Rock, Sharpedo has Speed Boost, Honchkrow has Moxie and a Custap Berry, and Zoroark's Illusion disguises it as another Pokemon. Fighting, Bug and Fairy moves hit most of Grimsley's team, but Drapion (Poison/Dark) is weak only to Ground.</Tip>
        {renderLeader('GRIMSLEY')}

        {subHeading('Caitlin, Psychic')}
        <Tip><strong>Strategy:</strong> Musharna and Metagross have Trick Room, which makes slower Pokemon move first. Bring Dark and Ghost attackers, and a slow, bulky Pokemon for when Trick Room is up. In Complete, Musharna is Psychic/Fairy, so Dark moves only do neutral damage to it.</Tip>
        {renderLeader('CAITLIN')}

        {subHeading('Marshal, Fighting')}
        <Tip><strong>Strategy:</strong> Hitmontop has Intimidate and Fake Out, Breloom has Spore, and Conkeldurr has Guts and a Flame Orb, so don't burn it. Flying, Psychic and Fairy moves hit most of Marshal's team, but Lucario (Steel/Fighting) takes neutral damage from all three.</Tip>
        {renderLeader('MARSHAL')}

        {subHeading('Champion Iris')}
        <Tip><strong>Strategy:</strong> Champion Iris's Serperior has Contrary Leaf Storm, which raises its Special Attack each time. Dragonite has Multiscale and Dragon Dance, and Latios holds a Life Orb. Ice and Fairy moves are key, and Ice does 4x to Serperior, but Empoleon resists Ice.</Tip>
        {renderLeader('CHAMPION IRIS')}

        <SectionHeading id="plasma" title="Team Plasma" />
        <Paragraph>
          Colress and Zinzolin of Team Plasma battle you several times, ending at the Giant Chasm and the Plasma Frigate. Colress's Twist Mountain battle comes right before Skyla.
        </Paragraph>
        {renderAll('COLRESS', 'Twist Mountain', false)}
        {renderAll('ZINZOLIN', 'Giant Chasm And Plasma Frigate', false)}
        {renderAll('COLRESS', 'Giant Chasm And Plasma Frigate', false)}

        <SectionHeading id="rival" title="Rival (Hugh)" />
        <Paragraph>
          Hugh's team depends on your starter. He battles you at Floccesy Ranch, in the Castelia Sewers, on Route 6, on the Plasma Frigate, in Undella Town, in Lacunosa Town and in Victory Road, shown below.
        </Paragraph>
        {renderAll('Hugh', 'Victory Road')}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Keep one difficulty.</strong> Switching down for a Challenge mode battle can break scripts.
          </Tip>
          <Tip>
            <strong>Build for doubles and triples on Challenge.</strong> Burgh, Elesa, Skyla, Drayden and Marlon use multi-battles on Challenge, so moves like Rock Slide, Earthquake and Surf that hit several opponents are worth more.
          </Tip>
          <Tip>
            <strong>Items are scarce.</strong> Redux gives far fewer items than earlier hacks, and on Challenge the BP exchange cashiers are gone until the postgame.
          </Tip>
          <Tip>
            <strong>Check your version.</strong> Complete adds typings like Grass/Dragon Serperior, Fire/Ground Emboar and Water/Fighting Samurott.
          </Tip>
        </div>
        </article>
      </main>

      <RelatedLinks currentSlug={SLUG} />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
