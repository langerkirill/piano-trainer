import { writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { Midi } = require('@tonejs/midi') as typeof import('@tonejs/midi')

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BASE_URL = 'http://piano-midi.de'
const OUT_DIR = join(process.cwd(), 'public', 'midi', 'piano-midi-de')

const COMPOSER_PAGES: Record<string, string> = {
  'albeniz': 'albeniz.htm',
  'bach': 'bach.htm',
  'balakirew': 'balak.htm',
  'beethoven': 'beeth.htm',
  'borodin': 'borodin.htm',
  'brahms': 'brahms.htm',
  'burgmueller': 'burgm.htm',
  'chopin': 'chopin.htm',
  'clementi': 'clementi.htm',
  'debussy': 'debuss.htm',
  'godowsky': 'godowsky.htm',
  'granados': 'grana.htm',
  'grieg': 'grieg.htm',
  'haydn': 'haydn.htm',
  'liszt': 'liszt.htm',
  'mendelssohn': 'mendelssohn.htm',
  'moszkowski': 'moszkowski.htm',
  'mozart': 'mozart.htm',
  'mussorgsky': 'muss.htm',
  'rachmaninov': 'rach.htm',
  'ravel': 'ravel.htm',
  'schubert': 'schub.htm',
  'schumann': 'schum.htm',
  'sinding': 'sinding.htm',
  'tchaikovsky': 'tschai.htm',
}

const COMPOSER_DISPLAY: Record<string, string> = {
  'albeniz': 'Albéniz',
  'bach': 'Bach',
  'balakirew': 'Balakirew',
  'beethoven': 'Beethoven',
  'borodin': 'Borodin',
  'brahms': 'Brahms',
  'burgmueller': 'Burgmueller',
  'chopin': 'Chopin',
  'clementi': 'Clementi',
  'debussy': 'Debussy',
  'godowsky': 'Godowsky',
  'granados': 'Granados',
  'grieg': 'Grieg',
  'haydn': 'Haydn',
  'liszt': 'Liszt',
  'mendelssohn': 'Mendelssohn',
  'moszkowski': 'Moszkowski',
  'mozart': 'Mozart',
  'mussorgsky': 'Mussorgsky',
  'rachmaninov': 'Rachmaninov',
  'ravel': 'Ravel',
  'schubert': 'Schubert',
  'schumann': 'Schumann',
  'sinding': 'Sinding',
  'tchaikovsky': 'Tchaikovsky',
}

// Curated titles — override the broken extractTitle() scraping
// Keyed by song ID (deterministic from composer + filename)
const TITLE_OVERRIDES: Record<string, string> = {
  'albeniz-alb-esp5': "España, Op. 165 - No. 5 (Capricho Catalán)",
  'albeniz-alb-esp3': "España, Op. 165 - No. 3 (Malagueña)",
  'albeniz-alb-esp1': "España, Op. 165 - No. 1 (Prélude)",
  'albeniz-alb-esp2': "España, Op. 165 - No. 2 (Tango)",
  'albeniz-alb-esp4': "España, Op. 165 - No. 4 (Serenata)",
  'albeniz-alb-esp6': "España, Op. 165 - No. 6 (Zortzico)",
  'albeniz-alb-se1': "Suite Española, Op. 47 - No. 1 (Granada)",
  'albeniz-alb-se2': "Suite Española, Op. 47 - No. 2 (Cataluña)",
  'albeniz-alb-se3': "Suite Española, Op. 47 - No. 3 (Sevilla)",
  'albeniz-alb-se4': "Suite Española, Op. 47 - No. 4 (Cádiz)",
  'albeniz-alb-se5': "Suite Española, Op. 47 - No. 5 (Asturias)",
  'albeniz-alb-se6': "Suite Española, Op. 47 - No. 6 (Aragón)",
  'albeniz-alb-se7': "Suite Española, Op. 47 - No. 7 (Castilla)",
  'albeniz-alb-se8': "Suite Española, Op. 47 - No. 8 (Cuba)",
  'bach-bach-846': "Prelude and Fugue in C Major, BWV 846",
  'bach-bach-847': "Prelude and Fugue in C Minor, BWV 847",
  'bach-bach-850': "Prelude and Fugue in D Major, BWV 850",
  'balakirew-islamei': "Islamey, Op. 18 (Oriental Fantasy)",
  'beethoven-elise': "Für Elise, WoO 59",
  'beethoven-mond-1': "Moonlight Sonata, Op. 27 No. 2 - 1st Movement (Adagio sostenuto)",
  'beethoven-mond-2': "Moonlight Sonata, Op. 27 No. 2 - 2nd Movement (Allegretto)",
  'beethoven-mond-3': "Moonlight Sonata, Op. 27 No. 2 - 3rd Movement (Presto agitato)",
  'beethoven-pathetique-1': "Pathétique, Op. 13 - 1st Movement (Grave)",
  'beethoven-pathetique-2': "Pathétique, Op. 13 - 2nd Movement (Adagio cantabile)",
  'beethoven-pathetique-3': "Pathétique, Op. 13 - 3rd Movement (Rondo)",
  'beethoven-waldstein-1': "Waldstein Sonata, Op. 53 - 1st Movement (Allegro con brio)",
  'beethoven-waldstein-2': "Waldstein Sonata, Op. 53 - 2nd Movement (Introduzione)",
  'beethoven-waldstein-3': "Waldstein Sonata, Op. 53 - 3rd Movement (Rondo)",
  'beethoven-appass-1': "Appassionata, Op. 57 - 1st Movement (Allegro assai)",
  'beethoven-appass-2': "Appassionata, Op. 57 - 2nd Movement (Andante con moto)",
  'beethoven-appass-3': "Appassionata, Op. 57 - 3rd Movement (Allegro ma non troppo)",
  'beethoven-beethoven-opus10-1': "Sonata No. 5, Op. 10 No. 1 - 1st Movement (Allegro molto)",
  'beethoven-beethoven-opus10-2': "Sonata No. 5, Op. 10 No. 1 - 2nd Movement (Adagio molto)",
  'beethoven-beethoven-opus10-3': "Sonata No. 5, Op. 10 No. 1 - 3rd Movement (Finale)",
  'beethoven-beethoven-opus22-1': "Sonata No. 11, Op. 22 - 1st Movement (Allegro con brio)",
  'beethoven-beethoven-opus22-2': "Sonata No. 11, Op. 22 - 2nd Movement (Adagio con molto espressione)",
  'beethoven-beethoven-opus22-3': "Sonata No. 11, Op. 22 - 3rd Movement (Menuetto)",
  'beethoven-beethoven-opus22-4': "Sonata No. 11, Op. 22 - 4th Movement (Rondo)",
  'beethoven-beethoven-opus90-1': "Sonata No. 27, Op. 90 - 1st Movement",
  'beethoven-beethoven-opus90-2': "Sonata No. 27, Op. 90 - 2nd Movement",
  'beethoven-beethoven-les-adieux-1': "Les Adieux, Op. 81a - 1st Movement (Das Lebewohl)",
  'beethoven-beethoven-les-adieux-2': "Les Adieux, Op. 81a - 2nd Movement (Abwesenheit)",
  'beethoven-beethoven-les-adieux-3': "Les Adieux, Op. 81a - 3rd Movement (Das Wiedersehen)",
  'beethoven-beethoven-hammerklavier-1': "Hammerklavier, Op. 106 - 1st Movement (Allegro)",
  'beethoven-beethoven-hammerklavier-2': "Hammerklavier, Op. 106 - 2nd Movement (Scherzo)",
  'beethoven-beethoven-hammerklavier-3': "Hammerklavier, Op. 106 - 3rd Movement (Adagio sostenuto)",
  'beethoven-beethoven-hammerklavier-4': "Hammerklavier, Op. 106 - 4th Movement (Fuga)",
  'borodin-bor-ps1': "Petite Suite - No. 1 (In the Monastery)",
  'borodin-bor-ps2': "Petite Suite - No. 2 (Intermezzo)",
  'borodin-bor-ps3': "Petite Suite - No. 3 (Mazurka I)",
  'borodin-bor-ps4': "Petite Suite - No. 4 (Mazurka II)",
  'borodin-bor-ps5': "Petite Suite - No. 5 (Rêverie)",
  'borodin-bor-ps6': "Petite Suite - No. 6 (Serenade)",
  'borodin-bor-ps7': "Petite Suite - No. 7 (Nocturne)",
  'borodin-bor-ps1-format4': "Petite Suite - Mazurka (Alt. arrangement)",
  'borodin-bor-ps1-format5': "Petite Suite - Rêverie (Alt. arrangement)",
  'brahms-brahms-opus1-1': "Sonata No. 1, Op. 1 - 1st Movement (Allegro)",
  'brahms-brahms-opus1-2': "Sonata No. 1, Op. 1 - 2nd Movement (Andante)",
  'brahms-brahms-opus1-3': "Sonata No. 1, Op. 1 - 3rd Movement (Scherzo)",
  'brahms-brahms-opus1-4': "Sonata No. 1, Op. 1 - 4th Movement (Finale)",
  'brahms-brahms-opus117-1': "Intermezzo, Op. 117 No. 1",
  'brahms-brahms-opus117-2': "Intermezzo, Op. 117 No. 2",
  'brahms-br-im2': "Intermezzo in A Major, Op. 118 No. 2",
  'brahms-br-im5': "Intermezzo, Op. 76 No. 5 (Capriccio)",
  'brahms-br-im6': "Intermezzo, Op. 76 No. 6",
  'brahms-br-rhap': "Rhapsody, Op. 79 No. 2",
  'burgmueller-burg-agitato': "Agitato",
  'burgmueller-burg-erwachen': "Awakening in the Woods",
  'burgmueller-burg-geschwindigkeit': "Velocity",
  'burgmueller-burg-gewitter': "Thunderstorm",
  'burgmueller-burg-perlen': "The Pearls",
  'burgmueller-burg-quelle': "The Fountain",
  'burgmueller-burg-spinnerlied': "Spinning Song",
  'burgmueller-burg-sylphen': "The Sylphs",
  'burgmueller-burg-trennung': "Separation",
  'chopin-chpn-op7-1': "Mazurka, Op. 7 No. 1",
  'chopin-chpn-op7-2': "Mazurka, Op. 7 No. 2",
  'chopin-chpn-op33-2': "Mazurka, Op. 33 No. 2",
  'chopin-chpn-op33-4': "Mazurka, Op. 33 No. 4",
  'chopin-chpn-op27-1': "Nocturne, Op. 27 No. 1",
  'chopin-chpn-op27-2': "Nocturne, Op. 27 No. 2",
  'chopin-chpn-op23': "Ballade No. 1, Op. 23",
  'chopin-chpn-op66': "Fantaisie-Impromptu, Op. 66",
  'chopin-chpn-op53': "Polonaise, Op. 53 (Heroic)",
  'chopin-chp-op18': "Grande Valse Brillante, Op. 18",
  'chopin-chp-op31': "Scherzo No. 2, Op. 31",
  'chopin-chpn-op35-1': "Sonata No. 2, Op. 35 - 1st Movement (Grave)",
  'chopin-chpn-op35-2': "Sonata No. 2, Op. 35 - 2nd Movement (Scherzo)",
  'chopin-chpn-op35-3': "Sonata No. 2, Op. 35 - 3rd Movement (Marche funèbre)",
  'chopin-chpn-op35-4': "Sonata No. 2, Op. 35 - 4th Movement (Finale)",
  'chopin-chpn-op10-e01': "Étude, Op. 10 No. 1",
  'chopin-chpn-op10-e05': "Étude, Op. 10 No. 5 (Black Keys)",
  'chopin-chpn-op10-e12': "Étude, Op. 10 No. 12 (Revolutionary)",
  'chopin-chpn-op25-e1': "Étude, Op. 25 No. 1 (Aeolian Harp)",
  'chopin-chpn-op25-e2': "Étude, Op. 25 No. 2",
  'chopin-chpn-op25-e3': "Étude, Op. 25 No. 3",
  'chopin-chpn-op25-e4': "Étude, Op. 25 No. 4",
  'chopin-chpn-op25-e11': "Étude, Op. 25 No. 11 (Winter Wind)",
  'chopin-chpn-op25-e12': "Étude, Op. 25 No. 12 (Ocean)",
  'chopin-chpn-p1': "Prelude, Op. 28 No. 1 (Agitato)",
  'chopin-chpn-p2': "Prelude, Op. 28 No. 2 (Lento)",
  'chopin-chpn-p3': "Prelude, Op. 28 No. 3 (Vivace)",
  'chopin-chpn-p4': "Prelude, Op. 28 No. 4 (Largo)",
  'chopin-chpn-p5': "Prelude, Op. 28 No. 5 (Allegro molto)",
  'chopin-chpn-p6': "Prelude, Op. 28 No. 6 (Lento assai)",
  'chopin-chpn-p7': "Prelude, Op. 28 No. 7 (Andantino)",
  'chopin-chpn-p8': "Prelude, Op. 28 No. 8 (Molto agitato)",
  'chopin-chpn-p9': "Prelude, Op. 28 No. 9 (Largo)",
  'chopin-chpn-p10': "Prelude, Op. 28 No. 10",
  'chopin-chpn-p11': "Prelude, Op. 28 No. 11 (Vivace)",
  'chopin-chpn-p12': "Prelude, Op. 28 No. 12 (Presto)",
  'chopin-chpn-p13': "Prelude, Op. 28 No. 13 (Lento)",
  'chopin-chpn-p14': "Prelude, Op. 28 No. 14 (Allegretto)",
  'chopin-chpn-p15': "Prelude, Op. 28 No. 15 (Raindrop)",
  'chopin-chpn-p16': "Prelude, Op. 28 No. 16 (Presto con fuoco)",
  'chopin-chpn-p17': "Prelude, Op. 28 No. 17 (Allegretto)",
  'chopin-chpn-p18': "Prelude, Op. 28 No. 18 (Allegro molto)",
  'chopin-chpn-p19': "Prelude, Op. 28 No. 19 (Vivace)",
  'chopin-chpn-p20': "Prelude, Op. 28 No. 20 (Largo)",
  'chopin-chpn-p21': "Prelude, Op. 28 No. 21 (Cantabile)",
  'chopin-chpn-p22': "Prelude, Op. 28 No. 22 (Molto agitato)",
  'chopin-chpn-p23': "Prelude, Op. 28 No. 23 (Moderato)",
  'chopin-chpn-p24': "Prelude, Op. 28 No. 24 (Allegro appassionato)",
  'clementi-clementi-opus36-1-1': "Sonatina, Op. 36 No. 1 - 1st Movement",
  'clementi-clementi-opus36-1-2': "Sonatina, Op. 36 No. 1 - 2nd Movement",
  'clementi-clementi-opus36-1-3': "Sonatina, Op. 36 No. 1 - 3rd Movement",
  'clementi-clementi-opus36-2-1': "Sonatina, Op. 36 No. 2 - 1st Movement",
  'clementi-clementi-opus36-2-2': "Sonatina, Op. 36 No. 2 - 2nd Movement",
  'clementi-clementi-opus36-2-3': "Sonatina, Op. 36 No. 2 - 3rd Movement",
  'clementi-clementi-opus36-3-1': "Sonatina, Op. 36 No. 3 - 1st Movement",
  'clementi-clementi-opus36-3-2': "Sonatina, Op. 36 No. 3 - 2nd Movement",
  'clementi-clementi-opus36-3-3': "Sonatina, Op. 36 No. 3 - 3rd Movement",
  'clementi-clementi-opus36-4-1': "Sonatina, Op. 36 No. 4 - 1st Movement",
  'clementi-clementi-opus36-4-2': "Sonatina, Op. 36 No. 4 - 2nd Movement",
  'clementi-clementi-opus36-4-3': "Sonatina, Op. 36 No. 4 - 3rd Movement",
  'clementi-clementi-opus36-5-1': "Sonatina, Op. 36 No. 5 - 1st Movement",
  'clementi-clementi-opus36-5-2': "Sonatina, Op. 36 No. 5 - 2nd Movement",
  'clementi-clementi-opus36-5-3': "Sonatina, Op. 36 No. 5 - 3rd Movement",
  'clementi-clementi-opus36-6-1': "Sonatina, Op. 36 No. 6 - 1st Movement",
  'clementi-clementi-opus36-6-2': "Sonatina, Op. 36 No. 6 - 2nd Movement",
  'debussy-deb-prel': "Suite bergamasque - I. Prélude",
  'debussy-deb-menu': "Suite bergamasque - II. Menuet",
  'debussy-deb-clai': "Suite bergamasque - III. Clair de Lune",
  'debussy-deb-pass': "Suite bergamasque - IV. Passepied",
  'debussy-debussy-cc-1': "Children's Corner - I. Doctor Gradus ad Parnassum",
  'debussy-debussy-cc-2': "Children's Corner - II. Jimbo's Lullaby",
  'debussy-debussy-cc-3': "Children's Corner - III. Serenade of the Doll",
  'debussy-debussy-cc-4': "Children's Corner - IV. The Snow Is Dancing",
  'debussy-debussy-cc-5': "Children's Corner - V. The Little Shepherd",
  'debussy-debussy-cc-6': "Children's Corner - VI. Golliwog's Cakewalk",
  'godowsky-god-alb-esp2': "Albéniz-Godowsky: Tango, Op. 165 No. 2",
  'godowsky-god-chpn-op10-e01': "Chopin-Godowsky: Étude, Op. 10 No. 1",
  'granados-gra-esp-2': "Danza Española, Op. 37 No. 2 (Oriental)",
  'granados-gra-esp-3': "Danza Española, Op. 37 No. 3 (Zarabanda)",
  'granados-gra-esp-4': "Danza Española, Op. 37 No. 4 (Villanesca)",
  'grieg-grieg-album': "Lyric Pieces, Op. 12 - No. 7 (Album Leaf)",
  'grieg-grieg-berceuse': "Lyric Pieces, Op. 38 - No. 1 (Berceuse)",
  'grieg-grieg-brooklet': "Lyric Pieces, Op. 62 - No. 4 (Brooklet)",
  'grieg-grieg-butterfly': "Lyric Pieces, Op. 43 - No. 1 (Butterfly)",
  'grieg-grieg-elfentanz': "Lyric Pieces, Op. 12 - No. 4 (Fairy Dance)",
  'grieg-grieg-halling': "Lyric Pieces, Op. 38 - No. 4 (Halling)",
  'grieg-grieg-kobold': "Lyric Pieces, Op. 71 - No. 3 (Puck)",
  'grieg-grieg-march': "Lyric Pieces, Op. 54 - No. 2 (Norwegian March)",
  'grieg-grieg-once-upon-a-time': "Lyric Pieces, Op. 71 - No. 1 (Once Upon a Time)",
  'grieg-grieg-spring': "Lyric Pieces, Op. 43 - No. 6 (To Spring)",
  'grieg-grieg-voeglein': "Lyric Pieces, Op. 43 - No. 4 (Little Bird)",
  'grieg-grieg-waechter': "Lyric Pieces, Op. 12 - No. 3 (Watchman's Song)",
  'grieg-grieg-walzer': "Lyric Pieces, Op. 12 - No. 2 (Waltz)",
  'grieg-grieg-wanderer': "Lyric Pieces, Op. 43 - No. 2 (Solitary Traveller)",
  'grieg-grieg-wedding': "Lyric Pieces, Op. 65 - No. 6 (Wedding Day at Troldhaugen)",
  'grieg-grieg-zwerge': "Lyric Pieces, Op. 54 - No. 3 (March of the Dwarfs)",
  'haydn-haydn-7-1': "Sonata, Hob. XVI:7 - 1st Movement",
  'haydn-haydn-7-2': "Sonata, Hob. XVI:7 - 2nd Movement",
  'haydn-haydn-7-3': "Sonata, Hob. XVI:7 - 3rd Movement",
  'haydn-haydn-8-1': "Sonata, Hob. XVI:8 - 1st Movement",
  'haydn-haydn-8-2': "Sonata, Hob. XVI:8 - 2nd Movement",
  'haydn-haydn-8-3': "Sonata, Hob. XVI:8 - 3rd Movement",
  'haydn-haydn-8-4': "Sonata, Hob. XVI:8 - 4th Movement",
  'haydn-haydn-9-1': "Sonata, Hob. XVI:9 - 1st Movement",
  'haydn-haydn-9-2': "Sonata, Hob. XVI:9 - 2nd Movement",
  'haydn-haydn-9-3': "Sonata, Hob. XVI:9 - 3rd Movement",
  'haydn-haydn-33-1': "Sonata, Hob. XVI:33 - 1st Movement",
  'haydn-haydn-33-2': "Sonata, Hob. XVI:33 - 2nd Movement",
  'haydn-haydn-33-3': "Sonata, Hob. XVI:33 - 3rd Movement",
  'haydn-haydn-35-1': "Sonata, Hob. XVI:35 - 1st Movement",
  'haydn-haydn-35-2': "Sonata, Hob. XVI:35 - 2nd Movement",
  'haydn-haydn-35-3': "Sonata, Hob. XVI:35 - 3rd Movement",
  'haydn-hay-40-1': "Sonata, Hob. XVI:40 - 1st Movement",
  'haydn-hay-40-2': "Sonata, Hob. XVI:40 - 2nd Movement",
  'haydn-haydn-43-1': "Sonata, Hob. XVI:43 - 1st Movement",
  'haydn-haydn-43-2': "Sonata, Hob. XVI:43 - 2nd Movement",
  'haydn-haydn-43-3': "Sonata, Hob. XVI:43 - 3rd Movement",
  'liszt-liz-liebestraum': "Liebesträume, S. 541 - No. 3 (O Lieb)",
  'liszt-liz-donjuan': "Réminiscences de Don Juan, S. 418",
  'liszt-liz-et1': "Paganini Étude, S. 141 - No. 1 (Tremolo)",
  'liszt-liz-et2': "Paganini Étude, S. 141 - No. 2",
  'liszt-liz-et3': "Paganini Étude, S. 141 - No. 3 (La Campanella)",
  'liszt-liz-et4': "Paganini Étude, S. 141 - No. 4 (Arpeggio)",
  'liszt-liz-et5': "Paganini Étude, S. 141 - No. 5 (La Chasse)",
  'liszt-liz-et6': "Paganini Étude, S. 141 - No. 6",
  'liszt-liz-et-trans4': "Transcendental Étude, S. 139 - No. 4 (Mazeppa)",
  'liszt-liz-et-trans5': "Transcendental Étude, S. 139 - No. 5 (Feux follets)",
  'liszt-liz-et-trans8': "Transcendental Étude, S. 139 - No. 8 (Wilde Jagd)",
  'liszt-liz-rhap02': "Hungarian Rhapsody No. 2, S. 244",
  'liszt-liz-rhap09': "Hungarian Rhapsody No. 9, S. 244 (Carnival in Pest)",
  'liszt-liz-rhap10': "Hungarian Rhapsody No. 10, S. 244",
  'liszt-liz-rhap12': "Hungarian Rhapsody No. 12, S. 244",
  'liszt-liz-rhap15': "Hungarian Rhapsody No. 15, S. 244 (Rákóczy March)",
  'mendelssohn-mendel-op19-1': "Songs Without Words, Op. 19 - No. 1",
  'mendelssohn-mendel-op19-2': "Songs Without Words, Op. 19 - No. 2",
  'mendelssohn-mendel-op19-3': "Songs Without Words, Op. 19 - No. 3 (Hunting Song)",
  'mendelssohn-mendel-op19-4': "Songs Without Words, Op. 19 - No. 4",
  'mendelssohn-mendel-op19-5': "Songs Without Words, Op. 19 - No. 5",
  'mendelssohn-mendel-op19-6': "Songs Without Words, Op. 19 - No. 6 (Venetian Gondola Song)",
  'mendelssohn-mendel-op30-1': "Songs Without Words, Op. 30 - No. 1",
  'mendelssohn-mendel-op30-2': "Songs Without Words, Op. 30 - No. 2",
  'mendelssohn-mendel-op30-3': "Songs Without Words, Op. 30 - No. 3",
  'mendelssohn-mendel-op30-4': "Songs Without Words, Op. 30 - No. 4",
  'mendelssohn-mendel-op30-5': "Songs Without Words, Op. 30 - No. 5",
  'mendelssohn-mendel-op53-5': "Songs Without Words, Op. 53 - No. 5 (Folk Song)",
  'mendelssohn-mendel-op62-3': "Songs Without Words, Op. 62 - No. 3 (Funeral March)",
  'mendelssohn-mendel-op62-4': "Songs Without Words, Op. 62 - No. 4 (Morning Song)",
  'mendelssohn-mendel-op62-5': "Songs Without Words, Op. 62 - No. 5 (Venetian Gondola Song)",
  'moszkowski-mos-op36-6': "Étude de Virtuosité, Op. 72 No. 6",
  'mozart-mz-311-1': "Sonata No. 9, K. 311 - 1st Movement (Allegro con spirito)",
  'mozart-mz-311-2': "Sonata No. 9, K. 311 - 2nd Movement (Andantino con espressione)",
  'mozart-mz-311-3': "Sonata No. 9, K. 311 - 3rd Movement (Rondeau)",
  'mozart-mz-330-1': "Sonata No. 10, K. 330 - 1st Movement (Allegro moderato)",
  'mozart-mz-330-2': "Sonata No. 10, K. 330 - 2nd Movement (Andante cantabile)",
  'mozart-mz-330-3': "Sonata No. 10, K. 330 - 3rd Movement (Allegretto)",
  'mozart-mz-331-1': "Sonata No. 11, K. 331 - 1st Movement (Tema con variazioni)",
  'mozart-mz-331-2': "Sonata No. 11, K. 331 - 2nd Movement (Menuetto)",
  'mozart-mz-331-3': "Sonata No. 11, K. 331 - 3rd Movement (Alla Turca)",
  'mozart-mz-332-1': "Sonata No. 12, K. 332 - 1st Movement (Allegro)",
  'mozart-mz-332-2': "Sonata No. 12, K. 332 - 2nd Movement (Adagio)",
  'mozart-mz-332-3': "Sonata No. 12, K. 332 - 3rd Movement (Allegro assai)",
  'mozart-mz-333-1': "Sonata No. 13, K. 333 - 1st Movement (Allegro)",
  'mozart-mz-333-2': "Sonata No. 13, K. 333 - 2nd Movement (Andante cantabile)",
  'mozart-mz-333-3': "Sonata No. 13, K. 333 - 3rd Movement (Allegretto grazioso)",
  'mozart-mz-545-1': "Sonata No. 16, K. 545 - 1st Movement (Allegro)",
  'mozart-mz-545-2': "Sonata No. 16, K. 545 - 2nd Movement (Andante)",
  'mozart-mz-545-3': "Sonata No. 16, K. 545 - 3rd Movement (Rondo)",
  'mozart-mz-570-1': "Sonata No. 17, K. 570 - 1st Movement (Allegro)",
  'mozart-mz-570-2': "Sonata No. 17, K. 570 - 2nd Movement (Adagio)",
  'mozart-mz-570-3': "Sonata No. 17, K. 570 - 3rd Movement (Allegretto)",
  'mussorgsky-muss-1': "Pictures at an Exhibition - I. Promenade & Gnomus",
  'mussorgsky-muss-2': "Pictures at an Exhibition - II. Il Vecchio Castello",
  'mussorgsky-muss-3': "Pictures at an Exhibition - III. Tuileries",
  'mussorgsky-muss-4': "Pictures at an Exhibition - IV. Bydło",
  'mussorgsky-muss-5': "Pictures at an Exhibition - V. Ballet of the Unhatched Chicks",
  'mussorgsky-muss-6': "Pictures at an Exhibition - VI. Samuel Goldenberg and Schmuÿle",
  'mussorgsky-muss-7': "Pictures at an Exhibition - VII. Limoges, Catacombae & Con mortuis",
  'mussorgsky-muss-8': "Pictures at an Exhibition - VIII. Baba-Yaga & The Great Gate of Kiev",
  'rachmaninov-rac-op3-2': "Prélude in C♯ Minor, Op. 3 No. 2",
  'rachmaninov-rac-op23-2': "Prélude, Op. 23 No. 2",
  'rachmaninov-rac-op23-3': "Prélude, Op. 23 No. 3",
  'rachmaninov-rac-op23-5': "Prélude, Op. 23 No. 5",
  'rachmaninov-rac-op23-7': "Prélude, Op. 23 No. 7",
  'rachmaninov-rac-op32-1': "Prélude, Op. 32 No. 1",
  'rachmaninov-rac-op32-13': "Prélude, Op. 32 No. 13",
  'rachmaninov-rac-op33-5': "Étude-Tableau, Op. 33 No. 5",
  'rachmaninov-rac-op33-6': "Étude-Tableau, Op. 33 No. 6",
  'rachmaninov-rac-op33-8': "Étude-Tableau, Op. 33 No. 8",
  'ravel-rav-ondi': "Gaspard de la Nuit - I. Ondine",
  'ravel-rav-gib': "Gaspard de la Nuit - II. Le Gibet",
  'ravel-rav-scarbo': "Gaspard de la Nuit - III. Scarbo",
  'ravel-rav-eau': "Jeux d'eau, M. 30",
  'ravel-ravel-miroirs-1': "Miroirs - I. Noctuelles",
  'schubert-schu-143-1': "Sonata, D. 143 - 1st Movement",
  'schubert-schu-143-2': "Sonata, D. 143 - 2nd Movement",
  'schubert-schu-143-3': "Sonata, D. 143 - 3rd Movement",
  'schubert-schub-d760-1': "Wanderer Fantasy, D. 760 - 1st Movement",
  'schubert-schub-d760-2': "Wanderer Fantasy, D. 760 - 2nd Movement",
  'schubert-schub-d760-3': "Wanderer Fantasy, D. 760 - 3rd Movement",
  'schubert-schub-d760-4': "Wanderer Fantasy, D. 760 - 4th Movement",
  'schubert-schubert-d850-1': "Sonata in D Major, D. 850 - 1st Movement",
  'schubert-schubert-d850-2': "Sonata in D Major, D. 850 - 2nd Movement",
  'schubert-schubert-d850-3': "Sonata in D Major, D. 850 - 3rd Movement",
  'schubert-schubert-d850-4': "Sonata in D Major, D. 850 - 4th Movement",
  'schubert-schub-d960-1': "Sonata in B♭ Major, D. 960 - 1st Movement (Molto moderato)",
  'schubert-schub-d960-2': "Sonata in B♭ Major, D. 960 - 2nd Movement (Andante sostenuto)",
  'schubert-schub-d960-3': "Sonata in B♭ Major, D. 960 - 3rd Movement (Scherzo)",
  'schubert-schub-d960-4': "Sonata in B♭ Major, D. 960 - 4th Movement (Allegro)",
  'schubert-schubert-d935-1': "Impromptu, D. 935 (Op. 142) - No. 1",
  'schubert-schubert-d935-2': "Impromptu, D. 935 (Op. 142) - No. 2",
  'schubert-schubert-d935-3': "Impromptu, D. 935 (Op. 142) - No. 3",
  'schubert-schubert-d935-4': "Impromptu, D. 935 (Op. 142) - No. 4",
  'schubert-schuim-1': "Impromptu, D. 899 (Op. 90) - No. 1",
  'schubert-schuim-2': "Impromptu, D. 899 (Op. 90) - No. 2",
  'schubert-schuim-3': "Impromptu, D. 899 (Op. 90) - No. 3",
  'schubert-schuim-4': "Impromptu, D. 899 (Op. 90) - No. 4",
  'schubert-schumm-1': "Moments Musicaux, D. 780 - No. 1",
  'schubert-schumm-2': "Moments Musicaux, D. 780 - No. 2",
  'schubert-schumm-3': "Moments Musicaux, D. 780 - No. 3",
  'schubert-schumm-4': "Moments Musicaux, D. 780 - No. 4",
  'schubert-schumm-5': "Moments Musicaux, D. 780 - No. 5",
  'schubert-schumm-6': "Moments Musicaux, D. 780 - No. 6",
  'schumann-schum-abegg': "ABEGG Variations, Op. 1",
  'schumann-scn15-1': "Kinderszenen, Op. 15 - No. 1 (Von fremden Ländern und Menschen)",
  'schumann-scn15-2': "Kinderszenen, Op. 15 - No. 2 (Kuriose Geschichte)",
  'schumann-scn15-3': "Kinderszenen, Op. 15 - No. 3 (Hasche-Mann)",
  'schumann-scn15-4': "Kinderszenen, Op. 15 - No. 4 (Bittendes Kind)",
  'schumann-scn15-5': "Kinderszenen, Op. 15 - No. 5 (Glückes genug)",
  'schumann-scn15-6': "Kinderszenen, Op. 15 - No. 6 (Wichtige Begebenheit)",
  'schumann-scn15-7': "Kinderszenen, Op. 15 - No. 7 (Träumerei)",
  'schumann-scn15-8': "Kinderszenen, Op. 15 - No. 8 (Am Kamin)",
  'schumann-scn15-9': "Kinderszenen, Op. 15 - No. 9 (Ritter vom Steckenpferd)",
  'schumann-scn15-10': "Kinderszenen, Op. 15 - No. 10 (Fast zu ernst)",
  'schumann-scn15-11': "Kinderszenen, Op. 15 - No. 11 (Fürchtenmachen)",
  'schumann-scn15-12': "Kinderszenen, Op. 15 - No. 12 (Kind im Einschlummern)",
  'schumann-scn15-13': "Kinderszenen, Op. 15 - No. 13 (Der Dichter spricht)",
  'schumann-scn16-1': "Kreisleriana, Op. 16 - No. 1",
  'schumann-scn16-2': "Kreisleriana, Op. 16 - No. 2",
  'schumann-scn16-3': "Kreisleriana, Op. 16 - No. 3",
  'schumann-scn16-4': "Kreisleriana, Op. 16 - No. 4",
  'schumann-scn16-5': "Kreisleriana, Op. 16 - No. 5",
  'schumann-scn16-6': "Kreisleriana, Op. 16 - No. 6",
  'schumann-scn16-7': "Kreisleriana, Op. 16 - No. 7",
  'schumann-scn16-8': "Kreisleriana, Op. 16 - No. 8",
  'schumann-scn68-10': "Album für die Jugend, Op. 68 - No. 10 (Fröhlicher Landmann)",
  'schumann-scn68-12': "Album für die Jugend, Op. 68 - No. 12 (Knecht Ruprecht)",
  'schumann-scn68-12-format': "Album für die Jugend, Op. 68 - No. 12 (Knecht Ruprecht, alt.)",
  'sinding-fruehlingsrauschen': "Rustle of Spring, Op. 32 No. 3",
  'tchaikovsky-ty-januar': "The Seasons, Op. 37b - January (At the Fireside)",
  'tchaikovsky-ty-februar': "The Seasons, Op. 37b - February (Carnival)",
  'tchaikovsky-ty-maerz': "The Seasons, Op. 37b - March (Song of the Lark)",
  'tchaikovsky-ty-april': "The Seasons, Op. 37b - April (Snowdrop)",
  'tchaikovsky-ty-mai': "The Seasons, Op. 37b - May (Starlight Nights)",
  'tchaikovsky-ty-juni': "The Seasons, Op. 37b - June (Barcarolle)",
  'tchaikovsky-ty-juli': "The Seasons, Op. 37b - July (Song of the Reaper)",
  'tchaikovsky-ty-august': "The Seasons, Op. 37b - August (Harvest)",
  'tchaikovsky-ty-september': "The Seasons, Op. 37b - September (The Hunt)",
  'tchaikovsky-ty-oktober': "The Seasons, Op. 37b - October (Autumn Song)",
  'tchaikovsky-ty-november': "The Seasons, Op. 37b - November (Troika Ride)",
  'tchaikovsky-ty-dezember': "The Seasons, Op. 37b - December (Christmas)",
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SongEntry {
  readonly id: string
  readonly title: string
  readonly composer: string
  readonly difficulty: 'easy' | 'medium' | 'hard'
  readonly bpm: number
  readonly file: string
  readonly keySig: number
  readonly noteCount: number
  readonly durationSeconds: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`)
  return res.text()
}

async function fetchBuffer(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`)
  return res.arrayBuffer()
}

function extractMidiLinks(html: string): string[] {
  const links: string[] = []
  const regex = /href="(midis\/[^"]*\.mid)"/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(html)) !== null) {
    const href = match[1]
    // Skip format0 duplicates — we want format1 (multi-track with LH/RH)
    if (href.includes('_format0')) continue
    links.push(href)
  }
  return links
}

function extractTitle(html: string, midiPath: string): string {
  // Try to find the title from the HTML table near the MIDI link
  // Look for text in the same row as the MIDI link
  const filename = midiPath.split('/').pop() ?? midiPath
  const base = filename.replace('.mid', '').replace(/_/g, ' ')

  // Try to find the piece title from the page HTML
  // The site uses tables with piece names
  const escapedPath = midiPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const rowRegex = new RegExp(
    `<tr[^>]*>(?:(?!<\\/tr>)[\\s\\S])*?${escapedPath}(?:(?!<\\/tr>)[\\s\\S])*?<\\/tr>`,
    'i'
  )
  const rowMatch = rowRegex.exec(html)

  if (rowMatch) {
    // Extract text from first <td> which usually has the piece name
    const tdRegex = /<td[^>]*>((?:(?!<\/td>)[\s\S])*?)<\/td>/gi
    const tds: string[] = []
    let tdMatch: RegExpExecArray | null
    while ((tdMatch = tdRegex.exec(rowMatch[0])) !== null) {
      const text = tdMatch[1].replace(/<[^>]+>/g, '').trim()
      if (text) tds.push(text)
    }
    if (tds.length > 0) {
      return tds[0]
    }
  }

  return base
}

function analyzeMidi(buffer: ArrayBuffer): {
  bpm: number
  noteCount: number
  durationSeconds: number
  difficulty: 'easy' | 'medium' | 'hard'
} {
  const midi = new Midi(buffer)

  const bpm = Math.round(midi.header.tempos[0]?.bpm ?? 120)

  let totalNotes = 0
  let maxTime = 0
  let fastestNote = Infinity

  for (const track of midi.tracks) {
    for (let i = 0; i < track.notes.length; i++) {
      totalNotes++
      const note = track.notes[i]
      const endTime = note.time + note.duration
      if (endTime > maxTime) maxTime = endTime
      if (note.duration < fastestNote && note.duration > 0.01) {
        fastestNote = note.duration
      }
    }
  }

  const notesPerSecond = maxTime > 0 ? totalNotes / maxTime : 0

  // Combined difficulty score: density * complexity
  // Thresholds tuned to split ~335 piano-midi.de songs into rough thirds
  const difficultyScore = notesPerSecond * Math.sqrt(totalNotes)

  let difficulty: 'easy' | 'medium' | 'hard'
  if (difficultyScore < 262) {
    difficulty = 'easy'
  } else if (difficultyScore < 547) {
    difficulty = 'medium'
  } else {
    difficulty = 'hard'
  }

  return {
    bpm,
    noteCount: totalNotes,
    durationSeconds: Math.round(maxTime),
    difficulty,
  }
}

function makeId(composer: string, filename: string): string {
  const base = filename
    .replace('.mid', '')
    .replace(/_/g, '-')
    .toLowerCase()
  return `${composer}-${base}`
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })

  const allSongs: SongEntry[] = []
  let downloadCount = 0
  let skipCount = 0
  let errorCount = 0

  for (const [composerKey, page] of Object.entries(COMPOSER_PAGES)) {
    const composerDir = join(OUT_DIR, composerKey)
    mkdirSync(composerDir, { recursive: true })

    console.log(`\n--- ${COMPOSER_DISPLAY[composerKey]} ---`)

    let html: string
    try {
      html = await fetchText(`${BASE_URL}/${page}`)
    } catch (err) {
      console.error(`  Failed to fetch page: ${err}`)
      errorCount++
      continue
    }

    const midiLinks = extractMidiLinks(html)
    console.log(`  Found ${midiLinks.length} MIDI files`)

    for (const link of midiLinks) {
      const filename = link.split('/').pop()!
      const outPath = join(composerDir, filename)
      const relativePath = `/midi/piano-midi-de/${composerKey}/${filename}`

      // Download MIDI file
      let buffer: ArrayBuffer
      if (existsSync(outPath)) {
        skipCount++
        // Read existing file for analysis
        const { readFileSync } = await import('fs')
        const existing = readFileSync(outPath)
        buffer = existing.buffer.slice(existing.byteOffset, existing.byteOffset + existing.byteLength)
      } else {
        try {
          buffer = await fetchBuffer(`${BASE_URL}/${link}`)
          writeFileSync(outPath, Buffer.from(buffer))
          downloadCount++
          console.log(`  Downloaded: ${filename}`)
        } catch (err) {
          console.error(`  Failed: ${filename} - ${err}`)
          errorCount++
          continue
        }
      }

      // Analyze the MIDI file
      try {
        const analysis = analyzeMidi(buffer)
        const id = makeId(composerKey, filename)
        const title = TITLE_OVERRIDES[id] ?? extractTitle(html, link)

        allSongs.push({
          id,
          title,
          composer: COMPOSER_DISPLAY[composerKey],
          difficulty: analysis.difficulty,
          bpm: analysis.bpm,
          file: relativePath,
          keySig: 0,
          noteCount: analysis.noteCount,
          durationSeconds: analysis.durationSeconds,
        })
      } catch (err) {
        console.error(`  Analysis failed: ${filename} - ${err}`)
        errorCount++
      }
    }

    // Small delay between composers to be polite
    await new Promise(r => setTimeout(r, 500))
  }

  // Sort by composer, then difficulty, then title
  allSongs.sort((a, b) => {
    const diffOrder = { easy: 0, medium: 1, hard: 2 }
    const diffCmp = diffOrder[a.difficulty] - diffOrder[b.difficulty]
    if (diffCmp !== 0) return diffCmp
    const compCmp = a.composer.localeCompare(b.composer)
    if (compCmp !== 0) return compCmp
    return a.title.localeCompare(b.title)
  })

  // Write the generated song index
  const songIndexContent = `// Auto-generated from piano-midi.de — ${new Date().toISOString().split('T')[0]}
// CC BY-SA 3.0 — Bernd Krueger (http://piano-midi.de)
import type { SongMeta } from '../types'

export const PIANO_MIDI_SONGS: readonly SongMeta[] = [
${allSongs
  .map(
    s =>
      `  { id: '${s.id}', title: ${JSON.stringify(s.title)}, composer: '${s.composer}', difficulty: '${s.difficulty}', bpm: ${s.bpm}, file: '${s.file}', keySig: ${s.keySig} },`
  )
  .join('\n')}
]
`

  const indexPath = join(process.cwd(), 'src', 'data', 'pianoMidiSongs.ts')
  writeFileSync(indexPath, songIndexContent)

  console.log(`\n========================================`)
  console.log(`Downloaded: ${downloadCount}`)
  console.log(`Skipped (cached): ${skipCount}`)
  console.log(`Errors: ${errorCount}`)
  console.log(`Total songs indexed: ${allSongs.length}`)
  console.log(`Song index written to: ${indexPath}`)
  console.log(``)
  console.log(`Difficulty breakdown:`)
  console.log(`  Easy:   ${allSongs.filter(s => s.difficulty === 'easy').length}`)
  console.log(`  Medium: ${allSongs.filter(s => s.difficulty === 'medium').length}`)
  console.log(`  Hard:   ${allSongs.filter(s => s.difficulty === 'hard').length}`)
}

main().catch(err => {
  console.error('Fatal error:', err)
  process.exit(1)
})
