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
  version: '3.14.8',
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
        lead: 'Go to a place',
        text: 'type a place in the command palette (? or ⌘K / Ctrl+K) as the cards cite it — 1:3, a chapter, α 1:3 or β 3:16 for one witness, l. 12, or β 31 for the words of a witness without lines. “Go to … in the reader” brings each column to the start of the place and marks its words for a moment, opening the reader from any view; “Show only the matches at …” puts it in the filter. Each says on the right where it will go or how many matches stand there; a place that neither witness has is said at once.',
      },
      { text: 'On phones the header of the match gallery wraps, so that its button Full is no longer cut off (German at 390 px); the palette loads a file “as Witness α / β” in every language (it said A and B, and in four languages English).' },
    ],
    ja: [
      {
        lead: '箇所へ移動',
        text: 'コマンドパレット（? または ⌘K / Ctrl+K）に、カードと同じ書き方で箇所を入力します。1:3、章、一方の証拠文本だけなら α 1:3 や β 3:16、l. 12、行のない証拠文本の語なら β 31。「リーダーで … へ移動」は各欄をその箇所の始まりへ移し、その語をしばらく色で示します（どの表示からでもリーダーを開きます）。「… にある一致だけを表示」はその箇所を絞り込み欄に入れます。それぞれ右端に移動先またはその箇所にある一致の数を示し、どちらの証拠文本にもない箇所はその場で知らせます。',
      },
      { text: 'スマートフォンでマッチギャラリーの見出しが折り返すようになり、「全画面」ボタンが切れなくなりました（ドイツ語・幅 390 px）。パレットの「ファイルを証拠文本 α／β として読み込む」をすべての言語で α・β にしました（A・B のままで、4 言語では英語でした）。' },
    ],
    zh: [
      {
        lead: '前往某一位置',
        text: '在命令面板（? 或 ⌘K / Ctrl+K）中按卡片上的写法输入位置——1:3、一章、只看一个证据文本时用 α 1:3 或 β 3:16、l. 12，或用 β 31 指没有分行的证据文本中的词。“在阅读器中前往 …”把每一栏移到该位置的起点并短暂标出其中的词，从任何视图都会打开阅读器；“只显示位于 … 的匹配”把该位置填入筛选框。每一项右侧注明将前往何处或该处有多少匹配；两个证据文本都没有的位置会立即说明。',
      },
      { text: '在手机上，匹配库的标题栏会换行，“全屏”按钮不再被截断（德语、宽 390 px）；命令面板中“载入文件作为证据文本 α／β”在所有语言中都用 α 和 β（原为 A 和 B，有四种语言还是英文）。' },
    ],
    ko: [
      {
        lead: '위치로 이동',
        text: '명령 팔레트(? 또는 ⌘K / Ctrl+K)에 카드와 같은 표기로 위치를 입력합니다. 1:3, 장, 한쪽 증거 텍스트만이라면 α 1:3이나 β 3:16, l. 12, 행이 없는 증거 텍스트의 단어라면 β 31. "리더에서 …(으)로 이동"은 각 칸을 그 위치의 시작으로 옮기고 그 단어들을 잠시 표시합니다(어느 보기에서든 리더를 엽니다). "…에 있는 일치 항목만 보기"는 그 위치를 필터에 넣습니다. 각 항목 오른쪽에 이동할 곳이나 그곳의 일치 개수가 표시되며, 두 증거 텍스트 모두에 없는 위치는 바로 알려 줍니다.',
      },
      { text: '스마트폰에서 일치 갤러리의 머리글이 줄바꿈되어 "전체 화면" 버튼이 더 이상 잘리지 않습니다(독일어, 폭 390 px). 팔레트의 "파일을 증거 텍스트 α/β로 불러오기"가 모든 언어에서 α와 β를 씁니다(A와 B였고, 네 언어에서는 영어였습니다).' },
    ],
    de: [
      {
        lead: 'Zu einer Stelle gehen',
        text: 'geben Sie in der Befehlspalette (? oder ⌘K / Ctrl+K) eine Stelle so ein, wie die Karten sie zitieren — 1:3, ein Kapitel, α 1:3 oder β 3:16 für einen Textzeugen, l. 12 oder β 31 für die Wörter eines Textzeugen ohne Zeilen. „Im Leser zu … gehen“ bringt jede Spalte zum Anfang der Stelle und hebt ihre Wörter kurz hervor (aus jeder Ansicht öffnet sich der Leser); „Nur die Treffer bei … zeigen“ setzt sie in den Filter. Rechts steht jeweils, wohin es geht oder wie viele Treffer dort stehen; eine Stelle, die keiner der beiden Textzeugen hat, wird sofort gemeldet.',
      },
      { text: 'Auf dem Telefon bricht die Kopfzeile der Treffergalerie um, so dass die Schaltfläche „Vollbild“ nicht mehr abgeschnitten wird (Deutsch bei 390 px); die Palette lädt eine Datei in jeder Sprache „als Textzeuge α / β“ (dort stand A und B, in vier Sprachen auf Englisch).' },
    ],
    la: [
      {
        lead: 'Ad locum ire',
        text: 'in tabula mandatorum (? vel ⌘K / Ctrl+K) locum scribe ut schedae eum citant — 1:3, caput, α 1:3 vel β 3:16 pro uno teste, l. 12, vel β 31 pro verbis testis sine versibus. « In lectore ad … i » utramque columnam ad initium loci ducit et verba eius paulisper notat (ex quolibet conspectu lector aperitur); « Solas congruentias ad … ostende » locum in colum ponit. Ad dextram utrumque indicat quo ducat aut quot congruentiae ibi stent; locus quem neuter testis habet statim dicitur.',
      },
      { text: 'In telephonis caput pinacothecae congruentiarum in versum alterum transit, ne globulus « Plenum » abscindatur (lingua Germanica, 390 px); tabula mandatorum fasciculum « ut testem α / β » in omni lingua onerat (ibi A et B scriptum erat, in quattuor linguis Anglice).' },
    ],
    it: [
      {
        lead: 'Andare a un luogo',
        text: 'scrivete nella tavolozza dei comandi (? o ⌘K / Ctrl+K) un luogo come lo citano le schede — 1:3, un capitolo, α 1:3 o β 3:16 per un solo testimone, l. 12, o β 31 per le parole di un testimone senza righe. «Vai a … nel lettore» porta ogni colonna all’inizio del luogo e ne evidenzia per un momento le parole (da qualsiasi vista si apre il lettore); «Mostra solo le corrispondenze in …» lo mette nel filtro. A destra ciascuno dice dove porterà o quante corrispondenze vi si trovano; un luogo che nessuno dei due testimoni ha è segnalato subito.',
      },
      { text: 'Sul telefono l’intestazione della galleria delle corrispondenze va a capo, così il pulsante «Schermo intero» non è più tagliato (tedesco a 390 px); la tavolozza carica un file «come testimone α / β» in ogni lingua (diceva A e B, e in quattro lingue in inglese).' },
    ],
  },
};
