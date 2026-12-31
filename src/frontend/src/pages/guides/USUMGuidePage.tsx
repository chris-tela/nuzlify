import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './usumData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/ultra-sun-ultra-moon';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function USUMGuidePage() {
  usePageMeta({
    title: 'Pokemon Ultra Sun & Ultra Moon Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Ultra Sun & Ultra Moon. Guaranteed encounters, trial strategies, Totem Pokemon tips, Ultra Necrozma counter, Elite Four teams, and key encounter advice for your Gen 7 Alola Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/ultra-sun-ultra-moon',
    ogImage: 'https://nuzlify.com/images/games/ultra-sun.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Ultra Sun & Ultra Moon Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Ultra Sun & Ultra Moon with guaranteed encounters, trial strategies, Ultra Necrozma tips, and encounter advice.',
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
      buildGuideBreadcrumb('Pokemon Ultra Sun & Ultra Moon Nuzlocke Guide', 'ultra-sun-ultra-moon'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('ultra-sun');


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
            src="/images/games/ultra-sun.webp"
            alt="Pokemon Ultra Sun cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/ultra-moon.webp"
            alt="Pokemon Ultra Moon cover art"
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
          Pokemon Ultra Sun & Ultra Moon<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="ultra-sun" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Ultra Sun and Ultra Moon retell Sun and Moon's Alola story with changes, centered on Necrozma and the Ultra Recon Squad. Several Totem Pokemon, captain fights and Elite Four teams differ from Sun and Moon.
        </Paragraph>
        <Paragraph>
          Alola has trials instead of gyms. Each trial ends with a Totem Pokemon that starts with a stat-raising aura and calls allies, and each island ends with a grand trial against its Kahuna. Mina gets her own trial in Ultra Sun and Ultra Moon.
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

        <GuaranteedEncounters data={guaranteed} slug="ultra-sun-ultra-moon" />

        <SectionHeading id="trial-1" title="Trial 1: Ilima" badge="Normal" />
        <Paragraph>
          The first trial is in Verdant Cavern, and Captain Ilima battles you before it. The Level 12 Totem is Gumshoos in Ultra Sun and Alolan Raticate in Ultra Moon, both with +1 Defense, calling Yungoos or Rattata.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Makuhita and Crabrawler are on Route 2. Fighting moves hit Gumshoos super effectively and do 4x to Alolan Raticate (Dark/Normal).
        </Tip>
        <GuideRouteCard routeName="alola-route-2-south" gameName="ultra-sun" generation={7} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Captain Ilima').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
          {findAllTrainers('Totem Ilima').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="grand-trial-1" title="Grand Trial: Hala" badge="Melemele" />
        <Paragraph>
          Hala's grand trial uses Machop, Makuhita and his ace, Crabrawler, which holds Fightinium Z. Flying, Psychic and Fairy moves hit all three super effectively.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Wingull (Route 1) has Flying moves, and Drowzee (Route 2) has Psychic moves. Cutiefly (Routes 2 and 3) resists Fighting. Be ready for Crabrawler's Fighting Z-Move.
        </Tip>
        <GuideRouteCard routeName="alola-route-1-east" gameName="ultra-sun" generation={7} />
        {findTrainer('Island Kahuna Hala') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Hala')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-2" title="Trial 2: Lana" badge="Water" />
        <Paragraph>
          Lana's trial is at Brooklet Hill. The Totem is Araquanid (Water/Bug), with +1 Speed, and it calls Dewpider and Masquerain. Its Water Bubble doubles the power of its Water moves and halves Fire damage it takes.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Electric and Rock moves hit Araquanid super effectively. Magnemite is in the Trainers' School, and Pikachu appears in SOS battles on Route 1. Grass moves do only neutral damage to Araquanid, and Rock moves do 4x to Masquerain.
        </Tip>
        <GuideRouteCard routeName="alola-route-1-trainers-school" gameName="ultra-sun" generation={7} />
        {findTrainer('Totem Lana') && (
          <TrainerCard trainer={findTrainer('Totem Lana')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-3" title="Trial 3: Kiawe" badge="Fire" />
        <Paragraph>
          Kiawe's trial is at Wela Volcano Park. The Totem is Alolan Marowak (Fire/Ghost), with +2 Speed and a Thick Club, which doubles its Attack. Its Cursed Body can disable the move you hit it with. It calls Salazzle (Poison/Fire).
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Water, Ground and Rock moves hit both super effectively, and Ground does 4x to Salazzle. Water types also resist both Pokemon's Fire moves.
        </Tip>
        <GuideRouteCard routeName="wela-volcano-park" gameName="ultra-sun" generation={7} />
        {findTrainer('Totem Kiawe') && (
          <TrainerCard trainer={findTrainer('Totem Kiawe')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-4" title="Trial 4: Mallow" badge="Grass" />
        <Paragraph>
          Mallow's trial is in Lush Jungle. The Totem is Lurantis (Grass), with +2 Speed. It calls Kecleon and Comfey, and Comfey heals it with Floral Healing. Lurantis holds a Power Herb, so its first Solar Blade fires without charging, and it has Synthesis.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Knock out Comfey first. Poison moves hit both Lurantis and Comfey super effectively. Salandit (Poison/Fire) is in Wela Volcano Park and Lush Jungle, resists Solar Blade and X-Scissor, and hits Lurantis super effectively with both of its types. Fletchling is on Route 8.
        </Tip>
        <GuideRouteCard routeName="lush-jungle-south" gameName="ultra-sun" generation={7} />
        {findTrainer('Totem Mallow') && (
          <TrainerCard trainer={findTrainer('Totem Mallow')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="grand-trial-2" title="Grand Trial: Olivia" badge="Akala" />
        <Paragraph>
          Olivia's grand trial uses Anorith (Rock/Bug), Lileep (Rock/Grass) and her ace, Lycanroc (Midnight Form), which holds Rockium Z.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Steel moves hit all three super effectively. Water moves hit Anorith and Lycanroc, and Fighting moves hit Lileep and Lycanroc. Be ready for Lycanroc's Rock Z-Move.
        </Tip>
        <GuideRouteCard routeName="akala-outskirts" gameName="ultra-sun" generation={7} />
        {findTrainer('Island Kahuna Olivia') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Olivia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-5" title="Trial 5: Sophocles" badge="Electric" />
        <Paragraph>
          Sophocles's trial is at Hokulani Observatory. The Totem is Togedemaru (Electric/Steel), with +2 Defense and Lightning Rod, which absorbs Electric moves. It has Zing Zap, Spiky Shield and Iron Head, and it calls Skarmory and Dedenne.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Ground moves do 4x to Togedemaru and hit Dedenne super effectively, but Skarmory is immune. Fire moves hit Togedemaru and Skarmory super effectively. Mudbray is on Route 4 and Paniola Ranch, and Alolan Diglett is on Route 7 and in Diglett's Tunnel.
        </Tip>
        <GuideRouteCard routeName="mount-hokulani-main" gameName="ultra-sun" generation={7} />
        {findTrainer('Totem Sophocles') && (
          <TrainerCard trainer={findTrainer('Totem Sophocles')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-6" title="Trial 6: Acerola" badge="Ghost" />
        <Paragraph>
          Acerola's trial is at the Thrifty Megamart. The Totem is Mimikyu (Ghost/Fairy), with +1 to every stat and a Lum Berry, and it calls Banette and Jellicent. Mimikyu's Disguise absorbs the first hit it takes.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Ghost moves hit all three super effectively. Steel moves also hit Mimikyu. Break the Disguise with a weak or multi-hit move, then attack.
        </Tip>
        <GuideRouteCard routeName="thrifty-megamart-abandoned-site" gameName="ultra-sun" generation={7} />
        {findTrainer('Totem Acerola') && (
          <TrainerCard trainer={findTrainer('Totem Acerola')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="grand-trial-3" title="Grand Trial: Nanu" badge="Ula'ula" />
        <Paragraph>
          Nanu's grand trial uses Sableye, Krokorok and his ace, Alolan Persian, which holds Darkinium Z. Its Fur Coat halves damage from physical moves, so special attacks work better.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Sableye (Dark/Ghost) is weak only to Fairy and has Fake Out, Power Gem and Shadow Ball. Krokorok (Ground/Dark) has Intimidate and Earthquake and is weak to Water, Grass, Ice, Fighting, Bug and Fairy. Fighting, Bug and Fairy moves hit Persian super effectively.
        </Tip>
        <GuideRouteCard routeName="alola-route-17-west" gameName="ultra-sun" generation={7} />
        {findTrainer('Island Kahuna Nanu') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Nanu')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-7" title="Trial 7: Dragon Trial" badge="Dragon" />
        <Paragraph>
          The Dragon trial is in Vast Poni Canyon. The Totem is Kommo-o (Dragon/Fighting), with +1 to every stat and Soundproof. It holds a Roseli Berry, which halves the first super effective Fairy hit, and has Dragon Claw, Drain Punch, Poison Jab and Thunder Punch. It calls Noivern and Scizor.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Fairy moves do 4x to Kommo-o, though the Roseli Berry halves the first one, and Fairy types are immune to Dragon moves. Poison Jab hits Fairy types super effectively, though. Ice moves hit Kommo-o and do 4x to Noivern. Scizor (Bug/Steel) has Bullet Punch and takes 4x from Fire.
        </Tip>
        <GuideRouteCard routeName="vast-poni-canyon-inside" gameName="ultra-sun" generation={7} />
        {findTrainer('Totem Kommo-o') && (
          <TrainerCard trainer={findTrainer('Totem Kommo-o')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="grand-trial-4" title="Grand Trial: Hapu" badge="Poni" />
        <Paragraph>
          Hapu's grand trial uses Golurk (Ground/Ghost), Gastrodon (Water/Ground), Flygon (Ground/Dragon) and her ace, Mudsdale, which holds Groundium Z. Mudsdale's Stamina raises its Defense each time it is hit.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Ice moves hit Golurk, Flygon and Mudsdale super effectively and do 4x to Flygon. Grass moves hit Golurk and Mudsdale and do 4x to Gastrodon. Use special moves on Mudsdale so Stamina's Defense boosts don't matter.
        </Tip>
        <GuideRouteCard routeName="vast-poni-canyon-outside" gameName="ultra-sun" generation={7} />
        {findTrainer('Island Kahuna Hapu') && (
          <TrainerCard trainer={findTrainer('Island Kahuna Hapu')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="trial-8" title="Trial 8: Mina" badge="Fairy" />
        <Paragraph>
          Mina's trial sends you around Alola to battle the other captains, each with a Level 51 team and a Z-Crystal, to collect seven petals. Which captains you face differs between Ultra Sun and Ultra Moon.
        </Paragraph>
        <Paragraph>
          Mina battles you first with Mawile (Steel/Fairy), Granbull (Fairy) and Ribombee (Bug/Fairy), which holds Fairium Z. Totem Ribombee has +2 to every stat, Quiver Dance and an Occa Berry against Fire. It calls Pelipper, whose Drizzle sets rain, and Blissey, which heals it with Heal Pulse.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Steel and Poison moves hit Ribombee and Granbull super effectively. Rain weakens Fire moves, so Steel or Rock moves work better on the Totem. Electric moves do 4x to Pelipper. Knock out Blissey before it keeps healing Ribombee.
        </Tip>
        {findTrainer('Captain Mina') && (
          <TrainerCard trainer={findTrainer('Captain Mina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Totem Mina') && (
          <TrainerCard trainer={findTrainer('Totem Mina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          You can challenge the Elite Four in any order. Molayne replaces Hala, and the final battle is against Hau instead of Professor Kukui. The Elite Four are Level 56 to 57, and Hau is Level 58 to 60.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Molayne, <TypeBadgeInline type="Steel" />
        </h3>
        <Paragraph>
          Molayne has Klefki, Bisharp, Magnezone, Metagross and his ace, Alolan Dugtrio (Ground/Steel), which holds Steelium Z. Fire and Ground moves hit all five super effectively, and Fighting does 4x to Bisharp.
        </Paragraph>
        {findTrainer('Elite Four Molayne') && (
          <TrainerCard trainer={findTrainer('Elite Four Molayne')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Olivia, <TypeBadgeInline type="Rock" />
        </h3>
        <Paragraph>
          Olivia has Armaldo (Rock/Bug), Cradily (Rock/Grass), Gigalith, Probopass (Rock/Steel) and Lycanroc. Her Lycanroc has Counter, which returns physical damage double, so use special moves on it. Fighting moves hit all but Armaldo super effectively and do 4x to Probopass. Steel moves hit all but Probopass.
        </Paragraph>
        {findTrainer('Elite Four Olivia') && (
          <TrainerCard trainer={findTrainer('Elite Four Olivia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Acerola, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Acerola has Banette, Drifblim, Dhelmise (Ghost/Grass), Froslass (Ice/Ghost) and Palossand (Ghost/Ground). Ghost and Dark moves hit all five super effectively. Palossand's Water Compaction raises its Defense when Water moves hit it, though Water still does super effective damage.
        </Paragraph>
        {findTrainer('Elite Four Acerola') && (
          <TrainerCard trainer={findTrainer('Elite Four Acerola')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Kahili, <TypeBadgeInline type="Flying" />
        </h3>
        <Paragraph>
          Kahili has Braviary, Hawlucha (Fighting/Flying), Oricorio, Mandibuzz (Dark/Flying) and Toucannon. Toucannon's Beak Blast burns Pokemon that make contact with it while it charges. Electric and Ice moves hit most of her team super effectively.
        </Paragraph>
        {findTrainer('Elite Four Kahili') && (
          <TrainerCard trainer={findTrainer('Elite Four Kahili')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Hau
        </h3>
        <Paragraph>
          Hau has Alolan Raichu (Electric/Psychic), Tauros, Noivern (Flying/Dragon), Crabominable (Fighting/Ice) and the starter that beats yours, plus an Eevee evolution that covers its weakness: Flareon with Primarina, Vaporeon with Decidueye and Leafeon with Incineroar.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Ground moves hit Raichu super effectively, and Ice moves do 4x to Noivern. Fire, Fighting, Flying, Psychic, Steel and Fairy moves hit Crabominable super effectively. Plan around his starter, which holds a Z-Crystal.
        </Tip>

        <SectionHeading id="ultra-necrozma" title="Ultra Necrozma" />
        <Paragraph>
          Ultra Necrozma (Psychic/Dragon) is a Level 60 boss in Megalo Tower, with +1 to every stat. It has Photon Geyser, Dragon Pulse, Power Gem and Smart Strike, a Steel move that hits Fairy types super effectively.
        </Paragraph>
        <Tip>
          <strong>Counters:</strong> Steel types resist all four of its moves. Dark types are immune to Photon Geyser. Dark, Bug, Ghost, Ice, Dragon and Fairy moves hit Necrozma super effectively.
        </Tip>

        <SectionHeading id="team-skull" title="Team Skull & Aether" />
        <Paragraph>
          Guzma battles you three times with Golisopod (Bug/Water) and Masquerain, adding Pinsir and then Vikavolt. Golisopod has Emergency Exit, which switches it out below half HP, and First Impression, a priority Bug move that works only on its first turn out. Rock moves hit his whole team super effectively.
        </Paragraph>
        <Paragraph>
          Lusamine has Clefable, Lilligant, Lopunny, Milotic and Bewear, which has Fluffy. Poison moves hit Clefable and Lilligant super effectively, and Fighting moves hit Lopunny.
        </Paragraph>
        <Paragraph>
          Gladion's team is built around Zorua, later Zoroark, and Type: Null, later Silvally, whose held Memory sets its type. Plumeria uses Golbat with Salandit and later Salazzle, and Psychic moves hit all of them super effectively.
        </Paragraph>
        {findTrainer('Aether President Lusamine', -1) && (
          <TrainerCard trainer={findTrainer('Aether President Lusamine', -1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Plan for Ultra Necrozma.</strong> It is Level 60 with +1 to every stat. Steel types resist all four of its moves.
          </Tip>
          <Tip>
            <strong>Check the Totem allies.</strong> Comfey heals Lurantis, and Blissey heals Ribombee. Knock out healers first.
          </Tip>
          <Tip>
            <strong>Mina's trial is a run of battles.</strong> Every captain you face has a Level 51 team and a Z-Crystal.
          </Tip>
          <Tip>
            <strong>Check Alolan forms.</strong> Alolan Muk is Poison/Dark, Ninetales is Ice/Fairy, Marowak is Fire/Ghost and Raichu is Electric/Psychic.
          </Tip>
          <Tip>
            <strong>Save your Z-Move.</strong> You get one per battle, so keep it for a Totem or a Kahuna's ace.
          </Tip>
          <Tip>
            <strong>Break Mimikyu's Disguise first.</strong> Disguise absorbs the first damaging hit, so open with a weak or multi-hit move.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="ultra-sun-ultra-moon" />
      <AppFooter />
    </div>
  );
}
