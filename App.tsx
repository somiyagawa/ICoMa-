import React, { useState, useCallback, useMemo, useRef, useEffect, useDeferredValue } from 'react';
import { AnalysisConfig, AnalysisResult, Match } from './types';
import { runCollation, CollationProgress, classifyRunError, type RunErrorKind } from './services/collationClient';
import { paragraphMarkMask, tokenize } from './services/collationEngine';
import { Language, LANGUAGES, t } from './services/i18n';
import Heatmap from './components/Heatmap';
import NetworkGraph from './components/NetworkGraph';
import ParallelViewer, { type ReaderGoto } from './components/ParallelViewer';
import DispersionPlot from './components/DispersionPlot';
import AlignmentFlow from './components/AlignmentFlow';
import SimilarityHistogram from './components/SimilarityHistogram';
import AIAnalysisPanel from './components/AIAnalysisPanel';
import ChartToolbar, { ZoomControls, FullscreenButton } from './components/ChartControls';
import { ChipToggle, VizPanel } from './components/VizUI';
import { rt } from './services/export/reportStrings';
import { hasNormalization, NORMALIZE_KEYS, type NormalizeOptions } from './services/normalize';
import { buildEvidence } from './services/ai/evidence';
import { INK, SIMILARITY_BANDS, similarityBandColor } from './components/chartTheme';
import { getHelpContent, getAlgorithmHelp, getIntertextualityCategoryHelp } from './services/helpContent';
import DiffView from './components/DiffView';
import MatchGalleryList from './components/MatchGalleryList';
import HistoryPanel from './components/HistoryPanel';
import { HistorySession, pruneResults, saveSessionBounded } from './services/historyDB';
import { runOnnxAnalysis, simpleTokenize, OnnxAnalysisProgress } from './services/onnxAnalysis';
import OnboardingGuide from './components/OnboardingGuide';
import MatchDetailModal from './components/MatchDetailModal';
import CircularArcDiagram from './components/CircularArcDiagram';
import ReuseDensityLandscape from './components/ReuseDensityLandscape';
import CollationExplorer from './components/CollationExplorer';
import ApiSetupScreen, { providerLabel } from './components/ApiSetupScreen';
import FindingsPanel from './components/FindingsPanel';
import MatchTable from './components/MatchTable';
import { keyStore, setupFlag, useKeyStore } from './services/apiKeyStore';
import { computeInsights } from './services/insights';
import ExportCenter from './components/ExportCenter';
import SynopsisPanel from './components/SynopsisPanel';
import { ImportError, importFile, type ImportedSession, type ImportNote, type TeiReading } from './services/import/importText';
import { captureFigure, type Figure } from './services/export/figureCapture';
import { buildReportModel, safeStem, ICOMA_VERSION, type ExportScope } from './services/export/reportModel';
import { passageDiffs } from './services/export/tei';
import { produce, saveBlob, type ExportFormat } from './services/export/exportService';
import { fmtInt, tx } from './services/i18nExtra';
import { LATEST_CHANGES, LEAD_SEPARATOR } from './services/changelogLatest';
import { SIA_LEVELS, formatE } from './services/sia';
import SiaSummary from './components/SiaSummary';
import TaskPresets, { PRESETS, activePreset, type PresetId } from './components/TaskPresets';
import ExamplesMenu from './components/ExamplesMenu';
import { LONG_EXAMPLES, fetchLongExample, isLongExampleId, longExampleMeta, sizeKey, type LongExample } from './services/longExamples';
import CommandPalette, { type Command, type DynamicCommands } from './components/CommandPalette';
import DisplayMenu, { UI_SCALES } from './components/DisplayMenu';
import { LangContext, LANG_KEY, initialLanguage, useLang, useTx } from './services/uiLang';
import { setChartLang } from './components/chartTheme';
import { buildRefIndex, labelTokenMask } from './services/refs';
import { buildMatchFilter, looksLikePlace, type MatchFilter } from './services/matchFilter';
import { carryReviews, countReviews, loadReviews, matchKey, passesReview, remapReviews, reviewStoreKey, saveReviews, unionMask, VERDICT_STYLE, type Review, type ReviewFilter, type Reviews, type Verdict } from './services/review';
import { WorkspaceProvider, type Workspace } from './services/workspace';
import { ownName, witnessName } from './services/witnessName';
import { useToasts, ToastStack } from './components/Toasts';
import { decodeShare, readShareParam, shareUrl, SHARE_LONG, SHARE_MAX, SHARE_TEXT_MAX, type SharedState } from './services/shareLink';

/** A comparison carried in the page's address (#c=…) when the app opens. */
const INITIAL_SHARE: { state: SharedState | null; bad: boolean } = (() => {
  try {
    const param = readShareParam(window.location.hash);
    if (!param) return { state: null, bad: false };
    const state = decodeShare(param);
    return { state, bad: !state };
  } catch {
    return { state: null, bad: false };
  }
})();

const EXAMPLES = {
  english_long: {
    label: 'English (Text Reuse/Plagiarism)',
    alphaName: 'Rosetta Stone (Wikipedia)',
    betaName: 'History of Egyptology (Essay)',
    a: "The Rosetta Stone is a stele composed of granodiorite inscribed with three versions of a decree issued in Memphis, Egypt in 196 BC during the Ptolemaic dynasty on behalf of King Ptolemy V Epiphanes. The top and middle texts are in Ancient Egyptian using hieroglyphic and Demotic scripts respectively, while the bottom is in Ancient Greek. The decree has only minor differences between the three versions, making the Rosetta Stone key to deciphering the Egyptian scripts. The stone was carved during the Hellenistic period and is believed to have originally been displayed within a temple, possibly at Sais. It was likely moved in late antiquity or during the Mamluk period, and was eventually used as building material in the construction of Fort Julien near the town of Rashid (Rosetta) in the Nile Delta. It was discovered there in July 1799 by French officer Pierre-François Bouchard during the Napoleonic campaign in Egypt. It was the first Ancient Egyptian bilingual text recovered in modern times, and it aroused widespread public interest with its potential to decipher this previously untranslated hieroglyphic script. Lithographic copies and plaster casts soon began circulating among European museums and scholars. When the British defeated the French they took the stone to London under the Capitulation of Alexandria in 1801.",
    b: "Topic: The History of Egyptology. In this essay, I will discuss the importance of the Rosetta Stone. The Rosetta Stone is a stele composed of granodiorite inscribed with three versions of a decree issued in Memphis in 196 BC. It was created on behalf of King Ptolemy V Epiphanes. Interestingly, the top and middle texts are in Ancient Egyptian using hieroglyphic and Demotic scripts, while the bottom is in Ancient Greek. Because the decree has only minor differences between the versions, the Rosetta Stone was key to deciphering Egyptian scripts. It was carved during the Hellenistic period and originally displayed in a temple. Later, it was used as building material in Fort Julien near Rashid (Rosetta). It was discovered there in July 1799 by Pierre-François Bouchard during the Napoleonic campaign. As the first Ancient Egyptian bilingual text found in modern times, it sparked massive public interest regarding the translation of hieroglyphics. Copies and casts were quickly distributed to European scholars. Following the French defeat, the British transported the stone to London in 1801."
  },
  latin: {
    label: 'Latin (Quote & Commentary)',
    alphaName: 'Cicero, In Catilinam I',
    betaName: 'Historia Conjurationis',
    a: "Quo usque tandem abutere, Catilina, patientia nostra? quam diu etiam furor iste tuus nos eludet? quem ad finem sese effrenata jactabit audacia? Nihilne te nocturnum praesidium Palati, nihil urbis vigiliae, nihil timor populi, nihil concursus bonorum omnium, nihil hic munitissimus habendi senatus locus, nihil horum ora voltusque moverunt? Patere tua consilia non sentis, constrictam jam horum omnium scientia teneri conjurationem tuam non vides? Quid proxima, quid superiore nocte egeris, ubi fueris, quos convocaveris, quid consilii ceperis, quem nostrum ignorare arbitraris? O tempora, o mores! Senatus haec intellegit. Consul videt; hic tamen vivit. Vivit? immo vero etiam in senatum venit, fit publici consilii particeps, notat et designat oculis ad caedem unum quemque nostrum.",
    b: "Historia de conjuratione Catilinae. Anno urbis conditae DCXCI, Cicero consul in senatum venit. Ille, cum iram suam vix continere posset, orationem habuit ardentem contra inimicum suum. Dixit enim voce magna: \"Quo usque tandem abutere, Catilina, patientia nostra?\" Et senatores audiebant et mirabantur. Sed Catilina non timebat. Cicero continuavit impetum suum dicens: \"Quam diu etiam furor iste tuus nos eludet?\" Haec verba in aeternum manent exemplum eloquentiae. Deinde Cicero interrogavit num Catilina non sentiret consilia sua patere, et num ignoraret quid proxima nocte egisset. \"O tempora, o mores!\" exclamavit orator, dolens quod senatus haec intellegeret et consul videret, sed proditor tamen viveret et in senatum veniret, notans unum quemque ad caedem."
  },
  latin_verses: {
    label: 'Latin (Gospel & Commentary, cited by verse)',
    alphaName: 'Evangelium secundum Ioannem 1',
    betaName: 'Commentarius',
    // each verse and section on a line of its own, opening with its number: matches are cited by them
    a: "1:1 In principio erat Verbum, et Verbum erat apud Deum, et Deus erat Verbum.\n1:2 Hoc erat in principio apud Deum.\n1:3 Omnia per ipsum facta sunt: et sine ipso factum est nihil, quod factum est.\n1:4 In ipso vita erat, et vita erat lux hominum:\n1:5 et lux in tenebris lucet, et tenebrae eam non comprehenderunt.\n1:6 Fuit homo missus a Deo, cui nomen erat Joannes.\n1:7 Hic venit in testimonium ut testimonium perhiberet de lumine, ut omnes crederent per illum.\n1:8 Non erat ille lux, sed ut testimonium perhiberet de lumine.\n1:9 Erat lux vera, quae illuminat omnem hominem venientem in hunc mundum.\n1:10 In mundo erat, et mundus per ipsum factus est, et mundus eum non cognovit.\n1:11 In propria venit, et sui eum non receperunt.\n1:12 Quotquot autem receperunt eum, dedit eis potestatem filios Dei fieri, his qui credunt in nomine ejus:\n1:13 qui non ex sanguinibus, neque ex voluntate carnis, neque ex voluntate viri, sed ex Deo nati sunt.\n1:14 Et Verbum caro factum est, et habitavit in nobis: et vidimus gloriam ejus, gloriam quasi unigeniti a Patre plenum gratiae et veritatis.",
    b: "§ 1 Evangelista de aeternitate Filii locuturus ita incipit: In principio erat Verbum, et Verbum erat apud Deum, et Deus erat Verbum. Non enim dixit Verbum factum esse, sed erat.\n§ 2 Deinde de creatione subiungit: Omnia per ipsum facta sunt, et sine ipso factum est nihil. Unde patet nullam creaturam sine Verbo exstitisse.\n§ 3 De vita autem et luce dicit quod in ipso vita erat, et vita erat lux hominum; et lux in tenebris lucet, et tenebrae eam non comprehenderunt.\n§ 4 Postea Iohannem Baptistam introducit: Fuit homo missus a Deo, cui nomen erat Iohannes. Hic venit in testimonium, ut testimonium perhiberet de lumine.\n§ 5 De adventu Domini scriptum est: In propria venit, et sui eum non receperunt. Quotquot autem receperunt eum, dedit eis potestatem filios Dei fieri.\n§ 6 Denique mysterium incarnationis his verbis concludit: Et Verbum caro factum est, et habitavit in nobis, et vidimus gloriam eius.",
  },
  coptic: {
    label: 'Coptic (Psalm & Sermon)',
    alphaName: 'Ps 26 (Sahidic)',
    betaName: 'Shenoute, Homily',
    a: "ⲡϫⲟⲉⲓⲥ ⲡⲉ ⲡⲁⲟⲩⲟⲉⲓⲛ ⲁⲩⲱ ⲡⲁⲟⲩϫⲁⲓ ⲛϯⲛⲁⲣϩⲟⲧⲉ ⲁⲛ ⲛⲗⲁⲁⲩ. ⲡⲉⲧⲣⲟⲉⲓⲥ ⲉⲣⲟⲓ ⲛϥⲛⲁϯ ⲁⲛ ⲛⲗⲁⲁⲩ ⲛϩⲱⲃ ⲉⲧⲁϣⲉ ⲉⲣⲟⲓ. ⲉⲩⲉϩⲱⲛ ⲉϩⲟⲩⲛ ⲉⲣⲟⲓ ⲛϭⲓ ⲛⲉⲧⲟⲩⲱϣ ⲉⲟⲩⲱⲙ ⲛⲛⲁⲥⲁⲣⲝ. ⲛⲁϫⲁϫⲉ ⲙⲛ ⲛⲉⲧⲑⲗⲓⲃⲉ ⲙⲙⲟⲓ ⲛⲧⲟⲟⲩ ⲁⲩϭⲃⲃⲉ ⲁⲩϩⲉ. ⲉϣⲱⲡⲉ ⲉⲣϣⲁⲛ ⲟⲩⲡⲁⲣⲉⲙⲃⲟⲗⲏ ⲧⲱⲟⲩⲛ ⲉϩⲣⲁⲓ ⲉϫⲱⲓ ⲛⲧⲉ ⲡⲁϩⲏⲧ ⲧⲙⲣϩⲟⲧⲉ. ⲉϣⲱⲡⲉ ⲉⲣϣⲁⲛ ⲟⲩⲡⲟⲗⲉⲙⲟⲥ ⲧⲱⲟⲩⲛ ⲉϩⲣⲁⲓ ⲉϫⲱⲓ ϯⲛⲁⲕⲱ ⲛϩⲧⲏⲓ ⲉⲣⲟϥ ϩⲙ ⲡⲁⲓ.",
    b: "ⲁⲡⲁ ϣⲉⲛⲟⲩⲧⲉ ⲁϥⲥϩⲁⲓ ⲛⲛⲉϥⲥⲛⲏⲩ ϩⲛ ⲧⲉⲕⲕⲗⲏⲥⲓⲁ ϫⲉ ϣⲗⲏⲗ ⲙⲡⲣϫⲛⲁ. ⲙⲁⲣⲟⲛ ϫⲟⲟⲥ ⲙⲡⲣⲏⲧⲉ ⲙⲡⲉⲯⲁⲗⲙⲱⲇⲟⲥ ⲉⲧϫⲱ ⲙⲙⲟⲥ ϫⲉ: «ⲡϫⲟⲉⲓⲥ ⲡⲉ ⲡⲁⲟⲩⲟⲉⲓⲛ ⲁⲩⲱ ⲡⲁⲟⲩϫⲁⲓ». ⲉϣⲱⲡⲉ ⲡϫⲟⲉⲓⲥ ϣⲟⲟⲡ ⲛⲙⲙⲁⲛ, ⲧⲉⲧⲛⲛⲁϫⲟⲟⲥ ϫⲉ «ⲛϯⲛⲁⲣϩⲟⲧⲉ ⲁⲛ ⲛⲗⲁⲁⲩ». ⲁⲩⲱ ⲟⲛ ⲁϥϫⲟⲟⲥ ϫⲉ «ⲡⲉⲧⲣⲟⲉⲓⲥ ⲉⲣⲟⲓ ⲛϥⲛⲁϯ ⲁⲛ ⲛⲗⲁⲁⲩ ⲛϩⲱⲃ ⲉⲧⲁϣⲉ ⲉⲣⲟⲓ». ⲉⲧⲃⲉ ⲡⲁⲓ ⲙⲁⲣⲉⲛⲕⲱ ⲛⲥⲱⲛ ⲛⲧⲡⲟⲛⲏⲣⲓⲁ. ⲕⲁⲧⲁ ⲧϩⲉ ⲉⲛⲧⲁϥϫⲟⲟⲥ ϫⲉ ⲛⲁϫⲁϫⲉ ⲙⲛ ⲛⲉⲧⲑⲗⲓⲃⲉ ⲙⲙⲟⲓ ⲛⲧⲟⲟⲩ ⲁⲩϭⲃⲃⲉ ⲁⲩϩⲉ, ⲧⲁⲓ ⲧⲉ ⲧϩⲉ ⲉⲧⲉ ⲡⲛⲟⲩⲧⲉ ⲛⲁⲧⲁⲕⲟ ⲛⲛⲉⲛϫⲁϫⲉ ⲧⲏⲣⲟⲩ ⲛⲁϩⲣⲁⲛ. ⲁⲩⲱ ⲉⲣϣⲁⲛ ⲟⲩⲡⲁⲣⲉⲙⲃⲟⲗⲏ ⲧⲱⲟⲩⲛ ⲉϩⲣⲁⲓ ⲉϫⲱⲛ, ⲛⲛⲉ ⲡⲉⲛϩⲏⲧ ⲣϩⲟⲧⲉ."
  },
  sanskrit: {
    label: 'Sanskrit (Sutra & Commentary)',
    alphaName: 'Yoga Sūtra (Patañjali)',
    betaName: 'Bhāṣya (Commentary)',
    a: "अथ योगानुशासनम् ॥१॥ योगश्चित्तवृत्तिनिरोधः ॥२॥ तदा द्रष्टुः स्वरूपेऽवस्थानम् ॥३॥ वृत्तिसारूप्यमितरत्र ॥४॥ वृत्तयः पञ्चतय्यः क्लिष्टाऽक्लिष्टाः ॥५॥ प्रमाणविपर्ययविकल्पनिद्रास्मृतयः ॥६॥ प्रत्यक्षानुमानागमाः प्रमाणानि ॥७॥ विपर्ययो मिथ्याज्ञानमतद्रूपप्रतिष्ठम् ॥८॥ शब्दज्ञानानुपाती वस्तुशून्यो विकल्पः ॥९॥ अभावप्रत्ययालम्बना वृत्तिर्निद्रा ॥१०॥ अनुभूतविषयासम्प्रमोषः स्मृतिः ॥११॥ अभ्यासवैराग्याभ्यां तन्निरोधः ॥१२॥ तत्र स्थितौ यत्नोऽभ्यासः ॥१३॥ स तु दीर्घकालनैरन्तर्यसत्कारासेवितो दृढभूमिः ॥१४॥",
    b: "पतञ्जलिमुनिना प्रणीते योगसूत्रे उक्तम् - योगश्चित्तवृत्तिनिरोधः इति। अस्य अर्थः चित्तस्य वृत्तीनां निरोधः एव योगः। तदा द्रष्टुः स्वरूपेऽवस्थानम् भवति। अन्यदा तु वृत्तिसारूप्यमितरत्र। एताः वृत्तयः पञ्चतय्यः क्लिष्टाऽक्लिष्टाः च भवन्ति। ताश्च प्रमाणविपर्ययविकल्पनिद्रास्मृतयः इति पञ्चधा विभक्ताः। तत्र प्रत्यक्षानुमानागमाः प्रमाणानि इति सूत्रकारेण स्पष्टीकृतम्। विपर्ययो नाम मिथ्याज्ञानमतद्रूपप्रतिष्ठम्। शब्दज्ञानानुपाती वस्तुशून्यो विकल्पः इति चोक्तम्। अभावप्रत्ययालम्बना वृत्तिर्निद्रा तथा अनुभूतविषयासम्प्रमोषः स्मृतिः इति ज्ञेयम्। एतासां सर्वासां वृत्तीनां निरोधः कथं भवति? अभ्यासवैराग्याभ्यां तन्निरोधः इति महर्षिणा उपदिष्टम्। तत्र स्थितौ यत्नोऽभ्यासः, स तु दीर्घकालनैरन्तर्यसत्कारासेवितो दृढभूमिः भवति।"
  },
  chinese: {
    label: 'Chinese (Classic & Analysis)',
    alphaName: '道德經 (老子)',
    betaName: '道德經 解説',
    a: "道可道，非常道。名可名，非常名。無名天地之始；有名萬物之母。故常無欲，以觀其妙；常有欲，以觀其徼。此兩者，同出而異名，同謂之玄。玄之又玄，眾妙之門。天下皆知美之為美，斯惡已。皆知善之為善，斯不善已。有無相生，難易相成，長短相形，高下相盈，音聲相和，前後相隨。恆也。是以聖人處無為之事，行不言之教；萬物作而弗始，生而弗有，為而弗恃，功成而不居。夫唯弗居，是以不去。",
    b: "老子《道德經》開篇即言：「道可道，非常道。名可名，非常名。」這說明真正的「道」是無法用言語完全表達的。接著提到「無名天地之始；有名萬物之母」，指出了天地萬物的起源。我們應該「常無欲，以觀其妙；常有欲，以觀其徼」。這兩者同出而異名，都是極其玄妙的，是「眾妙之門」。在第二章中，老子進一步闡述了相對論的觀點：「天下皆知美之為美，斯惡已。皆知善之為善，斯不善已。」美與醜、善與惡都是相對存在的。因此，「有無相生，難易相成，長短相形，高下相盈，音聲相和，前後相隨。」這是一種永恆的規律。基於這種認識，「是以聖人處無為之事，行不言之教」。聖人任憑萬物自然生長而不加干涉，「生而弗有，為而弗恃，功成而不居」。正因為他不居功，所以他的功績永遠不會消失。"
  },
  syriac: {
    label: 'Syriac (Peshitta & Commentary)',
    alphaName: 'ܦܫܝܛܬܐ Gen 1 (Peshitta)',
    betaName: 'ܦܘܫܩܐ (Commentary)',
    a: "ܒܪܫܝܬ ܒܪܐ ܐܠܗܐ ܝܬ ܫܡܝܐ ܘܝܬ ܐܪܥܐ܂ ܘܐܪܥܐ ܗܘܬ ܬܘܗ ܘܒܘܗ ܘܚܫܘܟܐ ܥܠ ܐܦܝ ܬܗܘܡܐ ܘܪܘܚܗ ܕܐܠܗܐ ܡܪܚܦܐ ܥܠ ܐܦܝ ܡܝܐ܂ ܘܐܡܪ ܐܠܗܐ ܢܗܘܐ ܢܘܗܪܐ ܘܗܘܐ ܢܘܗܪܐ܂ ܘܚܙܐ ܐܠܗܐ ܠܢܘܗܪܐ ܕܫܦܝܪ ܘܦܪܫ ܐܠܗܐ ܒܝܬ ܢܘܗܪܐ ܠܚܫܘܟܐ܂ ܘܩܪܐ ܐܠܗܐ ܠܢܘܗܪܐ ܐܝܡܡܐ ܘܠܚܫܘܟܐ ܩܪܐ ܠܠܝܐ ܘܗܘܐ ܪܡܫܐ ܘܗܘܐ ܨܦܪܐ ܝܘܡܐ ܚܕ܂ ܘܐܡܪ ܐܠܗܐ ܢܗܘܐ ܪܩܝܥܐ ܒܡܨܥܬ ܡܝܐ ܘܢܗܘܐ ܦܪܫ ܒܝܬ ܡܝܐ ܠܡܝܐ܂",
    b: "ܘܟܕ ܩܪܝܢܢ ܒܣܦܪܐ ܕܒܪܝܬܐ ܡܫܟܚܝܢܢ ܕܟܬܝܒ: ܒܪܫܝܬ ܒܪܐ ܐܠܗܐ ܝܬ ܫܡܝܐ ܘܝܬ ܐܪܥܐ. ܗܢܐ ܡܚܘܐ ܠܢ ܕܐܠܗܐ ܗܘ ܒܪܘܝܐ ܕܟܠ. ܘܐܦ ܟܬܝܒ ܕܐܪܥܐ ܗܘܬ ܬܘܗ ܘܒܘܗ ܘܚܫܘܟܐ ܥܠ ܐܦܝ ܬܗܘܡܐ. ܘܒܗܢܐ ܚܫܘܟܐ ܪܘܚܗ ܕܐܠܗܐ ܡܪܚܦܐ ܥܠ ܐܦܝ ܡܝܐ. ܡܢ ܒܬܪܟܢ ܦܩܕ ܡܪܝܐ ܘܐܡܪ ܐܠܗܐ ܢܗܘܐ ܢܘܗܪܐ ܘܡܚܕܐ ܗܘܐ ܢܘܗܪܐ. ܘܚܙܐ ܐܠܗܐ ܠܢܘܗܪܐ ܕܫܦܝܪ ܘܦܪܫ ܐܠܗܐ ܒܝܬ ܢܘܗܪܐ ܠܚܫܘܟܐ. ܗܟܢܐ ܩܪܐ ܐܠܗܐ ܠܢܘܗܪܐ ܐܝܡܡܐ ܘܠܚܫܘܟܐ ܩܪܐ ܠܠܝܐ. ܘܗܘܐ ܪܡܫܐ ܘܗܘܐ ܨܦܪܐ ܝܘܡܐ ܚܕ. ܒܝܘܡܐ ܕܬܪܝܢ ܐܡܪ ܐܠܗܐ ܢܗܘܐ ܪܩܝܥܐ ܒܡܨܥܬ ܡܝܐ ܘܢܗܘܐ ܦܪܫ ܒܝܬ ܡܝܐ ܠܡܝܐ ܠܡܒܕܩ ܚܝܠܗ ܪܒܐ."
  },
  arabic: {
    label: 'Arabic (Ibn Khaldun & Summary)',
    alphaName: 'المقدمة (ابن خلدون)',
    betaName: 'ملخص المقدمة',
    a: "اعلم أن فن التاريخ فن عزيز المذهب جم الفوائد شريف الغاية إذ هو يوقفنا على أحوال الماضين من الأمم في أخلاقهم والأنبياء في سيرهم والملوك في دولهم وسياستهم حتى تتم فائدة الاقتداء في ذلك لمن يرومه في أحوال الدين والدنيا. فهو محتاج إلى مآخذ متعددة ومعارف متنوعة وحسن نظر وتثبت يفضيان بصاحبهما إلى الحق وينكبان به عن المزلات والمغالط.",
    b: "يقول ابن خلدون في مقدمته المشهورة إن فن التاريخ هو فن عزيز المذهب وجم الفوائد وشريف الغاية. والسبب في ذلك أنه يوقفنا على أحوال الماضين من الأمم في أخلاقهم، وكذلك الأنبياء في سيرهم، والملوك في دولهم وسياستهم. وبذلك تتم فائدة الاقتداء لمن يريده في أمور الدين والدنيا. ولذلك فإن المؤرخ محتاج إلى مآخذ متعددة ومعارف متنوعة، بالإضافة إلى حسن نظر وتثبت للوصول إلى الحق وتجنب المغالط."
  },
  ancient_greek: {
    label: 'Ancient Greek (Plato & Summary)',
    alphaName: 'Ἀπολογία Σωκράτους (Plato)',
    betaName: 'Summary (Paraphrase)',
    a: "Ὅτι μὲν ὑμεῖς, ὦ ἄνδρες Ἀθηναῖοι, πεπόνθατε ὑπὸ τῶν ἐμῶν κατηγόρων, οὐκ οἶδα· ἐγὼ δ' οὖν καὶ αὐτὸς ὑπ' αὐτῶν ὀλίγου ἐμαυτοῦ ἐπελαθόμην, οὕτω πιθανῶς ἔλεγον. Καίτοι ἀληθές γε ὡς ἔπος εἰπεῖν οὐδὲν εἰρήκασιν. Μάλιστα δὲ αὐτῶν ἓν ἐθαύμασα τῶν πολλῶν ὧν ἐψεύσαντο, τοῦτο ἐν ᾧ ἔλεγον ὡς χρῆν ὑμᾶς εὐλαβεῖσθαι μὴ ὑπ' ἐμοῦ ἐξαπατηθῆτε ὡς δεινοῦ ὄντος λέγειν.",
    b: "Πλάτωνος Ἀπολογία Σωκράτους. Ἄρχεται ὁ Σωκράτης λέγων: Ὅτι μὲν ὑμεῖς, ὦ ἄνδρες Ἀθηναῖοι, πεπόνθατε ὑπὸ τῶν ἐμῶν κατηγόρων, οὐκ οἶδα. Ἐγὼ δὲ καὶ αὐτὸς ὑπ' αὐτῶν ὀλίγου ἐμαυτοῦ ἐπελαθόμην, ἐπειδὴ οὕτω πιθανῶς ἔλεγον. Ἀλλὰ ἀληθές γε ὡς ἔπος εἰπεῖν οὐδὲν εἰρήκασιν. Ἐθαύμασα δὲ μάλιστα ἓν τῶν πολλῶν ὧν ἐψεύσαντο, ὅτε ἔλεγον ὡς χρῆν ὑμᾶς εὐλαβεῖσθαι μὴ ὑπ' ἐμοῦ ἐξαπατηθῆτε ὡς δεινοῦ ὄντος λέγειν."
  },
  old_japanese: {
    label: 'Old Japanese (万葉集 & 注釈)',
    alphaName: '万葉集 (原文)',
    betaName: '万葉集 注釈',
    a: "春過而　夏来良之　白妙之　衣乾有　天之香来山　（巻1・28　持統天皇）。田子之浦ゆ　うち出でてみれば　真白にそ　富士之高嶺に　雪者降りける　（巻3・318　山部赤人）。銀も金も玉も何せむに　優れる宝　子にしかめやも　（巻5・803　山上憶良）。今日　いく程經ぬか　君が逢はむ時のあたりまで　あぢきなく　そむきてあるを　我が盛りかも　（巻4・545　譲位皇后）。紅之　うすくもあらず　もゝの花　咲きたる君を　誰か忘れむ　（巻8・1420　大伴旅人）。妻問ふと　この月夜に　笹の葉の　ゆらぐを見てぞ　我が恋しぐき　（巻10・1895　未詳）。",
    b: "万葉集注釈。春過而　夏来良之　白妙之　衣乾有　天之香来山　とは、春が過ぎて夏が来て、白妙なる衣を干す天のかぐはしき香来山のことなり。此は持統天皇の御製なり。又、田子之浦ゆ　うち出でてみれば　真白にそ　富士之高嶺に　雪者降りける　は山部赤人の作にして、富士の雄大なる眺望を詠みたるなり。銀も金も玉も何せむに　優れる宝　子にしかめやも　は山上憶良が子を慈しむ心を表現せる名歌なり。今日　いく程經ぬか　君が逢はむ時のあたりまで　とは愛する者との再会を待つ心切なる思いを詠みたり。妻問ふと　この月夜に　笹の葉の　ゆらぐを見てぞ　とは恋する者の心の動揺を自然現象になぞらへて詠めるなり。是等の歌は皆古代日本の情操の深さを示すものなり。"
  }
};

// Color mapping for Tailwind-safe inline styles (dynamic class names are purged at build time)
const COLOR_STYLES: Record<string, { border: string; bg: string; text: string }> = {
  red:    { border: '#fecaca', bg: '#fef2f2', text: '#b91c1c' },
  purple: { border: '#e9d5ff', bg: '#faf5ff', text: '#7e22ce' },
  indigo: { border: '#c7d2fe', bg: '#eef2ff', text: '#4338ca' },
  amber:  { border: '#fde68a', bg: '#fffbeb', text: '#b45309' },
  teal:   { border: '#99f6e4', bg: '#f0fdfa', text: '#0f766e' },
  cyan:   { border: '#a5f3fc', bg: '#ecfeff', text: '#0e7490' },
  lime:   { border: '#bef264', bg: '#f7fee7', text: '#4d7c0f' },
  gray:   { border: '#e5e7eb', bg: '#f9fafb', text: '#374151' },
  green:  { border: '#bbf7d0', bg: '#f0fdf4', text: '#15803d' },
  blue:   { border: '#bfdbfe', bg: '#eff6ff', text: '#1d4ed8' },
};

const colorStyle = (colorClass?: string) => {
  const c = COLOR_STYLES[colorClass || 'gray'] || COLOR_STYLES.gray;
  return {
    wrapper: { borderColor: c.border, backgroundColor: c.bg } as React.CSSProperties,
    label: { color: c.text } as React.CSSProperties,
  };
};

// Helper to render localized help content
const renderHelpContent = (topic: string, lang: Language): { title: string, content: React.ReactNode } | null => {
  const helpTopics = getHelpContent(lang);
  const prosLabel = { en: 'Pros', ja: '長所', zh: '优点', ko: '장점', de: 'Vorteile', la: 'Commoditates', it: 'Vantaggi' }[lang];
  const consLabel = { en: 'Cons', ja: '短所', zh: '缺点', ko: '단점', de: 'Nachteile', la: 'Incommoda', it: 'Svantaggi' }[lang];
  const bestForLabel = { en: 'Best for', ja: '最適な用途', zh: '最适合', ko: '최적 용도', de: 'Am besten für', la: 'Optimum est', it: 'Ideale per' }[lang];
  const tipLabel = { en: 'Pro Tip', ja: 'ヒント', zh: '提示', ko: '팁', de: 'Tipp', la: 'Consilium', it: 'Suggerimento' }[lang];

  if (topic === 'algorithm') {
    const algorithms = getAlgorithmHelp(lang);
    return {
      title: helpTopics.algorithm?.title || 'Analysis Algorithms',
      content: (
        <div className="space-y-4">
          {algorithms.map((alg, i) => (
            <div key={i} className="border border-gray-100 rounded-sm p-4 bg-gray-50/50">
              <h3 className="font-bold text-academic-blue text-base mb-1">{alg.name}</h3>
              <p className="mb-2 text-gray-600">{alg.description}</p>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div><span className="font-bold text-green-600">{prosLabel}:</span> {alg.pros}</div>
                <div><span className="font-bold text-red-500">{consLabel}:</span> {alg.cons}</div>
              </div>
              <div className="mt-2 text-xs"><span className="font-bold text-academic-gold">{bestForLabel}:</span> {alg.bestFor}</div>
            </div>
          ))}
        </div>
      )
    };
  }

  if (topic === 'aiIntertextualityMethod') {
    const categories = getIntertextualityCategoryHelp(lang);
    const methodTopic = helpTopics.aiIntertextualityMethod;
    return {
      title: methodTopic?.title || 'Intertextuality Classification Taxonomy',
      content: (
        <div className="space-y-4">
          {methodTopic && <p className="text-gray-600">{methodTopic.body}</p>}
          <div className="grid grid-cols-1 gap-2 text-xs">
            {categories.map((cat, i) => {
              const cs = colorStyle(cat.colorClass);
              return (
                <div key={i} className="border rounded-sm p-2" style={cs.wrapper}>
                  <span className="font-bold" style={cs.label}>{cat.name}:</span> {cat.description}
                </div>
              );
            })}
          </div>
        </div>
      )
    };
  }

  const ht = helpTopics[topic];
  if (!ht) return null;
  return {
    title: ht.title,
    content: (
      <div className="space-y-4">
        <p className="text-gray-600">{ht.body}</p>
        {ht.items && (
          <div className="grid grid-cols-1 gap-4 text-xs">
            {ht.items.map((item, i) => {
              const cs = colorStyle(item.colorClass);
              return (
                <div key={i} className="border rounded-sm p-3" style={cs.wrapper}>
                  <span className="font-bold block mb-1" style={cs.label}>{item.label}</span>
                  {item.text}
                </div>
              );
            })}
          </div>
        )}
        {ht.tip && (
          <div className="mt-4 text-xs bg-blue-50 text-blue-800 p-3 rounded-sm border border-blue-100">
            <span className="font-bold">{tipLabel}:</span> {ht.tip}
          </div>
        )}
      </div>
    )
  };
};


const HelpButton = ({ topic, onClick }: { topic: string; onClick: (topic: string) => void }) => {
  const L = useTx();
  const lang = useLang();
  // named by its topic, so that a screen reader can tell the many "?" buttons apart
  const title = getHelpContent(lang)[topic]?.title;
  const name = title ? L('help.of', { t: title }) : L('viz.help');
  return (
  <button
    type="button"
    onClick={() => onClick(topic)}
    className="text-gray-500 hover:text-academic-blue transition-colors ml-1"
    title={name}
    aria-label={name}
    aria-haspopup="dialog"
    data-testid={`help-${topic}`}
  >
    <svg className="w-3.5 h-3.5 inline-block" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </button>
  );
};

/** A modal dialog's keyboard: the focus moves into the panel and back to where it was when the dialog
 *  closes; Esc closes it; Tab and Shift+Tab stay inside. */
const useDialogKeys = (panelRef: React.RefObject<HTMLDivElement | null>, onClose: () => void) => {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const panel = panelRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === 'Tab' && panel) {
        // keep the keyboard inside the dialog while it is open
        const f = Array.from(panel.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'));
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        const at = document.activeElement;
        if (e.shiftKey && (at === first || at === panel || !panel.contains(at))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (at === last || !panel.contains(at))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (before && document.contains(before)) before.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};

const HelpDialog = ({ topic, lang, onClose }: { topic: string; lang: Language; onClose: () => void }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogKeys(panelRef, onClose);
  const helpData = renderHelpContent(topic, lang);
  if (!helpData) return null;
  return (
    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        tabIndex={-1}
        data-testid="help-dialog"
        data-topic={topic}
        className="bg-white rounded-sm shadow-2xl max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden focus:outline-none"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center gap-3 bg-gray-50">
          <h2 id="help-title" className="min-w-0 text-lg font-bold text-academic-blue font-serif tracking-tight flex items-center gap-2">
            <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            <span className="min-w-0 break-words">{helpData.title}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-1 rounded text-gray-500 hover:text-academic-red transition-colors"
            aria-label={tx(lang, 'help.close')}
            title={tx(lang, 'help.close')}
            data-testid="help-close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        {/* focusable, so that a long topic can be scrolled with the keyboard */}
        <div className="p-6 overflow-y-auto font-sans text-sm text-gray-700 space-y-6 focus-ring-inset" tabIndex={0} data-testid="help-body">
          {helpData.content}
        </div>
      </div>
    </div>
  );
};

/** The changelog: a dialog named by its title, closed by Esc, by its button (named) or a click outside;
 *  the focus moves in and returns to what opened it. */
const ChangelogDialog = ({ lang, onClose, children }: { lang: Language; onClose: () => void; children: React.ReactNode }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogKeys(panelRef, onClose);
  return (
    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="changelog-title"
        tabIndex={-1}
        data-testid="changelog-dialog"
        className="bg-white rounded-sm shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden focus:outline-none"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center gap-3 bg-gray-50">
          <h2 id="changelog-title" className="min-w-0 text-lg font-bold text-academic-blue font-serif tracking-tight flex items-center gap-2">
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            <span className="min-w-0 break-words">{t(lang, 'Changelog')}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-1 rounded text-gray-500 hover:text-academic-red transition-colors"
            aria-label={tx(lang, 'ui.changelogClose')}
            title={tx(lang, 'ui.changelogClose')}
            data-testid="changelog-close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        {/* focusable, so that the long list can be scrolled with the keyboard */}
        <div className="p-6 overflow-y-auto font-sans text-sm text-gray-700 space-y-6 focus-ring-inset" tabIndex={0} data-testid="changelog-body">
          {children}
        </div>
      </div>
    </div>
  );
};

const StatItem = ({ label, value, description, topic, onHelpClick }: { label: string, value: string | number, description: string, topic?: string, onHelpClick?: (topic: string) => void }) => (
  <div className="group relative flex flex-col border-r border-gray-100 last:border-0 px-6">
    <div className="text-[0.71875rem] uppercase font-bold text-gray-500 flex items-center gap-1.5">
      {label}
      {topic && onHelpClick ? (
        <HelpButton topic={topic} onClick={onHelpClick} />
      ) : (
        <span className="text-academic-gold cursor-help">ⓘ</span>
      )}
    </div>
    <div className="text-3xl font-serif font-bold text-academic-blue leading-tight">{value}</div>
    {!topic && (
      <div className="absolute top-full left-6 mt-2 hidden group-hover:block z-[100] bg-academic-blue text-white text-[0.75rem] p-4 rounded shadow-2xl w-64 leading-relaxed border border-academic-lightBlue">
        <div className="font-bold text-academic-gold mb-1">{label}</div>
        {description}
      </div>
    )}
  </div>
);

const IMPORT_ACCEPT = '.txt,.text,.md,.markdown,.xml,.tei,.csv,.tsv,.json,.html,.htm,.xhtml,.docx,.odt,.zip';

interface ImportNotice {
  tone: 'ok' | 'error';
  text: string;
  details: string[];
  /** TEI imports can be re-read with the other reading. */
  tei?: { reading: TeiReading };
}

const ALGORITHMS: AnalysisConfig['algorithm'][] = ['sia', 'char-ngram', 'word-ngram', 'jaccard', 'levenshtein', 'coptic-aware', 'smith-waterman', 'fasttext', 'word2vec', 'onnx-semantic'];
const SCRIPT_MODES: AnalysisConfig['scriptMode'][] = ['auto', 'coptic', 'mixed', 'latin'];

/** Settings from a package are applied only where they are valid. */
function sanitizeConfig(prev: AnalysisConfig, c: Partial<AnalysisConfig>): AnalysisConfig {
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  return {
    windowSize: num(c.windowSize, 1, 20, prev.windowSize),
    threshold: num(c.threshold, 0, 100, prev.threshold),
    algorithm: ALGORITHMS.includes(c.algorithm as AnalysisConfig['algorithm']) ? (c.algorithm as AnalysisConfig['algorithm']) : prev.algorithm,
    scriptMode: SCRIPT_MODES.includes(c.scriptMode as AnalysisConfig['scriptMode']) ? (c.scriptMode as AnalysisConfig['scriptMode']) : prev.scriptMode,
    significance: (SIA_LEVELS as readonly number[]).includes(c.significance as number) ? (c.significance as number) : prev.significance,
    learn: typeof c.learn === 'boolean' ? c.learn : prev.learn,
    anchored: typeof c.anchored === 'boolean' ? c.anchored : prev.anchored,
    // absent: line-initial reference labels are citations (the default)
    labelsAsText: c.labelsAsText === true ? true : undefined,
    // a package without a profile was collated without one
    normalize:
      c.normalize && typeof c.normalize === 'object'
        ? Object.fromEntries(NORMALIZE_KEYS.map(k => [k, (c.normalize as Record<string, unknown>)[k] === true]))
        : undefined,
  };
}

/** Whitespace-separated word count without splitting the whole text into an array. */
/** The normalisation a collation with these settings applies to word forms (none for the semantic method, which compares no forms). */
const normOfConfig = (c: AnalysisConfig): NormalizeOptions | null =>
  c.algorithm === 'onnx-semantic' || !hasNormalization(c.normalize) ? null : { ...c.normalize };

function countWords(s: string): number {
  let n = 0;
  let inWord = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const ws = c === 32 || c === 10 || c === 9 || c === 13 || c === 0xa0 || c === 0x3000;
    if (!ws && !inWord) n++;
    inWord = !ws;
  }
  return n;
}

/** Above this many characters a witness is shown as a preview instead of a textarea:
 *  laying out a textarea with megabytes of text costs seconds on every page reflow. */
const LARGE_TEXT = 120_000;
/** Sessions with more tokens than this are stored without their result. */
const HISTORY_FULL_LIMIT = 120_000;
const PREVIEW_CHARS = 2_400;

const LargeTextPreview: React.FC<{ text: string; words: number; lang: Language; fontSize: number; tone: 'blue' | 'amber'; onEdit: () => void; testId: string }> = ({
  text,
  words,
  lang,
  fontSize,
  tone,
  onEdit,
  testId,
}) => (
  <div className="w-full h-44 border border-gray-200 rounded-md bg-gray-50/70 shadow-inner flex flex-col overflow-hidden" data-testid={testId}>
    <div className="relative flex-1 overflow-hidden px-3.5 pt-3 font-coptic leading-relaxed text-gray-700 whitespace-pre-wrap break-words" style={{ fontSize: `${fontSize}px` }} dir="auto">
      {text.slice(0, PREVIEW_CHARS)}
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-gray-50 to-transparent pointer-events-none" />
    </div>
    <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border-t border-gray-200 bg-white/80 text-[0.75rem] font-sans text-gray-500">
      <span className="flex-1 min-w-0">{tx(lang, 'lt.note', { c: fmtInt(lang, text.length), w: fmtInt(lang, words) })}</span>
      <button
        onClick={onEdit}
        className={`shrink-0 font-semibold ${tone === 'blue' ? 'text-blue-700 hover:text-blue-900' : 'text-amber-700 hover:text-amber-900'}`}
        title={tx(lang, 'lt.edit.title')}
        data-testid={`${testId}-edit`}
      >
        {tx(lang, 'lt.edit')}
      </button>
    </div>
  </div>
);

const ImportNoticeBar: React.FC<{ notice: ImportNotice; lang: Language; onDismiss: () => void; onSwitch?: () => void; testId?: string }> = ({ notice, lang, onDismiss, onSwitch, testId }) => (
  <div
    role={notice.tone === 'error' ? 'alert' : 'status'}
    data-testid={testId}
    className={`mt-1.5 px-2.5 py-1.5 rounded border text-[0.75rem] leading-snug font-sans flex items-start gap-2 ${
      notice.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-slate-200 bg-slate-50 text-slate-600'
    }`}
  >
    <span className="shrink-0 mt-px">{notice.tone === 'error' ? '⚠' : '✓'}</span>
    <span className="min-w-0 flex-1">
      <span className="font-semibold">{notice.text}</span>
      {notice.details.length > 0 && <span> — {notice.details.join(' · ')}</span>}
      {onSwitch && notice.tei && (
        <button onClick={onSwitch} className="ml-1.5 font-semibold text-academic-blue hover:underline underline-offset-2" data-testid="imp-switch">
          {tx(lang, notice.tei.reading === 'normalised' ? 'imp.useDiplomatic' : 'imp.useNormalised')}
        </button>
      )}
    </span>
    <button onClick={onDismiss} className="shrink-0 text-slate-500 hover:text-slate-700" aria-label={tx(lang, 'imp.dismiss')} title={tx(lang, 'imp.dismiss')}>
      ✕
    </button>
  </div>
);

const App: React.FC = () => {
  const [sourceText, setSourceText] = useState(() => INITIAL_SHARE.state?.a ?? '');
  const [targetText, setTargetText] = useState(() => INITIAL_SHARE.state?.b ?? '');
  const [config, setConfig] = useState<AnalysisConfig>(() => {
    let base: AnalysisConfig = { windowSize: 4, threshold: 60, algorithm: 'sia', scriptMode: 'auto', significance: 0.01, learn: true, anchored: true };
    // the last settings used in this browser
    try {
      const saved = localStorage.getItem('icoma-config');
      if (saved) base = sanitizeConfig(base, JSON.parse(saved));
    } catch {
      /* private mode or malformed: defaults */
    }
    // a shared link brings its own settings
    return INITIAL_SHARE.state?.c ? sanitizeConfig(base, INITIAL_SHARE.state.c) : base;
  });
  useEffect(() => {
    try {
      localStorage.setItem('icoma-config', JSON.stringify(config));
    } catch {
      /* storage unavailable */
    }
  }, [config]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [collationTrigger, setCollationTrigger] = useState(0);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [lang, setLang] = useState<Language>(initialLanguage);
  setChartLang(lang); // text drawn inside the SVG charts follows the interface language
  // Display settings persist across visits: text font and size, and the interface size (CSS --ui-scale)
  const displayPrefs = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('icoma-display') || '{}') as { fontSize?: number; fontFamily?: string; uiScale?: number };
    } catch {
      return {};
    }
  }, []);
  const [fontSize, setFontSize] = useState<number>(() => (typeof displayPrefs.fontSize === 'number' ? Math.min(24, Math.max(10, displayPrefs.fontSize)) : 14));
  const [fontFamily, setFontFamily] = useState<string>(() => displayPrefs.fontFamily || 'serif');
  const [uiScale, setUiScale] = useState<number>(() => (typeof displayPrefs.uiScale === 'number' && displayPrefs.uiScale >= 0.85 && displayPrefs.uiScale <= 1.4 ? displayPrefs.uiScale : 1));
  useEffect(() => {
    document.documentElement.style.setProperty('--ui-scale', String(uiScale));
    try {
      localStorage.setItem('icoma-display', JSON.stringify({ fontSize, fontFamily, uiScale }));
    } catch {
      /* storage unavailable */
    }
  }, [fontSize, fontFamily, uiScale]);
  useEffect(() => {
    // The page language drives screen readers, hyphenation and the CJK glyph forms (ja/zh/ko Han variants)
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);
  const [galleryZoom, setGalleryZoom] = useState<number>(1.0);
  const [activeHelpModal, setActiveHelpModal] = useState<string | null>(null);
  const closeHelp = useCallback(() => setActiveHelpModal(null), []);
  // The names the reader gave the witnesses ('' when none: shown as “Witness α / β” in the interface language)
  const [witnessAlphaName, setWitnessAlphaName] = useState<string>(() => INITIAL_SHARE.state?.an ?? '');
  const [witnessBetaName, setWitnessBetaName] = useState<string>(() => INITIAL_SHARE.state?.bn ?? '');
  /** The names shown (figures, reader, quick exports, History label). */
  const nameA = witnessName(lang, 'a', witnessAlphaName);
  const nameB = witnessName(lang, 'b', witnessBetaName);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [onnxProgress, setOnnxProgress] = useState<OnnxAnalysisProgress | null>(null);
  const [collationProgress, setCollationProgress] = useState<CollationProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [aiAnalysisResults, setAiAnalysisResults] = useState<any[]>([]);
  // A shared link opens straight into its comparison: the tour and the AI set-up wait for the next visit
  const [showOnboarding, setShowOnboarding] = useState(() => {
    if (INITIAL_SHARE.state) return false;
    try { return localStorage.getItem('icoma-onboarding-dismissed') !== 'true'; } catch { return true; }
  });
  // First-run AI provider screen: shown once, before the onboarding tour, unless a key is already in this tab
  const [apiSetup, setApiSetup] = useState<false | 'first-run' | 'settings'>(() =>
    !INITIAL_SHARE.state && setupFlag() === null && !keyStore.activeProvider() ? 'first-run' : false
  );
  const keyState = useKeyStore();
  const connectedProviders = (['claude', 'gemini', 'chatgpt', 'openrouter'] as const).filter(p => keyState.enabled[p] && keyState.keys[p].trim());
  const [inputCollapsed, setInputCollapsed] = useState(false);
  const { toasts, notify, dismiss: dismissToast } = useToasts();
  const [showPalette, setShowPalette] = useState(false);
  const readPref = (k: string, d: boolean) => {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : v === 'true';
    } catch {
      return d;
    }
  };
  const writePref = (k: string, v: boolean) => {
    try {
      localStorage.setItem(k, String(v));
    } catch {
      /* storage unavailable */
    }
  };
  /** Collapse the input and scroll to the results when a collation finishes. */
  const [autoCollapse, setAutoCollapseState] = useState(() => readPref('icoma-auto-collapse', true));
  const setAutoCollapse = (v: boolean) => {
    setAutoCollapseState(v);
    writePref('icoma-auto-collapse', v);
  };
  const [showAdvanced, setShowAdvancedState] = useState(() => readPref('icoma-advanced', false));
  const setShowAdvanced = (v: boolean) => {
    setShowAdvancedState(v);
    writePref('icoma-advanced', v);
  };
  const [aiOpenPref, setAiOpenPref] = useState<boolean | null>(() => {
    try {
      const v = localStorage.getItem('icoma-ai-open');
      return v === null ? null : v === 'true';
    } catch {
      return null;
    }
  });
  const setAiOpen = (v: boolean) => {
    setAiOpenPref(v);
    writePref('icoma-ai-open', v);
  };
  /** “Run again after each collation” in the AI panel: off unless the reader ticks it, so that texts are
   *  sent to a provider (and billed) only by the reader's own action (the author's answer of 2026-12-21). */
  const [aiAutoRun, setAiAutoRunState] = useState(() => readPref('icoma-ai-autorun', false));
  const setAiAutoRun = (v: boolean) => {
    setAiAutoRunState(v);
    writePref('icoma-ai-autorun', v);
  };
  const [draftRestored, setDraftRestored] = useState<number | null>(null);
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'overview' | 'reader' | 'charts' | 'findings'>('overview');
  // Zero-height marker just above the (sticky) result toolbar: its natural position, even while the toolbar is stuck
  const toolbarAnchorRef = useRef<HTMLDivElement>(null);
  const scrollToToolbar = useCallback((onlyIfPast: boolean) => {
    const a = toolbarAnchorRef.current;
    if (!a) return;
    const top = a.getBoundingClientRect().top + window.scrollY - 8;
    if (!onlyIfPast || window.scrollY > top + 1) window.scrollTo({ top: Math.max(0, top) });
  }, []);
  /** Switch result views; if the reader had scrolled past the toolbar, start the new view at its top. */
  const switchTab = useCallback((id: 'overview' | 'reader' | 'charts' | 'findings') => {
    const a = toolbarAnchorRef.current;
    const wasPast = !!a && window.scrollY > a.getBoundingClientRect().top + window.scrollY - 7;
    setActiveWorkspaceTab(id);
    if (!wasPast) return;
    // Charts size themselves after mounting, so settle the position once more after layout
    requestAnimationFrame(() => scrollToToolbar(false));
    window.setTimeout(() => scrollToToolbar(false), 250);
  }, [scrollToToolbar]);
  // Back-to-top button after a screen of scrolling
  const [showTop, setShowTop] = useState(false);
  // On phones the two floating buttons stand over the text, the figures' keys and the cards they float above:
  // they step aside while the page is scrolled down (reading on) and come back when it is scrolled up, at the
  // end of the page; reached by the keyboard they show themselves (they stay in the tab order).
  const [floatAside, setFloatAside] = useState(false);
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 639px)');
    let lastY = window.scrollY,
      down = 0,
      up = 0;
    const onScroll = () => {
      const y = window.scrollY;
      setShowTop(y > window.innerHeight * 1.2);
      const d = y - lastY;
      lastY = y;
      if (!narrow.matches) {
        down = up = 0;
        setFloatAside(false);
        return;
      }
      if (d > 0) {
        down += d;
        up = 0;
      } else if (d < 0) {
        up -= d;
        down = 0;
      }
      const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 8;
      if (atEnd || up > 24) setFloatAside(false);
      else if (down > 24) setFloatAside(true);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    narrow.addEventListener?.('change', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      narrow.removeEventListener?.('change', onScroll);
    };
  }, []);
  const findingsRef = useRef<HTMLDivElement>(null);
  const matchTableRef = useRef<HTMLDivElement>(null);
  const [matchSearch, setMatchSearch] = useState('');
  const [simFilter, setSimFilter] = useState<'all' | 'exact' | 'high' | 'low'>('all');
  // The scholar's review of the matches (accept / uncertain / reject + note), stored per pair of witnesses
  const [reviews, setReviews] = useState<Reviews>({});
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [excludeRejected, setExcludeRejected] = useState(true);
  const reviewHashRef = useRef<string | null>(null);
  const [sortBy, setSortBy] = useState<'similarity' | 'source' | 'target' | 'length' | 'evalue'>('similarity');
  const [detailModalMatch, setDetailModalMatch] = useState<Match | null>(null);
  const [activeExampleKey, setActiveExampleKey] = useState<string | null>(null);
  // long examples (complete texts) are fetched when chosen; the one in the editor is kept for its sources
  const [exampleLoading, setExampleLoading] = useState<string | null>(null);
  const [longExample, setLongExample] = useState<LongExample | null>(null);
  const exampleRequest = useRef(0);
  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);
  const packageInputRef = useRef<HTMLInputElement>(null);
  const lastImportRef = useRef<Partial<Record<'A' | 'B', File>>>({});
  const [importNotice, setImportNotice] = useState<Partial<Record<'A' | 'B' | 'session', ImportNotice>>>({});
  const [dragSide, setDragSide] = useState<'A' | 'B' | null>(null);
  const [pendingRun, setPendingRun] = useState(false);
  /** After a shared link has been opened, the AI analysis waits for the reader to start it
   *  (a link must not spend the reader's AI credit by itself); the next collation they run lifts it. */
  const [aiHold, setAiHold] = useState(false);
  /** Long texts are shown as a preview unless the user asks to edit them in full. */
  const [editFull, setEditFull] = useState<{ A: boolean; B: boolean }>({ A: false, B: false });
  const readerRowRef = useRef<HTMLDivElement>(null);
  const synopsisRef = useRef<HTMLDivElement>(null);

  // Close report menu on outside click

  // Refs for chart containers (fullscreen + download)
  const alignmentFlowRef = useRef<HTMLDivElement>(null);
  const histogramRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<HTMLDivElement>(null);
  const dispersionRef = useRef<HTMLDivElement>(null);
  const heatmapRef = useRef<HTMLDivElement>(null);
  const circularArcRef = useRef<HTMLDivElement>(null);
  const densityLandscapeRef = useRef<HTMLDivElement>(null);
  const collationExplorerRef = useRef<HTMLDivElement>(null);
  const matchGalleryScrollRef = useRef<HTMLDivElement>(null);
  const matchGalleryContainerRef = useRef<HTMLDivElement>(null);
  const [galleryFullscreen, setGalleryFullscreen] = useState(false);

  /** History entries for very large results drop the word-level alignments
   *  (the heaviest part) so IndexedDB writes stay fast; everything else is kept. */
  const compactForHistory = (res: AnalysisResult): AnalysisResult =>
    res.tokensA.length + res.tokensB.length > 40000 || res.alignments.length > 50000 ? { ...res, alignments: [] } : res;

  const saveToHistory = (res: AnalysisResult) => {
    // Written when the browser is idle, after the results have painted. Very long
    // witnesses keep texts, settings and a summary only; restoring re-runs the collation.
    const big = res.tokensA.length + res.tokensB.length > HISTORY_FULL_LIMIT;
    const session = {
      timestamp: Date.now(),
      label: `${nameA} ↔ ${nameB} — ${new Date().toLocaleString()}`,
      witnessAlphaName,
      witnessBetaName,
      sourceText,
      targetText,
      config,
      ...(big
        ? { summary: { matches: res.matches.length, meanSimilarity: res.stats.meanSimilarity, tokensA: res.tokensA.length, tokensB: res.tokensB.length } }
        : { result: compactForHistory(res) }),
    };
    // the history keeps the newest results only (historyDB: RESULT_BUDGET); older sessions keep their texts
    const write = () => saveSessionBounded(session).catch(e => console.warn('Auto-save failed:', e));
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(write, { timeout: 4000 });
    else setTimeout(write, 1500);
  };

  const openAISettings = useCallback(() => setApiSetup('settings'), []);

  /** Select a match and bring the parallel reader into view. */
  const locateInReader = useCallback((m: Match) => {
    setSelectedMatch(m);
    requestAnimationFrame(() => readerRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, []);

  /** Put the cursor in the reader's find box (switching to a view that shows the reader). */
  const focusReaderFind = useCallback(() => {
    const tab = activeTabRef.current;
    if (tab !== 'overview' && tab !== 'reader') setActiveWorkspaceTab('reader');
    window.setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('[data-testid=reader-find]');
      if (!el) return;
      el.scrollIntoView({ block: 'center' });
      el.focus({ preventScroll: true });
      el.select();
    }, 80);
  }, []);

  /** The place the reader was last asked to go to (the command palette's “Go to …”): the first token range of the
   *  place in each witness that has it; `n` changes on every request, so going to the same place again scrolls again. */
  const [readerGoto, setReaderGoto] = useState<ReaderGoto | null>(null);
  const goToPlace = useCallback((f: MatchFilter) => {
    const first = (side: 'A' | 'B') => f.places.find(p => p.side === side)?.ranges[0] ?? null;
    const tab = activeTabRef.current;
    if (tab !== 'overview' && tab !== 'reader') setActiveWorkspaceTab('reader');
    const a = first('A');
    const b = first('B');
    // a place asked of both witnesses (no siglum) that one of them lacks: the reader says so
    const both = !/^[αβ](?:\s|\d)/.test(f.query);
    const missing = both && !a ? 'α' : both && !b ? 'β' : null;
    setReaderGoto(g => ({ a, b, missing, label: f.places.map(x => `${x.side === 'A' ? 'α' : 'β'} ${x.label}`).join(' · '), n: (g?.n ?? 0) + 1 }));
    requestAnimationFrame(() => requestAnimationFrame(() => readerRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  }, []);
  const clearReaderGoto = useCallback(() => setReaderGoto(null), []);

  const inspectMatch = useCallback((m: Match) => {
    setSelectedMatch(m);
    setDetailModalMatch(m);
  }, []);

  const cancelAnalysis = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  /** The normalisation each result was collated with (the reader's search “As collated” compares as it did). */
  const resultNorms = useRef(new WeakMap<AnalysisResult, NormalizeOptions | null>());

  /** Why the last collation failed (shown above the texts until the next run or until closed). */
  const [runError, setRunError] = useState<{ kind: RunErrorKind; message: string } | null>(null);
  const runErrorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (runError) runErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [runError]);

  const performAnalysis = useCallback(async () => {
    if (!sourceText || !targetText) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsProcessing(true);
    setRunError(null);
    setOnnxProgress(null);
    setCollationProgress({ fraction: 0, phase: 'Starting' });

    try {
      let res: AnalysisResult;
      if (config.algorithm === 'onnx-semantic') {
        const onnx = await runOnnxAnalysis(
          sourceText, targetText,
          config.windowSize, config.threshold,
          (p) => setOnnxProgress(p),
          controller.signal,
          { labelsAsText: config.labelsAsText }
        );
        const totalSim = onnx.matches.reduce((sum, m) => sum + m.similarity, 0);
        const covered = new Uint8Array(onnx.tokensA.length);
        onnx.matches.forEach(m => {
          for (let i = m.sourcePosition; i < Math.min(onnx.tokensA.length, m.sourcePosition + (m.length || config.windowSize)); i++) covered[i] = 1;
        });
        let coveredCount = 0;
        covered.forEach(v => (coveredCount += v));
        res = {
          tokensA: onnx.tokensA,
          tokensB: onnx.tokensB,
          matches: onnx.matches,
          alignments: [],
          stats: {
            meanSimilarity: onnx.matches.length ? totalSim / onnx.matches.length : 0,
            coverage: onnx.tokensA.length ? (coveredCount / onnx.tokensA.length) * 100 : 0,
            totalAlignments: onnx.matches.length,
            uniqueNgrams: new Set(onnx.matches.map(m => m.sourcePhrase)).size,
            engine: onnx.engine,
          },
        };
      } else {
        res = await runCollation(sourceText, targetText, config, {
          signal: controller.signal,
          onProgress: p => setCollationProgress(p),
        });
      }
      if (controller.signal.aborted) return;
      resultNorms.current.set(res, normOfConfig(config));
      setResult(res);
      setSelectedMatch(null);
      setCollationTrigger(prev => prev + 1);
      saveToHistory(res);
      if (autoCollapse) {
        setInputCollapsed(true);
        // once the results have rendered
        setTimeout(() => resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        console.error('Collation failed:', err);
        const message = String((err as Error)?.message || err || '');
        setRunError({ kind: classifyRunError(message), message });
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsProcessing(false);
      setOnnxProgress(null);
      setCollationProgress(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceText, targetText, config, witnessAlphaName, witnessBetaName, nameA, nameB, lang, autoCollapse]);

  /** A collation the reader starts (button, shortcut, palette): the AI analysis may follow again. */
  const runByUser = useCallback(() => {
    setAiHold(false);
    performAnalysis();
  }, [performAnalysis]);

  const handleSaveSession = useCallback(async () => {
    if (!result) return;
    const label = `${nameA} ↔ ${nameB} — ${new Date().toLocaleString()}`;
    try {
      await saveSessionBounded({
        timestamp: Date.now(),
        label,
        kept: true, // saved by the reader: its result is never given up
        witnessAlphaName,
        witnessBetaName,
        sourceText,
        targetText,
        config,
        ...(result.tokensA.length + result.tokensB.length > HISTORY_FULL_LIMIT
          ? { summary: { matches: result.matches.length, meanSimilarity: result.stats.meanSimilarity, tokensA: result.tokensA.length, tokensB: result.tokensB.length } }
          : { result: compactForHistory(result) }),
        ...(Object.keys(reviews).length
          ? { reviews, ...(result.stats.engine?.labels ? { reviewsLabelFree: true } : {}), ...(result.stats.engine?.marks ? { reviewsMarkFree: true } : {}) }
          : {}),
      });
      notify(t(lang, 'Session saved to history'), { label: t(lang, 'History'), run: () => setIsHistoryOpen(true) });
    } catch (err) {
      console.error('Failed to save session:', err);
      notify(tx(lang, 'hist.saveFailed'), undefined, 9000, 'history-error');
    }
  }, [result, witnessAlphaName, witnessBetaName, nameA, nameB, sourceText, targetText, config, lang, reviews]);

  const handleLoadSession = useCallback((session: HistorySession) => {
    if (session.reviews && Object.keys(session.reviews).length) {
      // the review counts tokens as the collation it was made on did
      const labelFree = session.result ? !!session.result.stats.engine?.labels : !!session.reviewsLabelFree;
      const markFree = session.result ? !!session.result.stats.engine?.marks : !!session.reviewsMarkFree;
      saveReviews(reviewStoreKey(session.sourceText, session.targetText, labelFree, markFree), session.reviews);
    }
    reviewHashRef.current = null; // load the reviews of the restored pair
    setAiHold(false);
    setSourceText(session.sourceText);
    setTargetText(session.targetText);
    setConfig(session.config);
    // “Source Text” / “Target Text”, the defaults of ICoMa ≤ 3.13.5, are no names (witnessName.ts)
    setWitnessAlphaName(ownName('a', session.witnessAlphaName));
    setWitnessBetaName(ownName('b', session.witnessBetaName));
    setSelectedMatch(null);
    setEditFull({ A: false, B: false });
    if (session.result) {
      resultNorms.current.set(session.result, normOfConfig(session.config));
      setResult(session.result);
      setCollationTrigger(prev => prev + 1);
    } else {
      setResult(null);
      setPendingRun(true); // stored without its result: collate again
    }
  }, []);

  // ── Export: figures are captured from the chart views, switching to them briefly if needed ──
  const [showExport, setShowExport] = useState(false);
  const activeTabRef = useRef(activeWorkspaceTab);
  activeTabRef.current = activeWorkspaceTab;
  const captureFigures = useCallback(async (onStatus: (s: string) => void): Promise<Figure[]> => {
    const prev = activeTabRef.current;
    const switched = prev !== 'overview' && prev !== 'charts';
    if (switched) {
      setActiveWorkspaceTab('charts');
      await new Promise(r => setTimeout(r, 900)); // let the charts mount and settle
    }
    const panels: { ref: React.RefObject<HTMLDivElement | null>; slug: string; label: string }[] = [
      { ref: alignmentFlowRef, slug: 'alignment-flow', label: 'Macro-Level Alignment Flow' },
      { ref: circularArcRef, slug: 'circular-arc', label: 'Circular Intertextuality Diagram' },
      { ref: heatmapRef, slug: 'heatmap', label: 'Position Correspondence (Heatmap)' },
      { ref: densityLandscapeRef, slug: 'density', label: 'Reuse Density & Structural Landscape' },
      { ref: collationExplorerRef, slug: 'explorer', label: 'Length vs. Similarity & Drift Explorer' },
      { ref: histogramRef, slug: 'histogram', label: 'Similarity Distribution' },
      { ref: networkRef, slug: 'network', label: 'Cluster View (Network Graph)' },
      { ref: dispersionRef, slug: 'dispersion', label: 'Witness Dispersion' },
    ];
    const figures: Figure[] = [];
    for (let i = 0; i < panels.length; i++) {
      const { ref, slug, label } = panels[i];
      onStatus(`${i + 1}/${panels.length}`);
      if (!ref.current) continue;
      try {
        const f = await captureFigure(ref.current, slug, label);
        if (f) figures.push(f);
      } catch (e) {
        console.warn('[ICoMa] figure capture failed', slug, e);
      }
    }
    if (switched) setActiveWorkspaceTab(prev);
    return figures;
  }, []);

  // ── Review and references ─────────────────────────────────────────────────
  // A new result: remember the texts it was computed from (for line references) and
  // load the reviews stored for this pair of witnesses.
  // The texts a result was computed from, captured in the render that first shows it
  // (no extra render: long witnesses make every render of the reader count).
  const resultTextsRef = useRef<{ r: AnalysisResult | null; a: string; b: string; norm: NormalizeOptions | null }>({ r: null, a: '', b: '', norm: null });
  if (resultTextsRef.current.r !== result)
    resultTextsRef.current = {
      r: result,
      a: sourceText,
      b: targetText,
      // recorded when the result was made (settings changed during a run do not count); else the settings shown with it
      norm: result && resultNorms.current.has(result) ? resultNorms.current.get(result)! : normOfConfig(config),
    };
  const resultNorm = resultTextsRef.current.norm;
  const latestConfig = useRef(config);
  latestConfig.current = config;
  useEffect(() => {
    if (!result) return;
    const { a, b } = resultTextsRef.current;
    // Reviews are keyed by token positions: those of results that leave the reference labels
    // out are kept apart from those that count the labels as words.
    const labels = result.stats.engine?.labels;
    // … and those that leave the paragraph marks ○ at line edges out (3.14.12) from those that counted them
    const marks = result.stats.engine?.marks;
    const h = reviewStoreKey(a, b, !!labels, !!marks);
    if (h !== reviewHashRef.current) {
      reviewHashRef.current = h;
      let loaded = loadReviews(h);
      if (Object.keys(loaded).length === 0 && marks) {
        // Nothing reviewed without the marks yet: carry over what was reviewed while ICoMa (≤ 3.14.11)
        // counted them as words, in this way of counting the labels or the other, or without the marks
        // in the other way of counting the labels.
        try {
          const cfg = latestConfig.current;
          const side = (text: string, engineTokens: number) => {
            const nfc = text.normalize('NFC');
            const all = tokenize(text, cfg.scriptMode, cfg.normalize, { keepMarks: true });
            const lab = labelTokenMask(nfc, all);
            const mk = paragraphMarkMask(nfc, all);
            const count = (m: Uint8Array | null) => (m ? m.reduce((n, v) => n + v, 0) : 0);
            const out = (withLabels: boolean, withMarks: boolean) => unionMask(withLabels ? null : lab, withMarks ? null : mk);
            // only where the present tokens are found exactly as the engine made them
            const ok = all.length - count(out(!labels, false)) === engineTokens;
            return { out, ok };
          };
          const sa = side(a, result.tokensA.length);
          const sb = side(b, result.tokensB.length);
          if (sa.ok && sb.ok) {
            const toA = sa.out(!labels, false);
            const toB = sb.out(!labels, false);
            for (const [labelFree, markFree] of [[!!labels, false], [!labels, true], [!labels, false]] as const) {
              const stored = loadReviews(reviewStoreKey(a, b, labelFree, markFree));
              if (!Object.keys(stored).length) continue;
              loaded = carryReviews(stored, sa.out(!labelFree, !markFree), sb.out(!labelFree, !markFree), toA, toB);
              if (Object.keys(loaded).length) break;
            }
          }
        } catch {
          /* the reviews stay where they are */
        }
      }
      if (Object.keys(loaded).length === 0 && !marks) {
        // Nothing reviewed in this way of counting yet: carry over what was reviewed in the
        // other (ICoMa ≤ 3.9 counted the labels; so does "collate labels as text").
        const other = loadReviews(reviewStoreKey(a, b, !labels));
        if (Object.keys(other).length) {
          try {
            const cfg = latestConfig.current;
            const all = (text: string) => {
              const nfc = text.normalize('NFC');
              return { nfc, tokens: cfg.algorithm === 'onnx-semantic' ? simpleTokenize(nfc) : tokenize(text, cfg.scriptMode, cfg.normalize) };
            };
            if (labels) {
              const ta = all(a);
              const tb = all(b);
              const ma = labelTokenMask(ta.nfc, ta.tokens);
              const mb = labelTokenMask(tb.nfc, tb.tokens);
              const count = (m: Uint8Array | null) => (m ? m.reduce((n, v) => n + v, 0) : 0);
              // only where the labels are found exactly as the engine found them
              if (count(ma) === labels.a && count(mb) === labels.b && ta.tokens.length - labels.a === result.tokensA.length && tb.tokens.length - labels.b === result.tokensB.length)
                loaded = remapReviews(other, ma, mb, 'drop');
            } else {
              const ma = labelTokenMask(a.normalize('NFC'), result.tokensA);
              const mb = labelTokenMask(b.normalize('NFC'), result.tokensB);
              if (ma || mb) loaded = remapReviews(other, ma, mb, 'restore');
            }
          } catch {
            /* the reviews stay where they are */
          }
        }
      }
      // nothing stored and nothing shown: keep the same object, so nothing re-renders
      setReviews(prev => (Object.keys(prev).length === 0 && Object.keys(loaded).length === 0 ? prev : loaded));
    }
  }, [result]);
  const reviewStoreWarned = useRef(false);
  useEffect(() => {
    const h = reviewHashRef.current;
    if (!h) return;
    const id = window.setTimeout(() => {
      // storage full or blocked: the verdicts last only as long as the page; say so once
      if (!saveReviews(h, reviews) && Object.keys(reviews).length > 0 && !reviewStoreWarned.current) {
        reviewStoreWarned.current = true;
        notify(tx(lang, 'rv.storeFailed'), { label: tx(lang, 'xc.title'), run: () => setShowExport(true) }, 16000, 'review-store');
      }
    }, 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviews]);
  const refA = useMemo(() => (result ? buildRefIndex(resultTextsRef.current.a, result.tokensA) : null), [result]);
  const refB = useMemo(() => (result ? buildRefIndex(resultTextsRef.current.b, result.tokensB) : null), [result]);
  /** The filter of the matches: words (case and diacritics ignored) or a place (1:3, l. 12, β 31). */
  const matchFilter = useMemo(
    () => (result ? buildMatchFilter(matchSearch, refA, refB, result.tokensA.length, result.tokensB.length) : null),
    [result, matchSearch, refA, refB]
  );
  /** Matches that pass the filter of the matches alone (for its note). */
  const matchFilterCount = useMemo(() => (result && matchFilter ? result.matches.reduce((n, m) => n + (matchFilter.test(m) ? 1 : 0), 0) : 0), [result, matchFilter]);
  // Only a review filter makes the list depend on the reviews (a verdict must not recompute the findings)
  const reviewsForFilter = reviewFilter === 'all' ? null : reviews;
  const sortedMatches = useMemo(() => {
    if (!result) return [];
    let list = [...result.matches];
    if (simFilter === 'exact') list = list.filter(m => m.similarity >= 95);
    else if (simFilter === 'high') list = list.filter(m => m.similarity >= 80 && m.similarity < 95);
    else if (simFilter === 'low') list = list.filter(m => m.similarity < 80);

    if (matchFilter) list = list.filter(m => matchFilter.test(m));
    if (reviewFilter !== 'all' && reviewsForFilter) list = list.filter(m => passesReview(m, reviewsForFilter, reviewFilter));

    if (sortBy === 'similarity') list.sort((a, b) => b.similarity - a.similarity);
    else if (sortBy === 'source') list.sort((a, b) => a.sourcePosition - b.sourcePosition);
    else if (sortBy === 'target') list.sort((a, b) => a.targetPosition - b.targetPosition);
    else if (sortBy === 'length') list.sort((a, b) => (b.length || 0) - (a.length || 0) || b.similarity - a.similarity);
    else if (sortBy === 'evalue') list.sort((a, b) => (a.evalue ?? Infinity) - (b.evalue ?? Infinity) || b.similarity - a.similarity);

    return list;
  }, [result, simFilter, matchFilter, sortBy, reviewFilter, reviewsForFilter]);

  /** The labels a witness cites by are words of this result (earlier versions; "collate as text"). */
  const labelsAreTokens = useMemo(
    () => ({
      a: !!result && refA?.kind === 'label' && !!labelTokenMask(resultTextsRef.current.a.normalize('NFC'), result.tokensA),
      b: !!result && refB?.kind === 'label' && !!labelTokenMask(resultTextsRef.current.b.normalize('NFC'), result.tokensB),
    }),
    [result, refA, refB]
  );
  const setReview = useCallback((m: Match, patch: Partial<Omit<Review, 't'>>) => {
    setReviews(prev => {
      const k = matchKey(m);
      const next: Review = { ...(prev[k] ?? { t: 0 }), ...patch, t: Date.now() };
      if (!next.v) delete next.v;
      if (!next.note) delete next.note;
      const out = { ...prev };
      if (!next.v && !next.note) delete out[k];
      else out[k] = next;
      return out;
    });
  }, []);
  const reviewCounts = useMemo(() => (result ? countReviews(result.matches, reviews) : null), [result, reviews]);
  const workspace = useMemo<Workspace>(() => ({ refA, refB, norm: resultNorm, reviews, setReview }), [refA, refB, resultNorm, reviews, setReview]);

  // Passage-level findings follow the current filter; deferred so typing in the
  // search box never waits for them.
  const deferredMatches = useDeferredValue(sortedMatches);
  const insights = useMemo(
    () => (result ? computeInsights(deferredMatches, result.tokensA, result.tokensB) : null),
    [deferredMatches, result]
  );
  // ICoMa's findings for the AI analysis, built only when an analysis is started
  const aiEvidence = useCallback(
    () => (insights && result && insights.passages.length ? buildEvidence(insights, result.tokensA, result.tokensB) : undefined),
    [insights, result]
  );

  const exportScope = useMemo(() => {
    const parts: string[] = [];
    if (simFilter !== 'all') parts.push(`similarity ${simFilter === 'exact' ? '≥95%' : simFilter === 'high' ? '80–94%' : '<80%'}`);
    if (matchSearch.trim()) parts.push(`search "${matchSearch.trim()}"`);
    if (reviewFilter !== 'all') parts.push(`review: ${reviewFilter === 'open' ? 'not yet reviewed' : reviewFilter === 'yes' ? 'accepted' : reviewFilter === 'maybe' ? 'uncertain' : 'rejected'}`);
    return parts.length ? `filtered: ${parts.join(', ')}` : undefined;
  }, [simFilter, matchSearch, reviewFilter]);
  /** The same filter as data, which the reports put in their own language (the note above stays in the data files). */
  const exportFilter = useMemo<ExportScope['filter']>(() => {
    const f: NonNullable<ExportScope['filter']> = {};
    if (simFilter !== 'all') f.sim = simFilter;
    if (matchSearch.trim()) f.search = matchSearch.trim();
    if (reviewFilter !== 'all') f.review = reviewFilter;
    return Object.keys(f).length ? f : undefined;
  }, [simFilter, matchSearch, reviewFilter]);
  /** Matches that go into exports: the current list, without rejected matches unless asked to keep them. */
  const dropRejected = useCallback(
    (list: readonly Match[]) => (excludeRejected && reviewCounts?.no ? list.filter(m => reviews[matchKey(m)]?.v !== 'no') : list),
    [excludeRejected, reviewCounts, reviews]
  );
  const reviewNote = useCallback(
    (list: readonly Match[], kept: readonly Match[]) => {
      if (!reviewCounts?.reviewed) return undefined;
      const c = countReviews(list, reviews);
      const dropped = list.length - kept.length;
      return `review: ${c.reviewed} of ${c.total} matches reviewed (${c.yes} accepted, ${c.maybe} uncertain, ${c.no} rejected)${dropped ? `; ${dropped} rejected left out` : ''}`;
    },
    [reviewCounts, reviews]
  );
  const reviewScope = useCallback(
    (list: readonly Match[], kept: readonly Match[]): ExportScope['review'] =>
      reviewCounts?.reviewed ? { counts: countReviews(list, reviews), dropped: list.length - kept.length } : undefined,
    [reviewCounts, reviews]
  );

  // Quick exports from the match table: current filter, no figures
  const quickExport = useCallback(
    async (format: ExportFormat) => {
      if (!result || !insights) return;
      try {
        const kept = dropRejected(sortedMatches);
        const ins = kept === sortedMatches ? insights : computeInsights(kept, result.tokensA, result.tokensB);
        const notes = [exportScope, reviewNote(sortedMatches, kept)].filter(Boolean);
        const model = buildReportModel({
          lang,
          witnessA: nameA,
          witnessB: nameB,
          witnessNamed: { a: !!witnessAlphaName.trim(), b: !!witnessBetaName.trim() },
          textA: sourceText,
          textB: targetText,
          config,
          result,
          matches: kept,
          scopeNote: notes.length ? notes.join('; ') : undefined,
          scope: { filter: exportFilter, review: reviewScope(sortedMatches, kept) },
          insights: ins,
          figures: [],
          ai: aiAnalysisResults,
          refA,
          refB,
          reviews,
        });
        const diffs = format === 'csv-matches' ? new Map() : passageDiffs(ins.passages, result.tokensA, result.tokensB);
        saveBlob(await produce(format, { model, diffs, stem: safeStem(nameA, nameB) }));
      } catch (e) {
        console.error('Export failed:', e);
        notify(tx(lang, 'xc.failed', { msg: (e as Error)?.message || String(e) }), undefined, 12000, 'export-error');
      }
    },
    [result, insights, lang, witnessAlphaName, witnessBetaName, nameA, nameB, sourceText, targetText, config, sortedMatches, exportScope, exportFilter, aiAnalysisResults, dropRejected, reviewNote, reviewScope, refA, refB, reviews]
  );
  const exportActions = useMemo(
    () => [
      { key: 'csv', label: tx(lang, 'export.csv'), run: () => quickExport('csv-matches') },
      { key: 'xlsx', label: 'Excel', run: () => quickExport('xlsx') },
      { key: 'tei', label: tx(lang, 'export.tei'), title: tx(lang, 'xc.tei.d'), run: () => quickExport('tei') },
      { key: 'more', label: `${tx(lang, 'xc.open')} …`, title: tx(lang, 'xc.sub'), run: () => setShowExport(true) },
    ],
    [lang, quickExport]
  );

  const selectedMatchIdx = useMemo(() => {
    if (!selectedMatch) return -1;
    return sortedMatches.findIndex(
      m => m === selectedMatch || (m.sourcePosition === selectedMatch.sourcePosition && m.targetPosition === selectedMatch.targetPosition && m.sourcePhrase === selectedMatch.sourcePhrase)
    );
  }, [selectedMatch, sortedMatches]);

  const handleStepMatch = useCallback((dir: -1 | 1) => {
    if (sortedMatches.length === 0) return;
    if (selectedMatchIdx < 0) {
      setSelectedMatch(dir === 1 ? sortedMatches[0] : sortedMatches[sortedMatches.length - 1]);
    } else {
      const nextIdx = (selectedMatchIdx + dir + sortedMatches.length) % sortedMatches.length;
      setSelectedMatch(sortedMatches[nextIdx]);
    }
  }, [sortedMatches, selectedMatchIdx]);

  /** Review the selected match (Y / U / N) and move on to the next one in the list. */
  const reviewSelected = useCallback(
    (v: Verdict) => {
      if (selectedMatchIdx < 0) return;
      const m = sortedMatches[selectedMatchIdx];
      const next = sortedMatches[selectedMatchIdx + 1] ?? (reviewFilter !== 'all' ? sortedMatches[selectedMatchIdx - 1] : undefined);
      setReview(m, { v });
      if (next) setSelectedMatch(next);
    },
    [selectedMatchIdx, sortedMatches, reviewFilter, setReview]
  );

  const handleSwapTexts = () => {
    setSourceText(targetText);
    setTargetText(sourceText);
    setWitnessAlphaName(witnessBetaName);
    setWitnessBetaName(witnessAlphaName);
    setImportNotice(prev => ({ ...prev, A: prev.B, B: prev.A }));
    setEditFull(s => ({ A: s.B, B: s.A }));
    lastImportRef.current = { A: lastImportRef.current.B, B: lastImportRef.current.A };
  };

  // ── Import: TXT/MD/CSV (encoding detected), TEI/XML, HTML, DOCX, ODT, and ICoMa packages ──
  const importNoteText = useCallback(
    (n: ImportNote) => tx(lang, n.key, { n: n.n !== undefined ? fmtInt(lang, n.n) : '', v: n.v ?? '' }),
    [lang]
  );

  const applySession = useCallback(
    (s: ImportedSession) => {
      setAiHold(false);
      setSourceText(s.witnessA.text);
      setTargetText(s.witnessB.text);
      setWitnessAlphaName(s.witnessA.name);
      setWitnessBetaName(s.witnessB.name);
      setEditFull({ A: false, B: false });
      if (s.config) setConfig(prev => sanitizeConfig(prev, s.config));
      if (s.reviews && Object.keys(s.reviews).length) {
        saveReviews(reviewStoreKey(s.witnessA.text, s.witnessB.text, !!s.reviewsLabelFree, !!s.reviewsMarkFree), s.reviews);
        reviewHashRef.current = null; // reload them when the collation has run
      }
      setActiveExampleKey(null);
      lastImportRef.current = {};
      setImportNotice({ session: { tone: 'ok', text: tx(lang, 'imp.session', { v: s.version ?? '' }), details: [] } });
      setPendingRun(true);
    },
    [lang]
  );

  // ── The history stays light: results beyond the budget are given up once the page is idle (3.13.1) ──
  useEffect(() => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const prune = () => void pruneResults().catch(e => console.warn('[ICoMa] history: could not give up old results', e));
    const id = ric ? ric(prune, { timeout: 10000 }) : window.setTimeout(prune, 4000);
    return () => {
      const cic = (window as unknown as { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(id);
      else window.clearTimeout(id);
    };
  }, []);

  // ── A newer version than the one last seen in this browser: say so once, with the changelog a click away ──
  useEffect(() => {
    try {
      const seen = localStorage.getItem('icoma-seen-version');
      if (seen && seen !== ICOMA_VERSION) {
        notify(tx(lang, 'ui.updated', { v: ICOMA_VERSION }), { label: tx(lang, 'ui.whatsNew'), run: () => setIsChangelogOpen(true) }, 14000, 'update');
      }
      localStorage.setItem('icoma-seen-version', ICOMA_VERSION);
    } catch {
      /* storage unavailable */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Shared link (#c=…): open the comparison it carries, then collate ──
  const latestTexts = useRef({ a: sourceText, b: targetText, an: witnessAlphaName, bn: witnessBetaName });
  latestTexts.current = { a: sourceText, b: targetText, an: witnessAlphaName, bn: witnessBetaName };
  const applyShared = useCallback(
    (st: SharedState, alreadyInState: boolean, startup = alreadyInState) => {
      // What the link replaces — the texts in the editor, or (when the app opens from the link) the
      // draft kept in this browser — can be brought back from the notice.
      let prev: { a: string; b: string; an?: string; bn?: string } | null = null;
      if (startup) {
        try {
          const d = JSON.parse(localStorage.getItem('icoma-draft') || 'null') as { a?: string; b?: string; an?: string; bn?: string } | null;
          if (d && (d.a || d.b)) prev = { a: d.a ?? '', b: d.b ?? '', an: d.an, bn: d.bn };
        } catch {
          /* no draft */
        }
      } else if (latestTexts.current.a || latestTexts.current.b) prev = { ...latestTexts.current };
      if (prev && prev.a === st.a && prev.b === st.b) prev = null;
      if (!alreadyInState) {
        setSourceText(st.a);
        setTargetText(st.b);
        setWitnessAlphaName(st.an);
        setWitnessBetaName(st.bn);
        if (st.c) setConfig(prev => sanitizeConfig(prev, st.c!));
        setSelectedMatch(null);
        setResult(null);
        setInputCollapsed(false);
      }
      setEditFull({ A: false, B: false });
      if (st.r) {
        saveReviews(reviewStoreKey(st.a, st.b, st.x === 1, st.o === 1), st.r);
        reviewHashRef.current = null; // load them when the collation has run
      }
      setActiveExampleKey(null);
      lastImportRef.current = {};
      setDraftRestored(null);
      setAiHold(true);
      const reviewed = st.r ? Object.keys(st.r).length : 0;
      setImportNotice({
        session: {
          tone: 'ok',
          text: tx(lang, 'share.loaded'),
          details: [...(reviewed ? [tx(lang, 'share.loaded.reviews', { n: fmtInt(lang, reviewed) })] : []), ...(keyStore.activeProvider() ? [tx(lang, 'share.aiHold')] : [])],
        },
      });
      const back = prev;
      notify(
        tx(lang, 'share.opened', { a: witnessName(lang, 'a', st.an), b: witnessName(lang, 'b', st.bn) }),
        back
          ? {
              label: tx(lang, 'share.restorePrev'),
              run: () => {
                abortRef.current?.abort();
                setPendingRun(false);
                setResult(null);
                setSelectedMatch(null);
                setInputCollapsed(false);
                setImportNotice({});
                setSourceText(back.a);
                setTargetText(back.b);
                if (back.an !== undefined) setWitnessAlphaName(ownName('a', back.an));
                if (back.bn !== undefined) setWitnessBetaName(ownName('b', back.bn));
              },
            }
          : undefined,
        back ? 20000 : 7000,
        'share'
      );
      setPendingRun(!!(st.a && st.b));
    },
    [lang, notify]
  );
  useEffect(() => {
    const clearHash = () => {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        /* sandboxed frame: the fragment stays */
      }
    };
    const bad = () => setImportNotice({ session: { tone: 'error', text: tx(lang, 'share.bad'), details: [] } });
    // a link to a long example carries no text: fetch it, then open the comparison as usual
    const withExample = (st: SharedState, startup: boolean) => {
      const id = st.e!;
      const ticket = ++exampleRequest.current;
      setExampleLoading(id);
      fetchLongExample(id)
        .then(ex => {
          if (ticket !== exampleRequest.current) return;
          applyShared({ ...st, a: ex.a, b: ex.b }, false, startup);
          setLongExample(ex);
          setActiveExampleKey(ex.id);
        })
        .catch(err => {
          console.warn('[ICoMa] example of the link not loaded', err);
          if (ticket === exampleRequest.current) setImportNotice({ session: { tone: 'error', text: tx(lang, 'ex.loadFailed', { name: longExampleMeta(id)?.label ?? id }), details: [] } });
        })
        .finally(() => {
          if (ticket === exampleRequest.current) setExampleLoading(null);
        });
    };
    if (INITIAL_SHARE.state) {
      if (INITIAL_SHARE.state.e) withExample(INITIAL_SHARE.state, true);
      else applyShared(INITIAL_SHARE.state, true);
      clearHash();
    } else if (INITIAL_SHARE.bad) {
      bad();
      clearHash();
    }
    // a link pasted into the address bar of the open app
    const onHash = () => {
      const param = readShareParam(window.location.hash);
      if (!param) return;
      const st = decodeShare(param);
      if (st?.e) withExample(st, false);
      else if (st) applyShared(st, false);
      else bad();
      clearHash();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The address that carries this comparison, or why there is none. */
  const makeShareLink = useCallback((): { url?: string; text: string; ok: boolean } => {
    if (!sourceText || !targetText) return { ok: false, text: tx(lang, 'share.needTexts') };
    const tooLong = (n: number) => ({ ok: false, text: tx(lang, 'share.tooLong', { n: fmtInt(lang, n) }) });
    const isExample = !!longExample && sourceText === longExample.a && targetText === longExample.b;
    if (!isExample && sourceText.length + targetText.length > SHARE_TEXT_MAX) return tooLong(sourceText.length + targetText.length);
    // the review belongs in the link only while it is that of these very texts
    const labelFree = !!result?.stats.engine?.labels;
    const markFree = !!result?.stats.engine?.marks;
    const mine =
      reviewHashRef.current !== null && reviewHashRef.current === reviewStoreKey(sourceText, targetText, labelFree, markFree) && Object.keys(reviews).length > 0;
    // the texts of a long example need not travel: the link names the example
    const example = longExample && sourceText === longExample.a && targetText === longExample.b ? longExample.id : null;
    const url = shareUrl({
      a: example ? '' : sourceText,
      b: example ? '' : targetText,
      ...(example ? { e: example } : {}),
      an: witnessAlphaName,
      bn: witnessBetaName,
      c: config,
      ...(mine ? { r: reviews, ...(labelFree ? { x: 1 as const } : {}), ...(markFree ? { o: 1 as const } : {}) } : {}),
    });
    if (url.length > SHARE_MAX) return tooLong(url.length);
    return { ok: true, url, text: tx(lang, url.length > SHARE_LONG ? 'share.long' : 'share.copied', { n: fmtInt(lang, url.length) }) };
  }, [sourceText, targetText, witnessAlphaName, witnessBetaName, config, reviews, lang, result, longExample]);
  /** Copy the link (or, where the clipboard is closed to the page, put it in the address bar). */
  const copyShareLink = useCallback(async (): Promise<{ ok: boolean; text: string }> => {
    const link = makeShareLink();
    if (!link.url) return link;
    try {
      await navigator.clipboard.writeText(link.url);
      return { ok: true, text: link.text };
    } catch {
      try {
        window.history.replaceState(null, '', link.url);
        return { ok: true, text: tx(lang, 'share.inBar') };
      } catch {
        return { ok: false, text: tx(lang, 'share.failed') };
      }
    }
  }, [makeShareLink, lang]);

  const importInto = useCallback(
    async (side: 'A' | 'B', file: File, reading: TeiReading = 'normalised') => {
      try {
        const r = await importFile(file, { teiReading: reading });
        if (r.kind === 'session') return applySession(r);
        if (side === 'A') {
          setSourceText(r.text);
          setWitnessAlphaName(r.name);
        } else {
          setTargetText(r.text);
          setWitnessBetaName(r.name);
        }
        setEditFull(s => ({ ...s, [side]: false }));
        setActiveExampleKey(null);
        lastImportRef.current[side] = file;
        setImportNotice(prev => ({
          ...prev,
          session: undefined,
          [side]: {
            tone: 'ok',
            text: tx(lang, 'imp.loaded', { format: r.format, chars: fmtInt(lang, r.text.length) }),
            details: r.notes.map(importNoteText),
            tei: r.format === 'TEI' ? { reading } : undefined,
          },
        }));
      } catch (err) {
        console.warn('[ICoMa] import failed', err);
        const key = err instanceof ImportError ? err.key : 'imp.err.generic';
        setImportNotice(prev => ({ ...prev, [side]: { tone: 'error', text: `${file.name}: ${tx(lang, key)}`, details: [] } }));
      }
    },
    [lang, applySession, importNoteText]
  );

  const handleFileUpload = (side: 'A' | 'B') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void importInto(side, file);
  };

  const handlePackageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void importInto('A', file);
  };

  /** One file → that witness; two files → α and β; a package → both, with settings. */
  const handleDrop = (side: 'A' | 'B') => (e: React.DragEvent) => {
    e.preventDefault();
    setDragSide(null);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (!files.length) return;
    if (files.length >= 2) {
      void importInto('A', files[0]);
      void importInto('B', files[1]);
    } else void importInto(side, files[0]);
  };
  const dragProps = (side: 'A' | 'B') => ({
    onDragOver: (e: React.DragEvent) => {
      if (!Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (dragSide !== side) setDragSide(side);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDragSide(null);
    },
    onDrop: handleDrop(side),
  });

  // A restored package runs the collation as soon as its texts are in place
  useEffect(() => {
    if (pendingRun && sourceText && targetText && !isProcessing) {
      setPendingRun(false);
      performAnalysis();
    }
  }, [pendingRun, sourceText, targetText, isProcessing, performAnalysis]);

  // ── draft: the texts being edited survive a reload (this browser only) ──
  const aiOpen = aiOpenPref ?? connectedProviders.length > 0;
  const renderAiDock = (evidence?: () => string | undefined) => (
    <section data-testid="ai-dock" data-open={aiOpen ? 'true' : 'false'}>
      {!aiOpen && (
        <button
          type="button"
          onClick={() => setAiOpen(true)}
          data-testid="ai-expand"
          aria-expanded={false}
          className="w-full flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-md shadow-sm px-5 py-3 hover:border-academic-blue transition-colors text-left"
        >
          <span className="flex items-center gap-2 text-sm font-serif font-bold text-academic-blue">
            <span className="text-amber-500">✦</span> {tx(lang, 'ai.dock.title')}
            {aiAnalysisResults.length > 0 && <span className="text-[0.71875rem] font-sans font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">{tx(lang, 'ai.dock.ready')}</span>}
          </span>
          <span className="text-[0.75rem] text-gray-500 flex-1 min-w-[12rem]">
            {connectedProviders.length ? tx(lang, 'ai.connected', { p: connectedProviders.map(providerLabel).join(' + ') }) : tx(lang, 'ai.dock.hint')}
          </span>
          <span className="text-[0.75rem] font-semibold text-academic-blue">{tx(lang, 'ai.dock.open')} ▾</span>
        </button>
      )}
      <div className={aiOpen ? '' : 'hidden'}>
        <AIAnalysisPanel sourceText={sourceText} targetText={targetText} onHelpClick={setActiveHelpModal} collationTrigger={collationTrigger} lang={lang} onResultChange={setAiAnalysisResults} evidence={evidence} autoRun={aiOpen && !aiHold && aiAutoRun} autoRunPref={aiAutoRun} onAutoRunPrefChange={setAiAutoRun} onCollapse={() => setAiOpen(false)} />
      </div>
    </section>
  );

  const DRAFT_KEY = 'icoma-draft';
  const DRAFT_MAX = 2_000_000;
  const draftLoaded = useRef(false);
  useEffect(() => {
    if (draftLoaded.current) return;
    draftLoaded.current = true;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw || sourceText || targetText) return;
      const d = JSON.parse(raw) as { a?: string; b?: string; an?: string; bn?: string; t?: number };
      if (!d.a && !d.b) return;
      setSourceText(d.a ?? '');
      setTargetText(d.b ?? '');
      // the English names earlier versions gave unnamed witnesses are no names (witnessName.ts)
      if (d.an !== undefined) setWitnessAlphaName(ownName('a', d.an));
      if (d.bn !== undefined) setWitnessBetaName(ownName('b', d.bn));
      setDraftRestored(d.t ?? Date.now());
    } catch {
      /* malformed or unavailable */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!draftLoaded.current) return;
    const id = window.setTimeout(() => {
      try {
        if (!sourceText && !targetText) localStorage.removeItem(DRAFT_KEY);
        else if (sourceText.length + targetText.length <= DRAFT_MAX)
          localStorage.setItem(DRAFT_KEY, JSON.stringify({ a: sourceText, b: targetText, an: witnessAlphaName, bn: witnessBetaName, t: Date.now() }));
        else localStorage.removeItem(DRAFT_KEY); // too long to keep: never restore an older, different draft
      } catch {
        /* quota exceeded: drop the older draft rather than restore a stale one */
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
      }
    }, 1200);
    return () => window.clearTimeout(id);
  }, [sourceText, targetText, witnessAlphaName, witnessBetaName]);

  const wordsA = useMemo(() => countWords(sourceText), [sourceText]);
  const wordsB = useMemo(() => countWords(targetText), [targetText]);

  // Global keyboard shortcuts: Cmd/Ctrl+Enter to run, Left/Right to step matches, Esc to deselect
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (sourceText && targetText && !isProcessing) {
          e.preventDefault();
          runByUser();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setShowPalette(s => !s);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) return;
      if (detailModalMatch || activeHelpModal || isChangelogOpen || isHistoryOpen || showPalette || showExport) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '?') {
        e.preventDefault();
        setShowPalette(true);
        return;
      }
      if (result) {
        if (e.key === '/') {
          e.preventDefault();
          filterInputRef.current?.focus();
          return;
        }
        const tabs = ['overview', 'reader', 'charts', 'findings'] as const;
        if (e.key >= '1' && e.key <= '4') {
          switchTab(tabs[Number(e.key) - 1]);
          return;
        }
        if (e.key === 'e') {
          setShowExport(true);
          return;
        }
        if (e.key === 'f') {
          e.preventDefault();
          focusReaderFind();
          return;
        }
        const v = ({ y: 'yes', u: 'maybe', n: 'no' } as const)[e.key.toLowerCase() as 'y' | 'u' | 'n'];
        if (v && selectedMatch) {
          e.preventDefault();
          reviewSelected(v);
          return;
        }
      }

      if (e.key === 'ArrowRight' && sortedMatches.length > 0) {
        e.preventDefault();
        handleStepMatch(1);
      } else if (e.key === 'ArrowLeft' && sortedMatches.length > 0) {
        e.preventDefault();
        handleStepMatch(-1);
      } else if (e.key === 'Escape' && selectedMatch) {
        setSelectedMatch(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sourceText, targetText, isProcessing, runByUser, detailModalMatch, activeHelpModal, isChangelogOpen, isHistoryOpen, sortedMatches.length, handleStepMatch, selectedMatch, showPalette, showExport, result, reviewSelected, focusReaderFind]);

  // Track fullscreen state for Match Gallery
  useEffect(() => {
    const handler = () => {
      setGalleryFullscreen(!!document.fullscreenElement && document.fullscreenElement === matchGalleryContainerRef.current);
    };
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // (Scrolling the gallery to the selection now lives in MatchGalleryList and scrolls only the gallery.)

  // Scroll D3 charts to selected match (for scrollable containers)
  useEffect(() => {
    if (!selectedMatch) return;
    // For each D3 chart container, find the selected rect/path and scroll into view
    const scrollToSelectedInContainer = (ref: React.RefObject<HTMLDivElement | null>) => {
      if (!ref.current) return;
      const svg = ref.current.querySelector('svg');
      if (!svg) return;
      // D3 charts highlight selected elements with specific stroke or fill
      // The SVG is typically fully visible, so no scroll needed unless in a scrollable wrapper
      const scrollParent = svg.parentElement;
      if (scrollParent && scrollParent.scrollHeight > scrollParent.clientHeight) {
        // Find the red-highlighted element (selected)
        const selected = svg.querySelector('[stroke="black"]') || svg.querySelector('[fill="#c9302c"]');
        if (selected) {
          const rect = (selected as Element).getBoundingClientRect();
          const parentRect = scrollParent.getBoundingClientRect();
          scrollParent.scrollTo({
            top: scrollParent.scrollTop + (rect.top - parentRect.top) - 20,
            behavior: 'smooth'
          });
        }
      }
    };
    scrollToSelectedInContainer(alignmentFlowRef);
    scrollToSelectedInContainer(histogramRef);
    scrollToSelectedInContainer(networkRef);
    scrollToSelectedInContainer(dispersionRef);
  }, [selectedMatch]);

  const loadExample = (key: string) => {
    const val = (EXAMPLES as Record<string, { a: string; b: string; alphaName?: string; betaName?: string }>)[key];
    if (!val) return;
    setSourceText(val.a);
    setTargetText(val.b);
    if (val.alphaName) setWitnessAlphaName(val.alphaName);
    if (val.betaName) setWitnessBetaName(val.betaName);
    setActiveExampleKey(key);
    setInputCollapsed(false);
  };

  const loadLongExample = useCallback(
    async (id: string) => {
      const ticket = ++exampleRequest.current;
      setExampleLoading(id);
      try {
        const ex = await fetchLongExample(id);
        if (ticket !== exampleRequest.current) return; // another example was chosen meanwhile
        setSourceText(ex.a);
        setTargetText(ex.b);
        setWitnessAlphaName(ex.alphaName);
        setWitnessBetaName(ex.betaName);
        setEditFull({ A: false, B: false });
        setImportNotice({});
        lastImportRef.current = {};
        setDraftRestored(null);
        setLongExample(ex);
        setActiveExampleKey(id);
        setInputCollapsed(false);
      } catch (err) {
        if (ticket !== exampleRequest.current) return;
        console.warn('[ICoMa] example not loaded', err);
        notify(tx(lang, 'ex.loadFailed', { name: longExampleMeta(id)?.label ?? id }), { label: tx(lang, 'ex.retry'), run: () => void loadLongExample(id) }, 12000, 'example');
      } finally {
        if (ticket === exampleRequest.current) setExampleLoading(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, notify]
  );
  /** The long example whose texts are in the editor (in either order), for its sources. */
  const exampleInEditor = useMemo(() => {
    if (!longExample) return null;
    if (sourceText === longExample.a && targetText === longExample.b) return longExample;
    if (sourceText === longExample.b && targetText === longExample.a) return longExample;
    return null;
  }, [longExample, sourceText, targetText]);

  const clearTexts = () => {
    const before = { a: sourceText, b: targetText, an: witnessAlphaName, bn: witnessBetaName, ex: activeExampleKey };
    setSourceText('');
    setTargetText('');
    setActiveExampleKey(null);
    setImportNotice({});
    lastImportRef.current = {};
    setDraftRestored(null);
    if (before.a || before.b) {
      // one click back: clearing two long witnesses by mistake is costly
      notify(tx(lang, 'ui.cleared'), {
        label: tx(lang, 'ui.undo'),
        run: () => {
          setSourceText(before.a);
          setTargetText(before.b);
          setWitnessAlphaName(before.an);
          setWitnessBetaName(before.bn);
          setActiveExampleKey(before.ex);
        },
      }, 9000, 'clear');
    }
  };

  const applyPreset = (id: PresetId, patch: Partial<AnalysisConfig>) => {
    setConfig(c => ({ ...c, ...patch }));
    notify(tx(lang, 'preset.applied', { p: tx(lang, `preset.${id}`) }), undefined, 2800, 'preset');
  };

  const commands: Command[] = (() => {
    const g = (k: string) => tx(lang, `cmd.g.${k}`);
    const list: Command[] = [
      { id: 'run', group: g('collate'), label: t(lang, 'RUN COLLATION ENGINE'), keys: '⌘↵', run: runByUser, disabled: !sourceText || !targetText || isProcessing },
      { id: 'edit', group: g('collate'), label: tx(lang, 'ui.editTexts'), run: () => { setInputCollapsed(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }, disabled: !result || !inputCollapsed },
      { id: 'fileA', group: g('collate'), label: tx(lang, 'cmd.fileA'), run: () => { setInputCollapsed(false); fileInputARef.current?.click(); } },
      { id: 'fileB', group: g('collate'), label: tx(lang, 'cmd.fileB'), run: () => { setInputCollapsed(false); fileInputBRef.current?.click(); } },
      { id: 'package', group: g('collate'), label: tx(lang, 'imp.openPackage'), run: () => packageInputRef.current?.click() },
      { id: 'share', group: g('collate'), label: tx(lang, 'share.cmd'), hint: 'link URL share send', run: () => void copyShareLink().then(r => notify(r.text, undefined, r.ok ? 6000 : 9000, 'share')), disabled: !sourceText || !targetText },
      { id: 'swap', group: g('collate'), label: tx(lang, 'ui.swap'), run: handleSwapTexts, disabled: !sourceText && !targetText },
      { id: 'clear', group: g('collate'), label: tx(lang, 'ui.clear'), run: clearTexts, disabled: !sourceText && !targetText },
      ...PRESETS.map(p => ({ id: `preset-${p.id}`, group: g('preset'), label: tx(lang, `preset.${p.id}`), hint: p.method, run: () => applyPreset(p.id, p.patch) })),
      ...Object.entries(EXAMPLES).map(([k, v]) => ({ id: `ex-${k}`, group: g('examples'), label: v.label, hint: `${v.alphaName ?? ''} ${v.betaName ?? ''}`, run: () => loadExample(k) })),
      ...LONG_EXAMPLES.map(v => ({ id: `ex-${v.id}`, group: g('examples'), label: v.label, hint: `${v.alphaName} ${v.betaName} ${tx(lang, 'ex.long')}`, run: () => void loadLongExample(v.id), disabled: !!exampleLoading })),
    ];
    if (result) {
      const tabs: [string, string][] = [
        ['overview', tx(lang, 'tab.overview')],
        ['reader', tx(lang, 'tab.reader')],
        ['charts', tx(lang, 'tab.charts')],
        ['findings', tx(lang, 'tab.findings')],
      ];
      tabs.forEach(([id, label], i) => list.push({ id: `tab-${id}`, group: g('view'), label, keys: String(i + 1), run: () => switchTab(id as typeof activeWorkspaceTab) }));
      list.push(
        { id: 'filter', group: g('view'), label: tx(lang, 'cmd.filter'), keys: '/', run: () => filterInputRef.current?.focus() },
        { id: 'find', group: g('view'), label: tx(lang, 'cmd.find'), keys: 'F', hint: 'search concordance KWIC', run: focusReaderFind },
        { id: 'next', group: g('view'), label: tx(lang, 'ui.next'), keys: '→', run: () => handleStepMatch(1) },
        { id: 'prev', group: g('view'), label: tx(lang, 'ui.prev'), keys: '←', run: () => handleStepMatch(-1) },
        { id: 'export', group: g('results'), label: tx(lang, 'xc.title'), keys: 'E', run: () => setShowExport(true) },
        { id: 'save', group: g('results'), label: t(lang, 'Save Session'), run: handleSaveSession },
        {
          id: 'rv-start',
          group: g('review'),
          label: tx(lang, 'rv.start'),
          hint: tx(lang, 'rv.start.hint'),
          run: () => {
            const first = sortedMatches.find(m => !reviews[matchKey(m)]?.v);
            if (first) locateInReader(first);
          },
          disabled: !reviewCounts || reviewCounts.reviewed >= reviewCounts.total,
        },
        ...(['yes', 'maybe', 'no'] as const).map(v => ({
          id: `rv-${v}`,
          group: g('review'),
          label: tx(lang, `rv.cmd.${v}`),
          keys: v === 'yes' ? 'Y' : v === 'maybe' ? 'U' : 'N',
          run: () => reviewSelected(v),
          disabled: !selectedMatch,
        })),
        ...(['all', 'open', 'yes', 'maybe', 'no'] as const).map(f => ({
          id: `rv-f-${f}`,
          group: g('review'),
          label: `${tx(lang, 'rv.filter')}: ${tx(lang, `rv.f.${f}`, { n: f === 'all' ? 0 : f === 'open' ? (reviewCounts ? reviewCounts.total - reviewCounts.reviewed : 0) : reviewCounts?.[f] ?? 0 })}`,
          run: () => setReviewFilter(f),
        }))
      );
    }
    list.push(
      { id: 'history', group: g('app'), label: t(lang, 'Session History'), run: () => setIsHistoryOpen(true) },
      { id: 'video-tour', group: g('app'), label: tx(lang, 'ui.videoTour'), hint: 'video tour tutorial', run: () => void window.open('/tour.html', '_blank', 'noopener') },
      { id: 'ai', group: g('app'), label: tx(lang, 'ai.connect'), run: () => setApiSetup('settings') },
      { id: 'ai-panel', group: g('app'), label: tx(lang, aiOpen ? 'ai.dock.hide' : 'ai.dock.show'), run: () => { const next = !aiOpen; setAiOpen(next); if (next) setTimeout(() => document.querySelector('[data-testid=ai-dock]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } },
      { id: 'guide', group: g('app'), label: tx(lang, 'ui.guide'), run: () => setShowOnboarding(true) },
      { id: 'changelog', group: g('app'), label: 'Changelog', run: () => setIsChangelogOpen(true) },
      { id: 'bigger', group: g('app'), label: tx(lang, 'cmd.bigger'), run: () => setFontSize(s => Math.min(24, s + 1)) },
      { id: 'smaller', group: g('app'), label: tx(lang, 'cmd.smaller'), run: () => setFontSize(s => Math.max(10, s - 1)) },
      { id: 'ui-bigger', group: g('app'), label: tx(lang, 'cmd.uiBigger'), run: () => setUiScale(s => UI_SCALES[Math.min(UI_SCALES.length - 1, UI_SCALES.findIndex(v => v >= s - 0.001) + 1)]) },
      { id: 'ui-smaller', group: g('app'), label: tx(lang, 'cmd.uiSmaller'), run: () => setUiScale(s => UI_SCALES[Math.max(0, UI_SCALES.findIndex(v => v >= s - 0.001) - 1)]) },
      ...(Object.entries(LANGUAGES) as [Language, string][]).map(([code, name]) => ({ id: `lang-${code}`, group: g('language'), label: name, hint: 'language langue Sprache 言語', run: () => setLang(code) }))
    );
    return list;
  })();

  /** A place typed in the command palette (1:6, β 3:16, l. 12, β 31): go to it in the reader, or show the matches
   *  there. Read as the filter of the matches reads places, so the two agree on what a place covers. */
  const placeCommands = useCallback(
    (raw: string): DynamicCommands | null => {
      if (!result) return null;
      const q = raw.trim().replace(/^(?:go\s*to|goto|→)\s*/i, '');
      if (!looksLikePlace(q)) return null;
      const f = buildMatchFilter(q, refA, refB, result.tokensA.length, result.tokensB.length);
      if (!f) return null;
      if (!f.places.length) return { commands: [], note: tx(lang, 'cmd.place.none', { q: f.query }) };
      const where = f.places.map(x => `${x.side === 'A' ? 'α' : 'β'} ${x.label}`).join(' · ');
      const n = result.matches.reduce((k, m) => k + (f.test(m) ? 1 : 0), 0);
      const group = tx(lang, 'cmd.g.place');
      return {
        commands: [
          { id: 'place-goto', group, label: tx(lang, 'cmd.place.goto', { q: f.query }), detail: where, run: () => goToPlace(f) },
          {
            id: 'place-filter',
            group,
            label: tx(lang, 'cmd.place.filter', { q: f.query }),
            detail: n === 1 ? tx(lang, 'cmd.place.count1') : tx(lang, 'cmd.place.count', { n: fmtInt(lang, n) }),
            run: () => {
              setMatchSearch(f.query);
              scrollToToolbar(true);
              filterInputRef.current?.focus({ preventScroll: true });
            },
          },
        ],
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result, refA, refB, lang, scrollToToolbar]
  );

  const FONT_FAMILIES = [
    { value: 'serif', label: 'Serif (Default)' },
    { value: 'sans-serif', label: 'Sans-Serif' },
    { value: 'monospace', label: 'Monospace' },
    { value: '"Noto Serif", serif', label: 'Noto Serif' },
    { value: '"Noto Sans Coptic", sans-serif', label: 'Noto Sans Coptic' },
  ];

  return (
    <LangContext.Provider value={lang}>
    <WorkspaceProvider value={workspace}>
    <div className="min-h-screen bg-academic-cream text-academic-blue pb-20 flex flex-col" style={{ fontFamily: fontFamily }}>
      {apiSetup && <ApiSetupScreen lang={lang} mode={apiSetup} onClose={() => setApiSetup(false)} />}
      {showExport && result && (
        <ExportCenter
          lang={lang}
          result={result}
          shownMatches={sortedMatches}
          filterNote={exportScope}
          witnessA={witnessAlphaName}
          witnessB={witnessBetaName}
          textA={sourceText}
          textB={targetText}
          config={config}
          ai={aiAnalysisResults}
          captureFigures={captureFigures}
          onClose={() => setShowExport(false)}
          refA={refA}
          refB={refB}
          reviews={reviews}
          dropRejected={dropRejected}
          reviewNote={reviewNote}
          filterScope={exportFilter}
          reviewScope={reviewScope}
          rejectedCount={reviewCounts?.no ?? 0}
          excludeRejected={excludeRejected}
          setExcludeRejected={setExcludeRejected}
          onShareLink={copyShareLink}
        />
      )}
      {showOnboarding && !apiSetup && (
        <OnboardingGuide lang={lang} onDismiss={() => setShowOnboarding(false)} />
      )}
      {showPalette && <CommandPalette lang={lang} commands={commands} onClose={() => setShowPalette(false)} dynamic={result ? placeCommands : undefined} />}
      <ToastStack toasts={toasts} dismiss={dismissToast} />
      <div className="sr-only" aria-live="polite" data-testid="result-live">
        {result && !isProcessing ? tx(lang, 'ui.resultLive', { n: result.matches.length }) : ''}
      </div>
      {showTop && (
        <div
          className={`fixed bottom-4 left-4 z-40 flex flex-col gap-2 print:hidden transition-[opacity,transform] duration-200 motion-reduce:transition-none ${
            floatAside
              ? 'opacity-0 translate-y-3 pointer-events-none has-[:focus-visible]:opacity-100 has-[:focus-visible]:translate-y-0 has-[:focus-visible]:pointer-events-auto'
              : ''
          }`}
          data-testid="float-nav"
          data-aside={floatAside ? 'true' : 'false'}
        >
          {result && (
            <button
              type="button"
              onClick={() => scrollToToolbar(false)}
              title={tx(lang, 'ui.toTools')}
              aria-label={tx(lang, 'ui.toTools')}
              data-testid="to-toolbar"
              className="w-10 h-10 rounded-full bg-white border border-gray-300 shadow-md text-academic-blue hover:border-academic-blue flex items-center justify-center text-[0.9375rem]"
            >
              ☰
            </button>
          )}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            title={tx(lang, 'ui.top')}
            aria-label={tx(lang, 'ui.top')}
            data-testid="to-top"
            className="w-10 h-10 rounded-full bg-academic-blue text-white shadow-md hover:bg-academic-lightBlue flex items-center justify-center text-[1rem]"
          >
            ↑
          </button>
        </div>
      )}
      <header className="bg-gradient-to-r from-[#243447] via-academic-blue to-[#1c2836] text-white border-b-4 border-academic-red px-4 sm:px-6 py-4 shadow-lg shrink-0">
        <div className="w-full max-w-[1920px] mx-auto flex flex-wrap justify-between items-center gap-4">
          <div className="min-w-0">
            <div className="text-[0.71875rem] uppercase tracking-[0.2em] text-slate-300/80 mb-0.5 font-sans font-semibold truncate">So Miyagawa Computational Linguistics Lab, University of Tsukuba</div>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif tracking-tight flex items-baseline flex-wrap gap-x-3">
              <span>{t(lang, 'ICoMa')}</span>
              <span className="text-amber-300/90 font-light text-base sm:text-lg italic">{t(lang, 'Intertextuality Collation Machine')}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
             {/* Language Selector */}
             <div className="flex items-center gap-1.5 bg-white/10 border border-white/15 rounded-md px-2 py-1">
                <span className="text-[0.6875rem] text-slate-300 uppercase font-sans hidden sm:inline">{t(lang, 'UI Language')}</span>
                <select
                  value={lang}
                  aria-label={t(lang, 'UI Language')}
                  onChange={e => setLang(e.target.value as Language)}
                  className="bg-transparent text-white text-[0.75rem] font-medium focus:outline-none cursor-pointer"
                >
                  {(Object.entries(LANGUAGES) as [Language, string][]).map(([code, name]) => (
                    <option key={code} value={code} className="text-academic-blue bg-white">{name}</option>
                  ))}
                </select>
             </div>

             <DisplayMenu
               lang={lang}
               fonts={FONT_FAMILIES}
               fontFamily={fontFamily}
               setFontFamily={setFontFamily}
               fontSize={fontSize}
               setFontSize={setFontSize}
               uiScale={uiScale}
               setUiScale={setUiScale}
               onReset={() => { setFontSize(14); setFontFamily('serif'); setUiScale(1); }}
               autoCollapse={autoCollapse}
               setAutoCollapse={setAutoCollapse}
             />
             <button
               type="button"
               onClick={() => setShowPalette(true)}
               data-testid="palette-button"
               title={tx(lang, 'cmd.title')}
               className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 text-[0.75rem] font-semibold transition-colors"
             >
               <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
               <span className="hidden lg:inline">{tx(lang, 'cmd.button')}</span>
               <kbd className="hidden sm:inline text-[0.6875rem] font-mono opacity-70 border border-white/25 rounded px-1">⌘K</kbd>
             </button>

             {/* Action Pill Group: Save, Report, History, Guide, Issues */}
             <div className="flex items-center gap-1.5">
                {result && (
                  <>
                    <button onClick={handleSaveSession} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-[0.75rem] font-semibold transition-colors" title={t(lang, 'Save Session')}>
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
                      <span className="hidden sm:inline">{t(lang, 'Save')}</span>
                    </button>
                    <button onClick={() => setShowExport(true)} data-testid="export-button" className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-[0.75rem] font-semibold transition-colors" title={tx(lang, 'xc.title')}>
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      <span className="hidden sm:inline">{tx(lang, 'xc.open')}</span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => setApiSetup('settings')}
                  data-testid="ai-settings-button"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[0.75rem] font-semibold transition-colors ${
                    connectedProviders.length
                      ? 'bg-white/10 hover:bg-white/20 border-white/15 text-slate-100'
                      : 'bg-academic-red/80 hover:bg-academic-red border-red-300/40 text-white'
                  }`}
                  title={connectedProviders.length ? connectedProviders.map(providerLabel).join(', ') : tx(lang, 'ai.connect')}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${connectedProviders.length ? 'bg-emerald-400' : 'bg-white/80'}`} />
                  <span>{connectedProviders.length ? tx(lang, 'ai.connected', { p: connectedProviders.map(providerLabel).join(' + ') }) : tx(lang, 'ai.connect')}</span>
                </button>
                <button onClick={() => setIsHistoryOpen(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-blue-200 text-[0.75rem] font-semibold transition-colors" title={t(lang, 'Session History')}>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <span className="hidden md:inline">{t(lang, 'History')}</span>
                </button>
                <button onClick={() => { setShowOnboarding(true); try { localStorage.removeItem('icoma-onboarding-dismissed'); } catch {} }} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-blue-200 text-[0.75rem] font-semibold transition-colors" title={tx(lang, 'ui.guide')}>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <span className="hidden md:inline">{tx(lang, 'ui.guide')}</span>
                </button>
                <a
                  href="https://github.com/somiyagawa/ICoMa-/issues/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden xl:flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-yellow-200 text-[0.75rem] font-mono transition-colors"
                  title={t(lang, 'Bug Report / Feature Request')}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                  <span>{tx(lang, 'ui.issues')}</span>
                </a>
             </div>
          </div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-6 py-6 flex-1 flex flex-col gap-6 max-w-[1920px] mx-auto">
        {/* Why the last collation failed, and what to do (3.13.2) */}
        {runError && (
          <div ref={runErrorRef} role="alert" data-testid="run-error" data-kind={runError.kind} className="scroll-mt-4 bg-red-50 border border-red-200 rounded-md px-5 py-4 flex items-start gap-3 shadow-sm">
            <svg className="w-5 h-5 text-red-700 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="text-[0.875rem] font-bold text-red-800">{tx(lang, 'run.failed')}</p>
              <p className="text-[0.8125rem] leading-snug text-red-900 mt-1">{tx(lang, `run.err.${runError.kind}`)}</p>
              {runError.message && (
                <details className="mt-1.5 text-[0.75rem] text-red-900">
                  <summary className="cursor-pointer select-none font-semibold">{tx(lang, 'run.details')}</summary>
                  <code className="block mt-1 whitespace-pre-wrap break-words font-mono text-[0.75rem]">{runError.message}</code>
                </details>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <button type="button" onClick={runByUser} disabled={isProcessing || !sourceText || !targetText} className="px-3 py-1.5 rounded bg-academic-blue text-white text-[0.75rem] font-semibold hover:bg-academic-lightBlue disabled:opacity-60 transition-colors" data-testid="run-error-retry">
                  {tx(lang, 'run.retry')}
                </button>
                {runError.kind === 'load' && (
                  <button type="button" onClick={() => window.location.reload()} className="px-3 py-1.5 rounded border border-red-300 bg-white text-red-800 text-[0.75rem] font-semibold hover:bg-red-100 transition-colors" data-testid="run-error-reload">
                    {tx(lang, 'run.reload')}
                  </button>
                )}
              </div>
            </div>
            <button type="button" onClick={() => setRunError(null)} className="w-7 h-7 shrink-0 rounded-full text-red-800 hover:bg-red-100 text-lg leading-none" aria-label={tx(lang, 'hist.close')} title={tx(lang, 'hist.close')} data-testid="run-error-close">
              ×
            </button>
          </div>
        )}
        {/* Collapsible Input & Parameters Bar (when collapsed) */}
        {result && inputCollapsed ? (
          <div className="bg-white px-5 py-3 border border-gray-200 rounded-md shadow-sm flex flex-wrap items-center justify-between gap-4 animate-fade-in">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100">
                <span className="w-2 h-2 rounded-full bg-blue-600" /> {nameA}
              </span>
              <span className="text-gray-500 font-bold">↔</span>
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-100">
                <span className="w-2 h-2 rounded-full bg-amber-600" /> {nameB}
              </span>
              <span className="text-gray-300 hidden sm:inline">|</span>
              <span className="font-mono text-[0.75rem] text-gray-600 bg-gray-100 px-2 py-0.5 rounded">
                {config.algorithm === 'sia' ? `SIA • E ≤ ${formatE(config.significance ?? 0.01)}` : `${config.algorithm} • ≥${config.threshold}% • N=${config.windowSize}`}
              </span>
              {activePreset(config) && (
                <span className="text-[0.75rem] text-gray-500 hidden md:inline" data-testid="compact-preset">{tx(lang, `preset.${activePreset(config)}`)}</span>
              )}
              <span className="text-[0.75rem] font-mono text-gray-500 hidden lg:inline">{fmtInt(lang, result.tokensA.length)} / {fmtInt(lang, result.tokensB.length)} {tx(lang, 'ui.tokens')}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={runByUser}
                disabled={isProcessing}
                className="px-3 py-1.5 bg-academic-gold text-white text-[0.75rem] font-bold uppercase tracking-wider rounded hover:bg-academic-blue transition-colors"
                data-testid="rerun"
                title="⌘/Ctrl + Enter"
              >
                {tx(lang, 'ui.rerun')}
              </button>
              <button
                onClick={() => setInputCollapsed(false)}
                className="px-3 py-1.5 bg-white border border-gray-300 text-academic-blue text-[0.75rem] font-semibold rounded hover:bg-gray-50 transition-colors flex items-center gap-1"
                data-testid="edit-texts"
              >
                <span>▾</span> {tx(lang, 'ui.editTexts')}
              </button>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Input Section */}
          <div className="xl:col-span-8 bg-white p-5 sm:p-6 border border-gray-200 shadow-sm rounded-md xl:flex xl:flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-gray-100 pb-3" data-tour="step-quickload">
              <div className="flex flex-wrap items-center gap-2">
                <ExamplesMenu
                  lang={lang}
                  examples={EXAMPLES}
                  long={LONG_EXAMPLES}
                  active={activeExampleKey}
                  loading={exampleLoading}
                  onPick={loadExample}
                  onPickLong={id => void loadLongExample(id)}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => packageInputRef.current?.click()}
                  className="text-[0.71875rem] px-2.5 py-1 bg-white border border-gray-200 hover:border-academic-blue text-gray-600 hover:text-academic-blue rounded font-semibold transition-colors"
                  title={tx(lang, 'imp.openPackage.title')}
                  data-testid="open-package"
                >
                  ⤓ {tx(lang, 'imp.openPackage')}
                </button>
                <button
                  onClick={handleSwapTexts}
                  className="text-[0.71875rem] px-2.5 py-1 bg-white border border-gray-200 hover:border-academic-blue text-gray-600 hover:text-academic-blue rounded font-semibold transition-colors"
                  title={tx(lang, 'ui.swap')}
                >
                  ⇄ {tx(lang, 'ui.swap')}
                </button>
                {(sourceText || targetText) && (
                  <button
                    onClick={clearTexts}
                    className="text-[0.71875rem] px-2 py-1 bg-white border border-gray-200 hover:border-red-300 text-gray-500 hover:text-red-600 rounded font-semibold transition-colors"
                    title={tx(lang, 'ui.clear')}
                  >
                    {tx(lang, 'ui.clear')}
                  </button>
                )}
                {result && (
                  <button
                    onClick={() => setInputCollapsed(true)}
                    className="text-[0.71875rem] px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded font-semibold transition-colors"
                    title={tx(lang, 'ui.collapse')}
                  >
                    ▴ {tx(lang, 'ui.collapse')}
                  </button>
                )}
              </div>
            </div>

            <input ref={fileInputARef} type="file" accept={IMPORT_ACCEPT} className="hidden" onChange={handleFileUpload('A')} data-testid="file-input-a" />
            <input ref={fileInputBRef} type="file" accept={IMPORT_ACCEPT} className="hidden" onChange={handleFileUpload('B')} data-testid="file-input-b" />
            <input ref={packageInputRef} type="file" accept=".zip" className="hidden" onChange={handlePackageUpload} data-testid="package-input" />
            {exampleInEditor && (
              <div className="-mt-2 mb-3 px-3 py-2 rounded-md border border-amber-200 bg-amber-50/60 text-[0.78125rem] leading-snug text-gray-900 space-y-1" data-testid="example-source">
                <div className="font-semibold text-academic-blue">
                  {exampleInEditor.label} · {tx(lang, sizeKey(exampleInEditor), { a: fmtInt(lang, exampleInEditor.words[0]), b: fmtInt(lang, exampleInEditor.words[1]) })}
                </div>
                <div>{tx(lang, `exl.${exampleInEditor.id}`)}</div>
                <div>
                  <span className="font-semibold">{tx(lang, 'ex.source')}</span> α: {exampleInEditor.source.alpha}
                </div>
                <div>β: {exampleInEditor.source.beta}</div>
                <div>
                  <span className="font-semibold">{tx(lang, 'ex.license')}</span>{' '}
                  {exampleInEditor.licenseUrl ? (
                    <a href={exampleInEditor.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-academic-blue">
                      {exampleInEditor.license}
                    </a>
                  ) : (
                    exampleInEditor.license
                  )}
                  {' · '}
                  <a href="https://github.com/somiyagawa/ICoMa-/blob/main/docs/examples.md" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-academic-blue">
                    {tx(lang, 'ex.more')}
                  </a>
                </div>
              </div>
            )}
            {draftRestored && (
              <div className="-mt-2 mb-3 flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-md border border-sky-200 bg-sky-50/70 text-[0.78125rem] text-sky-950" data-testid="draft-restored">
                <span>{tx(lang, 'draft.restored', { d: new Date(draftRestored).toLocaleString() })}</span>
                <button type="button" onClick={clearTexts} className="underline decoration-dotted underline-offset-2 text-sky-800 hover:text-sky-950">
                  {tx(lang, 'draft.fresh')}
                </button>
                <button type="button" onClick={() => setDraftRestored(null)} className="ml-auto text-sky-700/60 hover:text-sky-900" aria-label="×">×</button>
              </div>
            )}
            {importNotice.session && (
              <div className="-mt-2 mb-3">
                <ImportNoticeBar notice={importNotice.session} lang={lang} testId="import-session" onDismiss={() => setImportNotice(prev => ({ ...prev, session: undefined }))} />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 xl:flex-1">
              <div className="flex flex-col" data-tour="step-source">
                <div className="flex justify-between items-center mb-2 px-0.5 gap-2">
                   <div className="flex items-center gap-1.5 min-w-0">
                     <span className="text-[0.71875rem] font-bold shrink-0 w-5 h-5 rounded-full flex items-center justify-center shadow-sm" style={{background:'#2563eb', color:'#fff'}} aria-hidden="true">α</span>
                     <div className="relative group min-w-0">
                       <input
                         type="text"
                         value={witnessAlphaName}
                         onChange={(e) => setWitnessAlphaName(e.target.value)}
                         placeholder={tx(lang, 'wit.a')}
                         aria-label={tx(lang, 'in.name.a')}
                         data-testid="name-a"
                         className="text-[0.75rem] font-bold text-academic-blue tracking-wide bg-blue-50/50 border border-dashed border-blue-200 hover:border-blue-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all px-2 py-1 pr-6 rounded min-w-0 w-full placeholder:text-blue-800/80 placeholder:font-semibold"
                         style={{ maxWidth: '185px' }}
                         title={t(lang, 'Click to rename')}
                       />
                       <svg className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-blue-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                     </div>
                     <HelpButton topic="witnessAlpha" onClick={setActiveHelpModal} />
                   </div>
                   <div className="flex items-center gap-2 shrink-0">
                     <button onClick={() => fileInputARef.current?.click()} className="text-[0.6875rem] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded transition-colors" title={tx(lang, 'imp.file.title')} data-testid="file-button-a">
                       {tx(lang, 'imp.file')}
                     </button>
                     <span className="text-[0.6875rem] text-gray-500 font-mono">
                       {fmtInt(lang, wordsA)}w · {fmtInt(lang, sourceText.length)} {t(lang, 'chars')}
                     </span>
                   </div>
                </div>
                <div className="relative xl:flex-1 xl:flex xl:flex-col" {...dragProps('A')} data-testid="drop-a">
                  {sourceText.length > LARGE_TEXT && !editFull.A ? (
                    <LargeTextPreview text={sourceText} words={wordsA} lang={lang} fontSize={fontSize} tone="blue" onEdit={() => setEditFull(s => ({ ...s, A: true }))} testId="large-a" />
                  ) : (
                    <textarea className="w-full h-64 xl:h-auto xl:flex-1 xl:min-h-[22rem] p-3.5 font-coptic border border-gray-200 rounded-md bg-gray-50/70 focus:bg-white focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none transition-all shadow-inner leading-relaxed custom-scrollbar" style={{ fontSize: `${fontSize}px` }} value={sourceText} onChange={(e) => { setSourceText(e.target.value); setActiveExampleKey(null); }} placeholder={`${tx(lang, 'in.ph.a')}\n\n${tx(lang, 'imp.dropHint')}`} aria-label={tx(lang, 'wit.a')} dir="auto" />
                  )}
                  {dragSide === 'A' && (
                    <div className="absolute inset-0 rounded-md border-2 border-dashed border-blue-400 bg-blue-50/85 flex items-center justify-center pointer-events-none">
                      <span className="text-[0.8125rem] font-semibold text-blue-800 font-sans">⤓ {tx(lang, 'imp.drop')}</span>
                    </div>
                  )}
                </div>
                {importNotice.A && (
                  <ImportNoticeBar
                    notice={importNotice.A!}
                    lang={lang}
                    testId="import-notice-a"
                    onDismiss={() => setImportNotice(prev => ({ ...prev, A: undefined }))}
                    onSwitch={
                      lastImportRef.current.A && importNotice.A!.tei
                        ? () => void importInto('A', lastImportRef.current.A!, importNotice.A!.tei!.reading === 'normalised' ? 'diplomatic' : 'normalised')
                        : undefined
                    }
                  />
                )}
              </div>

              <div className="flex flex-col" data-tour="step-target">
                <div className="flex justify-between items-center mb-2 px-0.5 gap-2">
                   <div className="flex items-center gap-1.5 min-w-0">
                     <span className="text-[0.71875rem] font-bold shrink-0 w-5 h-5 rounded-full flex items-center justify-center shadow-sm" style={{background:'#d97706', color:'#fff'}} aria-hidden="true">β</span>
                     <div className="relative group min-w-0">
                       <input
                         type="text"
                         value={witnessBetaName}
                         onChange={(e) => setWitnessBetaName(e.target.value)}
                         placeholder={tx(lang, 'wit.b')}
                         aria-label={tx(lang, 'in.name.b')}
                         data-testid="name-b"
                         className="text-[0.75rem] font-bold text-academic-blue tracking-wide bg-amber-50/50 border border-dashed border-amber-200 hover:border-amber-400 focus:border-amber-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-200 transition-all px-2 py-1 pr-6 rounded min-w-0 w-full placeholder:text-amber-900/80 placeholder:font-semibold"
                         style={{ maxWidth: '185px' }}
                         title={t(lang, 'Click to rename')}
                       />
                       <svg className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-amber-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                     </div>
                     <HelpButton topic="witnessBeta" onClick={setActiveHelpModal} />
                   </div>
                   <div className="flex items-center gap-2 shrink-0">
                     <button onClick={() => fileInputBRef.current?.click()} className="text-[0.6875rem] font-semibold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 px-1.5 py-0.5 rounded transition-colors" title={tx(lang, 'imp.file.title')} data-testid="file-button-b">
                       {tx(lang, 'imp.file')}
                     </button>
                     <span className="text-[0.6875rem] text-gray-500 font-mono">
                       {fmtInt(lang, wordsB)}w · {fmtInt(lang, targetText.length)} {t(lang, 'chars')}
                     </span>
                   </div>
                </div>
                <div className="relative xl:flex-1 xl:flex xl:flex-col" {...dragProps('B')} data-testid="drop-b">
                  {targetText.length > LARGE_TEXT && !editFull.B ? (
                    <LargeTextPreview text={targetText} words={wordsB} lang={lang} fontSize={fontSize} tone="amber" onEdit={() => setEditFull(s => ({ ...s, B: true }))} testId="large-b" />
                  ) : (
                    <textarea className="w-full h-64 xl:h-auto xl:flex-1 xl:min-h-[22rem] p-3.5 font-coptic border border-gray-200 rounded-md bg-gray-50/70 focus:bg-white focus:ring-2 focus:ring-amber-200 focus:border-amber-400 outline-none transition-all shadow-inner leading-relaxed custom-scrollbar" style={{ fontSize: `${fontSize}px` }} value={targetText} onChange={(e) => { setTargetText(e.target.value); setActiveExampleKey(null); }} placeholder={`${tx(lang, 'in.ph.b')}\n\n${tx(lang, 'imp.dropHint')}`} aria-label={tx(lang, 'wit.b')} dir="auto" />
                  )}
                  {dragSide === 'B' && (
                    <div className="absolute inset-0 rounded-md border-2 border-dashed border-amber-400 bg-amber-50/85 flex items-center justify-center pointer-events-none">
                      <span className="text-[0.8125rem] font-semibold text-amber-800 font-sans">⤓ {tx(lang, 'imp.drop')}</span>
                    </div>
                  )}
                </div>
                {importNotice.B && (
                  <ImportNoticeBar
                    notice={importNotice.B!}
                    lang={lang}
                    testId="import-notice-b"
                    onDismiss={() => setImportNotice(prev => ({ ...prev, B: undefined }))}
                    onSwitch={
                      lastImportRef.current.B && importNotice.B!.tei
                        ? () => void importInto('B', lastImportRef.current.B!, importNotice.B!.tei!.reading === 'normalised' ? 'diplomatic' : 'normalised')
                        : undefined
                    }
                  />
                )}
              </div>
            </div>
          </div>

          {/* Configuration Section */}
          <div className="xl:col-span-4 flex flex-col gap-4" data-tour="step-config">
            <div className="bg-white p-5 sm:p-6 border border-gray-200 shadow-sm rounded-md flex-1 flex flex-col justify-between">
              <div>
                <h2 className="text-xs font-bold uppercase text-gray-500 border-b border-gray-100 pb-2 mb-4 tracking-widest flex items-center justify-between">
                  <span>{t(lang, 'Collation Parameters')}</span>
                  <HelpButton topic="algorithm" onClick={setActiveHelpModal} />
                </h2>
                <div className="grid grid-cols-1 gap-4 mb-5">
                  <TaskPresets lang={lang} config={config} onApply={applyPreset} />
                  <div data-testid="advanced">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced(!(showAdvanced || !activePreset(config)))}
                      aria-expanded={showAdvanced || !activePreset(config)}
                      data-testid="advanced-toggle"
                      className="w-full flex items-center justify-between gap-2 text-[0.75rem] font-bold text-academic-blue uppercase py-1 border-t border-gray-100 pt-3"
                    >
                      <span className="flex items-center gap-1.5">
                        <span className={`text-[0.6875rem] transition-transform ${showAdvanced || !activePreset(config) ? 'rotate-90' : ''}`}>▶</span>
                        {tx(lang, 'adv.title')}
                      </span>
                      <span className="font-mono normal-case font-normal text-[0.71875rem] text-gray-500 truncate">
                        {config.algorithm === 'sia' ? `SIA · E ≤ ${formatE(config.significance ?? 0.01)}` : `${config.algorithm} · ${config.windowSize} · ${config.threshold} %`}
                      </span>
                    </button>
                    {(showAdvanced || !activePreset(config)) && (
                      <div className="grid grid-cols-1 gap-4 mt-3" data-testid="advanced-body">
                  <div>
                    <label className="block text-[0.75rem] font-bold text-academic-blue mb-1.5 uppercase">{t(lang, 'Analysis Algorithm')}</label>
                    <select value={config.algorithm} aria-label={t(lang, 'Analysis Algorithm')} onChange={(e) => setConfig({ ...config, algorithm: e.target.value as any })} className="w-full p-2.5 border border-gray-200 rounded-md text-xs bg-white focus:ring-2 focus:ring-academic-gold/30 focus:border-academic-gold outline-none shadow-sm">
                      <option value="sia">{tx(lang, 'algo.sia')}</option>
                      <option value="smith-waterman">{t(lang, 'Smith-Waterman (Local Alignment)')}</option>
                      <option value="coptic-aware">{t(lang, 'Coptic-Aware (Vowel & Mark Norm)')}</option>
                      <option value="levenshtein">{t(lang, 'Levenshtein (Edit Distance)')}</option>
                      <option value="jaccard">{t(lang, 'Jaccard (Set Similarity)')}</option>
                      <option value="word-ngram">{t(lang, 'Word-Level N-Gram')}</option>
                      <option value="char-ngram">{t(lang, 'Character-Level N-Gram')}</option>
                      <option value="fasttext">{t(lang, 'FastText-like (Subword N-Grams)')}</option>
                      <option value="word2vec">{t(lang, 'Word2Vec-like (Local Co-occurrence)')}</option>
                      <option value="onnx-semantic">{t(lang, 'ONNX Semantic (Local Embedding)')}</option>
                    </select>
                  </div>
                  {config.algorithm === 'sia' ? (
                    <div data-testid="sia-controls">
                      {/* the two options move below the level when the card is too narrow for both */}
                      <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
                        <div className="flex-1 min-w-[10.5rem]">
                          <div className="flex items-center justify-between gap-1.5 mb-1.5">
                            <label className="block min-w-0 text-[0.75rem] font-bold text-academic-blue uppercase" htmlFor="sia-level">
                              {tx(lang, 'sia.level')}
                            </label>
                            <HelpButton topic="significance" onClick={setActiveHelpModal} />
                          </div>
                          <select
                            id="sia-level"
                            data-testid="sia-level"
                            value={config.significance ?? 0.01}
                            onChange={e => setConfig({ ...config, significance: Number(e.target.value) })}
                            className="w-full p-2 border border-gray-200 rounded-md text-xs bg-white font-mono shadow-sm"
                          >
                            {SIA_LEVELS.map(v => (
                              <option key={v} value={v}>
                                E ≤ {formatE(v)}
                                {v === 0.01 ? ` (${tx(lang, 'sia.level.default')})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5 min-w-0 pb-0.5">
                          <label className="flex items-center gap-1.5 text-[0.75rem] text-gray-600 cursor-pointer select-none" title={tx(lang, 'sia.learn.title')}>
                            <input type="checkbox" data-testid="sia-learn" checked={config.learn !== false} onChange={e => setConfig({ ...config, learn: e.target.checked })} className="accent-academic-gold shrink-0" />
                            {tx(lang, 'sia.learn')}
                          </label>
                          <label className="flex items-center gap-1.5 text-[0.75rem] text-gray-600 cursor-pointer select-none" title={tx(lang, 'sia.anchored.title')}>
                            <input
                              type="checkbox"
                              data-testid="sia-anchored"
                              checked={config.anchored !== false}
                              onChange={e => setConfig({ ...config, anchored: e.target.checked })}
                              className="accent-academic-gold shrink-0"
                            />
                            {tx(lang, 'sia.anchored.opt')}
                          </label>
                        </div>
                      </div>
                      <p className="text-[0.6875rem] leading-snug text-gray-500 mt-1">{tx(lang, 'sia.level.note')}</p>
                    </div>
                  ) : (
                  <div className="flex flex-wrap items-start gap-x-5 gap-y-3" data-testid="threshold-window">
                    <div className="flex-1 min-w-[11rem]">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-[0.75rem] font-bold text-academic-blue uppercase">{t(lang, 'Similarity Threshold')}: <span className="font-mono text-academic-gold">{config.threshold}%</span></label>
                        <HelpButton topic="threshold" onClick={setActiveHelpModal} />
                      </div>
                      <input type="range" min="20" max="100" value={config.threshold} aria-label={t(lang, 'Similarity Threshold')} aria-valuetext={`${config.threshold}%`} onChange={(e) => setConfig({ ...config, threshold: Number(e.target.value) })} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-academic-gold" />
                      <div className="flex justify-between text-[0.6875rem] font-mono text-gray-500 mt-1">
                        <span>20% Loose</span>
                        <span>60%</span>
                        <span>100% Exact</span>
                      </div>
                    </div>
                    <div className="min-w-[6rem] max-w-full">
                      <div className="flex items-center justify-between gap-1.5 mb-1.5">
                        <label className="block min-w-0 text-[0.75rem] font-bold text-academic-blue uppercase">{t(lang, 'N-Size / Window Size')}</label>
                        <HelpButton topic="nsize" onClick={setActiveHelpModal} />
                      </div>
                      <input type="number" min="1" max="20" value={config.windowSize} aria-label={t(lang, 'N-Size / Window Size')} onChange={(e) => setConfig({...config, windowSize: Number(e.target.value)})} className="w-24 max-w-full p-2 border border-gray-200 rounded-md text-xs font-mono text-center shadow-sm" />
                    </div>
                  </div>
                  )}
                      </div>
                    )}
                  </div>
                  <div data-testid="normalization">
                    <label className="block text-[0.75rem] font-bold text-academic-blue uppercase mb-1.5">{tx(lang, 'norm.title')}</label>
                    <div className="flex flex-wrap gap-1.5">
                      {NORMALIZE_KEYS.map(k => (
                        <ChipToggle
                          key={k}
                          active={!!config.normalize?.[k]}
                          title={rt(lang, `norm.${k}`)}
                          onClick={() => setConfig(c => ({ ...c, normalize: { ...c.normalize, [k]: !c.normalize?.[k] } }))}
                        >
                          <span data-norm={k}>{tx(lang, `norm.ui.${k}`)}</span>
                        </ChipToggle>
                      ))}
                    </div>
                    <p className="text-[0.6875rem] leading-snug text-gray-500 mt-1">{tx(lang, 'norm.note')}</p>
                  </div>
                  <div data-testid="labels-option">
                    <label className="flex items-start gap-2 text-[0.75rem] leading-snug text-gray-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        data-testid="labels-cite"
                        checked={!config.labelsAsText}
                        onChange={e => setConfig(c => ({ ...c, labelsAsText: e.target.checked ? undefined : true }))}
                        className="accent-academic-gold mt-0.5 shrink-0"
                      />
                      <span className="min-w-0">{tx(lang, 'labels.opt')}</span>
                    </label>
                    <p className="text-[0.6875rem] leading-snug text-gray-500 mt-1 pl-[1.375rem]">{tx(lang, 'labels.opt.note')}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-stretch gap-2">
                <button onClick={runByUser} disabled={isProcessing || !sourceText || !targetText} className="relative overflow-hidden flex-1 py-3.5 bg-gradient-to-r from-academic-gold to-[#735c40] disabled:opacity-90 disabled:cursor-progress text-white font-bold uppercase tracking-[0.18em] text-xs rounded-md hover:from-academic-blue hover:to-academic-lightBlue hover:shadow-lg transition-all active:scale-[0.99] shadow-md flex justify-center items-center gap-3">
                  {isProcessing ? (
                     <>
                      {/* Determinate progress fill (lexical engine runs in a worker and reports progress) */}
                      {collationProgress && !onnxProgress && (
                        <span className="absolute inset-y-0 left-0 bg-white/15 transition-[width] duration-150" style={{ width: `${Math.round(collationProgress.fraction * 100)}%` }} />
                      )}
                      <svg className="relative animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                      {onnxProgress ? (
                        <span className="relative text-[0.71875rem]">
                          {onnxProgress.phase === 'model' && t(lang, 'Loading ONNX Model...')}
                          {onnxProgress.phase === 'embedding-alpha' && `${t(lang, 'Embedding')} α: ${onnxProgress.percent}%`}
                          {onnxProgress.phase === 'embedding-beta' && `${t(lang, 'Embedding')} β: ${onnxProgress.percent}%`}
                          {onnxProgress.phase === 'comparing' && `${t(lang, 'Comparing')}: ${onnxProgress.percent}%`}
                        </span>
                      ) : collationProgress ? (
                        <span className="relative text-[0.71875rem] tabular-nums normal-case tracking-wider">
                          {tx(lang, `phase.${collationProgress.phase}`)} · {Math.round(collationProgress.fraction * 100)}%
                          {(collationProgress.workers ?? 1) > 1 && <span data-testid="progress-workers"> · {tx(lang, 'phase.parallel', { n: collationProgress.workers! })}</span>}
                        </span>
                      ) : t(lang, 'PROCESSING LARGE DATASET...')}
                     </>
                  ) : (
                    <>
                      <span>{t(lang, 'RUN COLLATION ENGINE')}</span>
                      <span className="text-[0.6875rem] font-mono opacity-75 bg-white/15 px-1.5 py-0.5 rounded hidden sm:inline">⌘↵</span>
                    </>
                  )}
                </button>
                {isProcessing && (
                  <button
                    type="button"
                    onClick={cancelAnalysis}
                    className="px-4 rounded-md border border-gray-300 bg-white text-gray-800 hover:text-academic-red hover:border-academic-red text-[0.75rem] font-semibold uppercase tracking-wider transition-colors"
                    title="Stop the running collation"
                    data-testid="run-cancel"
                  >
                    {tx(lang, 'run.cancel')}
                  </button>
                )}
              </div>
            </div>
            
            <div className="bg-academic-blue p-5 border border-academic-lightBlue rounded-md shadow-sm">
               <h3 className="text-xs font-bold text-amber-300 uppercase mb-2 tracking-widest flex items-center gap-2">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" fillRule="evenodd" clipRule="evenodd"></path></svg>
                  {config.algorithm === 'sia' ? tx(lang, 'sia.def.title') : t(lang, 'N-Gram Definition')}
               </h3>
               <p className="text-[0.75rem] leading-relaxed text-slate-300 font-sans italic">
                 {config.algorithm === 'sia' ? tx(lang, 'sia.def') : t(lang, 'N-Gram Definition Text')}
               </p>
            </div>
          </div>
        </div>
        )}

        {result && (
          <div ref={resultsTopRef} className="flex flex-col gap-6 animate-fade-in flex-1 max-w-full scroll-mt-4 [overflow-anchor:none]" data-testid="results">
            {/* Global Stats Dashboard */}
            <div className="bg-white px-6 py-4 rounded-md border border-gray-200 shadow-sm flex flex-wrap justify-between items-center gap-6">
               <div className="flex flex-wrap gap-y-4">
                 <StatItem
                   label={t(lang, 'Mean Similarity')}
                   value={`${result.stats.meanSimilarity.toFixed(1)}%`}
                   description={t(lang, 'The average similarity score across all detected matches. High values (>90%) indicate verbatim quotations, while lower values suggest paraphrasing or textual evolution.')}
                   topic="meanSimilarity"
                   onHelpClick={setActiveHelpModal}
                 />
                 <StatItem
                   label={t(lang, 'Reuse Coverage')}
                   value={`${result.stats.coverage.toFixed(1)}%`}
                   description={t(lang, 'The percentage of the total text length occupied by detected reuses. A high coverage implies that one witness is largely derived from or identical to the other.')}
                   topic="reuseCoverage"
                   onHelpClick={setActiveHelpModal}
                 />
                 <StatItem
                   label={t(lang, 'Alignments')}
                   value={result.stats.totalAlignments}
                   description="Total number of distinct parallel passages identified by the algorithm."
                   topic="alignments"
                   onHelpClick={setActiveHelpModal}
                 />
                 {result.stats.engine?.sia ? (
                   result.stats.engine.sia.learned?.length ? (
                     <StatItem
                       label={tx(lang, 'stat.learned')}
                       value={result.stats.engine.sia.learned.length}
                       description={tx(lang, 'stat.learned.desc')}
                       topic="learned"
                       onHelpClick={setActiveHelpModal}
                     />
                   ) : (
                     <StatItem
                       label={tx(lang, 'stat.significance')}
                       value={`E ≤ ${formatE(result.stats.engine.sia.eValue)}`}
                       description={tx(lang, 'stat.significance.desc')}
                       topic="significance"
                       onHelpClick={setActiveHelpModal}
                     />
                   )
                 ) : (
                 <StatItem
                   label={t(lang, 'Unique N-Grams')}
                   value={result.stats.uniqueNgrams}
                   description={t(lang, 'The count of distinct matching sequences. If a specific phrase is reused 10 times, it counts as 10 alignments but only 1 unique N-gram.')}
                   topic="uniqueNgrams"
                   onHelpClick={setActiveHelpModal}
                 />
                 )}
               </div>
               <div className="flex flex-col gap-1.5 pl-6 border-l border-gray-100">
                  <div className="text-[0.71875rem] text-gray-500 uppercase font-bold tracking-widest flex items-center">
                    {t(lang, 'Total Token Count')}
                    <HelpButton topic="totalTokenCount" onClick={setActiveHelpModal} />
                  </div>
                  <div className="flex gap-2">
                    <div className="px-3 py-1 text-white rounded-full text-[0.71875rem] font-mono font-semibold shadow-sm tabular-nums" style={{background:'#2563eb'}} title={tx(lang, 'tok.title', { w: nameA, n: fmtInt(lang, result.tokensA.length) })} data-testid="tokens-a">α {fmtInt(lang, result.tokensA.length)}</div>
                    <div className="px-3 py-1 text-white rounded-full text-[0.71875rem] font-mono font-semibold shadow-sm tabular-nums" style={{background:'#b45309'}} title={tx(lang, 'tok.title', { w: nameB, n: fmtInt(lang, result.tokensB.length) })} data-testid="tokens-b">β {fmtInt(lang, result.tokensB.length)}</div>
                  </div>
               </div>
            </div>

            {result.stats.engine?.sia && <SiaSummary lang={lang} sia={result.stats.engine.sia} elapsedMs={result.stats.engine.elapsedMs} kept={result.stats.engine.kept} workers={result.stats.engine.workers} />}
            {result.stats.engine && !result.stats.engine.sia && (result.stats.engine.mode === 'indexed' || result.stats.engine.truncated) && (
              <div className="-mt-3 px-4 py-2.5 rounded-md border border-amber-200 bg-amber-50/70 text-[0.78125rem] leading-relaxed text-amber-900 font-sans flex gap-2.5" role="note" data-testid="engine-notice">
                <svg className="w-4 h-4 shrink-0 mt-px text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <div>
                  {result.stats.engine.mode === 'indexed' && (
                    <span>
                      {tx(lang, 'notice.indexed', { a: fmtInt(lang, result.stats.engine.tokensA), b: fmtInt(lang, result.stats.engine.tokensB), s: (result.stats.engine.elapsedMs / 1000).toFixed(1) })}{' '}
                      {(result.stats.engine.workers ?? 1) > 1 && `${tx(lang, 'notice.parallel', { n: result.stats.engine.workers! })} `}
                    </span>
                  )}
                  {result.stats.engine.truncated && (
                    <span>{tx(lang, 'notice.truncated', { found: fmtInt(lang, result.stats.engine.totalFound), kept: fmtInt(lang, result.stats.engine.kept) })}</span>
                  )}
                </div>
              </div>
            )}

            {(() => {
              // Line-initial reference labels: cited (left out of the collation), or collated as words
              const cited = !!result.stats.engine?.labels;
              const asWords = !cited && ((refA?.kind === 'label' && labelsAreTokens.a) || (refB?.kind === 'label' && labelsAreTokens.b));
              if (!cited && !asWords) return null;
              return (
                <div className="-mt-3 px-4 py-2 rounded-md border border-slate-200 bg-slate-50/80 text-[0.78125rem] leading-relaxed text-slate-700 font-sans flex gap-2.5" role="note" data-testid="labels-note">
                  <span className="shrink-0 mt-0.5 w-4 h-4 rounded bg-slate-300/70 text-slate-800 text-[0.6875rem] font-bold flex items-center justify-center" aria-hidden="true">
                    §
                  </span>
                  <div className="min-w-0">
                    {cited ? tx(lang, 'labels.note', { a: fmtInt(lang, refA?.openings.size ?? 0), b: fmtInt(lang, refB?.openings.size ?? 0) }) : tx(lang, 'labels.note.text')}{' '}
                    <button
                      type="button"
                      data-testid="labels-switch"
                      disabled={isProcessing}
                      onClick={() => {
                        setConfig(c => ({ ...c, labelsAsText: cited ? true : undefined }));
                        if (aiAnalysisResults.length > 0) setAiHold(true); // the same texts: the AI reading that exists still holds
                        setPendingRun(true);
                      }}
                      className="underline decoration-dotted underline-offset-2 text-slate-800 hover:text-slate-950 disabled:opacity-50"
                    >
                      {tx(lang, cited ? 'labels.asText' : 'labels.asCitations')}
                    </button>
                  </div>
                </div>
              );
            })()}

            {result.stats.engine?.marks && (
              // Paragraph marks ○ at the start or end of lines: punctuation, not words (3.14.12)
              <div className="-mt-3 px-4 py-2 rounded-md border border-slate-200 bg-slate-50/80 text-[0.78125rem] leading-relaxed text-slate-700 font-sans flex gap-2.5" role="note" data-testid="marks-note">
                <span className="shrink-0 mt-0.5 w-4 h-4 rounded bg-slate-300/70 text-slate-800 text-[0.6875rem] font-bold flex items-center justify-center" aria-hidden="true">
                  ○
                </span>
                <div className="min-w-0">
                  {tx(lang, 'marks.note', { a: fmtInt(lang, result.stats.engine.marks.a), b: fmtInt(lang, result.stats.engine.marks.b) })}
                </div>
              </div>
            )}

            {/* Sticky Workspace Toolbar: View Switcher + Filter Bar + Match Stepper */}
            <div ref={toolbarAnchorRef} aria-hidden="true" className="h-0 -mt-6" />
            <div data-testid="result-toolbar" className="md:sticky md:top-2 z-30 bg-white/95 backdrop-blur-md px-3 sm:px-4 py-3 rounded-md border border-gray-200 shadow-md flex flex-col gap-2.5 scroll-mt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Workspace Mode Tabs */}
                <div role="tablist" aria-label={tx(lang, 'cmd.g.view')} data-testid="workspace-tabs" className="grid grid-cols-2 w-full sm:w-auto sm:flex sm:items-center gap-1 bg-gray-100 p-1 rounded-md max-w-full sm:overflow-x-auto custom-scrollbar">
                  {([
                    { id: 'overview', label: tx(lang, 'tab.overview'), icon: '◫' },
                    { id: 'reader', label: tx(lang, 'tab.reader'), icon: '📖' },
                    { id: 'charts', label: tx(lang, 'tab.charts'), icon: '📊' },
                    { id: 'findings', label: tx(lang, 'tab.findings'), icon: '§' },
                  ] as const).map((tab, i) => (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={activeWorkspaceTab === tab.id}
                      onClick={() => switchTab(tab.id)}
                      title={`${tab.label} (${i + 1})`}
                      data-tab={tab.id}
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:whitespace-nowrap shrink-0 ${
                        activeWorkspaceTab === tab.id
                          ? 'bg-academic-blue text-white shadow-sm'
                          : 'text-gray-600 hover:text-academic-blue hover:bg-white/70'
                      }`}
                    >
                      <span aria-hidden="true">{tab.icon}</span>
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* Filter & Search Controls */}
                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
                  <div className="relative min-w-[160px] max-w-[240px] flex-1 sm:flex-initial">
                    <input
                      ref={filterInputRef}
                      type="text"
                      value={matchSearch}
                      onChange={e => setMatchSearch(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Escape') { setMatchSearch(''); (e.target as HTMLInputElement).blur(); } }}
                      placeholder={`${tx(lang, 'ui.filter')}  /`}
                      aria-label={tx(lang, 'flt.label')}
                      aria-describedby="match-filter-hint"
                      title={tx(lang, 'flt.hint')}
                      data-testid="match-filter"
                      className="w-full pl-7 pr-6 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-md focus:bg-white focus:border-academic-blue focus:outline-none"
                    />
                    <span id="match-filter-hint" className="sr-only">{tx(lang, 'flt.hint')}</span>
                    <svg className="w-3.5 h-3.5 text-gray-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    {matchSearch && (
                      <button type="button" onClick={() => { setMatchSearch(''); filterInputRef.current?.focus(); }} aria-label={tx(lang, 'flt.clear')} title={tx(lang, 'flt.clear')} data-testid="match-filter-clear" className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 text-xs">✕</button>
                    )}
                  </div>

                  {/* Similarity Tier Chips */}
                  <div className="flex items-center gap-1 text-[0.71875rem]" role="group" aria-label={tx(lang, 'flt.band')}>
                    {([
                      { id: 'all', label: tx(lang, 'ui.all') },
                      { id: 'exact', label: '95%+' },
                      { id: 'high', label: '80–94%' },
                      { id: 'low', label: '<80%' },
                    ] as const).map(tier => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSimFilter(tier.id)}
                        aria-pressed={simFilter === tier.id}
                        className={`px-2 py-1 rounded border font-mono font-semibold transition-colors ${
                          simFilter === tier.id
                            ? 'bg-academic-gold text-white border-academic-gold'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>

                  {/* Sort Selector */}
                  <select
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value as any)}
                    className="text-[0.75rem] bg-white border border-gray-200 rounded-md px-2 py-1 text-gray-700 font-medium focus:outline-none focus:border-academic-blue cursor-pointer"
                    title={tx(lang, 'sort.title')}
                    data-testid="sort-select"
                  >
                    <option value="similarity">{tx(lang, 'sort.similarity')}</option>
                    {result.stats.engine?.sia && <option value="evalue">{tx(lang, 'sort.evalue')}</option>}
                    <option value="source">{tx(lang, 'sort.source')}</option>
                    <option value="target">{tx(lang, 'sort.target')}</option>
                    <option value="length">{tx(lang, 'sort.length')}</option>
                  </select>

                  {/* Review filter and progress */}
                  <select
                    value={reviewFilter}
                    onChange={e => setReviewFilter(e.target.value as ReviewFilter)}
                    className="text-[0.75rem] bg-white border border-gray-200 rounded-md px-2 py-1 text-gray-700 font-medium focus:outline-none focus:border-academic-blue cursor-pointer"
                    title={tx(lang, 'rv.filter')}
                    aria-label={tx(lang, 'rv.filter')}
                    data-testid="review-filter"
                  >
                    <option value="all">{tx(lang, 'rv.f.all')}</option>
                    <option value="open">{tx(lang, 'rv.f.open', { n: reviewCounts ? reviewCounts.total - reviewCounts.reviewed : 0 })}</option>
                    <option value="yes">{tx(lang, 'rv.f.yes', { n: reviewCounts?.yes ?? 0 })}</option>
                    <option value="maybe">{tx(lang, 'rv.f.maybe', { n: reviewCounts?.maybe ?? 0 })}</option>
                    <option value="no">{tx(lang, 'rv.f.no', { n: reviewCounts?.no ?? 0 })}</option>
                  </select>
                  {!!reviewCounts?.reviewed && (
                    <span
                      className="flex items-center gap-1.5 text-[0.71875rem] text-gray-600"
                      title={tx(lang, 'rv.progress.title', { y: reviewCounts.yes, m: reviewCounts.maybe, n: reviewCounts.no })}
                      data-testid="review-progress"
                    >
                      <span className="w-16 h-1.5 rounded-full bg-gray-100 overflow-hidden flex" aria-hidden="true">
                        <span style={{ width: `${(reviewCounts.yes / Math.max(1, reviewCounts.total)) * 100}%`, background: '#16a34a' }} />
                        <span style={{ width: `${(reviewCounts.maybe / Math.max(1, reviewCounts.total)) * 100}%`, background: '#d97706' }} />
                        <span style={{ width: `${(reviewCounts.no / Math.max(1, reviewCounts.total)) * 100}%`, background: '#dc2626' }} />
                      </span>
                      <span className="font-mono tabular-nums">{tx(lang, 'rv.progress', { r: reviewCounts.reviewed, n: reviewCounts.total })}</span>
                    </span>
                  )}

                  <span
                    className="text-[0.71875rem] font-mono text-gray-600 bg-gray-100 px-2 py-1 rounded"
                    data-testid="match-count"
                    title={tx(lang, 'flt.count', { n: fmtInt(lang, sortedMatches.length), total: fmtInt(lang, result.matches.length) })}
                  >
                    <span aria-hidden="true">{sortedMatches.length} / {result.matches.length}</span>
                    <span className="sr-only">{tx(lang, 'flt.count', { n: fmtInt(lang, sortedMatches.length), total: fmtInt(lang, result.matches.length) })}</span>
                  </span>
                </div>
              </div>

              {/* What the filter of the matches found: wording, a place, or both */}
              {matchFilter && (
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 -mt-1 text-[0.75rem] text-slate-700 font-sans" role="status" data-testid="match-filter-note">
                  <span className="min-w-0 break-words">
                    {(() => {
                      const p = matchFilter.places.map(x => `${x.side === 'A' ? 'α' : 'β'} ${x.label}`).join(' · ');
                      const v = { q: matchFilter.query, p, n: fmtInt(lang, matchFilterCount), total: fmtInt(lang, result.matches.length) };
                      return tx(lang, !p ? 'flt.note.words' : matchFilter.words ? 'flt.note.both' : 'flt.note.place', v);
                    })()}
                    {matchFilter.places.length === 0 && looksLikePlace(matchFilter.query) && <span className="text-slate-600" data-testid="match-filter-noplace"> · {tx(lang, 'flt.noPlace')}</span>}
                  </span>
                </div>
              )}

              {/* Match Stepper Bar (when a match is selected or quick-step) */}
              {selectedMatch && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 text-xs">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="px-2 py-0.5 rounded bg-academic-red text-white font-mono font-bold text-[0.75rem] shrink-0">
                      {selectedMatch.similarity.toFixed(1)}%
                    </span>
                    {selectedMatchIdx >= 0 && (
                      <span className="text-[0.71875rem] font-mono text-gray-500 shrink-0">
                        {tx(lang, 'ui.matchN', { n: selectedMatchIdx + 1, total: sortedMatches.length })}
                      </span>
                    )}
                    <span className="text-xs font-coptic text-academic-blue truncate italic">
                      "{selectedMatch.sourcePhrase}" ↔ "{selectedMatch.targetPhrase}"
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto sm:shrink-0" data-testid="stepper-actions">
                    <div className="flex items-center rounded border border-gray-200 overflow-hidden mr-1" role="radiogroup" aria-label={tx(lang, 'rv.title')} data-testid="stepper-review">
                      {(['yes', 'maybe', 'no'] as const).map(v => {
                        const on = reviews[matchKey(selectedMatch)]?.v === v;
                        const st = VERDICT_STYLE[v];
                        return (
                          <button
                            key={v}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            data-verdict={v}
                            onClick={() => (on ? setReview(selectedMatch, { v: undefined }) : reviewSelected(v))}
                            title={`${tx(lang, `rv.${v}`)} (${v === 'yes' ? 'Y' : v === 'maybe' ? 'U' : 'N'})`}
                            className="w-7 h-7 text-[0.8125rem] font-bold border-r last:border-r-0 border-gray-200"
                            style={on ? { color: st.fg, background: st.bg } : { color: '#64748b', background: '#fff' }}
                          >
                            {st.icon}
                          </button>
                        );
                      })}
                    </div>
                    <button onClick={() => handleStepMatch(-1)} className="px-2.5 py-1 rounded border border-gray-200 bg-white hover:border-academic-blue text-[0.75rem] font-semibold text-gray-700" title={`${tx(lang, 'ui.prev')} (←)`} aria-label={tx(lang, 'ui.prev')}>←<span className="hidden sm:inline"> {tx(lang, 'ui.prev')}</span></button>
                    <button onClick={() => handleStepMatch(1)} className="px-2.5 py-1 rounded border border-gray-200 bg-white hover:border-academic-blue text-[0.75rem] font-semibold text-gray-700" title={`${tx(lang, 'ui.next')} (→)`} aria-label={tx(lang, 'ui.next')}><span className="hidden sm:inline">{tx(lang, 'ui.next')} </span>→</button>
                    <button onClick={() => setDetailModalMatch(selectedMatch)} className="px-2.5 py-1 rounded bg-academic-blue text-white hover:bg-academic-lightBlue text-[0.75rem] font-semibold">{tx(lang, 'ui.inspect')}</button>
                    <button onClick={() => setSelectedMatch(null)} className="px-2 py-1 rounded text-gray-500 hover:text-academic-red text-xs font-bold" title={`${tx(lang, 'ui.clearSel')} (Esc)`} aria-label={tx(lang, 'ui.clearSel')}>✕</button>
                  </div>
                </div>
              )}
            </div>

            {/* Macro-level Alignment Flow */}
            {(activeWorkspaceTab === 'overview' || activeWorkspaceTab === 'charts') && (
              <VizPanel
                ref={alignmentFlowRef}
                title={t(lang, 'Macro-Level Alignment Flow')}
                subtitle={t(lang, 'viz.sub.flow')}
                help={<HelpButton topic="macroAlignment" onClick={setActiveHelpModal} />}
                toolbar={<ChartToolbar containerRef={alignmentFlowRef} filename="icoma-alignment-flow" />}
                className="max-w-full"
              >
                <AlignmentFlow matches={sortedMatches} sourceLength={result.tokensA.length} targetLength={result.tokensB.length} onSelectMatch={setSelectedMatch} selectedMatch={selectedMatch} witnessAlphaName={nameA} witnessBetaName={nameB} />
              </VizPanel>
            )}

            {/* Parallel Text Reader + Match Gallery Row */}
            {(activeWorkspaceTab === 'overview' || activeWorkspaceTab === 'reader') && (
              <div ref={readerRowRef} className={`grid grid-cols-1 xl:grid-cols-12 gap-6 scroll-mt-28 ${activeWorkspaceTab === 'reader' ? 'xl:h-[76vh] xl:min-h-[620px]' : 'xl:h-[620px]'}`}>
                {/* Left Column: Parallel Viewer */}
                <div className="xl:col-span-7 flex flex-col h-[72vh] min-h-[420px] xl:h-full bg-white shadow-sm rounded-md overflow-hidden border border-gray-200">
                  <ParallelViewer
                    tokensA={result.tokensA}
                    tokensB={result.tokensB}
                    alignments={result.alignments}
                    matches={sortedMatches}
                    onSelectMatch={setSelectedMatch}
                    selectedMatch={selectedMatch}
                    witnessAlphaName={nameA}
                    witnessBetaName={nameB}
                    fontSize={fontSize}
                    onInspectMatch={m => setDetailModalMatch(m)}
                    help={<HelpButton topic="reader" onClick={setActiveHelpModal} />}
                    goTo={readerGoto}
                    onGoToDone={clearReaderGoto}
                  />
                </div>

                {/* Right Column: Full-height Breathable Match Gallery */}
                <div ref={matchGalleryContainerRef} className={`xl:col-span-5 bg-white border border-gray-200 rounded-md shadow-sm flex flex-col overflow-hidden h-[64vh] min-h-[360px] xl:h-full`} style={galleryFullscreen ? { background: '#f8f7f4' } : undefined}>
                  <div className="bg-academic-paper px-4 py-2.5 border-b border-gray-200 shrink-0">
                    {/* the controls wrap onto a line of their own where the title leaves no room (German at 390 px) */}
                    <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1.5" data-testid="gallery-header">
                      <span className={`font-bold uppercase text-academic-blue tracking-widest flex items-center min-w-0 ${galleryFullscreen ? 'text-base' : 'text-[0.75rem]'}`}>
                        {t(lang, 'Match Gallery')}
                        <span className="ml-2 font-mono text-[0.71875rem] text-gray-500 font-normal">({sortedMatches.length})</span>
                        <HelpButton topic="matchGallery" onClick={setActiveHelpModal} />
                      </span>
                      <div className="flex items-center gap-2 ml-auto">
                        <ZoomControls zoom={galleryZoom} onZoomChange={setGalleryZoom} />
                        <div className="w-px h-3 bg-gray-200"></div>
                        <FullscreenButton containerRef={matchGalleryContainerRef} />
                      </div>
                    </div>
                    {galleryFullscreen && (
                      <div className="flex items-center gap-4 mt-2 text-[0.71875rem] text-gray-500">
                        <span className="font-mono">{sortedMatches.length} {t(lang, 'matches ranked by similarity')}</span>
                        <div className="flex items-center gap-3">
                          {SIMILARITY_BANDS.map(b => (
                            <span key={b.key} className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full" style={{ background: b.color }}></span> {b.label}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div ref={matchGalleryScrollRef} className={`flex-1 overflow-y-auto custom-scrollbar bg-gray-50/30 ${galleryFullscreen ? 'p-6' : 'p-3 space-y-2.5'}`} style={!galleryFullscreen ? { transform: `scale(${galleryZoom})`, transformOrigin: 'top left', width: galleryZoom !== 1 ? `${100 / galleryZoom}%` : undefined } : { transform: `scale(${galleryZoom})`, transformOrigin: 'top center', width: galleryZoom !== 1 ? `${100 / galleryZoom}%` : undefined, margin: '0 auto' }}>
                    <MatchGalleryList
                      matches={sortedMatches}
                      selectedMatch={selectedMatch}
                      onSelect={setSelectedMatch}
                      onInspect={inspectMatch}
                      fontSize={fontSize}
                      witnessAlphaName={nameA}
                      witnessBetaName={nameB}
                      lang={lang}
                      mode={galleryFullscreen ? 'ranking' : 'compact'}
                      zoom={galleryZoom}
                      scrollRootRef={matchGalleryScrollRef}
                      emptyHint={
                        <div className="h-full flex flex-col items-center justify-center text-gray-500 py-20 px-8 text-center">
                          <p className="text-xs uppercase font-bold tracking-widest">{t(lang, 'No Matches Detected')}</p>
                          {matchSearch.trim() || simFilter !== 'all' || reviewFilter !== 'all' ? (
                            <>
                              <p className="text-[0.75rem] mt-1">{tx(lang, 'flt.empty')}</p>
                              <button
                                type="button"
                                onClick={() => { setMatchSearch(''); setSimFilter('all'); setReviewFilter('all'); }}
                                data-testid="match-filter-clear-all"
                                className="mt-2 px-2.5 py-1 rounded border border-gray-300 bg-white text-[0.75rem] font-semibold text-slate-700 hover:border-academic-blue hover:text-academic-blue"
                              >
                                {tx(lang, 'flt.clearAll')}
                              </button>
                            </>
                          ) : (
                            <p className="text-[0.75rem] mt-1">{t(lang, 'Try lowering the threshold or increasing window size.')}</p>
                          )}
                        </div>
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Synopsis & critical apparatus (reader tab; overview) */}
            {insights && (activeWorkspaceTab === 'reader' || activeWorkspaceTab === 'overview') && (
              <SynopsisPanel
                ref={synopsisRef}
                passages={insights.passages}
                tokensA={result.tokensA}
                tokensB={result.tokensB}
                witnessAlphaName={nameA}
                witnessBetaName={nameB}
                lang={lang}
                fontSize={fontSize}
                selectedMatch={selectedMatch}
                onLocate={locateInReader}
                onSetupAI={openAISettings}
                help={<HelpButton topic="synopsis" onClick={setActiveHelpModal} />}
              />
            )}

            {/* Passage-level findings */}
            {insights && (activeWorkspaceTab === 'overview' || activeWorkspaceTab === 'findings') && (
              <FindingsPanel
                ref={findingsRef}
                insights={insights}
                tokensA={result.tokensA}
                tokensB={result.tokensB}
                shownMatches={deferredMatches.length}
                matches={deferredMatches}
                selectedMatch={selectedMatch}
                onSelectMatch={setSelectedMatch}
                witnessAlphaName={nameA}
                witnessBetaName={nameB}
                lang={lang}
                help={<HelpButton topic="findings" onClick={setActiveHelpModal} />}
                onOpenTable={
                  activeWorkspaceTab === 'overview'
                    ? () => {
                        setActiveWorkspaceTab('findings');
                        requestAnimationFrame(() => matchTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                      }
                    : undefined
                }
              />
            )}
            {activeWorkspaceTab === 'findings' && (
              <MatchTable ref={matchTableRef} matches={sortedMatches} selectedMatch={selectedMatch} onSelectMatch={setSelectedMatch} lang={lang} exports={exportActions} help={<HelpButton topic="matchTable" onClick={setActiveHelpModal} />} />
            )}

            {/* Visual analytics grid — every panel shares the VizPanel chrome */}
            {(activeWorkspaceTab === 'overview' || activeWorkspaceTab === 'charts') && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <VizPanel
                  ref={circularArcRef}
                  title={t(lang, 'Circos Intertextuality Diagram')}
                  subtitle={t(lang, 'viz.sub.circos')}
                  tag="NEW"
                  toolbar={<ChartToolbar containerRef={circularArcRef} filename="icoma-circos-diagram" />}
                >
                  <CircularArcDiagram
                    matches={sortedMatches}
                    sourceLength={result.tokensA.length}
                    targetLength={result.tokensB.length}
                    onSelectMatch={setSelectedMatch}
                    selectedMatch={selectedMatch}
                    witnessAlphaName={nameA}
                    witnessBetaName={nameB}
                  />
                </VizPanel>

                <VizPanel
                  ref={heatmapRef}
                  title={t(lang, 'Position Correspondence (Heatmap)')}
                  subtitle={t(lang, 'viz.sub.heatmap')}
                  help={<HelpButton topic="heatmapView" onClick={setActiveHelpModal} />}
                  toolbar={<ChartToolbar containerRef={heatmapRef} filename="icoma-heatmap" />}
                >
                  <Heatmap
                    matches={sortedMatches}
                    sourceLength={result.tokensA.length}
                    targetLength={result.tokensB.length}
                    onSelectMatch={setSelectedMatch}
                    selectedMatch={selectedMatch}
                    onHelpClick={setActiveHelpModal}
                    lang={lang}
                    witnessAlphaName={nameA}
                    witnessBetaName={nameB}
                  />
                </VizPanel>

                <VizPanel
                  ref={densityLandscapeRef}
                  title={t(lang, 'Reuse Density & Structural Landscape')}
                  subtitle={t(lang, 'viz.sub.landscape')}
                  tag="NEW"
                  toolbar={<ChartToolbar containerRef={densityLandscapeRef} filename="icoma-density-landscape" />}
                >
                  <ReuseDensityLandscape
                    matches={sortedMatches}
                    sourceLength={result.tokensA.length}
                    targetLength={result.tokensB.length}
                    onSelectMatch={setSelectedMatch}
                    selectedMatch={selectedMatch}
                    witnessAlphaName={nameA}
                    witnessBetaName={nameB}
                  />
                </VizPanel>

                <VizPanel
                  ref={collationExplorerRef}
                  title={t(lang, 'Quadrant & Transposition Drift Explorer')}
                  subtitle={t(lang, 'viz.sub.explorer')}
                  tag="NEW"
                  toolbar={<ChartToolbar containerRef={collationExplorerRef} filename="icoma-quadrant-drift" />}
                >
                  <CollationExplorer
                    matches={sortedMatches}
                    sourceLength={result.tokensA.length}
                    targetLength={result.tokensB.length}
                    onSelectMatch={setSelectedMatch}
                    selectedMatch={selectedMatch}
                    witnessAlphaName={nameA}
                    witnessBetaName={nameB}
                  />
                </VizPanel>

                <VizPanel
                  ref={networkRef}
                  title={t(lang, 'Cluster View (Network Graph)')}
                  subtitle={t(lang, 'viz.sub.network')}
                  help={<HelpButton topic="clusterView" onClick={setActiveHelpModal} />}
                  toolbar={<ChartToolbar containerRef={networkRef} filename="icoma-network-graph" />}
                >
                  <NetworkGraph matches={sortedMatches} onSelectMatch={setSelectedMatch} selectedMatch={selectedMatch} witnessAlphaName={nameA} witnessBetaName={nameB} />
                </VizPanel>

                <VizPanel
                  ref={histogramRef}
                  title={t(lang, 'Similarity Distribution')}
                  subtitle={t(lang, 'viz.sub.hist')}
                  help={<HelpButton topic="similarityDistribution" onClick={setActiveHelpModal} />}
                  toolbar={<ChartToolbar containerRef={histogramRef} filename="icoma-similarity-histogram" />}
                >
                  <SimilarityHistogram matches={sortedMatches} selectedMatch={selectedMatch} onSelectMatch={setSelectedMatch} threshold={config.threshold} survivalLabel={tx(lang, 'hist.survival')} />
                </VizPanel>

                <VizPanel
                  ref={dispersionRef}
                  title={t(lang, 'Witness Dispersion')}
                  subtitle={t(lang, 'viz.sub.dispersion')}
                  help={<HelpButton topic="witnessDispersion" onClick={setActiveHelpModal} />}
                  toolbar={<ChartToolbar containerRef={dispersionRef} filename="icoma-dispersion-plot" />}
                  className="lg:col-span-2"
                >
                  <DispersionPlot matches={sortedMatches} sourceLength={result.tokensA.length} targetLength={result.tokensB.length} onSelectMatch={setSelectedMatch} selectedMatch={selectedMatch} witnessAlphaName={nameA} witnessBetaName={nameB} />
                </VizPanel>
              </div>
            )}

            {/* AI Intertextuality Analysis */}
            {renderAiDock(insights?.passages.length ? aiEvidence : undefined)}
          </div>
        )}

        {/* AI Analysis available even without collation results */}
        {!result && renderAiDock()}
      </main>
      
      {/* Visual Footer */}
      <footer className="mt-auto py-6 border-t border-gray-200 bg-white text-center flex flex-col items-center gap-3">
         <p className="text-[0.71875rem] text-gray-800 uppercase tracking-[0.3em]">{t(lang, 'Advanced Digital Humanities Collation Tool')} • v{ICOMA_VERSION} Enterprise</p>
         <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-4 text-[0.71875rem] text-gray-500 uppercase tracking-widest">
            <div className="flex items-center gap-1">
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="hover:text-academic-blue transition-colors flex items-center gap-1">
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-14h2v8h-2zm0 10h2v2h-2z"/></svg>
                CC BY 4.0 License
              </a>
              <span>(<a href="https://somiyagawa.com/" target="_blank" rel="noopener noreferrer" className="hover:text-academic-blue underline transition-colors">So Miyagawa</a>)</span>
            </div>
            <span className="text-gray-300">|</span>
            <button type="button" onClick={() => setIsChangelogOpen(true)} aria-haspopup="dialog" data-testid="changelog-open" className="hover:text-academic-blue transition-colors flex items-center gap-1">
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              {t(lang, 'Changelog')}
            </button>
            <span className="text-gray-300">|</span>
            <a href="/tour.html" target="_blank" rel="noopener" title={tx(lang, 'ui.videoTour.hint')} data-testid="video-tour-link" className="hover:text-academic-blue transition-colors flex items-center gap-1">
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              {tx(lang, 'ui.videoTour')}
            </a>
            <span className="text-gray-300">|</span>
            <a href="https://github.com/somiyagawa/ICoMa-" target="_blank" rel="noopener noreferrer" className="hover:text-academic-blue transition-colors flex items-center gap-1">
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
              GitHub
            </a>
         </div>
         <p className="text-[0.6875rem] text-gray-500 mt-1">© 2026 <a href="https://somiyagawa.com/" target="_blank" rel="noopener noreferrer" className="hover:text-academic-blue underline transition-colors">So Miyagawa</a> Computational Linguistics Lab, University of Tsukuba</p>
      </footer>

      {/* Changelog: a dialog (role, name, Esc, focus kept inside and given back) */}
      {isChangelogOpen && (
        <ChangelogDialog lang={lang} onClose={() => setIsChangelogOpen(false)}>
              {/* The newest version in the interface language (services/changelogLatest.ts, the author's answer of
                  2026-12-25). When a new version is written there, move the English items of the one it replaces
                  here, at the top of the earlier versions. */}
              <div data-testid="changelog-latest">
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v{LATEST_CHANGES.version} Enterprise ({LATEST_CHANGES.date[lang]})</h3>
                <ul className="list-disc pl-5 space-y-1">
                  {LATEST_CHANGES.items[lang].map((it, i) => (
                    <li key={i}>
                      {it.lead && (
                        <>
                          <strong>{it.lead}</strong>
                          {LEAD_SEPARATOR[lang]}
                        </>
                      )}
                      {it.text}
                    </li>
                  ))}
                </ul>
                {lang !== 'en' && (
                  <p className="mt-3 text-[0.75rem] text-gray-500" data-testid="changelog-earlier-note">
                    {tx(lang, 'ui.changelogEarlier')}
                  </p>
                )}
              </div>
              {/* the earlier versions, in English (marked as such for screen readers in the other languages) */}
              <div lang={lang === 'en' ? undefined : 'en'} className="space-y-6" data-testid="changelog-earlier">
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.11 Enterprise (January 2027)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The command palette for screen readers and the keyboard</strong>: a screen reader now reads out the highlighted command as ↑ and ↓ move through the list (Page Up and Page Down: eight at a time), names the group it stands in, and says how many commands match what is typed. Tab no longer leaves the search field for the 44 commands, after which the arrow keys had stopped working: the focus stays in the field, also when a command is clicked.</li>
                  <li><strong>The floating buttons on phones</strong>: the two round buttons at the bottom left (☰ back to the result toolbar, ↑ back to the top) step aside while the page is scrolled down and come back when it is scrolled up or reaches its end, so that they no longer cover the tabs, the keys of the figures or the match cards being read. Reached with the keyboard, they show themselves. Wide screens are unchanged.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.10 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The figures’ axes cite the witnesses’ places</strong>: the two axes of the heatmap and the tracks of the alignment flow are marked by each witness’s chapters (Mark 1–16 across, Matthew 1–28 down) instead of word numbers and percentages; zoomed into the heatmap, by its verses or sections (3:16). A witness cited by lines is marked by its line numbers; only a witness without line breaks keeps word positions or shares. The axis titles and the flow’s keys say what the marks count.</li>
                  <li>β’s name beside the heatmap now reads downwards, as β runs, and no longer runs over the marks (“10,000”); on phones the similarity key takes a line of its own below α’s name. The help on both axes and on the alignment flow is rewritten in the seven languages.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.9 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The apparatus cites α’s places</strong>: in the Apparatus view of the synopsis, and in the apparatus copied, downloaded or packaged, each entry stands under α’s verse, section or line (1:3, l. 12) instead of its word number, and a lemma that occurs more than once in that place carries the number of its occurrence raised, as in an edition (verbum², the second verbum of the verse). Each passage is headed by its places. Pointing at a place shows the word number; a witness α without line breaks keeps the word numbers.</li>
                  <li>The variant list (CSV and the Excel sheet Variants) gives each reading’s verse, section or line in α and in β (alpha_ref, beta_ref, after the earlier columns), and the passages of the JSON file their references.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.8 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Go to a place</strong>: type a place in the command palette (? or ⌘K / Ctrl+K) as the cards cite it — 1:3, a chapter, α 1:3 or β 3:16 for one witness, l. 12, or β 31 for the words of a witness without lines. “Go to … in the reader” brings each column to the start of the place and marks its words for a moment, opening the reader from any view; “Show only the matches at …” puts it in the filter. Each says on the right where it will go or how many matches stand there; a place that neither witness has is said at once.</li>
                  <li>On phones the header of the match gallery wraps, so that its button Full is no longer cut off (German at 390 px); the palette loads a file “as Witness α / β” in every language (it said A and B, and in four languages English).</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.7 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The match table on phones</strong>: below 640 px each match is a card that gives what the seven columns of the table give — the verdict and #, the similarity (with the E-value under SIA), the length, the places in α and β, and both wordings — so nothing is cut off at the right any more (on a 390 px phone only #, the similarity and the place in α could be read). Sort by above the cards chooses the order and the button beside it reverses it; fifty cards are shown at a time. A tap selects the match in every view; ↓ and ↑ go from card to card. Wide screens keep the table (decided by the author on 2026-12-27).</li>
                  <li>The help on the match table explains the cards in the seven languages.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.6 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Help on the synopsis, the Findings and the match table</strong>: a “?” beside the titles of Synopsis &amp; Critical Apparatus, Findings and Match Table &amp; Export opens a topic in your language: what each panel shows, how its figures are computed (agreement, bits, the kinds of difference and their possible mechanical causes; order preserved and Kendall’s τ, drift, unique material; the columns of the table), and how to sort, select, copy and export. These panels had no help until now.</li>
                  <li><strong>This changelog speaks your language</strong>: the newest version is described in the interface language (decided by the author on 2026-12-25); earlier versions remain in English. In Japanese, Korean and Latin the changelog now has the same name in its title and on its close button.</li>
                  <li>The sort menu of the gallery names the witnesses α and β (“order in α”), as everywhere else; it still said A and B.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.5 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The cluster view (network graph) can be used from the keyboard</strong>: Tab enters the graph — at the wording last visited, else at the α wording of the selected match, else at the strongest — and the next Tab goes on to the next control, so the graph is a single stop however many nodes it has. The arrow keys move to the nearest wording in that direction (the view follows when it leaves the frame), Home to the strongest; Enter or Space selects its strongest match in every view, as a click does, and Esc clears the selection. While a wording has the focus, the arrow keys move in the graph instead of stepping through the matches. The wording reached is ringed in blue, named with its neighbours and described in a tooltip.</li>
                  <li><strong>Screen readers</strong> hear the figure as a group (“Cluster view: 79 wordings joined by 60 matches”) described by the keyboard keys, and each wording as a button named by its witness, its wording, the number of its connections and its strongest similarity, pressed when it belongs to the selected match. A line under the graph gives the keys; the help on the cluster view explains them in the seven languages.</li>
                  <li><strong>This changelog is a dialog</strong>: it is named by its title, the focus moves into it and back to what opened it, Esc closes it and Tab stays inside; its close button, which had no name, is named in your language.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.4 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The labels of the cluster view (network graph) can be read at every zoom</strong>: they keep their size (they grew to 21 px in a small graph and shrank to 5 px in a large one) and stand beside their own node — below, above, to the right or the left — without covering another node, another label or the keys; as many are shown as find room, the selected match and the hovered phrases first, then phrases shared by several matches. Zoom in to name more.</li>
                  <li><strong>The cluster view keeps its layout when the filters change</strong>: after another number of matches (30, 60, 120), a filter of the matches, a similarity band or the review filter, the nodes that remain keep their places and new ones are added beside their partners or around the graph, so one picture can be compared with the next; clearing the filter gives every node its place back. ▶ lets the physics rearrange the graph. On a phone the graph is drawn to the shape of the screen.</li>
                  <li><strong>The tooltips of the figures cite places as the cards do</strong>: a verse (<em>1:3</em>), a line (<em>l. 12</em>) or a section, else the siglum and the word number counted from 1 (<em>β 31</em>); they showed the token index counted from 0 (“pos 30”). Their titles are in your language (“Cluster Link”, “Chord” and “Parallel Match” were English), and the circos diagram words the shift of a match as the alignment flow does.</li>
                  <li>The help on the cluster view is rewritten in the seven languages: what a node and a line are, how to read clusters, the labels and the layout.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.3 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The reports cite places as the index locorum does</strong> (PDF, Word, HTML, LaTeX, Markdown): the synopsis, the transposed passages, the unique material, the recurring formulae, the strongest matches, the longest passage and the summary give each place by the witness’s own references — a verse (<em>1:3–5</em>) or a line (<em>l. 12</em>) — instead of token numbers, which remain only for a witness without line breaks. A row of the settings says how each witness is cited. In Findings, the unique material, the recurring formulae and the longest passage are cited the same way.</li>
                  <li><strong>Your review is in the reports</strong>: a section <em>Reviewed matches</em> lists every match you accepted, marked uncertain or annotated (and those you rejected, unless the export leaves them out), in the order of α, with the verdict, both places, the similarity, both wordings and your note; the strongest matches have a <em>Review</em> column, and the statistics count the verdicts. Without a review the reports are as before.</li>
                  <li>What a report covers (the current filter, the verdicts, rejected matches left out) is now written in the report’s language; it was in English in every report. The data files keep the English note.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.2 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The filter of the matches finds words as the reader’s search does</strong>: case and diacritics are ignored (θεου finds Θεοῦ, ⲛⲟⲩⲧⲉ finds the word with a stroke), and in Chinese and Japanese the spaces between characters do not count. Until now it compared the letters as written, so a word typed without its accents found nothing.</li>
                  <li><strong>It also finds places</strong>, written as the cards cite them: a verse (<em>1:3</em>), a chapter (<em>3</em>), a span (<em>1:3–5</em>), a line (<em>l. 12</em>); <em>α</em> or <em>β</em> before a place looks in that witness only (<em>β 3:16</em>; <em>β 31</em> is β’s 31st word where β has no lines). The gallery, the table, the findings and exports then show the parallels of that place.</li>
                  <li>A line under the toolbar says what the filter looked for and how many matches pass it, and that a place exists in neither witness; when nothing passes, the gallery says so in your language and offers <em>Clear all filters</em>.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.1 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The AI analysis runs only when you start it</strong> (decided by the author on 2026-12-21): until now, with the AI panel open and a key set, every collation sent the two texts to the provider again, and was billed. The panel now has a switch, <em>Run again after each collation</em>, off unless you tick it and remembered in this browser; while it is off nothing is sent until you press <em>Run AI intertextuality analysis</em>, and after a new collation the panel says that the analysis shown is older than the collation, with <em>Run again</em>. The help on the AI analysis says so in the seven languages.</li>
                  <li><strong>The video tour has captions in the seven interface languages</strong> (decided by the author on 2026-12-21): Japanese, Chinese, Korean, German, Latin and Italian captions, translated from the English transcript, beside the English ones; the page chooses the captions, the chapters and the transcript in your interface language (or by the selector under the video). The narration stays English. The link at the foot of the page says so in each language.</li>
                  <li>The confidence figures of the AI results are written in solid ink (their translucent colour was hard to read).</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.14.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Six more complete texts, in six more languages and scripts</strong> (Example menu): 1 Kings and 2 Chronicles in Hebrew (Leningrad Codex, read right to left), Mark and Matthew in Syriac (Peshitta), John in the Sistine (1590) and the Clementine Vulgate (1592), John in the Geneva Bible (1669) and David Martin’s revision (1744), Mark in literary and in Mandarin Chinese (Union Version, 1919) and in literary and colloquial Japanese (1917, 1954). All are public domain, with their sources above the text boxes. With the Chinese pair SIA learns the correspondences of the two registers from the texts alone: 曰 ~ 說, 之 ~ 的, 於 ~ 在, 爾 ~ 你.</li>
                  <li><strong>A video tour</strong> of five minutes, in English with captions and chapters: <a href="/tour.html" target="_blank" rel="noopener" className="underline">open it</a>, or use the link at the foot of the page.</li>
                  <li><strong>Japanese is compared character by character</strong>, like Chinese: a modern Japanese text, mostly in kana, used to be cut into whole phrases. Punctuation marks of texts in Chinese characters or kana (？ ！ 《》 『』 …) are no longer counted as words.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.7 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Old comparisons no longer bring back “Source Text” and “Target Text”</strong> (decided by the author on 2026-12-19): sessions saved in the History and research packages made by ICoMa 3.13.5 or earlier named unnamed witnesses so, in English. These names now count as no name, as they already did in drafts and links: the History shows such a session as “Witness α ↔ Witness β” in your language, and opening it, or such a package, leaves the name fields empty. A name of your own is kept, and nothing stored is rewritten.</li>
                  <li><strong>The help on the AI analysis, rewritten</strong> in the seven interface languages from what the program does (the “?” beside the AI panel’s title): what is sent to the model (the two texts, each up to 12,000 characters, with up to 25 of ICoMa’s most significant parallels and their apparatus when the analysis is grounded in them; otherwise up to 30,000 characters each; never the witnesses’ names), when it runs, where your key is kept (this tab, and its sessionStorage only if you choose), that on this site the requests pass through the site’s relay to the provider, OpenRouter beside Claude, Gemini and ChatGPT, and that the model’s reading is to be checked. The old text claimed that keys are “never persisted” and “sent only to the respective API provider”; Italian had no topic at all. The topic on the eight categories says that the category is the model’s judgement; in Italian the eighth category is “Altro” (it read “Possibile Fonte Esterna”), in Chinese allusion is 典故.</li>
                  <li>The two “?” of the AI panel are named by their topics and visible on the dark header; the panel’s key and model fields are named for screen readers by their provider.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.6 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Witnesses without a name are called “Witness α” and “Witness β” in your language</strong> (decided by the author on 2026-12-15): the name fields start empty and show that name in grey; the figures, the reader, the token count, the History, the link and the reports use it, in the interface language — 証拠文本 α, Textzeuge α, Testis α … — and follow it when the language changes (a report: in the report’s language). Until now an unnamed witness was called “Source Text” / “Target Text” in English, in every language. A name you type is used as before. In a draft or a link of an earlier version these two English defaults count as no name; saved sessions and packages keep the names they were saved with, and a package now records that a witness had no name, so that it reopens without one. A name cut short in a figure keeps its siglum (“Witnes… α”).</li>
                  <li><strong>Search normalised as collated</strong> (decided by the author on 2026-12-15): a third way of comparing in the bar under the reader’s search box, <strong>≈ Normalised as collated</strong>, beside Exact form (one of the two at a time). Words are compared as the collation compared them — case ignored, and the normalisation chosen under Advanced settings applied to the text and to the query — so the forms the collation counted as one word are found together: with Coptic spellings ϯⲛⲟⲩ finds ⲧⲓⲛⲟⲩ and ⲡⲉⲓⲣⲱⲙⲉ finds ⲡⲓⲣⲱⲙⲉ; with Latin u/v · i/j Iesus finds Jesus. With no normalisation chosen it is the middle way between the default and Exact form: case ignored, diacritics and strokes counted (ϩⲛ̄ is not ϩⲛ). The normalisation is that of the collation shown; the button’s tooltip names it. The choice is remembered in this browser, and the concordance says when it was used.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.5 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Search the exact form</strong>: the bar under the reader’s search box has a switch <strong>Exact form</strong>. With it, case and diacritics count — θεός is not θεὸς, ϩⲛ̄ is not ϩⲛ, Deus is not deus — so that a particular spelling, accentuation or supralinear stroke can be looked for; without it the search ignores them, as before. The choice is remembered in this browser, and the concordance says when it was used.</li>
                  <li><strong>Search one witness</strong>: <strong>Search in α + β / α / β</strong>, beside it, limits the counts, the marks, Enter and Shift+Enter, the strip and the concordance to one witness (a reference such as 1:3 too). When the witness searched has no occurrence, the bar says how many the other has, and one click searches both.</li>
                  <li><strong>Places of a match where only one witness has references</strong>: a card and the reader’s bar read “1:3 ↔ β 31” instead of “1:3 ↔ 31”, in which the bare number (β’s word number) looked like a reference.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.4 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>The witnesses are α and β everywhere</strong>: the marks of the two text boxes, the tour, the token count under the figures (“α 1,204 · β 987” instead of “S: 1204 · T: 987”), the cards of the match list and the reader’s bar for witnesses without verse labels (“α 13 ↔ β 31”, counted from 1 like every other place, instead of “S:12 ↔ T:30”), the progress of the semantic method and the cards of the AI analysis said S and T, or Source and Target, beside α and β elsewhere. The names of the witnesses (“Source Text” until you change them) are unchanged, and so are the exports (columns alpha / beta).</li>
                  <li><strong>The help written before SIA, rewritten</strong> in the seven interface languages: <em>Witness α</em> and <em>Witness β</em> now say where each witness appears and how a text is entered (files and their encodings, TEI readings, verse labels, the draft, the examples); <em>Alignments</em> says what SIA counts (pieces of a parallel, no overlap) and what the window methods count; <em>Total token count</em> says what a word is and how Reuse Coverage is computed; the <em>heatmap</em> and its axes describe the figure as it is drawn (teal, not “warmer tones”; β downwards; the 1:1 diagonal; the margins); <em>Witness dispersion</em> describes two bars, not a scatter plot. In Italian the heatmap’s three “?” opened nothing; they open their topics now, and a topic missing in a language falls back to English. The two “?” of the heatmap’s axes are named by their topics.</li>
                  <li><strong>Witness dispersion: β drawn with β’s length</strong>. The strips of β and its “% covered” used α’s length of each parallel; where β adds or lacks words inside a parallel (SIA), β’s share was wrong (in the test pair 64.3 % instead of 78.6 %). The two shares now agree with Reuse Coverage.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.3 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Help for SIA’s own figures</strong>: the “?” beside <strong>Significance level</strong> and <strong>Learned correspondences</strong> opened the help on “Alignments” (which speaks of n-gram windows). Each now opens a topic of its own. <em>Significance level (E-value)</em> explains the score in bits, the shuffled comparisons that calibrate it, what E ≤ 0.01 means, and what a stricter (10⁻³, 10⁻⁶) or looser (0.1, 1) level changes; the same “?” stands beside the level under Advanced settings. <em>Learned correspondences</em> explains how SIA learns dialect forms, synonyms and spelling habits from the strongest alignments (pairs set opposite each other at least three times), where the list is, and how to collate without it.</li>
                  <li><strong>Help for the parallel reader</strong>: a “?” beside its title explains the shades (95 % and above, 80–94 %, below 80 %), selecting, citing and inspecting a parallel, the cross-links and the strip beside each column, the search (whole words, case and diacritics ignored, phrases, * for any letters or any one word, references such as 1:3) and the concordance, Sync scroll, Focus matches, verse numbers, and the keys.</li>
                  <li><strong>The help is a dialog</strong> for assistive technology: it is named by its topic, Esc closes it (a selected parallel stays selected), the keyboard stays inside it while it is open and returns to the “?” that opened it, and a long topic can be scrolled with the keyboard. Every “?” is named by its topic (“Help: Parallel text reader”) instead of “Help”. In the seven interface languages.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.2 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>When a collation fails, ICoMa says why and what to do</strong>: until now the browser’s alert box showed the engine’s message in English (“Collation failed: Array buffer allocation failed”). Now a notice above the texts, in the interface language, says what happened and what helps: when the browser runs out of memory, to collate a smaller part at a time or to choose “Very long texts, quick look”; when a part of the program could not be loaded (usually right after an update of the site), to reload the page — with a button, and the texts come back as a draft; when a download fails (the model of the semantic method), to check the connection. <strong>Try again</strong> runs the collation once more, the engine’s message is under <strong>Details</strong> for a report, and the results of the last successful run stay where they were.</li>
                  <li><strong>Verdicts that cannot be kept</strong>: when the browser’s storage is full or blocked, verdicts and notes last only as long as the page. ICoMa now says so once, with a button to the export (a package keeps the review).</li>
                  <li>A quick export that fails (CSV, Excel, TEI under the match table) is reported in a notice instead of the alert box.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.1 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>A History that stays light</strong>: every collation is added to the History with its texts and its result, and the result of a comparison of two complete texts takes 3.5 to 5.5 MB. Until now the History kept every result for good and read all of them whenever it was opened: with thirty stored results the size of the Coptic Psalter’s (46,500 tokens each) it took about 2 s to open and held some 250 MB in the page for the rest of the visit. Now the newest results are kept (up to 200,000 tokens: four to six comparisons of complete texts, or hundreds of short ones); older sessions keep their texts, names, settings and reviews and are <strong>collated again when loaded</strong>, as very long witnesses already were. Sessions kept with <strong>Save</strong> and sessions with a review keep their results. In the same test the History opens in about 0.7 s and gives its memory back when it is closed (about 11 MB in the page instead of 250 MB).</li>
                  <li>The History lists what it shows of each session and reads a session only when it is loaded; it marks sessions kept with Save, sessions with a review (“2 reviewed”) and sessions that will be collated again.</li>
                  <li><strong>When the browser cannot store data</strong> (a private window, storage blocked for the site), the History says so instead of showing an empty list, and <strong>Save</strong> says that the session could not be kept and how to keep it (export a package). When the storage is full, the results of older sessions are given up and the session is saved.</li>
                  <li>The History is now in the seven interface languages, names the witnesses α and β, and is a dialog for assistive technology: Esc closes it and the keyboard focus returns to where it was.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.13.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>SIA is faster, with the same results</strong>: on one core the complete examples take a fifth to a third less time — the Bohairic Gospels 2.9 s instead of 3.7 s, John in Tyndale and the King James 3.8 s instead of 5.5 s, the Coptic Psalter 5.1 s instead of 6.7 s, two texts of 111,000 words 6.7 s instead of 11.2 s (on the test machine; yours will differ). The alignment stores less for every cell, the shuffled comparisons keep no path that is never read, word divisions are tried only where first letters can agree, and similar words are looked up in a table instead of a list.</li>
                  <li><strong>Several cores</strong>: from about 30,000 characters and with four or more processor cores, a SIA comparison is shared among helper workers (up to six, one fewer than the cores). The worker that runs the comparison prepares the texts once and sends the helpers what it has prepared; the shuffled comparisons that calibrate the E-values then run beside the search itself, and the search is aligned in parts. Matches, E-values and word-by-word paths are the same as in one worker; the progress bar and the SIA summary say how many helpers worked. How much time this saves depends on the computer: estimated from the time each part takes alone, four helpers would take the Coptic Psalter to about 1.7 s.</li>
                  <li>The button that stops a collation is set in dark ink, and the count of workers in the progress bar is no longer faded.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.12.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Complete texts as examples</strong>: under <strong>Example</strong>, four pairs of real texts in which one reuses or renders the other — the <strong>Coptic Psalter</strong> in Sahidic and Bohairic (all 151 psalms, 22,101 + 25,553 words), <strong>Mark and Matthew</strong> in Bohairic and in Greek (Nestle 1904), and <strong>John</strong> in Tyndale's spelling and the King James Version. They show what the methods do at the scale of real work: in the Psalter SIA finds 1,301 alignments and learns 60 dialect correspondences such as ⲡϫⲟⲉⲓⲥ ~ ⲡϭⲟⲓⲥ; in John it learns Tyndale's spellings (worlde ~ world).</li>
                  <li>Every line opens with its verse reference, so matches are cited by verse and the index locorum shows where two numberings meet (the Sahidic Psalter counts a heading as verse 1, the Bohairic as verse 0).</li>
                  <li>A complete text is fetched only when chosen; the menu shows its size and licence, and the sources and licence stand above the text boxes while it is in them. A link to such a comparison names the example instead of carrying the text, so it stays short.</li>
                  <li>The short examples remain, beside the complete texts. Sources, licences and how the files were made: <code>docs/examples.md</code>.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.11.1 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>SIA is a third faster, with the same results</strong>: the search spends less time on bookkeeping (which diagonals a seed has already covered, the order in which pieces are chained, the words that resemble each other). On one core, two test witnesses of 23,500 words now take 2.4 s instead of 3.7 s, and of 111,000 words 11 s instead of 17 s (your computer will differ). The matches, their scores, E-values and word-by-word paths are exactly those of 3.11.0 on every pair compared: all examples, test pairs of 1,000 to 111,000 words and an English pair of 29,000 words.</li>
                  <li><strong>Findings on phones</strong>: the lists of <strong>Transpositions</strong> and <strong>Recurring formulae</strong> had columns for a laptop screen, so that on a phone the drift and the similarity lay outside the window and could not be read. Each row is now a small card — the places in α and β and the similarity on the first line, the drift and the wording beneath — with every value named. The summary tiles above them no longer cut their labels off (“Transposed pas…”); they wrap instead.</li>
                  <li><strong>Screen readers</strong>: in these lists every value is read with the name of its column, and the selected row is announced as pressed. In the match table, the number of the selected row had too little contrast against the red of the selection (4.4 : 1); it now meets WCAG AA.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.11.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>A stronger SIA — matches that end where the parallel ends</strong>: a match no longer carries words that merely stand beside the parallel. An alignment is cut where ten or more words in a row match nothing, and words without a counterpart at a cut are left out. In a test of a commentary that quotes Mark (217 quotations among other text), 93 % of the reported words belong to a quotation (before: 74 %), with 99.8 % of the quoted words found.</li>
                  <li><strong>No overlapping matches, no lost words</strong>: where two search regions met, the same words could be reported twice with different limits, or a short piece could be dropped. Of two matches that share words, the stronger now stands whole and the other keeps what lies outside it (Sahidic against Bohairic Mark: 30 pairs of overlapping matches before, none now). More of the parallel text is found as a result: in 1 Corinthians, Sahidic against Bohairic, 91.8 → 93.7 % of the verse correspondences (F1 0.950 → 0.960; Mark 0.901 → 0.903).</li>
                  <li><strong>Second pass between neighbouring parallels</strong>: the gaps between parallels that follow each other in both witnesses are aligned in full and tested with a significance of their own, so that a parallel too weak for the search of everything against everything can still be found. At the default level it adds little (Mark and 1 Corinthians: three alignments, all in the right verse). Such matches are marked “second pass”; the pass can be turned off under <strong>Advanced</strong>.</li>
                  <li><strong>Word by word</strong>: the match details show how SIA set the words against each other — the same word, a similar one (spelling or a learned correspondence), different words, a word only one witness has, words divided differently. The same table can be exported (Export → <strong>CSV · word alignment</strong>, also in the research package; the path is in the JSON). The index locorum and the word links of the reader follow this alignment exactly instead of estimating places along the diagonal.</li>
                  <li>Reports describe how alignments are cut and the second pass; CSV and Excel add a <code>pass</code> column when the second pass found something. Run time is unchanged within measurement noise (the benchmark pairs about 3 s, 100,000 × 100,000 words about 12 s).</li>
                  <li>On phones the match details keep the review buttons and the close button inside the window in every interface language (German and Italian at a larger interface size did not); the score on the E-value chip has more contrast.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.10.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Find in the texts</strong>: the box above the parallel reader looks for a word or a phrase in both witnesses — whole words, without regard to case and diacritics (accents, breathings, supralinear strokes); <code>*</code> stands for any letters (<code>princip*</code>, <code>ⲛⲟⲩⲧⲉ*</code>) or, alone, for any one word. The occurrences are marked in the text and on the minimap; Enter and Shift+Enter move through them, and <kbd>F</kbd> puts the cursor in the box. It also finds words in parts of a long text that the reader has not drawn yet, which the browser’s own search cannot.</li>
                  <li><strong>Concordance</strong>: the occurrences as a keyword-in-context list with their references. A row jumps to its place; a dot marks the occurrences that lie inside a parallel passage and selects it; the list can be saved as CSV.</li>
                  <li><strong>Index locorum</strong> (Findings): every parallel passage by its place in one witness — its line, or the label that opens the line (“1:3”, “§ 5”) — with the corresponding places in the other, arranged by α or by β. Where a witness cites by labels, a passage that runs through several verses is entered under each of them. A click selects the parallel; the table can be copied (it pastes into Word or a spreadsheet) or saved as CSV. The index is also a section of every report (PDF, Word, HTML, LaTeX, Markdown), two sheets of the Excel workbook and two files of the research package.</li>
                  <li><strong>References are citations, not text</strong>: where most lines of a witness open with a reference (“1:3”, “§ 5”, “[12]”, “Ps 26.4”), the references are no longer collated as words — verse numbers used to align with verse numbers and to turn up inside the wording of parallels. They are shown as small verse numbers in the reader, cite the matches, can be typed into the search box to go to a verse, and are written as <code>&lt;milestone/&gt;</code> in TEI; they do not count as tokens. A note under the statistics says so and switches back with one click (also in Advanced settings); the reports state how they were treated. Verdicts given earlier are carried over to the new positions.</li>
                  <li><strong>Right-to-left witnesses</strong> (Hebrew, Arabic, Syriac) now run from right to left in the parallel reader.</li>
                  <li><strong>A link to a comparison</strong> (Export → Link, or ⌘K): copies a link that opens both texts with the settings and your review, and repeats the collation. The texts travel inside the link itself and nothing is uploaded; long texts still go by research package. The AI analysis does not start by itself for a comparison opened from a link.</li>
                  <li>The synopsis and the list of transpositions cite passages by line or label; the passages CSV and sheet carry the references; after an update a notice points to this list. In the network graph, the two phrases of the selected match no longer print their labels over each other, and the legend stays readable when the graph is moved beneath it. A new example, cited by verse, shows the references at work.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.9.1 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Menus stay in the window</strong>: the <strong>Display</strong> panel opened partly past the left edge of the window on most screens; it now opens beside its button and, like the Examples menu, moves sideways when it would cross an edge and scrolls when the window is short.</li>
                  <li>On phones, the bar for the selected match no longer pushes the page sideways (its buttons move to a row of their own), all four result views are shown at once instead of in a strip that had to be scrolled, and the History panel fits narrow screens.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.9.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Review the matches</strong>: mark each candidate as accepted, uncertain or rejected and add a note — in the match inspector, from the stepper, or with the keys Y / U / N, each of which moves on to the next match. The gallery and the match table show the verdicts; a filter shows only unreviewed, accepted, uncertain or rejected matches, and a bar shows the progress. The palette (⌘K) can start a review at the first unreviewed match.</li>
                  <li>Reviews are kept in the browser for each pair of witnesses and come back after a reload or a new run with other parameters (wherever the same alignment is found again); saved sessions and research packages carry them too (<code>review.json</code>).</li>
                  <li>Exports (CSV, Excel, JSON) add the verdict and the note of each match, and leave out rejected matches unless you keep them (Export → “Leave out rejected matches”); the scope line of the reports states how many were reviewed and left out.</li>
                  <li><strong>Citable references</strong>: when a witness has line breaks, matches are located by line (“l. 12”, “ll. 3–5”), or by verse or section when most lines begin with a label such as “1:3”, “12”, “[4]” or “§ 5”. References appear in the gallery, the match table, the inspector, copied citations and the data exports.</li>
                  <li>Clearing both texts can be undone from the notice; the cluster view no longer draws labels on top of each other (the most connected phrases are named first); the gallery cards can be reached and opened from the keyboard.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.8.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Easier to read</strong>: no interface text is smaller than 11 px any more (about half of it was), chart labels are larger (at least 10 px), and grey labels, badges and chart annotations now meet the WCAG AA contrast ratio; an automated accessibility scan (axe-core, WCAG 2.1 A/AA) of the main views finds no violations.</li>
                  <li><strong>Interface size</strong> (90 / 100 / 112 / 125 %) under <strong>Display</strong> scales labels, buttons and charts together, separately from the size of the texts; display settings are remembered, and “Restore defaults” resets them.</li>
                  <li><strong>Your language</strong>: the interface opens in the browser’s language (Japanese, Chinese, Korean, German, Latin, Italian or English) and remembers the choice. The charts, the parallel reader, the match inspector and the AI panel are now translated too, and Japanese, Chinese and Korean headings are no longer letter-spaced.</li>
                  <li>Switching result views from far down the page starts the new view at its top; buttons for the result toolbar and the top of the page appear once you scroll; keyboard focus is always visible; motion follows the system’s reduced-motion setting.</li>
                  <li>Phones and narrow windows: the view tabs stay on one line, chart titles no longer truncate, the reader and the match gallery each get their own height, and “Inspect” is visible without hovering.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.7.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Task presets</strong>: “What are you comparing?” — quotations and allusions, versions of one text, near-identical copies, or very long texts — sets the algorithm and its parameters in one click. The individual settings are kept under <strong>Advanced settings</strong>, which opens by itself when the settings match no preset.</li>
                  <li><strong>Command palette</strong> (⌘K / Ctrl+K, or ?): every action in one searchable list — run, load files, examples, presets, views, export, history, AI, text size and interface language — with its keyboard shortcut.</li>
                  <li><strong>Keyboard</strong>: ⌘/Ctrl+Enter runs the collation; with a result, 1–4 switch views, / filters the matches, E opens the export, ← → step through the matches, Esc clears.</li>
                  <li><strong>Straight to the results</strong>: after a run the input folds into one line (witnesses, method, preset, token counts, Re-run, Edit) and the page scrolls to the results; this can be turned off under <strong>Display</strong>, which now also holds the typeface and text size.</li>
                  <li><strong>Drafts are kept</strong>: the texts and witness names are saved in the browser as you type and restored after a reload or a closed tab, with a one-click “Start afresh”.</li>
                  <li>Examples in one menu with the witnesses of each pair; larger text areas that fill the panel; a quieter header; the AI panel folds into one line until an AI provider is connected (and does not re-run on its own while folded).</li>
                  <li>SIA results: sort by E-value; the statistics show the learned correspondences or the significance level instead of n-gram counts. The workspace toolbar, sort options, match stepper and AI notices are translated into all seven interface languages.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.6.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>SIA, a new collation algorithm</strong> (Significance-tested, Information-weighted Alignment), now the default. Instead of fixed windows and a similarity threshold it aligns stretches of any length, weighs every shared word by its rarity (−log₂ p bits) and its spelling similarity after phonetic folding, and reports an alignment only if it is statistically significant: the same search is repeated against β with its words shuffled, and every alignment receives an <strong>E-value</strong> (the number of alignments this strong expected by chance in a comparison of this size).</li>
                  <li><strong>Different word division</strong>: two or three words of one witness may stand against one word of the other, so bound groups divided differently by different editions (ⲛⲛⲉ ϣ ⲡⲁⲓ ϣⲱⲡⲉ / ⲛⲛⲉϣⲡⲁⲓϣⲱⲡⲉ) still align. Supralinear <strong>nomina sacra</strong> (ⲓ̅ⲥ̅, ⲡⲛ̅ⲧ̅ⲉ̅, θ̅ς̅ …) are expanded.</li>
                  <li><strong>Learned correspondences</strong>: word pairs that the significant alignments keep setting opposite each other are learned from the texts themselves and used in a second search; for Sahidic against Bohairic Mark these include ⲁⲩⲱ ~ ⲟⲩⲟϩ, ⲛⲧⲉⲩⲛⲟⲩ ~ ⲥⲁⲧⲟⲧϥ, ⲁϥⲃⲱⲕ ~ ⲁϥϣⲉ, ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ. Shown after the collation and exported (Excel sheet “Correspondences”, JSON).</li>
                  <li>Evaluated on Coptic SCRIPTORIUM texts (Sahidic and Bohairic Mark and 1 Corinthians; planted biblical quotations in Shenoute and the monastic lives with scribal, lexical and word-division changes) and on Greek: mean F1 0.975 with default settings, against 0.61 for the previous default and 0.91 for the best existing measure chosen afresh for each test with hindsight; Sahidic–Bohairic Mark 0.90 (previously at best 0.61).</li>
                  <li>E-values and scores in the match table, the match details and the synopsis, in CSV, Excel and JSON; the reports describe the method, the significance model and the learned correspondences. The last settings used are remembered in the browser.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.5.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Bit-parallel edit distance</strong> (Myers 1999; Hyyrö 2003): Levenshtein, Coptic-aware and character-n-gram similarity now compute exactly the same distances several times faster. Two witnesses of 30,000 words are collated in about 1 s instead of 6 s, 100,000 words in about 5 s instead of 24 s; the matches are identical to v3.4.</li>
                  <li><strong>Leaner candidate search</strong>: the best candidates are kept in a heap instead of sorting every window, windows of α are built only when they are compared, and for very long witnesses (more than 60,000 windows) spelling-variant look-ups skip words that occur very often.</li>
                  <li><strong>Parallel collation</strong>: from about 150,000 characters the comparison is divided among several background workers (up to eight, one fewer than the processor cores). The passages found are the same as with one worker; the progress bar shows how many workers are in use.</li>
                  <li><strong>Long texts in the editor</strong>: a witness of more than 120,000 characters is shown as a preview with its size and can be opened for editing on demand, so the page stays responsive. The history keeps a summary of very long sessions and collates them again when they are opened, and history is written after the result appears instead of before.</li>
                  <li><strong>Faster exports for long texts</strong>: the research package of two 300,000-word witnesses is built in about 6 s instead of 30 s. ZIP files are compressed in the background, and files that are already compressed (PDF, Word, Excel, PNG) are stored without being compressed again.</li>
                  <li>When the number of matches exceeds the display budget, the notice now gives the count as a lower bound (&ldquo;at least &hellip;&rdquo;).</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.4.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Variant typology</strong>: every difference in the synopsis and apparatus is classified as orthographic, spelling (equal after phonetic folding: Coptic vowel interchange and iotacism, aspirates, ϯ = ⲧⲓ; Greek iotacism; Latin ae/e, ph/f …; matres lectionis), word form, lexical or <strong>transposition</strong>; substitutions can be filtered by type.</li>
                  <li><strong>Mechanical causes</strong>: omissions and additions that an eye-skip or repetition would explain are marked <em>homoeot.</em>, <em>homoeoarct.</em>, <em>haplogr.</em> or <em>dittogr.</em> — in the apparatus, the variant list (CSV/Excel), JSON and TEI (<code>rdg/@cause</code>, <code>app/@subtype</code>).</li>
                  <li><strong>Better word alignment</strong> inside multi-word substitutions (similar words are paired, the rest become omissions or additions) and detection of moved words.</li>
                  <li><strong>Passage significance</strong>: the information carried by the words two passages share (Σ −log₂ p), so rare shared words count for more than common ones; order the synopsis by significance; passages with few, frequent shared words are flagged as possibly formulaic. In reports, CSV and Excel.</li>
                  <li><strong>AI commentary per passage</strong> (✦ in the synopsis and apparatus): translations, the nature of the parallel and an assessment of each apparatus entry, streamed as it is written, with Stop, Regenerate and Copy, and cached for the session.</li>
                  <li><strong>Streaming AI client</strong> for Claude, Gemini, ChatGPT and OpenRouter: direct browser calls (the key does not pass through ICoMa's server), automatic retry with back-off on rate limits and overload, model fallback, token usage.</li>
                  <li><strong>Grounded AI analysis</strong>: the intertextuality analysis can be given ICoMa's most significant passages with their apparatus, so the model interprets measured parallels rather than searching blind. Claude Fable 5.2 added to the model list.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.3.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Synopsis &amp; Critical Apparatus</strong> (Reader tab and Overview): every parallel passage word by word, and a <strong>negative apparatus with α as base text</strong> (<em>lemma ] reading β</em>, <em>om.</em>, <em>post … add.</em>, <em>orth.</em>) keyed to α word numbers; filter by kind of difference, copy or download as text. Compared in the background, visible passages first.</li>
                  <li><strong>Import</strong> of TEI/XML (normalised or diplomatic reading: <code>choice</code>, <code>app</code>, <code>lb break="no"</code>, notes and deletions handled), Word (.docx, tracked deletions dropped), OpenDocument (.odt), HTML and Markdown; text encodings detected (UTF-8/16, Shift_JIS, Windows-1252). <strong>Drag and drop</strong> one file per witness, or two at once.</li>
                  <li><strong>Open package</strong>: a research package from the export centre restores both witnesses, their names and the settings, and runs the collation again.</li>
                  <li><strong>Normalisation for matching</strong> (optional): diacritics and supralinear strokes, Coptic spellings (ϯ = ⲧⲓ, ⲑ = ⲧϩ, ⲫ = ⲡϩ, ⲭ = ⲕϩ, ⲯ = ⲡⲥ, ⲝ = ⲕⲥ, ⲉⲓ = ⲓ), Latin u/v and i/j, Hebrew and Arabic letter forms. Texts are still shown and exported as transcribed; the setting is recorded in every report.</li>
                  <li>The research package now includes the apparatus as plain text (<code>data/apparatus.txt</code>).</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.2.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Export centre</strong> (header button “Export”): every output in one place, in any of the seven UI languages, for the current filter or all matches.</li>
                  <li><strong>Reports</strong> in PDF, Word, HTML, LaTeX and Markdown with summary, statistics, a <strong>synopsis of parallel passages with variant readings marked</strong>, transpositions, unique material, recurring formulae, figures, AI analysis, method and citation.</li>
                  <li>PDF reports now set <strong>Coptic, polytonic Greek, Egyptological transliteration and CJK as real text</strong> (embedded fonts) instead of question marks; Word reports embed the Coptic font.</li>
                  <li><strong>Data</strong>: Excel workbook (summary, matches, passages, variant list, transpositions, unique material, formulae), CSV of matches, passages and variants, complete JSON.</li>
                  <li><strong>TEI P5</strong>: both witnesses token by token, a critical apparatus in parallel segmentation and stand-off alignment links — valid against tei_all.</li>
                  <li><strong>Figures</strong> as SVG and PNG with LaTeX code, and a <strong>research package</strong> (ZIP) with reports, data, TEI, figures, the witness texts, settings, README and CITATION.cff.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.1.0 Enterprise (December 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Scale-safe collation</strong>: the lexical engine runs in a Web Worker with progress and cancel; an inverted index replaces the all-pairs comparison on large inputs (tested to 100,000 tokens per witness), and the strongest 30,000 matches are kept, with a notice when this happens.</li>
                  <li><strong>Rendering at scale</strong>: virtualised reader and gallery, canvas heatmap above 1,500 matches, per-pixel aggregation in the dispersion plot, capped scatter, and build-time Tailwind CSS.</li>
                  <li><strong>AI setup screen</strong> on first visit: paste one key (Claude, Gemini, ChatGPT or OpenRouter), provider recognised from its prefix, connection test; reopen from the header’s AI button. Keys stay in the browser tab.</li>
                  <li><strong>Findings</strong>: parallel passages, order preserved (weighted LIS, Kendall τ), transposed passages, material unique to each witness, recurring formulae.</li>
                  <li><strong>Match Table &amp; Export</strong>: virtualised, sortable table; CSV (matches or passages), JSON, and TEI P5 alignment (<code>&lt;w xml:id&gt;</code> + <code>&lt;linkGrp type="parallel"&gt;</code>).</li>
                  <li><strong>Similarity Distribution</strong> gains a lower strip showing how many matches survive each threshold.</li>
                  <li>Unified visual system across all charts (teal similarity ramp, violet transposition ramp, α blue / β amber), in-figure legends for SVG/PNG export, and localised chart subtitles.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v3.0.0 Enterprise (March 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Added <strong>ONNX Semantic Similarity</strong> algorithm: browser-local sentence-transformer (<code>all-MiniLM-L6-v2</code>) via <code>onnxruntime-web</code> / <code>@huggingface/transformers</code> for semantic matching without external API.</li>
                  <li>Added <strong>Session History</strong> panel: IndexedDB-based persistence allows saving, loading, renaming, and deleting past analysis sessions.</li>
                  <li>Added <strong>Report Download</strong> in 4 formats: <strong>PDF</strong> (jsPDF + autoTable), <strong>DOCX</strong> (docx.js), <strong>LaTeX</strong> (.tex with booktabs/longtable), and <strong>TEI XML</strong> (P5-compliant).</li>
                  <li>Added <strong>Italiano (Italian)</strong> as a new UI language (7 languages total).</li>
                  <li>Complete <strong>i18n coverage</strong>: all algorithm names, UI controls, tooltips, match gallery labels, and chart controls now fully translated across all 7 languages.</li>
                  <li>Added <strong>Editable Witness Names</strong>: inline-editable Source/Target name inputs propagate custom names throughout all visualization panels.</li>
                  <li>Added <strong>Inline Diff View</strong> in Match Gallery: word-level LCS diff with colour-coded insertions/deletions for sub-100% matches.</li>
                  <li>Added <strong>Match Gallery Fullscreen</strong> with ranked card layout, medal badges for top 3 matches, and similarity progress bars.</li>
                  <li>Added <strong>Cross-Panel Synchronization</strong>: selecting a match in any panel (Histogram, Network Graph, Heatmap, Dispersion, Gallery) highlights it everywhere.</li>
                  <li><strong>Network Graph</strong> auto zoom-in on selected cluster with label backgrounds and NaN position guards.</li>
                  <li><strong>Heatmap</strong> header reorganized into 3 rows (title, axis legends, toolbar) to prevent layout crowding.</li>
                  <li><strong>Fullscreen Exit</strong> button made more prominent with floating red bar, gradient overlay, and Esc key support.</li>
                  <li>Fixed <strong>zoom overflow</strong>: CSS <code>transform: scale()</code> no longer covers sibling components via <code>maxHeight</code> + <code>overflow: auto</code> containment.</li>
                  <li>Unified all Witness naming to <strong>Source/Target</strong> — removed forced CSS <code>uppercase</code> styling.</li>
                  <li>ONNX progress indicator: phase-specific feedback (model loading → embedding S → embedding T → comparing) with percentage.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.9.0 Enterprise (March 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Added <strong>Internationalization (i18n)</strong>: UI now available in English, 日本語, 中文, 한국어, Deutsch, and Latina.</li>
                  <li>Added <strong>Old Japanese (万葉集 &amp; 注釈)</strong> example to Quick Load.</li>
                  <li>Added <strong>SVG/PNG download</strong> and <strong>fullscreen mode</strong> for all visualization panels.</li>
                  <li>Added <strong>font size and font family controls</strong> in the menu bar.</li>
                  <li>Added interactive help modals (<strong>?</strong> buttons) for Heatmap axes (Source/Target Position) and AI Intertextuality Analysis.</li>
                  <li>Added <strong>confidence-based colour highlighting</strong> for AI analysis parallel passages, with per-category colour coding.</li>
                  <li>AI Analysis now <strong>auto-re-runs</strong> when the Collation Engine is triggered.</li>
                  <li>Fixed Claude API <strong>CORS / "Failed to fetch"</strong> issue via Vercel proxy rewrites.</li>
                  <li>Heatmap component redesigned with titled header, axis labels, and help buttons.</li>
                  <li>Confidence distribution mini-chart and category summary badges added to AI results.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.6.0 Enterprise (March 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Added <strong>AI Intertextuality Analysis</strong> system with multi-model support (Claude, Gemini, ChatGPT).</li>
                  <li>AI-powered detection of <strong>direct quotations, allusions, echoes, paraphrases, structural parallels, thematic reuse,</strong> and <strong>formulaic language</strong>.</li>
                  <li>Users can input their own API keys for each provider; keys are stored only in browser memory.</li>
                  <li>Comparative view for side-by-side analysis across multiple AI models.</li>
                  <li>Category-based filtering and expandable match cards with scholarly explanations.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.5.2 Enterprise (March 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Added interactive help modals for <strong>Similarity Threshold</strong> and <strong>N-Size</strong> parameters.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.5.1 Enterprise (March 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Added Algorithm Help modal with detailed pros and cons for each algorithm.</li>
                  <li>Changed the default comparison algorithm to <strong>Levenshtein (Edit Distance)</strong>.</li>
                  <li>Added author website and GitHub repository links to the footer.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.5 Enterprise (March 2026)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Added <strong>FastText-like (Subword N-Grams)</strong> algorithm for robust matching against spelling variations and morphology.</li>
                  <li>Added <strong>Word2Vec-like (Local Co-occurrence)</strong> algorithm for distributional semantic matching.</li>
                  <li>Updated institutional affiliation to include University of Tsukuba.</li>
                  <li>Added Google Analytics tracking.</li>
                  <li>Integrated CC BY 4.0 License (<a href="https://somiyagawa.com/" target="_blank" rel="noopener noreferrer" className="text-academic-blue hover:underline">So Miyagawa</a>).</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.4</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Introduced Coptic-Aware algorithm with vowel and mark normalization.</li>
                  <li>Added Smith-Waterman local alignment for multi-peak matching.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-academic-blue text-base border-b border-gray-100 pb-2 mb-2">v2.0</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Initial release of the Advanced Digital Humanities Collation Tool (ICoMa).</li>
                  <li>Support for Character and Word N-Grams, Jaccard, and Levenshtein distance.</li>
                  <li>Added interactive visualization dashboard for text reuse analysis.</li>
                </ul>
              </div>
              </div>
        </ChangelogDialog>
      )}

      {/* Help: a dialog named by its topic; Esc closes it and the focus returns to the "?" that opened it */}
      {activeHelpModal && <HelpDialog topic={activeHelpModal} lang={lang} onClose={closeHelp} />}

      {/* History Panel */}
      <HistoryPanel
        lang={lang}
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onLoadSession={handleLoadSession}
      />

      {/* Parallel Passage Context & Diff Inspector Modal */}
      <MatchDetailModal
        match={detailModalMatch}
        onClose={() => setDetailModalMatch(null)}
        witnessAlphaName={nameA}
        witnessBetaName={nameB}
        tokensA={result?.tokensA}
        tokensB={result?.tokensB}
        onPrev={sortedMatches.length > 1 ? () => {
          const idx = sortedMatches.findIndex(m => m === detailModalMatch);
          const next = sortedMatches[(idx - 1 + sortedMatches.length) % sortedMatches.length];
          setDetailModalMatch(next);
          setSelectedMatch(next);
        } : undefined}
        onNext={sortedMatches.length > 1 ? () => {
          const idx = sortedMatches.findIndex(m => m === detailModalMatch);
          const next = sortedMatches[(idx + 1) % sortedMatches.length];
          setDetailModalMatch(next);
          setSelectedMatch(next);
        } : undefined}
        rankInfo={detailModalMatch ? { index: Math.max(0, sortedMatches.indexOf(detailModalMatch)), total: sortedMatches.length } : undefined}
      />
    </div>
    </WorkspaceProvider>
    </LangContext.Provider>
  );
};

export default App;
