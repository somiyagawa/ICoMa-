/**
 * OnboardingGuide — Interactive spotlight tour for first-time users.
 * Highlights each UI section one at a time with a tooltip popover.
 * Steps: (0) Welcome, (1) witness α, (2) witness β, (3) Config & Run.
 * Uses localStorage to suppress on repeat visits.
 */
import React, { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { Language } from '../services/i18n';

/* ─── Types ───────────────────────────────────────────────────────── */
interface OnboardingGuideProps {
  lang: Language;
  onDismiss: () => void;
}

interface TourStep {
  selector: string;
  titleKey: string;
  descKey: string;
  exampleKey: string;
  tipKey?: string;
  color: string;
  icon: 'source' | 'target' | 'gear' | 'samples';
}

/* ─── Step config ─────────────────────────────────────────────────── */
const STEPS: TourStep[] = [
  {
    selector: 'step-source',
    titleKey: 'step1_title',
    descKey: 'step1_desc',
    exampleKey: 'step1_example',
    color: '#2563eb',
    icon: 'source',
  },
  {
    selector: 'step-target',
    titleKey: 'step2_title',
    descKey: 'step2_desc',
    exampleKey: 'step2_example',
    color: '#d97706',
    icon: 'target',
  },
  {
    selector: 'step-config',
    titleKey: 'step3_title',
    descKey: 'step3_desc',
    exampleKey: 'step3_example',
    tipKey: 'step3_tip',
    color: '#059669',
    icon: 'gear',
  },
  {
    selector: 'step-quickload',
    titleKey: 'step4_title',
    descKey: 'step4_desc',
    exampleKey: 'step4_example',
    color: '#7c3aed',
    icon: 'samples',
  },
];

/* ─── i18n ────────────────────────────────────────────────────────── */
const OB: Record<string, Record<Language, string>> = {
  welcome_title: {
    en: 'Welcome to ICoMa', ja: 'ICoMa へようこそ', zh: '欢迎使用 ICoMa',
    ko: 'ICoMa에 오신 것을 환영합니다', de: 'Willkommen bei ICoMa',
    la: 'Salve ad ICoMa', it: 'Benvenuto in ICoMa',
  },
  welcome_sub: {
    en: 'Learn how to detect textual reuse across witnesses — or try a ready-made sample right away!',
    ja: 'テキスト再利用の検出方法を学びましょう — すぐに試せるサンプルも用意しています！',
    zh: '了解如何检测文本复用 — 或立即试用现成的示例！', ko: '텍스트 재사용 감지 방법을 배우세요 — 바로 사용할 수 있는 샘플도 있습니다!',
    de: 'Lernen Sie, Textwiederverwendung zu erkennen — oder probieren Sie sofort ein fertiges Beispiel!',
    la: 'Disce quomodo textuum reusum reperiatur — aut exemplum paratum statim proba!',
    it: 'Scopri come rilevare il riuso testuale — o prova subito un campione pronto!',
  },
  start_tour: {
    en: 'Start Tour', ja: 'ツアーを開始', zh: '开始导览',
    ko: '투어 시작', de: 'Tour starten', la: 'Iter incipe', it: 'Inizia il tour',
  },
  video_tour: {
    en: '▶ Or watch the video tour (5 min, English)', ja: '▶ または動画ツアーを見る（5 分・英語音声・日本語字幕）', zh: '▶ 或观看视频导览（5 分钟，英语配音，中文字幕）',
    ko: '▶ 또는 동영상 둘러보기 보기(5분, 영어 음성, 한국어 자막)', de: '▶ Oder die Videotour ansehen (5 Min., Englisch, deutsche Untertitel)',
    la: '▶ Aut iter per video specta (5 min., Anglice, subtitulis Latinis)', it: '▶ Oppure guarda il video tour (5 min, in inglese, sottotitoli in italiano)',
  },
  skip: {
    en: 'Skip', ja: 'スキップ', zh: '跳过',
    ko: '건너뛰기', de: 'Überspringen', la: 'Praeterire', it: 'Salta',
  },
  next: {
    en: 'Next', ja: '次へ', zh: '下一步',
    ko: '다음', de: 'Weiter', la: 'Porro', it: 'Avanti',
  },
  finish: {
    en: 'Got it!', ja: 'わかりました！', zh: '了解了！',
    ko: '알겠습니다！', de: 'Verstanden!', la: 'Intellego!', it: 'Capito!',
  },
  dontshow: {
    en: "Don't show again", ja: '次回から表示しない', zh: '不再显示',
    ko: '다시 표시하지 않기', de: 'Nicht mehr anzeigen',
    la: 'Noli iterum ostendere', it: 'Non mostrare più',
  },
  step_of: {
    en: 'of', ja: '/', zh: '/', ko: '/', de: 'von', la: 'ex', it: 'di',
  },
  step1_title: {
    en: 'Enter witness α',
    ja: '証拠文本 α を入力',
    zh: '输入证据文本 α', ko: '증거 텍스트 α 입력',
    de: 'Textzeugen α eingeben', la: 'Testem α insere',
    it: 'Inserisci il testimone α',
  },
  step1_desc: {
    en: 'Paste or type the original text that may have been quoted, reused, or alluded to. You can rename the witness by clicking the name field above the text area.',
    ja: '引用・再利用・暗示の元になっていそうな原典テキストを貼り付けて下さい。テキストエリア上部の名前フィールドをクリックしてタイトルも付けられます。',
    zh: '粘贴或输入可能被引用、复用的原始文本。点击上方名称字段来设置标题。',
    ko: '인용, 재사용 또는 암시의 원본 텍스트를 붙여넣으세요. 위의 이름 필드를 클릭하여 제목을 지정할 수 있습니다.',
    de: 'Fügen Sie den Originaltext ein. Klicken Sie auf das Namensfeld, um einen Titel zu vergeben.',
    la: 'Textum originalem insere. Nomen clicca ut titulum addas.',
    it: 'Incolla il testo originale. Clicca sul campo nome per assegnare un titolo.',
  },
  step1_example: {
    en: 'e.g. A psalm, an inscription, a Wikipedia article…',
    ja: '例：詩篇、碑文、Wikipedia記事など',
    zh: '例如：诗篇、铭文、维基百科文章…', ko: '예: 시편, 비문, 위키백과 기사…',
    de: 'z.B. ein Psalm, eine Inschrift, ein Wikipedia-Artikel…',
    la: 'e.g. psalmus, inscriptio, articulus…', it: 'es. Un salmo, un\'iscrizione…',
  },
  step2_title: {
    en: 'Enter witness β',
    ja: '証拠文本 β を入力',
    zh: '输入证据文本 β', ko: '증거 텍스트 β 입력',
    de: 'Textzeugen β eingeben', la: 'Testem β insere',
    it: 'Inserisci il testimone β',
  },
  step2_desc: {
    en: 'Paste or type the text that may contain quotations from, or parallels to, the source.',
    ja: '引用元を引用・参照していそうなテキストを貼り付けて下さい。',
    zh: '粘贴或输入可能包含引用或平行文本。',
    ko: '원본에서 인용했거나 유사한 내용을 포함할 수 있는 텍스트를 붙여넣으세요.',
    de: 'Fügen Sie den Text ein, der Zitate enthalten könnte.',
    la: 'Textum insere qui citationes continere potest.',
    it: 'Incolla il testo che potrebbe contenere citazioni.',
  },
  step2_example: {
    en: 'e.g. A sermon, an essay, a commentary…',
    ja: '例：説教、エッセイ、注解など',
    zh: '例如：讲道、论文、注释…', ko: '예: 설교, 에세이, 주석…',
    de: 'z.B. eine Predigt, ein Aufsatz, ein Kommentar…',
    la: 'e.g. homilia, dissertatio, commentarius…', it: 'es. Un sermone, un saggio…',
  },
  step3_title: {
    en: 'Configure & Run',
    ja: '設定して実行',
    zh: '配置并运行', ko: '설정 후 실행', de: 'Konfigurieren & Starten',
    la: 'Configura et exsequere', it: 'Configura ed esegui',
  },
  step3_desc: {
    en: 'Say what you are comparing — quotations, versions of one text, near-identical copies or very long texts — and ICoMa chooses the method. Then press the gold "Run Collation Engine" button (or ⌘/Ctrl + Enter).',
    ja: '何を比べるか（引用・典拠、同一テクストの諸版、ほぼ同一の写し、長大なテクスト）を選ぶと、ICoMa が手法を設定します。金色の「照合エンジン実行」ボタン（または ⌘/Ctrl + Enter）で実行します。',
    zh: '选择您要比较的内容（引文、同一文本的版本、近乎相同的抄本或超长文本），ICoMa 会自动设定方法。然后点击金色"运行校勘引擎"按钮（或 ⌘/Ctrl + Enter）。',
    ko: '무엇을 비교하는지(인용, 한 텍스트의 판본, 거의 같은 사본, 매우 긴 텍스트) 고르면 ICoMa가 방법을 설정합니다. 그런 다음 금색 버튼(또는 ⌘/Ctrl + Enter)을 누르세요.',
    de: 'Wählen Sie, was Sie vergleichen — Zitate, Fassungen eines Textes, fast identische Abschriften oder sehr lange Texte —, und ICoMa stellt die Methode ein. Dann den goldenen Knopf drücken (oder ⌘/Strg + Enter).',
    la: 'Elige quid compares — citationes, recensiones, exemplaria fere eadem vel textus longissimos —, et ICoMa methodum statuit. Deinde aureum torcular preme (vel ⌘/Ctrl + Enter).',
    it: 'Scegli che cosa confronti — citazioni, versioni di un testo, copie quasi identiche o testi molto lunghi — e ICoMa imposta il metodo. Poi premi il pulsante dorato (o ⌘/Ctrl + Invio).',
  },
  step3_example: {
    en: 'Try an example from the Examples menu above to see how it works!',
    ja: '上部の「例」メニューからサンプルを読み込んで動作を確認して下さい！',
    zh: '试试上方“示例”菜单中的样例看看效果！',
    ko: '위의 "예시" 메뉴에서 예시를 불러와 보세요!',
    de: 'Probieren Sie ein Beispiel aus dem Beispiel-Menü oben aus!',
    la: 'Exemplum e tabula „Exemplum“ supra proba!',
    it: 'Prova un esempio dal menu Esempio qui sopra!',
  },
  step3_tip: {
    en: 'Tip: individual settings are under “Advanced settings”; ⌘K (Ctrl+K) opens a list of every command.',
    ja: 'ヒント：個別の設定は「詳細設定」に、すべての操作は ⌘K（Ctrl+K）のコマンドパレットにあります。',
    zh: '提示：具体参数在“高级设置”中；⌘K（Ctrl+K）可打开全部命令列表。',
    ko: '팁: 세부 설정은 "고급 설정"에, 모든 명령은 ⌘K(Ctrl+K)에 있습니다.',
    de: 'Tipp: Einzelne Einstellungen unter „Erweiterte Einstellungen“; ⌘K (Strg+K) öffnet alle Befehle.',
    la: 'Consilium: optiones singulae sub „Optiones subtiliores“; ⌘K (Ctrl+K) omnia mandata aperit.',
    it: 'Suggerimento: le singole impostazioni sono in «Impostazioni avanzate»; ⌘K (Ctrl+K) apre tutti i comandi.',
  },
  step4_title: {
    en: 'Try the examples',
    ja: 'サンプルを試す',
    zh: '试试示例',
    ko: '예시 사용해 보기',
    de: 'Beispiele ausprobieren',
    la: 'Exempla proba',
    it: 'Prova gli esempi',
  },
  step4_desc: {
    en: 'We have prepared sample pairs in various classical languages — Coptic, Greek, Latin, Syriac, Sanskrit, Chinese, Old Japanese and more. Pick one from the Examples menu to load both texts and see ICoMa in action!',
    ja: 'コプト語・ギリシア語・ラテン語・シリア語・サンスクリット・漢文・上代日本語など、様々な古典語のサンプルの組を用意しました。「例」メニューから選ぶと両方のテクストが読み込まれ、すぐに ICoMa を試せます！',
    zh: '我们准备了科普特语、希腊语、拉丁语、叙利亚语、梵语、汉语、上古日语等多种古典语言的样例。从“示例”菜单中选择即可载入两篇文本，立即体验 ICoMa！',
    ko: '콥트어, 그리스어, 라틴어, 시리아어, 산스크리트어, 한문, 상대 일본어 등 다양한 고전어 샘플 쌍을 준비했습니다. "예시" 메뉴에서 고르면 두 텍스트가 로드됩니다!',
    de: 'Wir haben Beispielpaare in verschiedenen klassischen Sprachen vorbereitet — Koptisch, Griechisch, Latein, Syrisch, Sanskrit, Chinesisch, Altjapanisch u.a. Wählen Sie eines im Beispiel-Menü, um beide Texte zu laden!',
    la: 'Paria exemplorum in variis linguis classicis paravimus — Coptica, Graeca, Latina, Syriaca, Sanscrita, Sinica, Iaponica antiqua et cetera. E tabula „Exemplum“ elige ut ambo textus onerentur!',
    it: 'Abbiamo preparato coppie di esempio in varie lingue classiche — copto, greco, latino, siriaco, sanscrito, cinese, giapponese antico e altro. Scegline una dal menu Esempio per caricare entrambi i testi!',
  },
  step4_example: {
    en: 'Perfect for a first try — no need to prepare your own texts yet!',
    ja: '最初のお試しに最適 — まだ自分のテキストを用意しなくても大丈夫です！',
    zh: '非常适合初次尝试 — 无需准备自己的文本！', ko: '처음 시도하기에 완벽합니다 — 아직 자신의 텍스트를 준비할 필요가 없습니다!',
    de: 'Perfekt für den ersten Versuch — Sie müssen noch keine eigenen Texte vorbereiten!',
    la: 'Perfectum ad primum experimentum — nondum opus est textus tuos parare!',
    it: 'Perfetto per una prima prova — non c\'è bisogno di preparare i propri testi!',
  },
};

function tx(key: string, lang: Language): string {
  return OB[key]?.[lang] ?? OB[key]?.en ?? key;
}

/* ─── Step icon ───────────────────────────────────────────────────── */
function StepIcon({ type, color, size = 28 }: { type: string; color: string; size?: number }) {
  const cls = `shrink-0 rounded-full flex items-center justify-center text-white font-bold shadow`;
  const s = { width: size, height: size, background: color, fontSize: size * 0.45 };
  if (type === 'source') return <span className={cls} style={s} aria-hidden="true">α</span>;
  if (type === 'target') return <span className={cls} style={s} aria-hidden="true">β</span>;
  if (type === 'samples') return (
    <span className={cls} style={s}>
      <svg width={size * 0.5} height={size * 0.5} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    </span>
  );
  return (
    <span className={cls} style={s}>
      <svg width={size * 0.5} height={size * 0.5} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    </span>
  );
}

/* ─── Popover position calculator ─────────────────────────────────── */
function calcPopoverPos(
  targetRect: DOMRect,
  popW: number,
  popH: number,
): { top: number; left: number; arrow: 'top' | 'bottom' | 'left' | 'right' } {
  const GAP = 14;
  const MARGIN = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Prefer placing BELOW the target
  const belowTop = targetRect.bottom + GAP;
  if (belowTop + popH < vh - MARGIN) {
    const left = Math.max(MARGIN, Math.min(
      targetRect.left + targetRect.width / 2 - popW / 2,
      vw - popW - MARGIN,
    ));
    return { top: belowTop, left, arrow: 'top' };
  }

  // Try ABOVE
  const aboveTop = targetRect.top - GAP - popH;
  if (aboveTop > MARGIN) {
    const left = Math.max(MARGIN, Math.min(
      targetRect.left + targetRect.width / 2 - popW / 2,
      vw - popW - MARGIN,
    ));
    return { top: aboveTop, left, arrow: 'bottom' };
  }

  // Try LEFT
  const leftLeft = targetRect.left - GAP - popW;
  if (leftLeft > MARGIN) {
    const top = Math.max(MARGIN, Math.min(
      targetRect.top + targetRect.height / 2 - popH / 2,
      vh - popH - MARGIN,
    ));
    return { top, left: leftLeft, arrow: 'right' };
  }

  // Fallback: RIGHT
  const rightLeft = targetRect.right + GAP;
  const top = Math.max(MARGIN, Math.min(
    targetRect.top + targetRect.height / 2 - popH / 2,
    vh - popH - MARGIN,
  ));
  return { top, left: Math.min(rightLeft, vw - popW - MARGIN), arrow: 'left' };
}

/* ─── CSS for spotlight + pulse animation ─────────────────────────── */
const SPOTLIGHT_STYLE = `
@keyframes icoma-tour-pulse {
  0%, 100% { box-shadow: 0 0 0 3px rgba(202,138,4,0.5), 0 0 0 9999px rgba(15,23,42,0.55); }
  50%      { box-shadow: 0 0 0 6px rgba(202,138,4,0.3), 0 0 0 9999px rgba(15,23,42,0.55); }
}
.icoma-tour-spotlight {
  animation: icoma-tour-pulse 2s ease-in-out infinite;
  border-radius: 8px;
  pointer-events: none;
  transition: top 0.4s ease, left 0.4s ease, width 0.4s ease, height 0.4s ease;
}
@keyframes icoma-tour-fadein {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}
.icoma-tour-popover {
  animation: icoma-tour-fadein 0.35s ease-out both;
}
`;

/* ═══════════════════════════════════════════════════════════════════ */
/*  MAIN COMPONENT                                                    */
/* ═══════════════════════════════════════════════════════════════════ */
const OnboardingGuide: React.FC<OnboardingGuideProps> = ({ lang, onDismiss }) => {
  // phase: 'welcome' | 'touring' | 'exiting'
  const [phase, setPhase] = useState<'welcome' | 'touring' | 'exiting'>('welcome');
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [popPos, setPopPos] = useState<{ top: number; left: number; arrow: string } | null>(null);
  const [dontShow, setDontShow] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const animKey = useRef(0);

  /* ── Inject CSS once ─────────────────────────────────────────── */
  useEffect(() => {
    const id = 'icoma-tour-style';
    if (!document.getElementById(id)) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = SPOTLIGHT_STYLE;
      document.head.appendChild(style);
    }
    return () => { document.getElementById(id)?.remove(); };
  }, []);

  /* ── Measure target + position popover ─────────────────────── */
  const measureAndPosition = useCallback(() => {
    if (phase !== 'touring') return;
    const step = STEPS[stepIdx];
    if (!step) return;
    const el = document.querySelector(`[data-tour="${step.selector}"]`) as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setTargetRect(r);
    // Estimate popover size (will refine after render)
    const pw = Math.min(340, window.innerWidth - 24);
    const ph = 220;
    setPopPos(calcPopoverPos(r, pw, ph));
  }, [phase, stepIdx]);

  /* ── Scroll target into view & measure ─────────────────────── */
  useEffect(() => {
    if (phase !== 'touring') return;
    const step = STEPS[stepIdx];
    if (!step) return;
    const el = document.querySelector(`[data-tour="${step.selector}"]`) as HTMLElement | null;
    if (!el) return;

    // Scroll into view
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    // Measure after scroll settles
    const t1 = setTimeout(() => {
      measureAndPosition();
      animKey.current += 1;
    }, 400);
    return () => clearTimeout(t1);
  }, [phase, stepIdx, measureAndPosition]);

  /* ── Reposition on resize/scroll ───────────────────────────── */
  useEffect(() => {
    if (phase !== 'touring') return;
    const handler = () => measureAndPosition();
    window.addEventListener('resize', handler);
    window.addEventListener('scroll', handler, true);
    return () => {
      window.removeEventListener('resize', handler);
      window.removeEventListener('scroll', handler, true);
    };
  }, [phase, measureAndPosition]);

  /* ── Refine popover position after it renders ──────────────── */
  useLayoutEffect(() => {
    if (phase !== 'touring' || !targetRect || !popRef.current) return;
    const popRect = popRef.current.getBoundingClientRect();
    setPopPos(calcPopoverPos(targetRect, popRect.width, popRect.height));
  }, [targetRect, phase]);

  /* ── Actions ────────────────────────────────────────────────── */
  const dismiss = useCallback(() => {
    setPhase('exiting');
    if (dontShow) {
      try { localStorage.setItem('icoma-onboarding-dismissed', 'true'); } catch {}
    }
    setTimeout(() => onDismiss(), 300);
  }, [dontShow, onDismiss]);

  const goNext = useCallback(() => {
    if (stepIdx < STEPS.length - 1) {
      setStepIdx(i => i + 1);
    } else {
      dismiss();
    }
  }, [stepIdx, dismiss]);

  const startTour = useCallback(() => {
    setStepIdx(0);
    setPhase('touring');
  }, []);

  /* ═══════════ WELCOME SCREEN ═══════════════════════════════════ */
  if (phase === 'welcome' || phase === 'exiting') {
    const exiting = phase === 'exiting';
    return (
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)',
          opacity: exiting ? 0 : 1, transition: 'opacity 0.3s',
        }}
        onClick={(e) => { if (e.target === e.currentTarget) dismiss(); }}
      >
        <div style={{
          background: '#fff', borderRadius: 12, boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
          width: '100%', maxWidth: 380, textAlign: 'center', overflow: 'hidden',
          transform: exiting ? 'scale(0.95)' : 'scale(1)', opacity: exiting ? 0 : 1,
          transition: 'all 0.3s',
        }}>
          {/* Logo */}
          <div style={{ padding: '32px 24px 20px' }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%', margin: '0 auto 16px',
              background: 'linear-gradient(135deg, #1e40af, #d97706)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(30,64,175,0.3)',
            }}>
              <span style={{ color: '#fff', fontWeight: 'bold', fontSize: 22, fontFamily: 'serif' }}>IC</span>
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 'bold', color: '#1e3a5f', marginBottom: 8, fontFamily: 'serif' }}>
              {tx('welcome_title', lang)}
            </h2>
            <p style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.6 }}>
              {tx('welcome_sub', lang)}
            </p>
          </div>

          {/* Mini step preview */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, padding: '0 24px 20px' }}>
            {STEPS.map((s, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <StepIcon type={s.icon} color={s.color} size={32} />
                <span style={{ fontSize: 11, fontWeight: 'bold', color: '#6b7280', textTransform: 'uppercase' }}>
                  Step {i + 1}
                </span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div style={{ padding: '0 24px 16px' }}>
            <button
              onClick={startTour}
              style={{
                width: '100%', padding: '12px 0',
                background: 'linear-gradient(90deg, #1e40af, #d97706)',
                color: '#fff', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase',
                letterSpacing: '0.15em', border: 'none', borderRadius: 6, cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              }}
            >
              {tx('start_tour', lang)}
            </button>
            <a
              href="/tour.html"
              target="_blank"
              rel="noopener"
              data-testid="onboarding-video"
              style={{ display: 'inline-block', marginTop: 12, fontSize: 13, color: '#1e40af', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}
            >
              {tx('video_tour', lang)}
            </a>
          </div>

          {/* Skip + checkbox */}
          <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <button
              onClick={dismiss}
              style={{
                background: 'none', border: 'none', fontSize: 12, color: '#6b7280',
                cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
              }}
            >
              {tx('skip', lang)}
            </button>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none' }}>
              <input type="checkbox" checked={dontShow} onChange={e => setDontShow(e.target.checked)}
                style={{ width: 14, height: 14, accentColor: '#1e40af' }} />
              <span style={{ fontSize: 11, color: '#6b7280' }}>{tx('dontshow', lang)}</span>
            </label>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════ TOURING — SPOTLIGHT + POPOVER ════════════════════ */
  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;
  const PAD = 8;

  return (
    <>
      {/* Spotlight highlight (box-shadow creates the dark overlay) */}
      {targetRect && (
        <div
          className="icoma-tour-spotlight"
          style={{
            position: 'fixed',
            zIndex: 9998,
            top: targetRect.top - PAD,
            left: targetRect.left - PAD,
            width: targetRect.width + PAD * 2,
            height: targetRect.height + PAD * 2,
          }}
        />
      )}

      {/* Click blocker (behind popover, above spotlight shadow) */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 9997, cursor: 'default' }}
        onClick={(e) => e.stopPropagation()}
      />

      {/* Popover tooltip */}
      {popPos && (
        <div
          key={animKey.current}
          ref={popRef}
          className="icoma-tour-popover"
          style={{
            position: 'fixed',
            zIndex: 9999,
            top: popPos.top,
            left: popPos.left,
            width: Math.min(340, window.innerWidth - 24),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{
            background: '#fff', borderRadius: 10,
            boxShadow: '0 20px 40px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05)',
            overflow: 'hidden',
          }}>
            {/* Colored top bar */}
            <div style={{ height: 4, background: step.color }} />

            {/* Content */}
            <div style={{ padding: '16px 18px 12px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <StepIcon type={step.icon} color={step.color} size={34} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 'bold', color: '#1f2937', margin: 0 }}>
                    {tx(step.titleKey, lang)}
                  </h3>
                  <span style={{ fontSize: 11, color: '#6b7280', fontFamily: 'monospace', flexShrink: 0 }}>
                    {stepIdx + 1} {tx('step_of', lang)} {STEPS.length}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: '#4b5563', lineHeight: 1.6, margin: '0 0 6px' }}>
                  {tx(step.descKey, lang)}
                </p>
                <p style={{ fontSize: 11, color: '#6b7280', fontStyle: 'italic', margin: 0 }}>
                  {tx(step.exampleKey, lang)}
                </p>
                {step.tipKey && (
                  <p style={{
                    fontSize: 11, fontWeight: 500, margin: '8px 0 0',
                    padding: '4px 8px', borderRadius: 4, display: 'inline-block',
                    background: `${step.color}15`, color: step.color,
                  }}>
                    {tx(step.tipKey, lang)}
                  </p>
                )}
              </div>
            </div>

            {/* Progress dots */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '4px 0 12px' }}>
              {STEPS.map((_, i) => (
                <div key={i} style={{
                  width: i === stepIdx ? 20 : 8, height: 8, borderRadius: 4,
                  background: i === stepIdx ? step.color : '#e5e7eb',
                  transition: 'all 0.3s',
                }} />
              ))}
            </div>

            {/* Buttons */}
            <div style={{
              padding: '0 18px 14px',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <button
                onClick={dismiss}
                style={{
                  background: 'none', border: 'none', fontSize: 11, color: '#6b7280',
                  cursor: 'pointer', padding: '4px 0',
                }}
              >
                {tx('skip', lang)}
              </button>
              <button
                onClick={goNext}
                style={{
                  padding: '8px 20px', color: '#fff', fontWeight: 'bold', fontSize: 12,
                  textTransform: 'uppercase', letterSpacing: '0.1em',
                  border: 'none', borderRadius: 6, cursor: 'pointer',
                  background: step.color, boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                }}
              >
                {isLast ? tx('finish', lang) : tx('next', lang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OnboardingGuide;
