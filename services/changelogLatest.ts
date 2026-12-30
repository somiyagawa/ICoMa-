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
  version: '3.14.9',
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
        lead: 'The apparatus cites α’s places',
        text: 'in the Apparatus view of the synopsis, and in the apparatus copied, downloaded or packaged, each entry stands under α’s verse, section or line (1:3, l. 12) instead of its word number, and a lemma that occurs more than once in that place carries the number of its occurrence raised, as in an edition (verbum², the second verbum of the verse). Each passage is headed by its places. Pointing at a place shows the word number; a witness α without line breaks keeps the word numbers.',
      },
      { text: 'The variant list (CSV and the Excel sheet Variants) gives each reading’s verse, section or line in α and in β (alpha_ref, beta_ref, after the earlier columns), and the passages of the JSON file their references.' },
    ],
    ja: [
      {
        lead: '校勘注を α の箇所で示す',
        text: 'シノプシスの「校勘注」表示と、コピー・ダウンロード・研究パッケージの校勘注で、各項目を α の語番号ではなく章節・段落・行（1:3、l. 12）で示すようにしました。同じ箇所に同じ語が繰り返し現れるときは、校訂本と同じく何番目のものかを上付き数字で添えます（verbum² は、その節の 2 番目の verbum）。各並行箇所の見出しもその箇所で示します。箇所にポインタを合わせると語番号が表示され、改行のない α では従来どおり語番号で示します。',
      },
      { text: '異読一覧（CSV と Excel の Variants シート）に、各読みの α と β の章節・段落・行を加えました（alpha_ref、beta_ref。従来の列の後ろ）。JSON の並行箇所にも典拠を記録します。' },
    ],
    zh: [
      {
        lead: '校勘记以 α 的出处标注',
        text: '在对照的“校勘记”视图中，以及复制、下载或打包的校勘记中，每一条都改以 α 的节、段或行（1:3、l. 12）标注，而不再用词序号；同一出处中出现不止一次的词条，按校勘本的做法加上标数字标明是第几次出现（verbum² 即该节的第二个 verbum）。每处平行段落的标题也用其出处。指针停在出处上可见词序号；没有换行的 α 仍用词序号。',
      },
      { text: '异文表（CSV 及 Excel 的 Variants 工作表）给出每个读法在 α 和 β 中的节、段或行（alpha_ref、beta_ref，位于原有各列之后）；JSON 文件中的平行段落也记录其出处。' },
    ],
    ko: [
      {
        lead: '교감 주석을 α의 위치로 표시',
        text: '대조표의 "교감 주석" 보기와 복사·다운로드·연구 패키지의 교감 주석에서, 각 항목을 α의 단어 번호 대신 장절·단락·행(1:3, l. 12)으로 나타냅니다. 같은 위치에 같은 표제어가 두 번 이상 나오면 교정본처럼 몇 번째인지를 위첨자 숫자로 덧붙입니다(verbum²는 그 절의 두 번째 verbum). 각 병행 구절의 머리글도 그 위치로 나타냅니다. 위치에 포인터를 올리면 단어 번호가 표시되며, 줄바꿈이 없는 α는 전처럼 단어 번호로 나타냅니다.',
      },
      { text: '이독 목록(CSV와 Excel의 Variants 시트)에 각 읽기의 α와 β 장절·단락·행을 더했습니다(alpha_ref, beta_ref, 기존 열 뒤). JSON 파일의 병행 구절에도 전거를 기록합니다.' },
    ],
    de: [
      {
        lead: 'Der Apparat zitiert die Stellen von α',
        text: 'in der Ansicht „Apparat“ der Synopse und im kopierten, heruntergeladenen oder im Paket enthaltenen Apparat steht jeder Eintrag unter Vers, Abschnitt oder Zeile von α (1:3, l. 12) statt unter seiner Wortnummer, und ein Lemma, das an dieser Stelle mehr als einmal vorkommt, trägt wie in einer Edition die Nummer seines Vorkommens hochgestellt (verbum², das zweite verbum des Verses). Jede Passage ist mit ihren Stellen überschrieben. Zeigt man auf eine Stelle, erscheint die Wortnummer; ein Textzeuge α ohne Zeilenumbrüche behält die Wortnummern.',
      },
      { text: 'Die Variantenliste (CSV und das Excel-Blatt Variants) nennt für jede Lesart Vers, Abschnitt oder Zeile in α und in β (alpha_ref, beta_ref, nach den bisherigen Spalten), die Passagen der JSON-Datei ihre Stellenangaben.' },
    ],
    la: [
      {
        lead: 'Apparatus locos α citat',
        text: 'in conspectu « Apparatus » synopsis et in apparatu exscripto, deprompto vel in fasciculo posito unumquodque lemma sub versu, sectione vel linea α (1:3, l. 12) stat, non sub numero verbi; lemma quod eodem loco saepius occurrit, ut in editione, numerum superscriptum habet (verbum², alterum verbum versus). Unusquisque locus parallelus locis suis inscribitur. Si ad locum indicas, numerus verbi apparet; testis α sine lineis numeros verborum servat.',
      },
      { text: 'Index variarum lectionum (CSV et folium Excel Variants) cuiusque lectionis versum, sectionem vel lineam in α et in β praebet (alpha_ref, beta_ref, post columnas priores), et loci paralleli fasciculi JSON notas suas.' },
    ],
    it: [
      {
        lead: 'L’apparato cita i luoghi di α',
        text: 'nella vista «Apparato» della sinossi e nell’apparato copiato, scaricato o incluso nel pacchetto, ogni voce sta sotto il versetto, la sezione o la riga di α (1:3, l. 12) invece che sotto il numero della parola, e un lemma che ricorre più volte in quel luogo porta in apice il numero della sua occorrenza, come in un’edizione (verbum², il secondo verbum del versetto). Ogni passo è intitolato con i suoi luoghi. Puntando su un luogo si vede il numero della parola; un testimone α senza a capo conserva i numeri di parola.',
      },
      { text: 'L’elenco delle varianti (CSV e il foglio Excel Variants) dà per ogni lezione il versetto, la sezione o la riga in α e in β (alpha_ref, beta_ref, dopo le colonne precedenti), e i passi del file JSON i loro riferimenti.' },
    ],
  },
};
