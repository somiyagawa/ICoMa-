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
  version: '3.14.11',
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
        lead: 'The command palette for screen readers and the keyboard',
        text: 'a screen reader now reads out the highlighted command as ↑ and ↓ move through the list (Page Up and Page Down: eight at a time), names the group it stands in, and says how many commands match what is typed. Tab no longer leaves the search field for the 44 commands, after which the arrow keys had stopped working: the focus stays in the field, also when a command is clicked.',
      },
      {
        lead: 'The floating buttons on phones',
        text: 'the two round buttons at the bottom left (☰ back to the result toolbar, ↑ back to the top) step aside while the page is scrolled down and come back when it is scrolled up or reaches its end, so that they no longer cover the tabs, the keys of the figures or the match cards being read. Reached with the keyboard, they show themselves. Wide screens are unchanged.',
      },
    ],
    ja: [
      {
        lead: 'コマンドパレットをスクリーンリーダーとキーボードで使いやすく',
        text: '↑・↓（Page Up・Page Down では 8 件ずつ）で一覧を移ると、スクリーンリーダーが選ばれたコマンドとそれが属する群の名前を読み上げ、入力に該当するコマンドの数も伝えます。これまでは Tab で入力欄から 44 個のコマンドへ移ってしまい、その後は矢印キーが効かなくなっていましたが、フォーカスは入力欄にとどまり、コマンドをクリックしても入力欄から離れません。',
      },
      {
        lead: 'スマートフォンの浮動ボタン',
        text: '左下の二つの丸いボタン（☰ 結果のツールバーへ、↑ ページの先頭へ）は、下へスクロールしている間は退き、上へスクロールしたときとページの終わりで戻ります。読んでいるタブ、図の凡例、一致のカードを覆わなくなりました。キーボードで移ると表示されます。広い画面では変わりません。',
      },
    ],
    zh: [
      {
        lead: '命令面板便于屏幕阅读器和键盘使用',
        text: '用 ↑ 和 ↓（Page Up 和 Page Down 每次八项）在列表中移动时，屏幕阅读器会读出高亮的命令及其所属的组，并报出与输入相符的命令数。以前按 Tab 会离开输入框进入 44 个命令，之后方向键便失效；现在焦点留在输入框中，点击命令时也是如此。',
      },
      {
        lead: '手机上的浮动按钮',
        text: '左下角的两个圆形按钮（☰ 返回结果工具栏，↑ 返回顶部）在向下滚动时让开，向上滚动或到达页面末尾时重新出现，不再遮住正在阅读的标签页、图例或匹配卡片。用键盘移到它们时会显示。宽屏幕不变。',
      },
    ],
    ko: [
      {
        lead: '명령 팔레트를 화면 낭독기와 키보드로 쓰기 쉽게',
        text: '↑·↓(Page Up·Page Down은 여덟 개씩)로 목록을 움직이면 화면 낭독기가 강조된 명령과 그 명령이 속한 그룹의 이름을 읽고, 입력에 맞는 명령의 수를 알려 줍니다. 전에는 Tab을 누르면 입력란을 떠나 44개의 명령으로 옮겨 가 그 뒤로는 화살표 키가 듣지 않았지만, 이제 초점은 입력란에 머물고 명령을 클릭해도 입력란을 떠나지 않습니다.',
      },
      {
        lead: '휴대전화의 떠 있는 버튼',
        text: '왼쪽 아래의 두 둥근 버튼(☰ 결과 도구 모음으로, ↑ 맨 위로)이 아래로 스크롤하는 동안 비켜 있다가 위로 스크롤하거나 페이지 끝에 이르면 다시 나타나, 읽고 있는 탭이나 그림의 범례, 일치 카드를 가리지 않습니다. 키보드로 옮겨 가면 나타납니다. 넓은 화면은 그대로입니다.',
      },
    ],
    de: [
      {
        lead: 'Die Befehlspalette für Bildschirmleser und Tastatur',
        text: 'ein Bildschirmleser liest nun den hervorgehobenen Befehl vor, während ↑ und ↓ (Bild ↑ und Bild ↓: acht auf einmal) durch die Liste gehen, nennt seine Gruppe und sagt, wie viele Befehle zur Eingabe passen. Tab verlässt das Suchfeld nicht mehr zu den 44 Befehlen, nach denen die Pfeiltasten nicht mehr wirkten: der Fokus bleibt im Feld, auch beim Klick auf einen Befehl.',
      },
      {
        lead: 'Die schwebenden Knöpfe auf Telefonen',
        text: 'die beiden runden Knöpfe unten links (☰ zurück zur Ergebnisleiste, ↑ nach oben) weichen aus, solange die Seite nach unten gerollt wird, und kehren zurück, wenn sie nach oben gerollt wird oder ihr Ende erreicht; so verdecken sie nicht mehr die Reiter, die Legenden der Abbildungen oder die Trefferkarten, die man gerade liest. Mit der Tastatur erreicht, zeigen sie sich. Breite Bildschirme bleiben unverändert.',
      },
    ],
    la: [
      {
        lead: 'Tabula mandatorum programmatis voce legentibus et claviaturae apta',
        text: 'programma voce legens (screen reader) nunc mandatum illustratum recitat, dum ↑ et ↓ (Page Up et Page Down: octona) per indicem movent, gregem eius nominat et dicit quot mandata scriptis congruant. Tab campum quaerendi iam non relinquit ad 44 mandata, post quae sagittae non iam agebant: focus in campo manet, etiam mandato presso.',
      },
      {
        lead: 'Globuli volantes in telephonis',
        text: 'duo globuli rotundi infra a sinistra (☰ ad instrumenta eventuum, ↑ ad summum) cedunt, dum pagina deorsum volvitur, et redeunt, cum sursum volvitur vel ad finem pervenit, ne iam tabulas, claves figurarum vel schedas congruentiarum quae leguntur obtegant. Claviatura aditi se ostendunt. Lata scrinia non mutantur.',
      },
    ],
    it: [
      {
        lead: 'La tavolozza dei comandi per screen reader e tastiera',
        text: 'uno screen reader legge ora il comando evidenziato mentre ↑ e ↓ (Pag ↑ e Pag ↓: otto alla volta) percorrono l’elenco, ne nomina il gruppo e dice quanti comandi corrispondono a ciò che si è scritto. Tab non lascia più il campo di ricerca per i 44 comandi, dopo di che i tasti freccia non funzionavano più: il focus resta nel campo, anche quando si fa clic su un comando.',
      },
      {
        lead: 'I pulsanti mobili sui telefoni',
        text: 'i due pulsanti rotondi in basso a sinistra (☰ torna alla barra dei risultati, ↑ torna all’inizio) si scostano mentre si scorre la pagina verso il basso e ritornano quando si scorre verso l’alto o se ne raggiunge la fine, così non coprono più i selettori delle viste, le legende delle figure o le schede delle corrispondenze che si stanno leggendo. Raggiunti con la tastiera, si mostrano. Gli schermi larghi restano invariati.',
      },
    ],
  },
};
