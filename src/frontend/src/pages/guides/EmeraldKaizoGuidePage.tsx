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
import { TABLE_OF_CONTENTS, LEVEL_CAPS } from './emeraldKaizoData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/emerald-kaizo';
import { SpriteImg, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const GAME = 'emerald-kaizo';
// Emerald Kaizo keeps Gen 3 mechanics: no Fairy type, type-based physical/special.
const GEN = 3;

export function EmeraldKaizoGuidePage() {
  usePageMeta({
    title: 'Pokemon Emerald Kaizo Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Emerald Kaizo. Guaranteed encounters, every gym leader, Elite Four, and Red team, level caps, AI behavior, starter analysis, and tips for surviving a Level 100 Elite Four.',
    canonical: 'https://nuzlify.com/guides/emerald-kaizo',
    ogImage: 'https://nuzlify.com/images/games/emerald-kaizo.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Emerald Kaizo Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Emerald Kaizo with guaranteed encounters, boss teams, level caps, and strategies.',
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
      buildGuideBreadcrumb('Pokemon Emerald Kaizo Nuzlocke Guide', 'emerald-kaizo'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers(GAME);


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  const findAllTrainers = (name: string, location?: string): Trainer[] => {
    if (!trainers) return [];
    return trainers.filter(t => t.trainer_name === name && (!location || t.location === location));
  };

  const renderLeader = (name: string) => {
    const trainer = findTrainer(name);
    return trainer && <TrainerCard trainer={trainer} defaultExpanded hideActions movesLayout="2x2" />;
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
          <img
            src="/images/games/emerald-kaizo.webp"
            alt="Pokemon Emerald Kaizo cover art"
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
          Pokemon Emerald Kaizo<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion={GAME} />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Pokemon Emerald Kaizo is SinisterHoodedFigure's very hard hack of Pokemon Emerald. Wild Pokemon, trainer teams and gym leaders are all rebuilt.
        </Paragraph>
        <Paragraph>
          It runs on Gen 3 mechanics. There is no Fairy type, and a move's type decides whether it is physical or special: Fire, Water, Grass, Electric, Ice, Psychic, Dragon and Dark moves are special, and the rest are physical. Bosses use legendaries, Hidden Power and Lum Berries. Winona has all three legendary birds, Archie has Raikou and Suicune, and Steven has Mewtwo and Deoxys.
        </Paragraph>
        <Paragraph>
          Neither you nor opposing trainers can use items in battle, so held items are your only in-battle recovery. From the Elite Four on, every opposing Pokemon is Level 100.
        </Paragraph>
        <Tip>
          Level caps in this guide are the highest level on each boss's team, taken from the EK mastersheet.
        </Tip>

        <Paragraph>
          The AI remembers the moves, abilities and items it has seen your Pokemon use, and forgets them when you switch out. Most trainers use the default AI. Winona and more than a dozen other trainers, mostly Team Aqua and Magma, also use a Risky flag, and Elite Four Sidney's AI sets up on its first turn.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          The Hoenn starters are unchanged. Your rival, May or Brendan, takes the starter that beats yours.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Mudkip" pokeId={258} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Mudkip</div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Handles Roxanne's Rock types, is immune to Wattson's Electric moves once it becomes Water/Ground, and hits Flannery super effectively. The catch: every Pokemon on Flannery's team knows Solar Beam, which is 4x effective on Swampert.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Treecko" pokeId={252} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Treecko</div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Good against Roxanne and resists Wattson's Electric attacks. Grass moves are special in Gen 3, which suits Sceptile. It struggles badly against Flannery's Fire team and Winona's birds.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Torchic" pokeId={255} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Torchic</div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Roxanne's six Rock types punish a Fire starter immediately, and the late game is dominated by Water leaders. Blaziken's Fighting STAB is excellent against Norman, but you have to survive the early game first.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="emerald-kaizo" />

        <SectionHeading id="gym-1" title="Gym 1: Roxanne (Rock)" badge="Stone Badge" levelCap={`${LEVEL_CAPS['gym-1']}`} />
        <Paragraph>
          Roxanne has six Pokemon at Level 14 to 15, each with a berry. Nosepass has Thunder Wave and Self-Destruct, Lunatone has Hypnosis, Relicanth has Yawn, and Shuckle has Toxic and Curse. Lileep has Giga Drain, Sludge Bomb and Recover.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Water, Grass, Fighting, Ground and Steel moves hit most of her team super effectively, but Lileep (Rock/Grass) takes neutral damage from Water and Grass, so use Fighting, Ice or Steel on it. Bring a way to handle sleep.</Tip>
        <GuideRouteCard routeName="route 103" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 102" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 104 (south)" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="petalburg woods" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Roxanne')}

        <SectionHeading id="gym-2" title="Gym 2: Brawly (Fighting)" badge="Knuckle Badge" levelCap={`${LEVEL_CAPS['gym-2']}`} />
        <Paragraph>
          Five of Brawly's six Fighting types have Rock Slide. Hitmonchan and Hariyama have Shadow Punch, and Meditite has Shadow Ball. Hitmontop, Meditite and Hariyama have Fake Out, and Poliwrath has Hypnosis.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Rock Slide hits Flying types super effectively, and Shadow Punch and Shadow Ball hit Psychic and Ghost types. Fighting, Rock and Ghost moves are all physical in Gen 3, so a Pokemon with high Defense is the safest choice.</Tip>
        <GuideRouteCard routeName="route 116" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="rusturf tunnel" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 106" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="granite cave 1f" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Brawly')}

        <SectionHeading id="gym-3" title="Gym 3: Wattson (Electric)" badge="Dynamo Badge" levelCap={`${LEVEL_CAPS['gym-3']}`} />
        <Paragraph>
          Five of Wattson's six have Thunder Wave. Ground types are immune to Electric moves, but Lanturn has Surf and Ice Beam, Raichu has Surf and Electabuzz has Ice Punch.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Bring two Ground types, or a Ground type and a Grass type. Lanturn (Water/Electric) is weak only to Grass and Ground. Carry a Cheri or Lum Berry for paralysis.</Tip>
        <GuideRouteCard routeName="route 109" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 110" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 117" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Wattson')}

        <SectionHeading id="gym-4" title="Gym 4: Flannery (Fire)" badge="Heat Badge" levelCap={`${LEVEL_CAPS['gym-4']}`} />
        <Paragraph>
          Before Flannery, Red battles you on Route 113 with Pokemon up to Level 37, and then Tabitha and Maxie battle you at Mt. Chimney at Level 37 to 39. Maxie has Registeel. Flannery has six Pokemon at Level 41 to 42, and all of them know Solar Beam. Charizard and Typhlosion have Earthquake, and Arcanine and Typhlosion have Wild Charge.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Nothing on her team sets up sun, so Solar Beam takes a charge turn, which you can use to switch or attack. Rock moves do 4x to Charizard.</Tip>
        <GuideRouteCard routeName="route 111" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 112 (south)" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="fiery path" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 113" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 114" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="jagged pass" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Flannery')}

        <SectionHeading id="gym-5" title="Gym 5: Norman (Normal)" badge="Balance Badge" levelCap={`${LEVEL_CAPS['gym-5']}`} />
        <Paragraph>
          Norman's fight is a Double Battle with six Level 48 Pokemon. Kangaskhan has Fake Out, Slaking has Hyper Beam and Superpower, and Snorlax has Block. Espeon has Light Screen and Skill Swap, and Swellow has Sky Attack and Steel Wing.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fighting moves hit most of his team, but Espeon's Psychic hits Fighting types super effectively. Ghost types are immune to Normal moves, but Kangaskhan has Shadow Ball. Moves that hit both opponents, like Rock Slide and Earthquake, help in doubles.</Tip>
        <GuideRouteCard routeName="mirage tower 1f" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Norman')}

        <SectionHeading id="gym-6" title="Gym 6: Winona (Flying)" badge="Feather Badge" levelCap={`${LEVEL_CAPS['gym-6']}`} />
        <Paragraph>
          Winona's fight is a Double Battle with the Risky AI flag. Her team is Zapdos, Articuno and Moltres at Level 55, plus Aerodactyl, Crobat and Flygon. Aqua Admin Shelly and your rival battle you on Route 119 before her.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Rock Slide hits both opponents, does 4x to Articuno and Moltres, and hits Zapdos, Crobat and Aerodactyl super effectively. Electric and Ice moves also work, but Flygon is immune to Electric and has Earthquake. Four of her six have Sky Attack.</Tip>
        <GuideRouteCard routeName="route 105" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 108" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="new mauville 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 118" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 119" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 120" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Winona')}

        <SectionHeading id="gym-7" title="Gym 7: Tate & Liza (Psychic)" badge="Mind Badge" levelCap={`${LEVEL_CAPS['gym-7']}`} />
        <Paragraph>
          Tate and Liza's fight is a Double Battle with six Level 70 Pokemon, including Latias, Latios and Jirachi. Gardevoir has Thunderbolt and Fire Punch, Starmie has Ice Beam and Thunderbolt, and Medicham has Fake Out.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Dark moves hit Latias, Latios, Gardevoir and Starmie super effectively and are special in Gen 3. Jirachi (Steel/Psychic) takes super effective damage from Fire and Ground. Ice Beam hits both Latias and Latios super effectively.</Tip>
        <GuideRouteCard routeName="route 121" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="safari zone area 1" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="mt. pyre 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 124" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 125" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="shoal cave 1f" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leaders Tate&Liza')}

        <SectionHeading id="gym-8" title="Gym 8: Wallace & Juan (Water)" badge="Rain Badge" levelCap={`${LEVEL_CAPS['gym-8']}`} />
        <Paragraph>
          Sootopolis has two fights in a row. Wallace battles you in a single battle, then Juan in a Double Battle, each with six Pokemon at Level 76 to 77. Both have Kingdra, Castform, Ludicolo and Lapras. Wallace adds Swampert and Milotic, and Juan adds Lanturn and Vaporeon.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Kingdra is weak only to Dragon, and both Kingdra have Draco Meteor and Hidden Power Ground. Swampert takes 4x from Grass. Ludicolo takes neutral damage from Electric and resists Grass 4x, and Lanturn takes neutral damage from Electric, so one Electric type isn't enough.</Tip>
        <GuideRouteCard routeName="route 126" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 127" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 128" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 129" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 130" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Wallace')}
        {renderLeader('Leader Juan')}

        <SectionHeading id="elite-four" title="Elite Four & Champion" levelCap={`${LEVEL_CAPS['elite-four']}`} />
        <Paragraph>
          From here every opposing Pokemon is Level 100. Wally, up to Level 88, and Red, up to Level 89, battle you in Victory Road first.
        </Paragraph>
        <GuideRouteCard routeName="meteor falls 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 132" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 133" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 123" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="victory road 1f" gameName={GAME} generation={GEN} />

        {subHeading('Elite Four Sidney')}
        <Tip><strong>Strategy:</strong> Sidney has Tentacruel with Spikes, Jolteon, Tauros, Sableye, Machamp and Houndoom, and his AI sets up on its first turn. Ground moves hit Tentacruel, Jolteon and Houndoom super effectively.</Tip>
        {renderLeader('Elite Four Sidney')}

        {subHeading('Elite Four Phoebe')}
        <Tip><strong>Strategy:</strong> Gengar has Destiny Bond and Will-O-Wisp, and Sableye and Dusclops have Double Team. Sableye has no weaknesses in Gen 3. Crobat has Hypnosis.</Tip>
        {renderLeader('Elite Four Phoebe')}

        {subHeading('Elite Four Glacia')}
        <Tip><strong>Strategy:</strong> Regice has Counter and Explosion, Glalie has Explosion, and Wailord has Self-Destruct. Fighting and Electric moves hit most of the team, but Swampert is immune to Electric.</Tip>
        {renderLeader('Elite Four Glacia')}

        {subHeading('Elite Four Drake')}
        <Tip><strong>Strategy:</strong> Latios and Latias hold the Soul Dew, and Tyranitar and Dragonite have Dragon Dance. Ice moves hit most of the team super effectively, but not Tyranitar or Kingdra.</Tip>
        {renderLeader('Elite Four Drake')}

        {subHeading('Champion Steven')}
        <Tip><strong>Strategy:</strong> Steven has Metagross, Starmie, Jirachi, Mewtwo, Aerodactyl and Deoxys. Metagross has Agility and Explosion. Dark and Ghost moves hit Starmie, Mewtwo and Deoxys super effectively.</Tip>
        {renderLeader('Champion Steven')}

        <SectionHeading id="red" title="Pkmn Trainer Red" />
        <Paragraph>
          Red battles you three times: on Route 104 with five Level 9 Pokemon, on Route 113 with a Kanto team at Level 36 to 37, and in Victory Road with Ho-Oh, Mew, Celebi, Lapras, Snorlax and Dragonite at Level 87 to 89.
        </Paragraph>
        {renderAll('Pkmn Trainer Red')}

        <SectionHeading id="teams" title="Team Magma & Team Aqua" />
        <Paragraph>
          Both Team Magma and Team Aqua appear, and their leaders and admins use legendaries. Maxie has Registeel at Mt. Chimney and Entei in the Magma Hideout, Courtney has Regirock, and Archie has Raikou and Suicune in the Seafloor Cavern. Maxie and Tabitha battle you together in a Double Battle at the Mossdeep Space Center.
        </Paragraph>
        {renderAll('Magma Admin Tabitha', 'Mt. Chimney', false)}
        {renderAll('Magma Leader Maxie', 'Mt. Chimney', false)}
        {renderAll('Aqua Admin Shelly', 'Route 119', false)}
        {renderAll('Aqua Admin Matt', 'Mt. Pyre', false)}
        {renderAll('Magma Leader Maxie', 'Magma Hideout', false)}
        {renderAll('Team Aqua Leader Archie', 'Seafloor Cavern', false)}

        <SectionHeading id="rival" title="Rivals (May, Brendan & Wally)" />
        <Paragraph>
          Your rival, May or Brendan, battles you on Route 103, Route 110, Route 119 and in Lilycove City, with a team that depends on your starter. The Lilycove teams are shown below.
        </Paragraph>
        <Paragraph>
          Wally's first battle, in Mauville, is a single Level 70 Ralts with Pain Split, Teleport, Encore and Will-O-Wisp. His Victory Road team is led by a Level 88 Gardevoir.
        </Paragraph>
        {renderAll('Pkmn Trainer May', 'Lilycove City')}
        {renderAll('Pkmn Trainer Wally', 'Victory Road')}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Held items are your only healing.</strong> You can't use items in battle, so Sitrus Berries, Lum Berries and Leftovers matter. Collect every one you can.
          </Tip>
          <Tip>
            <strong>Avoid the optional Level 99 to 100 trainers.</strong> Some optional trainers, on Routes 119, 130, 132 and 133 among others, have Level 99 to 100 Pokemon. Stay out of their line of sight.
          </Tip>
          <Tip>
            <strong>Learn the physical/special split by type.</strong> A physical attacker that relies on a special type, like Gyarados with Water moves, does less damage than its stats suggest.
          </Tip>
          <Tip>
            <strong>Check Hidden Power types.</strong> Most late bosses have Hidden Power, and the trainer cards only show "Hidden Power". The EK mastersheet lists each type.
          </Tip>
          <Tip>
            <strong>Cure poison right away.</strong> In Gen 3, poison keeps damaging a Pokemon as you walk and can make it faint.
          </Tip>
          <Tip>
            <strong>Expect Double Battles.</strong> Norman, Winona, Tate and Liza, Juan, Archie, and Maxie with Tabitha are Double Battles, so moves that hit both opponents help.
          </Tip>
        </div>
        </article>
      </main>

      <RelatedLinks currentSlug="emerald-kaizo" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
