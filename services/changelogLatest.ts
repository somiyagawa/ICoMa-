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
  version: '3.14.6',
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
        lead: 'Help on the synopsis, the Findings and the match table',
        text: 'a “?” beside the titles of Synopsis & Critical Apparatus, Findings and Match Table & Export opens a topic in your language: what each panel shows, how its figures are computed (agreement, bits, the kinds of difference and their possible mechanical causes; order preserved and Kendall’s τ, drift, unique material; the columns of the table), and how to sort, select, copy and export. These panels had no help until now.',
      },
      {
        lead: 'This changelog speaks your language',
        text: 'the newest version is described in the interface language (decided by the author on 2026-12-25); earlier versions remain in English. In Japanese, Korean and Latin the changelog now has the same name in its title and on its close button.',
      },
      { text: 'The sort menu of the gallery names the witnesses α and β (“order in α”), as everywhere else; it still said A and B.' },
    ],
    ja: [
      {
        lead: 'シノプシス・所見・マッチ表のヘルプ',
        text: '「シノプシスと校勘注」「所見」「マッチ表とエクスポート」の題名の横の「?」で、画面の言語のヘルプが開きます。各パネルに何が示され、数値がどう計算されるか（一致率、ビット、違いの種類と機械的原因の可能性、順序の保存率とケンドールの τ、ドリフト、固有部分、表の各列）、並べ替え・選択・コピー・書き出しの方法を説明します。これらのパネルには、これまでヘルプがありませんでした。',
      },
      {
        lead: '更新履歴を画面の言語で',
        text: '最新の版の説明を画面の言語で示します（2026-12-25 の作者の判断）。それより前の版の説明は英語のままです。日本語・韓国語・ラテン語では、更新履歴の題名と閉じるボタンの呼び名をそろえました。',
      },
      { text: 'ギャラリーの並べ替えメニューも、ほかの箇所と同じく証拠文本を α・β と呼ぶようにしました（「α の順」）。これまでは A・B のままでした。' },
    ],
    zh: [
      {
        lead: '对照、发现与匹配表的帮助',
        text: '“对照与校勘记”“发现”“匹配表与导出”标题旁的“?”可打开以界面语言写成的帮助：说明各面板显示什么、数值如何计算（一致率、比特、差别的类型及可能的机械成因、顺序保持与肯德尔 τ、漂移、独有内容、表格各列），以及如何排序、选择、复制和导出。这些面板此前没有帮助。',
      },
      {
        lead: '更新日志使用界面语言',
        text: '最新版本的说明以界面语言显示（作者于 2026-12-25 决定）；更早的版本仍为英文。在日语、韩语和拉丁语界面中，更新日志的标题与关闭按钮的名称已统一。',
      },
      { text: '匹配库的排序菜单与其他各处一样，以 α 和 β 称呼两个证据文本（“α 中顺序”）；此前仍写作 A 和 B。' },
    ],
    ko: [
      {
        lead: '대조표·발견 사항·일치 표의 도움말',
        text: '"대조표와 교감 주석", "발견 사항", "일치 표와 내보내기"의 제목 옆 "?"를 누르면 화면 언어로 된 도움말이 열립니다. 각 패널이 무엇을 보여 주는지, 수치가 어떻게 계산되는지(일치율, 비트, 차이의 종류와 가능한 기계적 원인, 순서 보존과 켄달의 τ, 이동, 고유 부분, 표의 각 열), 정렬·선택·복사·내보내기 방법을 설명합니다. 이 패널들에는 지금까지 도움말이 없었습니다.',
      },
      {
        lead: '변경 내역을 화면 언어로',
        text: '최신 버전의 설명을 화면 언어로 보여 줍니다(2026-12-25 저자의 결정). 그 이전 버전의 설명은 영어로 남습니다. 일본어·한국어·라틴어에서는 변경 내역의 제목과 닫기 버튼의 이름을 맞추었습니다.',
      },
      { text: '갤러리의 정렬 메뉴도 다른 곳과 같이 증거 텍스트를 α와 β로 부릅니다("α의 순서"). 지금까지는 A와 B였습니다.' },
    ],
    de: [
      {
        lead: 'Hilfe zur Synopse, zu den Befunden und zur Treffertabelle',
        text: 'Ein „?“ neben den Titeln „Synopse & kritischer Apparat“, „Befunde“ und „Treffertabelle & Export“ öffnet ein Thema in Ihrer Sprache: was jedes Feld zeigt, wie seine Werte berechnet werden (Übereinstimmung, Bit, die Arten von Unterschieden und ihre möglichen mechanischen Ursachen; erhaltene Reihenfolge und Kendalls τ, Drift, Sondergut; die Spalten der Tabelle) und wie man sortiert, auswählt, kopiert und exportiert. Diese Felder hatten bisher keine Hilfe.',
      },
      {
        lead: 'Dieses Änderungsprotokoll spricht Ihre Sprache',
        text: 'Die neueste Version wird in der Sprache der Oberfläche beschrieben (vom Autor am 2026-12-25 entschieden); frühere Versionen bleiben englisch. Auf Japanisch, Koreanisch und Lateinisch trägt das Protokoll jetzt in seinem Titel und auf seiner Schließen-Schaltfläche denselben Namen.',
      },
      { text: 'Das Sortiermenü der Galerie nennt die Textzeugen α und β („Reihenfolge in α“), wie überall sonst; es sagte noch A und B.' },
    ],
    la: [
      {
        lead: 'Auxilium de synopsi, inventis et tabula concordantiarum',
        text: '« ? » iuxta titulos « Synopsis et apparatus criticus », « Inventa » et « Tabula concordantiarum et exportatio » argumentum lingua tua scriptum aperit: quid quaeque tabula ostendat, quomodo numeri eius computentur (consensus, bits, genera differentiarum et causae mechanicae probabiles; ordo servatus et τ Kendalli, migratio, propria; columnae tabulae), quomodo ordines, eligas, exscribas, exportes. Hae tabulae adhuc auxilio carebant.',
      },
      {
        lead: 'Hoc commentarium lingua tua loquitur',
        text: 'Versio novissima lingua interfaciei describitur (ab auctore die 2026-12-25 decretum); versiones priores Anglice manent. Lingua Iaponica, Coreana et Latina commentarium nunc in titulo et in globulo claudendi idem nomen habet.',
      },
      { text: 'Index ordinandi peristasii testes α et β nominat (« series in α »), ut ubique; adhuc A et B dicebat.' },
    ],
    it: [
      {
        lead: 'Aiuto per la sinossi, i risultati e la tabella delle corrispondenze',
        text: 'Un «?» accanto ai titoli «Sinossi e apparato critico», «Risultati» e «Tabella delle corrispondenze ed esportazione» apre un argomento nella tua lingua: che cosa mostra ogni pannello, come si calcolano i suoi valori (accordo, bit, i tipi di differenza e le loro possibili cause meccaniche; ordine conservato e τ di Kendall, spostamento, materiale proprio; le colonne della tabella), come ordinare, selezionare, copiare ed esportare. Finora questi pannelli non avevano aiuto.',
      },
      {
        lead: 'Questo registro parla la tua lingua',
        text: 'La versione più recente è descritta nella lingua dell’interfaccia (deciso dall’autore il 2026-12-25); le versioni precedenti restano in inglese. In giapponese, coreano e latino il registro ha ora lo stesso nome nel titolo e sul pulsante di chiusura.',
      },
      { text: 'Il menu di ordinamento della galleria chiama i testimoni α e β («sequenza in α»), come ovunque; diceva ancora A e B.' },
    ],
  },
};
