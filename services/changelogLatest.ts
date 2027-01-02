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
  version: '3.14.12',
  date: {
    en: 'January 2027',
    ja: '2027年1月',
    zh: '2027年1月',
    ko: '2027년 1월',
    de: 'Januar 2027',
    la: 'mense Ianuario 2027',
    it: 'gennaio 2027',
  },
  items: {
    en: [
      {
        lead: 'The paragraph mark ○ in Chinese and Japanese texts',
        text: 'a ○ at the start or end of a line is now treated as punctuation: it is no longer collated or counted as a word, nor does it stand as a word without counterpart between a verse and its parallel. The Wenli Union text of the Chinese example closes 85 verses of Mark with one; its α now counts 11,512 characters instead of 11,597. A ○ inside a line, or right beside a numeral (the zero of 二○○八, 一九○○), is still a character. A note above the results says how many marks were left out, and the report lists them with the settings.',
      },
      {
        lead: 'Earlier reviews are kept',
        text: 'verdicts and notes given while ICoMa counted these marks as words are carried over to the new count, and the History, research packages and links record which count their review follows.',
      },
    ],
    ja: [
      {
        lead: '中国語・日本語のテクストの段落記号 ○',
        text: '行頭・行末の ○ を句読点として扱い、照合の対象にも語数にも含めないようにしました。節とその並行箇所のあいだに、対応のない語として挟まることもなくなります。例文の文理和合訳はマルコの 85 節の末尾に ○ を置いており、α の字数は 11,597 から 11,512 になります。行の途中の ○ と、数字のすぐ隣の ○（二○○八、一九○○ のゼロ）は、これまでどおり一字として照合します。結果の上の注記に外した数を示し、報告書にも設定とともに記します。',
      },
      {
        lead: 'これまでの判定は保たれます',
        text: 'この記号を語として数えていた間に付けた判定とメモは、新しい数え方に合わせて引き継がれます。履歴・研究パッケージ・共有リンクにも、判定がどちらの数え方によるかを記録します。',
      },
    ],
    zh: [
      {
        lead: '中文和日文文本中的段落符号 ○',
        text: '行首、行末的 ○ 现在按标点处理，不再参与校勘，也不计入词数，不再作为无对应的词夹在一节与其平行处之间。示例中的文理和合译本在马可福音 85 节的末尾有 ○，其 α 的字数由 11,597 变为 11,512。行中的 ○ 以及紧挨数字的 ○（二○○八、一九○○ 中的零）仍作为一个字校勘。结果上方的注记说明去掉了多少个，报告也随设置一并列出。',
      },
      {
        lead: '以前的判定得以保留',
        text: '在这些符号被计为词时所作的判定和笔记会转到新的计数方式；历史记录、研究包和链接也会记下其判定依据哪种计数方式。',
      },
    ],
    ko: [
      {
        lead: '중국어·일본어 텍스트의 단락 기호 ○',
        text: '행 첫머리와 끝의 ○를 이제 문장 부호로 다루어 대조하지 않고 단어 수에도 넣지 않습니다. 절과 그 병행 구절 사이에 대응 없는 단어로 끼어드는 일도 없어집니다. 예문의 문리화합역은 마가복음 85절 끝에 ○를 두고 있어, α의 글자 수가 11,597에서 11,512가 됩니다. 행 중간의 ○와 숫자 바로 옆의 ○(二○○八, 一九○○의 영)는 전처럼 한 글자로 대조합니다. 결과 위의 주석에 뺀 수를 보이고, 보고서에도 설정과 함께 적습니다.',
      },
      {
        lead: '이전의 판정은 유지됩니다',
        text: '이 기호를 단어로 세던 동안 붙인 판정과 메모는 새 방식에 맞추어 옮겨지며, 기록·연구 패키지·공유 링크에도 판정이 어느 방식으로 센 것인지 기록합니다.',
      },
    ],
    de: [
      {
        lead: 'Das Absatzzeichen ○ in chinesischen und japanischen Texten',
        text: 'ein ○ am Anfang oder Ende einer Zeile gilt nun als Satzzeichen: es wird nicht mehr kollationiert und nicht als Wort gezählt und steht nicht mehr als Wort ohne Gegenstück zwischen einem Vers und seiner Parallele. Der Wenli-Text des chinesischen Beispiels schließt 85 Verse des Markus mit einem solchen Zeichen; sein α zählt nun 11.512 statt 11.597 Zeichen. Ein ○ innerhalb der Zeile oder unmittelbar neben einem Zahlzeichen (die Null in 二○○八, 一九○○) bleibt ein Zeichen. Ein Hinweis über den Ergebnissen nennt die Zahl der ausgelassenen Zeichen, der Bericht führt sie bei den Einstellungen auf.',
      },
      {
        lead: 'Frühere Bewertungen bleiben erhalten',
        text: 'Urteile und Notizen aus der Zeit, als ICoMa diese Zeichen als Wörter zählte, werden auf die neue Zählung übertragen; Verlauf, Forschungspakete und Links halten fest, welcher Zählung ihre Bewertung folgt.',
      },
    ],
    la: [
      {
        lead: 'Nota paragraphi ○ in textibus Sinicis et Iaponicis',
        text: 'nota ○ in initio vel fine versus nunc ut interpunctio habetur: neque confertur neque inter vocabula numeratur, neque iam ut verbum sine pari inter versum eiusque locum parallelum stat. Textus Wenli exempli Sinici 85 versus Marci tali nota claudit; eius α nunc 11 512 litteras numerat pro 11 597. Nota ○ intra versum vel numero proxima (nulla in 二○○八, 一九○○) littera manet. Nota supra eventus dicit quot notae omissae sint, et relatio eas inter optiones enumerat.',
      },
      {
        lead: 'Iudicia priora servantur',
        text: 'sententiae et adnotationes datae dum ICoMa has notas ut verba numerabat ad novam rationem transferuntur; historia, fasciculi investigationis et nexus notant quam rationem iudicia sua sequantur.',
      },
    ],
    it: [
      {
        lead: 'Il segno di paragrafo ○ nei testi cinesi e giapponesi',
        text: 'un ○ all’inizio o alla fine di una riga è ora trattato come punteggiatura: non viene più collazionato né contato come parola, e non si trova più come parola senza corrispondente tra un versetto e il suo parallelo. Il testo Wenli dell’esempio cinese chiude con un ○ 85 versetti di Marco; il suo α conta ora 11.512 caratteri invece di 11.597. Un ○ all’interno della riga o subito accanto a un numerale (lo zero di 二○○八, 一九○○) resta un carattere. Una nota sopra i risultati dice quanti segni sono stati esclusi, e il rapporto li riporta con le impostazioni.',
      },
      {
        lead: 'Le revisioni precedenti sono conservate',
        text: 'giudizi e note dati quando ICoMa contava questi segni come parole sono trasferiti al nuovo conteggio; la cronologia, i pacchetti di ricerca e i collegamenti registrano quale conteggio segue la loro revisione.',
      },
    ],
  },
};
