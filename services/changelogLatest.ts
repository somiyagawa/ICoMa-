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
  version: '3.14.7',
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
        lead: 'The match table on phones',
        text: 'below 640 px each match is a card that gives what the seven columns of the table give — the verdict and #, the similarity (with the E-value under SIA), the length, the places in α and β, and both wordings — so nothing is cut off at the right any more (on a 390 px phone only #, the similarity and the place in α could be read). Sort by above the cards chooses the order and the button beside it reverses it; fifty cards are shown at a time. A tap selects the match in every view; ↓ and ↑ go from card to card. Wide screens keep the table (decided by the author on 2026-12-27).',
      },
      { text: 'The help on the match table explains the cards in the seven languages.' },
    ],
    ja: [
      {
        lead: 'スマートフォンでのマッチ表',
        text: '幅 640 px 未満では、各一致を 1 枚のカードで示し、表の 7 列と同じ項目（判定と #、類似度（SIA では E 値も）、長さ、α と β での位置、両方の文言）を載せます。右側が切れて読めなくなることはもうありません（幅 390 px では #、類似度、α での位置しか読めませんでした）。カードの上の「並べ替え」で順を選び、横のボタンで逆にします。カードは 50 件ずつ表示します。タップでその一致がすべての表示で選ばれ、↓ と ↑ でカードからカードへ移ります。広い画面では表のままです（2026-12-27 の作者の判断）。',
      },
      { text: 'マッチ表のヘルプで、カードの見方を 7 言語で説明しました。' },
    ],
    zh: [
      {
        lead: '手机上的匹配表',
        text: '宽度不足 640 px 时，每个匹配显示为一张卡片，列出表格七列的全部项目——评判与 #、相似度（使用 SIA 时还有 E 值）、长度、在 α 和 β 中的位置以及两段文字——右侧不再被截断（在 390 px 宽的手机上原先只能读到 #、相似度和在 α 中的位置）。卡片上方的“排序方式”选择顺序，旁边的按钮将其反转；卡片每次显示 50 张。点击卡片即在所有视图中选中该匹配；↓ 和 ↑ 在卡片之间移动。宽屏仍为表格（作者于 2026-12-27 决定）。',
      },
      { text: '匹配表的帮助以七种语言说明了卡片。' },
    ],
    ko: [
      {
        lead: '스마트폰에서의 일치 표',
        text: '폭 640 px 미만에서는 각 일치를 한 장의 카드로 보여 주며, 표의 일곱 열과 같은 항목(판정과 #, 유사도(SIA에서는 E값도), 길이, α와 β에서의 위치, 두 문구)을 담습니다. 오른쪽이 잘려 읽을 수 없는 일은 더 이상 없습니다(폭 390 px에서는 #, 유사도, α에서의 위치만 읽을 수 있었습니다). 카드 위의 "정렬 기준"으로 순서를 고르고 옆의 버튼으로 뒤집습니다. 카드는 50개씩 보입니다. 누르면 그 일치가 모든 보기에서 선택되고, ↓와 ↑로 카드 사이를 옮겨 다닙니다. 넓은 화면은 표 그대로입니다(2026-12-27 저자의 결정).',
      },
      { text: '일치 표의 도움말에서 카드 보는 법을 7개 언어로 설명합니다.' },
    ],
    de: [
      {
        lead: 'Die Treffertabelle auf dem Telefon',
        text: 'Unter 640 px ist jeder Treffer eine Karte mit allem, was die sieben Spalten der Tabelle geben — Urteil und #, Ähnlichkeit (unter SIA mit dem E-Wert), Länge, die Stellen in α und β und beide Wortlaute —, so dass rechts nichts mehr abgeschnitten wird (auf einem 390 px breiten Telefon waren nur #, die Ähnlichkeit und die Stelle in α zu lesen). „Sortieren nach“ über den Karten wählt die Ordnung, die Schaltfläche daneben kehrt sie um; es werden je fünfzig Karten gezeigt. Ein Tippen wählt den Treffer in jeder Ansicht; ↓ und ↑ gehen von Karte zu Karte. Breite Bildschirme behalten die Tabelle (vom Autor am 2026-12-27 entschieden).',
      },
      { text: 'Die Hilfe zur Treffertabelle erklärt die Karten in den sieben Sprachen.' },
    ],
    la: [
      {
        lead: 'Tabula concordantiarum in telephono',
        text: 'Infra 640 px quaeque concordantia scheda est quae omnia praebet quae septem columnae tabulae praebent — iudicium et #, similitudinem (sub SIA cum valore E), longitudinem, loca in α et in β, utraque verba —, ita ut nihil iam a dextra abscindatur (in telephono 390 px lato tantum #, similitudo et locus in α legi poterant). « Ordina secundum » supra schedas ordinem eligit, globulus iuxta positus eum invertit; quinquaginta schedae simul ostenduntur. Scheda tacta concordantiam in omni conspectu eligit; ↓ et ↑ a scheda ad schedam movent. Lata quadra tabulam servant (ab auctore die 2026-12-27 decretum).',
      },
      { text: 'Auxilium de tabula concordantiarum schedas septem linguis explicat.' },
    ],
    it: [
      {
        lead: 'La tabella delle corrispondenze sul telefono',
        text: 'Sotto i 640 px ogni corrispondenza è una scheda con tutto ciò che danno le sette colonne della tabella — giudizio e #, somiglianza (con SIA anche il valore E), lunghezza, i luoghi in α e in β ed entrambi i testi —, così che a destra nulla viene più tagliato (su un telefono largo 390 px si leggevano solo #, la somiglianza e il luogo in α). «Ordina per» sopra le schede sceglie l’ordine e il pulsante accanto lo inverte; le schede si mostrano cinquanta alla volta. Un tocco seleziona la corrispondenza in ogni vista; ↓ e ↑ passano da una scheda all’altra. Gli schermi larghi conservano la tabella (deciso dall’autore il 2026-12-27).',
      },
      { text: 'L’aiuto sulla tabella delle corrispondenze spiega le schede nelle sette lingue.' },
    ],
  },
};
