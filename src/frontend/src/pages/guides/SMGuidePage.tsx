import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer, trainersNamed } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './smData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/sun-moon';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function SMGuidePage() {
  usePageMeta({
    title: 'Pokemon Sun & Moon Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Sun & Moon. Guaranteed encounters, Island Trial strategies, Totem Pokemon counters, Kahuna teams, Elite Four tips, Z-Move advice, and key encounters for your Gen 7 Alola Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/sun-moon',
    ogImage: 'https://nuzlify.com/images/games/sun.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Sun & Moon Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Sun & Moon with guaranteed encounters, Totem Pokemon strategies, Island Kahuna teams, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Sun & Moon Nuzlocke Guide', 'sun-moon'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('sun');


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
            src="/images/games/sun.webp"
            alt="Pokemon Sun cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/moon.webp"
            alt="Pokemon Moon cover art"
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
          Pokemon Sun & Moon<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="sun" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Sun and Moon start Gen 7 in Alola. Instead of gyms, each island has trials run by Trial Captains, ending in a battle against a Totem Pokemon that starts with a stat-raising aura and calls allies. After an island's trials, you battle its Kahuna in a grand trial.
        </Paragraph>
        <Paragraph>
          A Pokemon holding a Z-Crystal can use one Z-Move per battle. Kukui gives you the Exp. Share, which splits experience across your party. Alolan forms give older Pokemon new types, such as Ice/Fairy Ninetales and Fire/Ghost Marowak.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Rowlet */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Rowlet" pokeId={722} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Rowlet
            </div>
            <StarterTypes types={['Grass', 'Flying']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Decidueye (Grass/Ghost) is immune to Normal and Fighting moves, and its Spirit Shackle stops the target from switching out.
            </p>
          </div>
          {/* Litten */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Litten" pokeId={725} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Litten
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Incineroar (Fire/Dark) has high Attack and is weak to Water, Fighting, Ground and Rock.
            </p>
          </div>
          {/* Popplio */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Popplio" pokeId={728} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Popplio
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Primarina (Water/Fairy) has high Special Attack. It resists Fire, Water, Ice, Fighting, Bug and Dark and is immune to Dragon.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="sun-moon" />

        <SectionHeading id="trial-1" title="Trial 1: Ilima, Normal Trial" />
        <Paragraph>
          The first trial is in Verdant Cavern. Captain Ilima battles you beforehand with Yungoos and Smeargle. The Totem is Gumshoos in Sun and Alolan Raticate in Moon, with +1 Defense, and it calls a Yungoos or Rattata.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Makuhita is on Route 2 and Mankey on Route 3. Fighting moves hit Gumshoos super effectively and do 4x to Alolan Raticate (Dark/Normal). Crabrawler is on Route 2.
        </Tip>
        <GuideRouteCard routeName="alola-route-2-south" gameName="sun" generation={7} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Captain Ilima').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
          {findAllTrainers('Totem Ilima').map((trainer, i) => (
            <TrainerCard key={`totem-${i}`} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="grand-trial-1" title="Grand Trial: Kahuna Hala" />
        <Paragraph>
          Hala's grand trial uses Mankey, Makuhita and his ace, Crabrawler, which holds Fightinium Z.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Drowzee (Route 2) has Psychic moves, and Wingull (Route 1) has Flying moves, which both hit all three super effectively. Cutiefly is on Route 2 and Melemele Meadow, and Fairy moves also work. Be ready for Crabrawler's Fighting Z-Move.
        </Tip>
        <GuideRouteCard routeName="alola-route-3-main" gameName="sun" generation={7} />
        {findTrainer('Island Kahuna Hala') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Hala')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-2" title="Trial 2: Lana, Water Trial" />
        <Paragraph>
          Lana's trial is at Brooklet Hill. The Totem is Wishiwashi in School Form, with +1 Defense, and it calls Wishiwashi and an Alomomola that heals it with Heal Pulse.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Electric and Grass moves hit Wishiwashi super effectively. Pichu is on Route 1. Below 25% HP Wishiwashi drops to Solo Form and loses its high stats, but Alomomola's Heal Pulse can restore it, so knock out Alomomola or finish Wishiwashi in one strong hit.
        </Tip>
        <GuideRouteCard routeName="brooklet-hill-main" gameName="sun" generation={7} />
        {findTrainer('Captain Lana') && (
          <TrainerCard trainer={findTrainer('Captain Lana')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Totem Lana') && (
          <TrainerCard trainer={findTrainer('Totem Lana')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-3" title="Trial 3: Kiawe, Fire Trial" />
        <Paragraph>
          Kiawe's trial is at Wela Volcano Park. The Totem is Salazzle (Poison/Fire), with +1 Special Defense and Corrosion, which lets it poison Steel and Poison types. It calls Salandit.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Ground moves do 4x damage to Salazzle and Salandit, and Ground types are immune to their Poison moves. Mudbray is on Route 4 and Paniola Ranch. Water, Psychic and Rock moves also hit Salazzle super effectively.
        </Tip>
        <GuideRouteCard routeName="wela-volcano-park" gameName="sun" generation={7} />
        {findTrainer('Captain Kiawe') && (
          <TrainerCard trainer={findTrainer('Captain Kiawe')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Totem Kiawe') && (
          <TrainerCard trainer={findTrainer('Totem Kiawe')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-4" title="Trial 4: Mallow, Grass Trial" />
        <Paragraph>
          Mallow's trial is in Lush Jungle. The Totem is Lurantis (Grass), with +2 Speed. It calls Trumbeak and Castform, and Castform's sun powers up Lurantis's Solar Blade.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Fire, Flying, Ice, Poison and Bug moves hit Lurantis super effectively. Fletchling is in Wela Volcano Park, and Growlithe is on Route 2.
        </Tip>
        <GuideRouteCard routeName="lush-jungle-south" gameName="sun" generation={7} />
        {findTrainer('Captain Mallow') && (
          <TrainerCard trainer={findTrainer('Captain Mallow')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Totem Mallow') && (
          <TrainerCard trainer={findTrainer('Totem Mallow')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="grand-trial-2" title="Grand Trial: Kahuna Olivia" />
        <Paragraph>
          Olivia's grand trial uses Nosepass, Boldore and her ace, Lycanroc (Midnight Form), which holds Rockium Z.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Water, Grass, Fighting, Ground and Steel moves hit all three super effectively. Be ready for Lycanroc's Rock Z-Move.
        </Tip>
        <GuideRouteCard routeName="digletts-tunnel" gameName="sun" generation={7} />
        {findTrainer('Island Kahuna Olivia') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Olivia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-5" title="Trial 5: Sophocles, Electric Trial" />
        <Paragraph>
          Sophocles's trial is at Hokulani Observatory, with no captain battle. The Totem is Vikavolt (Bug/Electric), with +1 to every stat, and it calls Charjabug.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Fire and Rock moves hit Vikavolt and Charjabug super effectively. Ground types are immune to their Electric moves, but Ground moves do only neutral damage to them. Mudbray evolves into Mudsdale, and Alolan Diglett is in Diglett's Tunnel.
        </Tip>
        <GuideRouteCard routeName="mount-hokulani-main" gameName="sun" generation={7} />
        {findTrainer('Totem Sophocles') && (
          <TrainerCard trainer={findTrainer('Totem Sophocles')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-6" title="Trial 6: Acerola, Ghost Trial" />
        <Paragraph>
          Acerola's trial is at the Thrifty Megamart. The Totem is Mimikyu (Ghost/Fairy), with +1 to every stat, and it calls Haunter and Gengar. Mimikyu's Disguise absorbs the first hit it takes.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Steel types resist Fairy moves, and Ghost and Steel moves hit Mimikyu super effectively. Break the Disguise with a weak or multi-hit move, then attack.
        </Tip>
        <GuideRouteCard routeName="thrifty-megamart-abandoned-site" gameName="sun" generation={7} />
        {findTrainer('Totem Acerola') && (
          <TrainerCard trainer={findTrainer('Totem Acerola')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="grand-trial-3" title="Grand Trial: Kahuna Nanu" />
        <Paragraph>
          Nanu's grand trial uses Sableye, Krokorok and his ace, Alolan Persian, which holds Darkinium Z. Its Fur Coat halves damage from physical moves, so special attacks work better.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Fighting, Bug and Fairy moves hit Dark types super effectively. Sableye (Dark/Ghost) is weak only to Fairy. Krokorok (Ground/Dark) has Intimidate and Earthquake and is weak to Water, Grass, Ice, Fighting, Bug and Fairy.
        </Tip>
        <GuideRouteCard routeName="alola-route-17-west" gameName="sun" generation={7} />
        {findTrainer('Island Kahuna Nanu') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Nanu')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-7" title="Trial 7: Dragon Trial" />
        <Paragraph>
          The last trial is in Vast Poni Canyon, with no captain. The Totem is Kommo-o (Dragon/Fighting), with +1 to every stat, and it calls Hakamo-o and Scizor.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Fairy moves do 4x damage to Kommo-o and Hakamo-o, and Fairy types are immune to Dragon moves. Psychic, Flying and Ice moves also hit Kommo-o super effectively. Scizor (Bug/Steel) takes 4x from Fire.
        </Tip>
        <GuideRouteCard routeName="vast-poni-canyon-inside" gameName="sun" generation={7} />
        {findTrainer('Totem Kommo-o') && (
          <TrainerCard trainer={findTrainer('Totem Kommo-o')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="grand-trial-4" title="Grand Trial: Kahuna Hapu" />
        <Paragraph>
          Hapu's grand trial uses Alolan Dugtrio (Ground/Steel), Gastrodon (Water/Ground), Flygon (Ground/Dragon) and her ace, Mudsdale, which holds Groundium Z. Mudsdale's Stamina raises its Defense each time it is hit.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Gastrodon is weak only to Grass, which does 4x. Flygon takes 4x from Ice. Alolan Dugtrio is weak to Water, Fire, Fighting and Ground. Use special Water or Grass moves on Mudsdale so Stamina's Defense boosts don't matter.
        </Tip>
        <GuideRouteCard routeName="poni-breaker-coast" gameName="sun" generation={7} />
        {findTrainer('Island Kahuna Hapu') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Hapu')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          You can challenge the Elite Four in any order on Mount Lanakila. Alola has no Champion yet, so after the Elite Four you become its first Champion and then defend the title against Professor Kukui.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Hala, <TypeBadgeInline type="Fighting" />
        </h3>
        <Paragraph>
          Hala has Hariyama, Primeape, Bewear, Poliwrath and Crabominable. Bewear's Fluffy halves contact damage but doubles Fire damage. Flying, Psychic and Fairy moves hit all five super effectively.
        </Paragraph>
        {findTrainer('Elite Four Hala') && (
          <TrainerCard trainer={findTrainer('Elite Four Hala')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Olivia, <TypeBadgeInline type="Rock" />
        </h3>
        <Paragraph>
          Olivia has Relicanth, Carbink, Alolan Golem (Rock/Electric), Probopass (Rock/Steel) and Lycanroc. Her Lycanroc has Counter, which returns physical damage double, so use special moves on it. Ground moves hit all but Relicanth super effectively, and Grass does 4x to Relicanth. Steel moves do 4x to Carbink.
        </Paragraph>
        {findTrainer('Elite Four Olivia') && (
          <TrainerCard trainer={findTrainer('Elite Four Olivia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Acerola, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Acerola has Sableye, Drifblim, Dhelmise, Froslass and Palossand. Dhelmise (Ghost/Grass) has Steelworker. Palossand (Ghost/Ground) has Water Compaction, which raises its Defense when Water moves hit it, though Water still does super effective damage.
        </Paragraph>
        {findTrainer('Elite Four Acerola') && (
          <TrainerCard trainer={findTrainer('Elite Four Acerola')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Kahili, <TypeBadgeInline type="Flying" />
        </h3>
        <Paragraph>
          Kahili has Skarmory, Crobat, Oricorio, Mandibuzz and Toucannon. Toucannon's Beak Blast burns Pokemon that make contact with it while it charges. Electric, Ice and Rock moves hit most of her team super effectively, and Fire or Electric moves handle Skarmory.
        </Paragraph>
        {findTrainer('Elite Four Kahili') && (
          <TrainerCard trainer={findTrainer('Elite Four Kahili')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Battle: Professor Kukui
        </h3>
        <Paragraph>
          After becoming Champion you defend the title against Professor Kukui. He has Lycanroc, Alolan Ninetales (Ice/Fairy), Braviary, Magnezone, Snorlax and one of the other two Alola starters. Ninetales has Blizzard, Dazzling Gleam and Ice Shard.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> Ice Shard always moves first, so Steel and Fire types are good answers to Ninetales. Fighting moves hit Snorlax super effectively.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Pokémon Professor Kukui').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="team-skull" title="Team Skull" />
        <Paragraph>
          Team Skull, led by Guzma, is a gang of troublemakers. Guzma's ace, Golisopod (Bug/Water), has Emergency Exit, which switches it out below half HP, and First Impression, a priority Bug move that works only on its first turn out.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Guzma
        </h3>
        <Paragraph>
          Guzma also uses Ariados, and later Masquerain and Pinsir. Flying and Rock moves hit most of his team super effectively, and Electric moves hit Golisopod.
        </Paragraph>
        {findTrainer('Team Skull Boss Guzma', 1) && (
          <TrainerCard trainer={findTrainer('Team Skull Boss Guzma', 1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Skull Boss Guzma', 2) && (
          <TrainerCard trainer={findTrainer('Team Skull Boss Guzma', 2)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Skull Boss Guzma', 3) && (
          <TrainerCard trainer={findTrainer('Team Skull Boss Guzma', 3)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Skull Boss Guzma', 4) && (
          <TrainerCard trainer={findTrainer('Team Skull Boss Guzma', 4)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Admin Plumeria
        </h3>
        <Paragraph>
          Plumeria uses Golbat and Salandit in her first battle and Golbat and Salazzle in her second. Ground moves do 4x to Salandit and Salazzle, and Psychic moves hit all of her Pokemon super effectively.
        </Paragraph>
        {findTrainer('Team Skull Admin Plumeria', 1) && (
          <TrainerCard trainer={findTrainer('Team Skull Admin Plumeria', 1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Skull Admin Plumeria', 2) && (
          <TrainerCard trainer={findTrainer('Team Skull Admin Plumeria', 2)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gladion" title="Gladion" />
        <Paragraph>
          Gladion battles you three times. His signature Pokemon is Type: Null, which evolves into Silvally.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Fighting moves hit Type: Null super effectively. His Zubat line is weak to Electric, Ice, Psychic and Rock. In the last battle his team is Crobat, Weavile, Lucario and Silvally, whose held Memory sets its type.
        </Tip>
        {findTrainer('Team Skull Gladion', 1) && (
          <TrainerCard trainer={findTrainer('Team Skull Gladion', 1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Team Skull Gladion', 2) && (
          <TrainerCard trainer={findTrainer('Team Skull Gladion', 2)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
          {trainersNamed(trainers, 'Team Skull Gladion', 'Mount Lanakila').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Totem Pokemon are the boss fights.</strong> Each starts with a stat boost and calls allies. Bring answers for the allies too, and knock out healers first.
          </Tip>
          <Tip>
            <strong>Save your Z-Move.</strong> You get one per battle, so keep it for the Totem or the Kahuna's ace.
          </Tip>
          <Tip>
            <strong>Check Alolan forms.</strong> Alolan Geodude is Rock/Electric, Vulpix is Ice, Marowak is Fire/Ghost, Muk is Poison/Dark and Exeggutor is Grass/Dragon.
          </Tip>
          <Tip>
            <strong>Decide on the Exp. Share.</strong> It splits experience across your party. Turning it off makes the game harder.
          </Tip>
          <Tip>
            <strong>Fairy types are valuable.</strong> Fairy resists Fighting, Dark and Bug and is immune to Dragon. Cutiefly is on Route 2.
          </Tip>
          <Tip>
            <strong>Break Mimikyu's Disguise first.</strong> Disguise absorbs the first damaging hit, so open with a weak or multi-hit move.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="sun-moon" />
      <AppFooter />
    </div>
  );
}
