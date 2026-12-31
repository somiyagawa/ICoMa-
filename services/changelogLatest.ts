/**
 * The newest entry of the in-app changelog, in the seven interface languages (the author's answer of 2026-12-25:
 * the newest version follows the interface language, the earlier ones stay in English). The update notice opens the
 * changelog at this entry, so a reader who does not read English learns what has changed.
 *
 * For each new version:
 *  1. move the English items below into the list of earlier versions in App.tsx (the children of `ChangelogDialog`,
 *     newest first, as a `<div>` with an `<h3>` like the others);
 *  2. replace this entry by the new version's, in all seven languages.
 * `version` is typed as `typeof ICOMA_VERSION`: if `npx tsc` reports that the version here is not assignable to the
 * new ICOMA_VERSION, step 2 has been forgotten.
 */
import type { Language } from './i18n';
import { ICOMA_VERSION } from './export/reportModel';

export interface ChangelogItem {
  /** Shown in bold before the text, followed by the language's colon. */
  lead?: string;
  text: string;
}

export interface LatestChanges {
  version: typeof ICOMA_VERSION;
  /** The month of the release, as the earlier headings give it ("December 2026"). */
  date: Record<Language, string>;
  items: Record<Language, ChangelogItem[]>;
}

/** The colon between a bold lead and its text. */
export const LEAD_SEPARATOR: Record<Language, string> = { en: ': ', ja: '：', zh: '：', ko: ': ', de: ': ', la: ': ', it: ': ' };

export const LATEST_CHANGES: LatestChanges = {
  version: '3.14.10',
  date: {
    en: 'December 2026',
    ja: '2026年12月',
    zh: '2026年12月',
    ko: '2026년 12월',
    de: 'Dezember 2026',
    la: 'mense Decembri 2026',
    it: 'dicembre 2026',
  },
  items: {
    en: [
      {
        lead: 'The figures’ axes cite the witnesses’ places',
        text: 'the two axes of the heatmap and the tracks of the alignment flow are marked by each witness’s chapters (Mark 1–16 across, Matthew 1–28 down) instead of word numbers and percentages; zoomed into the heatmap, by its verses or sections (3:16). A witness cited by lines is marked by its line numbers; only a witness without line breaks keeps word positions or shares. The axis titles and the flow’s keys say what the marks count.',
      },
      { text: 'β’s name beside the heatmap now reads downwards, as β runs, and no longer runs over the marks (“10,000”); on phones the similarity key takes a line of its own below α’s name. The help on both axes and on the alignment flow is rewritten in the seven languages.' },
    ],
    ja: [
      {
        lead: '図の軸を証拠文本の箇所で示す',
        text: 'ヒートマップの両軸とアラインメントフローのトラックに、語番号や割合の代わりに各証拠文本の章を目盛りとして示します（横にマルコ 1〜16 章、縦にマタイ 1〜28 章）。ヒートマップを拡大すると節や段落（3:16）に変わります。行で引用する証拠文本は行番号で、改行のない証拠文本だけが従来どおり語の位置や割合で示されます。軸の題とフローの凡例に、目盛りが何を数えているかを示します。',
      },
      { text: 'ヒートマップの β の名前を β の進む向きに合わせて上から下へ書き、目盛り（「10,000」など）に重ならないようにしました。スマートフォンでは類似度の凡例を α の名前の下の行に置きます。両軸とアラインメントフローのヘルプを 7 言語で書き直しました。' },
    ],
    zh: [
      {
        lead: '图的坐标轴以证据文本的出处标注',
        text: '热力图的两条轴和对齐流的轨道，改以各证据文本的章为刻度（横轴为马可福音 1–16 章，纵轴为马太福音 1–28 章），不再用词序号和百分比；放大热力图时改为节或段（3:16）。按行引用的证据文本以行号标注；只有没有换行的证据文本仍按词的位置或比例标注。轴标题和对齐流的图注说明刻度所计的单位。',
      },
      { text: '热力图中 β 的名称顺着 β 的走向自上而下书写，不再压在刻度（如“10,000”）上；在手机上，相似度图例另起一行，置于 α 的名称下方。两条轴及对齐流的帮助以七种语言重写。' },
    ],
    ko: [
      {
        lead: '그림의 축을 증거 텍스트의 위치로 표시',
        text: '히트맵의 두 축과 정렬 흐름의 트랙에 단어 번호와 백분율 대신 각 증거 텍스트의 장을 눈금으로 표시합니다(가로는 마가복음 1–16장, 세로는 마태복음 1–28장). 히트맵을 확대하면 절이나 단락(3:16)으로 바뀝니다. 행으로 인용하는 증거 텍스트는 행 번호로, 줄바꿈이 없는 증거 텍스트만 전처럼 단어의 자리나 비율로 표시합니다. 축 제목과 흐름의 범례에 눈금이 무엇을 세는지 표시합니다.',
      },
      { text: '히트맵의 β 이름을 β가 나아가는 방향대로 위에서 아래로 쓰고, 눈금(“10,000” 등)과 겹치지 않게 했습니다. 휴대전화에서는 유사도 범례를 α 이름 아래 줄에 둡니다. 두 축과 정렬 흐름의 도움말을 7개 언어로 다시 썼습니다.' },
    ],
    de: [
      {
        lead: 'Die Achsen der Abbildungen zitieren die Stellen der Zeugen',
        text: 'die beiden Achsen der Wärmekarte und die Spuren des Ausrichtungsflusses sind nach den Kapiteln jedes Zeugen geteilt (waagrecht Markus 1–16, senkrecht Matthäus 1–28) statt nach Wortnummern und Prozenten; in der vergrößerten Wärmekarte nach Versen oder Abschnitten (3:16). Ein Zeuge, der nach Zeilen zitiert wird, ist nach seinen Zeilennummern geteilt; nur ein Zeuge ohne Zeilenumbrüche behält Wortpositionen oder Anteile. Achsentitel und Legenden des Flusses sagen, was die Teilung zählt.',
      },
      { text: 'Der Name von β neben der Wärmekarte liest sich nun von oben nach unten, wie β läuft, und liegt nicht mehr über den Teilstrichen („10,000“); auf Telefonen steht die Ähnlichkeitslegende in einer eigenen Zeile unter dem Namen von α. Die Hilfe zu beiden Achsen und zum Ausrichtungsfluss ist in den sieben Sprachen neu geschrieben.' },
    ],
    la: [
      {
        lead: 'Axes figurarum locos testium citant',
        text: 'ambo axes picturae caloris et orbitae fluxus capitibus cuiusque testis notantur (transverse Marcus 1–16, recte Matthaeus 1–28), non numeris verborum et partibus centesimis; in pictura caloris amplificata versibus vel sectionibus (3:16). Testis per lineas citatus numeris linearum notatur; solus testis sine lineis loca verborum vel partes servat. Tituli axium et claves fluxus dicunt quid notae numerent.',
      },
      { text: 'Nomen β iuxta picturam caloris nunc desuper deorsum legitur, ut β currit, neque iam notas («10,000») obtegit; in telephonis clavis similitudinis sub nomine α lineam suam habet. Auxilium de ambobus axibus et de fluxu septem linguis rescriptum est.' },
    ],
    it: [
      {
        lead: 'Gli assi delle figure citano i luoghi dei testimoni',
        text: 'i due assi della mappa di calore e le tracce del flusso di allineamento sono segnati dai capitoli di ciascun testimone (in orizzontale Marco 1–16, in verticale Matteo 1–28) invece che da numeri di parola e percentuali; ingrandendo la mappa di calore, dai versetti o dalle sezioni (3:16). Un testimone citato per righe è segnato dai numeri delle righe; solo un testimone senza a capo conserva le posizioni delle parole o le quote. I titoli degli assi e le legende del flusso dicono che cosa contano le tacche.',
      },
      { text: 'Il nome di β accanto alla mappa di calore ora si legge dall’alto in basso, come corre β, e non copre più le tacche («10,000»); sui telefoni la legenda della somiglianza ha una riga sua sotto il nome di α. L’aiuto sui due assi e sul flusso di allineamento è riscritto nelle sette lingue.' },
    ],
  },
};
