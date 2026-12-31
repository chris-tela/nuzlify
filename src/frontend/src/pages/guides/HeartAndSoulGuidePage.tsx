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
import { TABLE_OF_CONTENTS, LEVEL_CAPS } from './heartAndSoulData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/heart-and-soul';
import { SpriteImg, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const GAME = 'heart-and-soul';
// Heart & Soul is built on pokeemerald-expansion with modern (Gen 9) typings.
const GEN = 9;

export function HeartAndSoulGuidePage() {
  usePageMeta({
    title: 'Pokemon Heart & Soul Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Heart & Soul, the HeartGold and SoulSilver remake on GBA. Guaranteed encounters, all 16 gym leader teams, Elite Four, Red, level caps, starter analysis, and Nuzlocke settings.',
    canonical: 'https://nuzlify.com/guides/heart-and-soul',
    ogImage: 'https://nuzlify.com/images/games/heart-and-soul.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Heart & Soul Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Heart & Soul with guaranteed encounters, gym leader teams, level caps, and strategies.',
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
      buildGuideBreadcrumb('Pokemon Heart & Soul Nuzlocke Guide', 'heart-and-soul'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers(GAME);


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  const findAllTrainers = (name: string, location?: string): Trainer[] => {
    if (!trainers) return [];
    return trainers.filter(t => t.trainer_name === name && (!location || t.location === location));
  };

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
          <img
            src="/images/games/heart-and-soul.webp"
            alt="Pokemon Heart & Soul cover art"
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
          Pokemon Heart &amp; Soul<br />Nuzlocke Guide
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
          Pokemon Heart &amp; Soul brings Johto and Kanto to modern GBA decompilation hacking. Pokemon Heart & Soul is a GBA remake of Gold and Silver built on pokeemerald-expansion. It covers Johto and Kanto with modern mechanics and brings back Kurt's Balls, the Ruins of Alph and the Bug-Catching Contest, with a day and night cycle and overworld Pokemon.
        </Paragraph>
        <Paragraph>
          The roster is built from Gen 1 to 3 families. Later Pokemon appear only as evolutions of those families, which is why bosses use Pokemon like Annihilape, Kleavor, Ursaluna and Dudunsparce.
        </Paragraph>
        <Paragraph>
          Heart &amp; Soul is not a difficulty hack. The developers say it is not a difficulty hack, and the game isn't balanced around its challenge settings. Options include using HM moves without teaching them, infinite TMs, a toggleable physical/special split, a Nuzlocke mode and level caps.
        </Paragraph>
        <Tip>
          Level caps in this guide are the highest level on each boss's team. With the game's level cap setting on, the caps after the eighth badge follow Lance's Johto team and then his Kanto team.
        </Tip>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          The Johto starters are unchanged. Your rival takes the starter that beats yours.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Cyndaquil" pokeId={155} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Cyndaquil</div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Hits Bugsy, Jasmine, and Pryce super effectively, and Jasmine's Scizor is 4x weak to Fire. Flexible gym order means you can line Cyndaquil up against its best matchups.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Totodile" pokeId={158} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Totodile</div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Neutral against the first four gyms, hits Chuck's Sudowoodo and Pryce's Piloswine super effectively, and resists Ice. A safe, bulky pick with no bad early matchup.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chikorita" pokeId={152} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Chikorita</div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Weak to Falkner's Flying types and Bugsy's Bugs, the first two gyms, and to Pryce's Ice team. Meganium is bulky but has few good matchups in Johto.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="heart-and-soul" />

        <SectionHeading id="gym-1" title="Gym 1: Falkner (Flying)" badge="Zephyr Badge" levelCap={LEVEL_CAPS['gym-1']} />
        <Paragraph>
          Falkner has a Level 8 Pidgey and a Level 11 Noctowl with a Sitrus Berry. Noctowl has Mud-Slap, which lowers your accuracy.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Rock and Electric moves hit both super effectively. Geodude is on Route 46 and in Dark Cave, and Mareep is on Routes 31 and 32.</Tip>
        <GuideRouteCard routeName="route 29" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 46" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 30" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 31" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="dark cave south side" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="sprout tower 2f" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Falkner')}

        <SectionHeading id="gym-2" title="Gym 2: Bugsy (Bug)" badge="Hive Badge" levelCap={LEVEL_CAPS['gym-2']} />
        <Paragraph>
          Bugsy's ace is a Level 16 Scyther with Berry Juice, U-turn, Fury Cutter and Pursuit. Pineco has Rollout, and Ledian has Thunder Punch and Reflect. Rocket Executive Proton battles you in Slowpoke Well before this gym.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fire, Flying and Rock moves hit all three super effectively, and Rock does 4x to Ledian and Scyther. Fury Cutter gets stronger each turn it hits, so switch out of a long run of it.</Tip>
        <GuideRouteCard routeName="route 32" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="ruins of alph outside" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="union cave 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 33" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="slowpoke well b1f" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Bugsy')}

        <SectionHeading id="gym-3" title="Gym 3: Whitney (Normal)" badge="Plain Badge" levelCap={LEVEL_CAPS['gym-3']} />
        <Paragraph>
          Whitney's ace is a Level 21 Miltank with a Sitrus Berry, Rollout, Attract, Stomp and Milk Drink. Clefairy has Metronome, and Teddiursa has Fake Tears.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fighting moves hit Miltank super effectively. Miltank is always female, and Attract only works on the opposite gender, so a female Pokemon can't be infatuated. Rock and Steel types resist Rollout.</Tip>
        <GuideRouteCard routeName="ilex forest" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 34" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="goldenrod city" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Whitney')}

        <SectionHeading id="gym-4" title="Gym 4: Morty (Ghost)" badge="Fog Badge" levelCap={LEVEL_CAPS['gym-4']} />
        <Paragraph>
          Haunter, Stantler and Gengar have Hypnosis, and Gengar adds Dream Eater and Mean Look. Misdreavus has Perish Song. Your rival battles you in the Burned Tower before this gym.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Dark moves hit the Ghost types super effectively, and Normal types are immune to Ghost moves. Carry a Chesto or Lum Berry for Hypnosis. If Misdreavus uses Perish Song, switch out before the count ends.</Tip>
        <GuideRouteCard routeName="route 35" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="national park" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 37" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="burned tower 1f" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Morty')}

        <SectionHeading id="flex-gyms" title="Gyms 5-7: Chuck, Jasmine & Pryce" />
        <Paragraph>
          After Ecruteak, you can take the next three gyms in any order. Chuck, Jasmine and Pryce each have three teams, and the later you fight one, the stronger the team. You need seven badges before the Radio Tower takeover starts and before you can go past Mahogany Town, so you face at least one of them at their strongest.
        </Paragraph>
        <GuideRouteCard routeName="route 38" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 39" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 40" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 41" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 47" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 42" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="mt mortar 1f south" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 43" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="lake of rage" gameName={GAME} generation={GEN} />

        {subHeading(`Chuck (Fighting), Storm Badge, Cap ${LEVEL_CAPS['chuck']}`)}
        <Tip><strong>Strategy:</strong> Flying moves hit all of Chuck's Pokemon but Sudowoodo super effectively. Poliwrath (Black Belt) has Hypnosis, Mind Reader and Dynamic Punch, which always confuses. His second and third teams add Pinsir, and the third replaces Primeape with Annihilape, whose Shadow Punch and Rage Fist hit Ghost types super effectively. Eusine also battles you in Cianwood.</Tip>
        {renderLeader('Leader Chuck')}
        {renderLeader('Leader Chuck (Variant 2)', false)}
        {renderLeader('Leader Chuck (Variant 3)', false)}

        {subHeading(`Jasmine (Steel), Mineral Badge, Cap ${LEVEL_CAPS['jasmine']}`)}
        <Tip><strong>Strategy:</strong> Jasmine's Scizor (Focus Band) takes 4x from Fire and has Swords Dance, and Steelix has a Quick Claw and Earthquake. Skarmory has Spikes. Corsola and Magneton have Rain Dance, which weakens Fire moves, and Magneton becomes Magnezone in her third team.</Tip>
        {renderLeader('Leader Jasmine')}
        {renderLeader('Leader Jasmine (Variant 2)', false)}
        {renderLeader('Leader Jasmine (Variant 3)', false)}

        {subHeading(`Pryce (Ice), Glacier Badge, Cap ${LEVEL_CAPS['pryce']}`)}
        <Tip><strong>Strategy:</strong> Fighting and Rock moves hit most of Pryce's team super effectively. Jynx has Lovely Kiss, and Piloswine, Mamoswine in his third team, has Earthquake. Rocket Executives Ariana and Petrel battle you in the Rocket Hideout in Mahogany.</Tip>
        {renderLeader('Leader Pryce')}
        {renderLeader('Leader Pryce (Variant 2)', false)}
        {renderLeader('Leader Pryce (Variant 3)', false)}

        <SectionHeading id="gym-8" title="Gym 8: Clair (Dragon)" badge="Rising Badge" levelCap={LEVEL_CAPS['gym-8']} />
        <Paragraph>
          Clair's only Dragon types are Dragonair and her ace, a Level 45 Kingdra with Leftovers and Agility. She also has Gyarados with a Focus Band, Lapras with Rest and a Chesto Berry, and Dudunsparce with Glare. Dragonair has Thunder Wave, Thunderbolt and Flamethrower.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Electric moves do 4x to Gyarados and hit Lapras super effectively. Kingdra is weak only to Dragon and Fairy. Ice moves hit only Dragonair super effectively here.</Tip>
        <GuideRouteCard routeName="route 44" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="ice path 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="blackthorn city" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Clair')}

        <SectionHeading id="elite-four" title="Elite Four & Champion Lance" levelCap={LEVEL_CAPS['elite-four']} />
        <Paragraph>
          Your rival battles you in Victory Road with Pokemon up to Level 48. The Elite Four are Level 48 to 55, and Lance's top Pokemon is a Level 56 Dragonite, one of three.
        </Paragraph>
        <GuideRouteCard routeName="dragons den" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 45" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 27" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 26" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="tohjo falls" gameName={GAME} generation={GEN} />

        {subHeading('Elite Four Will, Psychic')}
        <Tip><strong>Strategy:</strong> Girafarig can pass Nasty Plot boosts with Baton Pass. Dark and Ghost moves hit most of Will's team super effectively, but Slowking and Slowbro are bulky, so bring Electric or Grass moves for them.</Tip>
        {renderLeader('Elite Four Will')}

        {subHeading('Elite Four Koga, Poison')}
        <Tip><strong>Strategy:</strong> Muk has Minimize, and Crobat and Ariados have Double Team. Four of the five have Toxic. Moves that never miss, or Haze, help. Psychic moves hit all five super effectively.</Tip>
        {renderLeader('Elite Four Koga')}

        {subHeading('Elite Four Bruno, Fighting')}
        <Tip><strong>Strategy:</strong> Flying and Psychic moves hit most of Bruno's team, but Steelix (Steel/Ground) resists both, so bring Water, Fire or Ground moves for it. Machamp has Rock Slide and Fire Punch.</Tip>
        {renderLeader('Elite Four Bruno')}

        {subHeading('Elite Four Karen, Dark')}
        <Tip><strong>Strategy:</strong> Umbreon can pass Double Team boosts with Baton Pass. Fighting moves hit Umbreon and Houndoom super effectively, and Honchkrow is weak to Electric, Rock, Ice and Fairy. Gengar has Hypnosis, and Vileplume has Sleep Powder.</Tip>
        {renderLeader('Elite Four Karen')}

        {subHeading('Champion Lance')}
        <Tip><strong>Strategy:</strong> Lance has three Dragonite, Gyarados with Dragon Dance and Earthquake, Aerodactyl and Charizard. Ice moves do 4x to every Dragonite, and Rock and Electric moves hit Gyarados, Charizard and Aerodactyl super effectively. One Dragonite has Extreme Speed.</Tip>
        {renderLeader('Champion Lance')}

        <SectionHeading id="kanto" title="Kanto Gyms" levelCap={LEVEL_CAPS['kanto']} />
        <Paragraph>
          Kanto's eight leaders all have six Pokemon, from Level 57 to 69. Lt. Surge is the lowest, with a Level 60 ace, and Blue is the highest, at Level 69.
        </Paragraph>
        <GuideRouteCard routeName="route 6" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 7" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 16" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 12" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="rock tunnel 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 9" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 24" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="mt moon" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="seafoam islands 1f" gameName={GAME} generation={GEN} />

        {subHeading('Lt. Surge (Electric)')}
        <Tip><strong>Strategy:</strong> Raichu and Magnezone pair Rain Dance with Thunder, which never misses in rain. Electrode has Explosion. Ground moves hit most of the team, but Lanturn has Hydro Pump and Raichu has Surf.</Tip>
        {renderLeader('Leader Lt. Surge', false)}

        {subHeading('Sabrina (Psychic)')}
        <Tip><strong>Strategy:</strong> Wobbuffet has Counter, Mirror Coat and Destiny Bond, so think before attacking it. Her ace, a Level 66 Alakazam, has Calm Mind and Recover. Dark types are immune to her Psychic moves.</Tip>
        {renderLeader('Leader Sabrina', false)}

        {subHeading('Erika (Grass)')}
        <Tip><strong>Strategy:</strong> Jumpluff, Venusaur and Victreebel have Sleep Powder, and Roserade has Grass Whistle. Bellossom has Quiver Dance. Fire moves hit her whole team super effectively, and Grass types are immune to Sleep Powder.</Tip>
        {renderLeader('Leader Erika', false)}

        {subHeading('Janine (Poison)')}
        <Tip><strong>Strategy:</strong> Muk has Minimize and Acid Armor, and Venomoth has Double Team and Bright Powder. Psychic moves hit all six super effectively, and Steel types can't be poisoned.</Tip>
        {renderLeader('Leader Janine', false)}

        {subHeading('Misty (Water)')}
        <Tip><strong>Strategy:</strong> Quagsire is immune to Electric moves but takes 4x from Grass. Lapras has Ice Beam, and Starmie has Thunderbolt.</Tip>
        {renderLeader('Leader Misty', false)}

        {subHeading('Brock (Rock)')}
        <Tip><strong>Strategy:</strong> Kabutops and Kleavor have Swords Dance, and Golem has Curse. Water and Grass moves hit most of Brock's team, but Kleavor (Bug/Rock) and Aerodactyl take neutral damage from Grass.</Tip>
        {renderLeader('Leader Brock', false)}

        {subHeading('Blaine (Fire)')}
        <Tip><strong>Strategy:</strong> Rapidash and Houndoom set up Sunny Day, which weakens Water moves and powers up Camerupt's Eruption. Torkoal has Curse and Iron Defense. Rock and Ground moves are safer than Water here.</Tip>
        {renderLeader('Leader Blaine', false)}

        {subHeading('Blue (Viridian City)')}
        <Tip><strong>Strategy:</strong> Blue has Rhyperior, Pidgeot, Machamp, Exeggutor with Trick Room, Tyranitar and Arcanine, from Level 67 to 69. Water moves hit Rhyperior, Tyranitar and Arcanine super effectively. Ice moves hit Pidgeot and Exeggutor, and Electric moves hit Pidgeot.</Tip>
        {renderLeader('Leader Blue', false)}

        <SectionHeading id="rockets" title="Team Rocket" />
        <Paragraph>
          Rocket Executives battle you in Slowpoke Well, the Rocket Hideout and the Goldenrod Radio Tower. Giovanni battles you at Tohjo Falls with a team of Level 60 to 62 that includes Ursaluna.
        </Paragraph>
        {renderLeader('Rocket Executive Proton', false)}
        {renderLeader('Rocket Executive Ariana', false)}
        {renderLeader('Rocket Executive Petrel', false)}
        {renderLeader('Rocket Executive Archer', false)}
        {renderLeader('Giovanni', false)}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival takes the starter that beats yours and battles you in Cherrygrove, Azalea, the Burned Tower, the Goldenrod Underground, Victory Road, Mt. Moon and the Indigo Plateau. The Victory Road team is shown below.
        </Paragraph>
        <Tip><strong>Strategy:</strong> His ace is a Level 48 Tyranitar. Fighting moves do 4x to it, and Water, Grass, Ground, Bug and Steel moves hit it super effectively.</Tip>
        {renderAll('Rival 5', 'Victory Road')}

        <SectionHeading id="postgame" title="Red & Postgame" levelCap={LEVEL_CAPS['red']} />
        <Paragraph>
          Red is at the top of Mt. Silver with a Level 93 Pikachu holding a Light Ball, plus Snorlax with Belly Drum, Charizard, Venusaur, Blastoise and Espeon. Steven is also a postgame battle, at the Sinjoh Ruins, with Skarmory, Omastar, Claydol, Aggron, Kleavor and a Level 79 Metagross.
        </Paragraph>
        {renderLeader('Pkmn Trainer Red 2')}
        {renderLeader('Pkmn Trainer Steven', false)}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Choose your settings first.</strong> The physical/special split, HM use, level caps and Nuzlocke mode are options, and matchups in this guide depend on the split.
          </Tip>
          <Tip>
            <strong>The Bug Contest and Safari Zone are exempt.</strong> The game turns off its Nuzlocke rules there, because both have their own catching items and quests.
          </Tip>
          <Tip>
            <strong>Plan the order of the scaling gyms.</strong> Chuck, Jasmine and Pryce get stronger the later you fight them, so fight your worst matchup first.
          </Tip>
          <Tip>
            <strong>Train before Kanto.</strong> Lance's Johto team tops out at Level 56, and Lt. Surge's ace is Level 60.
          </Tip>
          <Tip>
            <strong>Carry sleep cures.</strong> Morty, Pryce, Erika and Karen all have sleep moves. Save Chesto and Lum Berries.
          </Tip>
        </div>
        </article>
      </main>

      <RelatedLinks currentSlug="heart-and-soul" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
