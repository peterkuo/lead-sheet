'use strict';

// Original copyright-free starter songs bundled with Lead Sheet.
// Showcases English syllables, CJK character alignment, and jazzy flat-key charts.
const SAMPLE_SONGS = [
  {
    id: 'sample-harbor-light',
    isSample: true,
    updatedAt: '2026-12-26T00:00:00.000Z',
    source: `{title: Harbor Light}
{artist: Original Demo · Folk}
{key: C}
{tempo: 92}
{time: 4/4}

[Intro]
| C | G/B | Am7 | Fmaj7 |

[Verse 1]
[C]Morning breaks a[G/B]cross the quiet [Am7]bay,
[Fmaj7]Salt air drifts while [C/E]lanterns fade a[Gsus4]way. [G]
[C]Keep your oar in [G/B]rhythm with the [Am7]tide,
[F]Every distant [G]shore is on our [C]side.

[Chorus]
[F]Hold the course till [G]golden shadows [Em7]fall, [Am7]
[F]Hear the harbor [G]bell begin to [C]call. [C7]
[F]Though the open [G]water turns so [E7/G#]wide, [Am]
[Dm7]One small light will [G7]guide us safe in[C]side.

[Verse 2]
[C]Fold the charts and [G/B]rest your weary [Am7]hands,
[Fmaj7]Evening paints the [C/E]timber and the [Gsus4]sand. [G]
[C]Songs we hum re[G/B]turn along the [Am7]pier,
[F]Closer now with [G]every mile we [C]steer.

[Bridge]
[Am]When the compass [Em7]hesitates at [Fmaj7]night,
[Dm7]Watch the steady [G]ripple on the [C]right. [G/B]
[Am]Simple chords will [F]carry us a[C/E]long,
[Dm7]Home is never [F/G]far inside a [G]song.

[Outro]
| F | G | Em7 | Am7 |
| Dm7 | G7 | C | C |`
  },
  {
    id: 'sample-evening-breeze',
    isSample: true,
    updatedAt: '2026-12-26T00:00:00.000Z',
    source: `{title: 晚風海港}
{artist: 原創示範曲 · 民謠}
{key: G}
{tempo: 82}
{time: 4/4}

[前奏]
| G | D/F# | Em7 | Cadd9 |

[主歌 1]
[G]晚風吹過[D/F#]港邊的石[Em7]階，
[Cadd9]遠方漁火[G/B]輕輕亮起[Dsus4]來。[D]
[G]我們把心[D/F#]事摺進信[Em7]封，
[C]慢慢交給[D]海面上的[G]月。

[副歌]
[C]別擔心[D]明天的風[Bm7]向，[Em7]
[Am7]腳步慢一[D7]點也能到[G]達。[G7]
[C]如果黑夜[D]拉長了回[B7/D#]響，[Em]
[Am7]抬頭還有[D7]星光照著[G]家。

[主歌 2]
[G]吉他弦音[D/F#]停在窗台[Em7]旁，
[Cadd9]一杯熱茶[G/B]散開淡淡[Dsus4]香。[D]
[G]記下每個[D/F#]轉調的微[Em7]光，
[C]讓這首歌[D]陪你去遠[G]方。

[尾奏]
| C | D | Bm7 | Em7 |
| Am7 | D7 | G | G |`
  },
  {
    id: 'sample-sunday-coffee',
    isSample: true,
    updatedAt: '2026-12-26T00:00:00.000Z',
    source: `{title: Sunday Coffee}
{artist: Original Demo · Bossa / Jazz}
{key: F}
{tempo: 108}
{time: 4/4}

[Intro]
| Fmaj7 | Dm7 | Gm7 | C9 |

[Verse]
[Fmaj7]Sunbeams climb the [Dm7]linen table[Gm7]cloth, [C9]
[Fmaj7]Steam curls slow a[D7]bove the morning [Gm7]cup. [C7]
[Bbmaj7]Nothing on the [Bbm6]calendar to[Am7]day, [D7b9]
[Gm7]Just a quiet [C13]groove to lift us [Fmaj7]up. [C9]

[Chorus]
{comment: Light swing feel, play softly}
[Bbmaj7]Pour another [Bbm6]round and let it [Am7]ring, [D7]
[Gm7]Every open [C9]window starts to [Fmaj7]sing. [F7]
[Bbmaj7]Pages turning [A7]lazy in the [Dm7]breeze, [G7]
[Gm7]Finding simple [C9]magic in these [Fmaj7]keys.

[Outro]
| Gm7 | C9 | Am7 | D7b9 |
| Gm7 | C13 | Fmaj7 | % |`
  }
];

if (typeof window !== 'undefined') window.SAMPLE_SONGS = SAMPLE_SONGS;
if (typeof module !== 'undefined') module.exports = { SAMPLE_SONGS };
