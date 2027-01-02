/**
 * Help Content for ICoMa
 * Comprehensive help documentation in 7 languages:
 * English (en), Japanese (ja), Chinese (zh), Korean (ko), German (de), Latin (la), Italian (it)
 */

import { Language } from './i18n';

export interface HelpTopic {
  title: string;
  body: string;
  items?: { label: string; text: string; colorClass?: string }[];
  tip?: string;
}

export interface AlgorithmHelp {
  name: string;
  description: string;
  pros: string;
  cons: string;
  bestFor: string;
}

export interface IntertextualityCategoryHelp {
  name: string;
  description: string;
  colorClass: string;
}

const algorithmHelpData: Record<Language, AlgorithmHelp[]> = {
  en: [
    {
      name: "SIA — Significance-tested Information-weighted Alignment (ICoMa)",
      description: "Aligns stretches of any length (no fixed window) with a local alignment in which every word counts by its rarity (−log₂ p bits) and by its orthographic similarity after phonetic folding; two or three words may stand against one (different division of bound groups), nomina sacra are expanded, and word correspondences such as dialect forms are learned from the texts themselves. Each alignment receives an E-value from the same search run against shuffled text.",
      pros: "Statistical significance instead of an arbitrary threshold; finds variable-length parallels with omissions, additions and spelling or dialect differences; learns correspondences (e.g. Sahidic ⲁⲩⲱ ~ Bohairic ⲟⲩⲟϩ).",
      cons: "Slower than the window measures on very long texts (it searches several times to calibrate significance); a very short shared phrase of common words is rarely significant.",
      bestFor: "Quotations, allusions and versions of the same text in different dialects or editions — the recommended default.",
    },
    {
      name: "Levenshtein (Edit Distance)",
      description: "Calculates the minimum number of single-character edits (insertions, deletions, or substitutions) required to change one word into the other.",
      pros: "Highly accurate for exact character-level variations (typos, minor spelling changes).",
      cons: "Computationally expensive for very long sequences; strict on word order.",
      bestFor: "Detecting minor scribal errors, short texts, and close variants."
    },
    {
      name: "Jaccard (Set Similarity)",
      description: "Measures similarity between finite sample sets, defined as the size of the intersection divided by the size of the union of the sample sets.",
      pros: "Fast and completely ignores word order.",
      cons: "Loses syntax and context; treats text as a 'bag of words'.",
      bestFor: "Thematic similarity, overlapping vocabulary, and heavily rearranged texts."
    },
    {
      name: "Word-Level N-Gram",
      description: "Compares contiguous sequences of n words from the texts.",
      pros: "Captures local word order and exact phrasal matches.",
      cons: "Fails if a single word in the phrase is changed, inserted, or misspelled.",
      bestFor: "Plagiarism detection, identifying verbatim quotes, and formulaic language."
    },
    {
      name: "Character-Level N-Gram",
      description: "Compares contiguous sequences of n characters from the texts.",
      pros: "Robust to minor spelling variations, OCR errors, and morphological changes.",
      cons: "Can produce false positives with similar-looking but semantically different words.",
      bestFor: "Noisy texts, OCR output, and texts with inconsistent spelling."
    },
    {
      name: "Smith-Waterman (Local Alignment)",
      description: "Performs local sequence alignment to determine similar regions between two strings.",
      pros: "Excellent at finding highly similar substrings embedded within larger, divergent texts.",
      cons: "Computationally heavy.",
      bestFor: "Finding embedded quotes or reused passages in otherwise different documents."
    },
    {
      name: "Coptic-Aware (Vowel & Mark Norm)",
      description: "A specialized algorithm that normalizes supralinear strokes and vowels specific to the Coptic language before comparison.",
      pros: "Highly tailored for Coptic manuscript realities (scribal abbreviations, vowel variations).",
      cons: "Only useful for Coptic texts.",
      bestFor: "Coptic manuscript collation."
    },
    {
      name: "FastText-like (Subword N-Grams)",
      description: "Approximates FastText by breaking words into subword character n-grams to create a frequency vector, then computes cosine similarity.",
      pros: "Handles morphological variations and out-of-vocabulary words very well.",
      cons: "It is a statistical approximation, not a pre-trained neural network.",
      bestFor: "Highly inflected languages and texts with many morphological variants."
    },
    {
      name: "Word2Vec-like (Local Co-occurrence)",
      description: "Approximates Word2Vec by building an on-the-fly local co-occurrence matrix (context window) to capture distributional semantics.",
      pros: "Captures semantic similarity based on local context, even if exact words differ.",
      cons: "Requires sufficient context within the provided texts to build meaningful vectors.",
      bestFor: "Semantic matching, finding paraphrases, or thematic overlaps where vocabulary differs."
    }
  ],
  ja: [
    {
      name: "SIA — 有意性検定つき・情報量加重アラインメント（ICoMa 独自）",
      description: "固定の窓を使わず、任意の長さの範囲を局所アラインメントで整列します。各語は稀さ（−log₂ p ビット）と、音韻的同一視を施したうえでの綴りの類似度によって数えます。一方の 2～3 語を他方の 1 語に対応させることができ（結合語群の分かち書きの違い）、nomina sacra は展開し、方言形などの語の対応はテクスト自体から学習します。各アラインメントには、並べ替えたテクストに対する同じ探索から求めた E 値が付きます。",
      pros: "恣意的な閾値ではなく統計的な有意性で判定します。欠落・付加・綴りや方言の違いを含む長さの異なる並行箇所を見つけ、対応語を学習します（例：サイード方言 ⲁⲩⲱ ～ ボハイラ方言 ⲟⲩⲟϩ）。",
      cons: "有意性の較正のために探索を繰り返すので、非常に長いテクストでは窓方式より時間がかかります。頻出語だけからなるごく短い共通句は、有意になることがまれです。",
      bestFor: "引用・暗示、方言や版の異なる同一テクストの比較。推奨の既定手法です。",
    },
    {
      name: "レーベンシュタイン距離（編集距離）",
      description: "一つの語を別の語に変換するために必要な単一文字編集（挿入、削除、置換）の最小数を計算します。",
      pros: "正確な文字レベルの変動（誤字、軽微なつづり変更）に対して高精度です。",
      cons: "非常に長い列に対しては計算量が多く、語順に厳密です。",
      bestFor: "軽微な写字誤りの検出、短いテキスト、および密接な異形本の検出。"
    },
    {
      name: "ジャッカード（集合類似度）",
      description: "有限標本集合間の類似度を計測します。定義は交集合の要素数を和集合の要素数で除した値です。",
      pros: "高速であり、語順を完全に無視します。",
      cons: "構文と文脈を失い、テキストを「単語の集合」として扱います。",
      bestFor: "主題的類似性、重複する語彙、および大幅に再配列されたテキスト。"
    },
    {
      name: "単語レベルN-グラム",
      description: "テキストから連続する n 個の単語の配列を比較します。",
      pros: "局所的な語順と正確なフレーズマッチを捉えます。",
      cons: "フレーズ内の単一語が変更、挿入、または誤字がある場合、失敗します。",
      bestFor: "盗用検出、逐語的引用の識別、定型表現。"
    },
    {
      name: "文字レベルN-グラム",
      description: "テキストから連続する n 個の文字の配列を比較します。",
      pros: "軽微なつづり変動、OCR誤差、および形態論的変化に対して頑強です。",
      cons: "意味的に異なるが見た目が似ている単語と誤った陽性が生じることがあります。",
      bestFor: "ノイズの多いテキスト、OCR出力、およびつづりが一貫しないテキスト。"
    },
    {
      name: "スミス・ウォーターマン（局所アライメント）",
      description: "局所配列アラインメントを実行して、2つの文字列間の類似領域を決定します。",
      pros: "より大きく発散したテキスト内に埋め込まれた非常に類似したサブ文字列の検出に優れています。",
      cons: "計算量が多いです。",
      bestFor: "埋め込まれた引用または再利用された一節を、その他の異なる文書内で検出すること。"
    },
    {
      name: "コプト対応（母音およびマーク正規化）",
      description: "コプト言語に固有の上線および母音を正規化する専門アルゴリズムです。",
      pros: "コプト写本の現実（写字計略、母音の変動）に高度に適応しています。",
      cons: "コプトテキストにのみ有用です。",
      bestFor: "コプト写本の校合。"
    },
    {
      name: "FastText型（部分語N-グラム）",
      description: "FastTextを近似し、単語を部分語文字n-グラムに分割して頻度ベクトルを作成し、コサイン類似度を計算します。",
      pros: "形態論的変動と未知語を非常によく処理します。",
      cons: "これは統計的近似であり、事前学習ニューラルネットワークではありません。",
      bestFor: "高度に屈折した言語および多くの形態論的変動を持つテキスト。"
    },
    {
      name: "Word2Vec型（局所共起）",
      description: "その場で局所共起行列（文脈窓）を構築してWord2Vecを近似し、分布意味論を捉えます。",
      pros: "正確な単語が異なる場合でも、局所文脈に基づいて意味的類似度を捉えます。",
      cons: "有意義なベクトルを構築するために、提供されたテキスト内で十分な文脈が必要です。",
      bestFor: "意味的マッチング、言い換えの検出、語彙が異なる場合の主題的重複。"
    }
  ],
  zh: [
    {
      name: "SIA —— 带显著性检验、按信息量加权的比对（ICoMa）",
      description: "不使用固定窗口，以局部比对对齐任意长度的片段；每个词按其罕见程度（−log₂ p 比特）及语音折叠后的拼写相似度计分。一方的两三个词可对应另一方的一个词（黏着词组划分不同），圣名缩写予以展开，方言形式等词语对应从文本本身学习。每处比对都附有通过对打乱文本进行同样搜索而得的 E 值。",
      pros: "以统计显著性代替任意阈值；能找出含脱文、衍文、拼写或方言差异的不等长平行段落；能学习对应词（如萨希德方言 ⲁⲩⲱ ～ 波海里方言 ⲟⲩⲟϩ）。",
      cons: "为校准显著性需多次搜索，在超长文本上比窗口方法慢；仅由常用词构成的很短的共同短语很少达到显著。",
      bestFor: "引文、暗引，以及不同方言或版本的同一文本——推荐的默认方法。",
    },
    {
      name: "莱文斯坦距离（编辑距离）",
      description: "计算将一个单词变换为另一个单词所需的单字符编辑（插入、删除或替换）的最小数量。",
      pros: "对精确的字符级变动（打字错误、轻微拼写变化）高度准确。",
      cons: "对于非常长的序列计算成本高；对字序严格。",
      bestFor: "检测轻微的抄写错误、短文本和接近的变种。"
    },
    {
      name: "杰卡德系数（集合相似度）",
      description: "测量有限样本集之间的相似度，定义为交集的大小除以并集的大小。",
      pros: "快速，完全忽略字序。",
      cons: "丧失语法和上下文；将文本视为「词包」。",
      bestFor: "主题相似性、词汇重叠和大幅重新排列的文本。"
    },
    {
      name: "词级N-克",
      description: "比较来自文本的n个连续词的序列。",
      pros: "捕捉本地词序和精确的短语匹配。",
      cons: "如果短语中的单个词被改变、插入或拼写错误，则失败。",
      bestFor: "剽窃检测、识别逐字引用、定型表达。"
    },
    {
      name: "字级N-克",
      description: "比较来自文本的n个连续字符的序列。",
      pros: "对轻微拼写变化、光学字符识别错误和形态变化保持稳健。",
      cons: "可能对外观相似但语义不同的词产生假阳性。",
      bestFor: "嘈杂文本、光学字符识别输出以及拼写不一致的文本。"
    },
    {
      name: "史密斯-沃特曼（局部比对）",
      description: "执行局部序列比对以确定两个字符串之间的相似区域。",
      pros: "擅长在更大的分异文本中发现高度相似的嵌入子字符串。",
      cons: "计算繁重。",
      bestFor: "在不同的文档中查找嵌入的引用或重复使用的段落。"
    },
    {
      name: "科普特感知（元音和标记归一化）",
      description: "一种专门的算法，它在比较之前对科普特语言特有的上标笔划和元音进行归一化。",
      pros: "高度适应科普特手稿的现实（写字员缩略语、元音变化）。",
      cons: "仅对科普特文本有用。",
      bestFor: "科普特手稿校勘。"
    },
    {
      name: "FastText型（子词N-克）",
      description: "通过将词分解为子词字符n-克来近似FastText，创建频率向量，然后计算余弦相似度。",
      pros: "非常好地处理形态变化和词汇外的词。",
      cons: "这是统计近似，不是预训练的神经网络。",
      bestFor: "高度屈折语言和具有许多形态变体的文本。"
    },
    {
      name: "Word2Vec型（局部共现）",
      description: "通过构建即时局部共现矩阵（上下文窗口）来近似Word2Vec以捕捉分布语义。",
      pros: "即使精确词汇不同，也基于本地上下文捕捉语义相似度。",
      cons: "需要所提供文本内有充分的上下文来构建有意义的向量。",
      bestFor: "语义匹配、寻找释义或词汇不同的主题重叠。"
    }
  ],
  ko: [
    {
      name: "SIA — 유의성 검정·정보량 가중 정렬(ICoMa)",
      description: "고정된 창 없이 임의 길이의 구간을 국소 정렬로 맞춥니다. 각 단어는 희귀도(−log₂ p비트)와 음운 접기 후의 철자 유사도로 계산합니다. 한쪽의 두세 단어를 다른 쪽의 한 단어에 대응시킬 수 있고(결합어군 띄어쓰기 차이), nomina sacra는 풀어 쓰며, 방언형 같은 단어 대응은 텍스트 자체에서 학습합니다. 각 정렬에는 섞은 텍스트에 대한 같은 탐색으로 구한 E 값이 붙습니다.",
      pros: "임의의 임계값 대신 통계적 유의성으로 판정합니다. 누락·추가·철자나 방언 차이가 있는 길이가 다른 병행 구절을 찾고, 대응어를 학습합니다(예: 사히드 방언 ⲁⲩⲱ ~ 보하이르 방언 ⲟⲩⲟϩ).",
      cons: "유의성 보정을 위해 탐색을 여러 번 하므로 매우 긴 텍스트에서는 창 방식보다 느립니다. 흔한 단어로만 된 아주 짧은 공통 어구는 유의하게 되는 일이 드뭅니다.",
      bestFor: "인용과 암시, 방언이나 판본이 다른 같은 텍스트 — 권장 기본 방법입니다.",
    },
    {
      name: "레벤슈타인 거리（편집 거리）",
      description: "한 단어를 다른 단어로 변환하는 데 필요한 단일 문자 편집(삽입, 삭제, 치환)의 최소 개수를 계산합니다.",
      pros: "정확한 문자 수준의 변동(오타, 경미한 철자 변경)에 대해 높은 정확도를 제공합니다.",
      cons: "매우 긴 시퀀스에 대해 계산 비용이 높으며 단어 순서에 엄격합니다.",
      bestFor: "경미한 필경오류, 짧은 텍스트 및 유사한 이본의 감지."
    },
    {
      name: "자카드 계수（집합 유사도）",
      description: "유한 표본 집합 간의 유사도를 측정하며, 교집합의 크기를 합집합의 크기로 나눈 값으로 정의됩니다.",
      pros: "빠르며 단어 순서를 완전히 무시합니다.",
      cons: "구문과 문맥을 잃으며 텍스트를 '단어 모음'으로 처리합니다.",
      bestFor: "주제적 유사성, 어휘 중복 및 대폭 재배열된 텍스트."
    },
    {
      name: "단어 수준 N-그램",
      description: "텍스트에서 연속되는 n개의 단어 시퀀스를 비교합니다.",
      pros: "국소적 단어 순서와 정확한 구 단위 일치를 포착합니다.",
      cons: "구 내의 단일 단어가 변경, 삽입 또는 철자 오류가 있으면 실패합니다.",
      bestFor: "표절 탐지, 직접 인용 식별 및 고정 표현."
    },
    {
      name: "문자 수준 N-그램",
      description: "텍스트에서 연속되는 n개의 문자 시퀀스를 비교합니다.",
      pros: "경미한 철자 변동, OCR 오류 및 형태론적 변화에 견고합니다.",
      cons: "생김새는 유사하지만 의미가 다른 단어에서 거짓 양성이 발생할 수 있습니다.",
      bestFor: "노이즈가 많은 텍스트, OCR 출력 및 철자가 일관되지 않는 텍스트."
    },
    {
      name: "스미스-워터맨（국소 정렬）",
      description: "국소 서열 정렬을 수행하여 두 문자열 간의 유사한 영역을 결정합니다.",
      pros: "더 크고 분산된 텍스트 내에 내장된 매우 유사한 부분 문자열을 찾는 데 뛰어닙니다.",
      cons: "계산량이 많습니다.",
      bestFor: "그 외 다양한 문서 내에서 내장된 인용문 또는 재사용 구간 찾기."
    },
    {
      name: "콥트어 인식（모음 및 표시 정규화）",
      description: "비교 전에 콥트어 언어에 특정한 상선 및 모음을 정규화하는 전문 알고리즘입니다.",
      pros: "콥트 필사본의 현실성(필사오류 약자, 모음 변동)에 고도로 조정되어 있습니다.",
      cons: "콥트 텍스트에만 유용합니다.",
      bestFor: "콥트 필사본 대조."
    },
    {
      name: "FastText형（부분 단어 N-그램）",
      description: "FastText를 근사하여 단어를 부분 단어 문자 n-그램으로 분해하여 빈도 벡터를 생성한 후 코사인 유사도를 계산합니다.",
      pros: "형태론적 변동과 어휘 외 단어를 매우 잘 처리합니다.",
      cons: "이것은 통계적 근사값이지 사전 훈련된 신경망이 아닙니다.",
      bestFor: "고도로 굴절된 언어 및 많은 형태론적 변체를 가진 텍스트."
    },
    {
      name: "Word2Vec형（국소 공기）",
      description: "즉석에서 국소 공기 행렬(문맥 창)을 구축하여 Word2Vec을 근사하고 분포 의미론을 포착합니다.",
      pros: "정확한 단어가 다르더라도 국소 문맥에 기반한 의미적 유사도를 포착합니다.",
      cons: "의미 있는 벡터를 구축하기 위해 제공된 텍스트 내에서 충분한 문맥이 필요합니다.",
      bestFor: "의미적 매칭, 언어 바꿈 찾기 또는 어휘가 다른 주제적 중복."
    }
  ],
  de: [
    {
      name: "SIA — signifikanzgetestete, informationsgewichtete Alignierung (ICoMa)",
      description: "Aligniert Abschnitte beliebiger Länge (ohne festes Fenster) mit einer lokalen Alignierung, in der jedes Wort nach seiner Seltenheit (−log₂ p Bit) und seiner orthographischen Ähnlichkeit nach phonetischer Faltung zählt; zwei oder drei Wörter dürfen einem gegenüberstehen (abweichende Trennung gebundener Gruppen), Nomina sacra werden aufgelöst, und Wortentsprechungen wie Dialektformen werden aus den Texten selbst gelernt. Jede Alignierung erhält einen E-Wert aus derselben Suche gegen gemischten Text.",
      pros: "Statistische Signifikanz statt willkürlicher Schwelle; findet Parallelen unterschiedlicher Länge mit Auslassungen, Zusätzen, Schreib- und Dialektunterschieden; lernt Entsprechungen (z. B. sahidisch ⲁⲩⲱ ~ bohairisch ⲟⲩⲟϩ).",
      cons: "Bei sehr langen Texten langsamer als die Fenstermaße (zur Kalibrierung wird mehrfach gesucht); eine sehr kurze gemeinsame Wendung aus häufigen Wörtern ist selten signifikant.",
      bestFor: "Zitate, Anspielungen und Fassungen desselben Textes in verschiedenen Dialekten oder Ausgaben — die empfohlene Voreinstellung.",
    },
    {
      name: "Levenshtein-Distanz (Bearbeitungsdistanz)",
      description: "Berechnet die Mindestanzahl einzelner Zeichenbearbeitungen (Einfügungen, Löschungen oder Ersetzungen), die erforderlich sind, um ein Wort in ein anderes zu ändern.",
      pros: "Hochgenau bei genauen Zeichenebenen-Variationen (Tippfehler, geringfügige Schreibweisen).",
      cons: "Rechenintensiv für sehr lange Sequenzen; streng bezüglich Wortfolge.",
      bestFor: "Erkennung geringfügiger Schreibfehler, kurze Texte und enge Varianten."
    },
    {
      name: "Jaccard-Koeffizient (Mengenähnlichkeit)",
      description: "Misst die Ähnlichkeit zwischen endlichen Beispielmengen, definiert als die Größe der Schnittmenge dividiert durch die Größe der Vereinigungsmenge.",
      pros: "Schnell und ignoriert die Wortfolge vollständig.",
      cons: "Verliert Syntax und Kontext; behandelt Text als 'Wortsammlung'.",
      bestFor: "Thematische Ähnlichkeit, überlappender Wortschatz und stark umgeordnete Texte."
    },
    {
      name: "Wort-Ebenen-N-Gramm",
      description: "Vergleicht zusammenhängende Sequenzen von n Worten aus den Texten.",
      pros: "Erfasst lokale Wortfolge und genaue Phrasenübereinstimmungen.",
      cons: "Scheitert, wenn ein einzelnes Wort im Satz geändert, eingefügt oder falsch geschrieben ist.",
      bestFor: "Plagiaterkennung, Identifizierung wörtlicher Zitate und formelhafte Sprache."
    },
    {
      name: "Zeichen-Ebenen-N-Gramm",
      description: "Vergleicht zusammenhängende Sequenzen von n Zeichen aus den Texten.",
      pros: "Robust gegenüber geringfügigen Schreibweisen, OCR-Fehlern und morphologischen Änderungen.",
      cons: "Kann Falsch-Positive bei ähnlich aussehenden aber semantisch unterschiedlichen Wörtern erzeugen.",
      bestFor: "Verrauschte Texte, OCR-Ausgabe und Texte mit inkonsistenter Schreibweise."
    },
    {
      name: "Smith-Waterman (Lokale Ausrichtung)",
      description: "Führt lokale Sequenzausrichtung durch, um ähnliche Regionen zwischen zwei Zeichenketten zu bestimmen.",
      pros: "Hervorragend zum Auffinden hochähnlicher in größeren, unterschiedlichen Texten eingebetteter Teilzeichenketten.",
      cons: "Rechenintensiv.",
      bestFor: "Auffinden eingebetteter Zitate oder wiederverwendeter Passagen in ansonsten unterschiedlichen Dokumenten."
    },
    {
      name: "Koptisch-bewusst (Vokal- und Markennormalisierung)",
      description: "Ein spezialisierter Algorithmus, der vor dem Vergleich supralineare Striche und Vokale der koptischen Sprache normalisiert.",
      pros: "Hochgradig auf die koptischen Manuskriptrealen (Schreiber-Abkürzungen, Vokalschwankungen) abgestimmt.",
      cons: "Nur für koptische Texte nützlich.",
      bestFor: "Koptische Manuskriptkollation."
    },
    {
      name: "FastText-ähnlich (Unterwort-N-Gramme)",
      description: "Approximiert FastText durch Aufbrechen von Wörtern in Unterwort-Zeichen-N-Gramme zur Erstellung eines Häufigkeitsvektors und berechnet dann die Cosinus-Ähnlichkeit.",
      pros: "Handhabt morphologische Variationen und Wörter außerhalb des Vokabulars sehr gut.",
      cons: "Dies ist eine statistische Approximation, keine vortrainierte neuronale Netzwerk.",
      bestFor: "Hochgradig flektierte Sprachen und Texte mit vielen morphologischen Varianten."
    },
    {
      name: "Word2Vec-ähnlich (Lokale Kookkurrenz)",
      description: "Approximiert Word2Vec durch das Aufbau einer spontanen lokalen Kookkurrenzmatrix (Kontextfenster), um Verteilungssemantik zu erfassen.",
      pros: "Erfasst semantische Ähnlichkeit basierend auf lokalem Kontext, auch wenn genaue Wörter unterschiedlich sind.",
      cons: "Erfordert ausreichenden Kontext in den bereitgestellten Texten zum Aufbau aussagekräftiger Vektoren.",
      bestFor: "Semantisches Matching, Finden von Umschreibungen oder thematische Überschneidungen, bei denen sich das Vokabular unterscheidet."
    }
  ],
  la: [
    {
      name: "SIA — collatio significantiae probatione instructa et informatione ponderata (ICoMa)",
      description: "Loca cuiusvis longitudinis (sine fenestra fixa) collatione locali confert, in qua quodque verbum raritate sua (−log₂ p bitorum) et similitudine orthographica post plicationem phoneticam valet; duo triave verba uni opponi possunt (diversa coniunctorum verborum divisio), nomina sacra resolvuntur, correspondentiae verborum ut formae dialecticae ex ipsis textibus discuntur. Cuique collationi valor E tribuitur ex eadem inquisitione contra textum permixtum facta.",
      pros: "Significantia statistica pro limine arbitrario; loca parallela diversae longitudinis cum omissionibus, additionibus, discrepantiis orthographicis vel dialecticis invenit; correspondentias discit (e.g. Sahidice ⲁⲩⲱ ~ Bohairice ⲟⲩⲟϩ).",
      cons: "In textibus longissimis tardior quam mensurae fenestrarum (ad significantiam calibrandam saepius quaerit); brevissima locutio communis ex verbis frequentibus raro significans fit.",
      bestFor: "Citationes, allusiones, eiusdem textus versiones diversis dialectis vel editionibus — ratio praefinita commendata.",
    },
    {
      name: "Distantia Levenshteinii (Distantia Emendationis)",
      description: "Minimus numerus emendationum singularium characterum (insertiones, deletiones, substitutiones) computat, qui ad mutandum verbum in aliud verbum necessarius est.",
      pros: "Maxime accurata pro variationibus exactis characterum (errata typographica, mutationes orthographiae leves).",
      cons: "Summa computationis magna pro sequentiis valde longis; rigor in ordine verborum.",
      bestFor: "Detectio errorum librarii levium, textos breves, et varietates propinquae."
    },
    {
      name: "Coefficiens Iaccardii (Similitude Multitudinis)",
      description: "Similitudinem inter multitudines exemplorum finitas munit, definita ut magnitudo sectionis divisa per magnitudinem coniunctionis.",
      pros: "Celeritas; ordo verborum omnino negligitur.",
      cons: "Syntaxis et contextus amittitur; textus tamquam 'acervus verborum' tractatur.",
      bestFor: "Similitude thematica, vocabularium superposita, et textos valde permutatos."
    },
    {
      name: "N-Gramma Verborum",
      description: "Sequentias n verborum ex textibus continuas comparat.",
      pros: "Ordinem verbalium localem et aequalitatem phrasum exsactam capit.",
      cons: "Deficit si verbum singulare in senten[ti]a mutatum, insertum aut male scriptum est.",
      bestFor: "Detectionem plagii, identificationem citationum verbalium, et linguae formulaicae."
    },
    {
      name: "N-Gramma Characterum",
      description: "Sequentias n characterum ex textibus continuas comparat.",
      pros: "Robusta ad variationes orthographiae leves, errores OCR, et mutationes morphologicas.",
      cons: "Potest falsas affirmativas cum verbis similibusquoque sed semantice diversis producere.",
      bestFor: "Textos cum rumore, outputa OCR, et textos cum orthographia inconstanti."
    },
    {
      name: "Smith-Waterman (Conformatio Localis)",
      description: "Conformationem sequentiae localem perficit ad regiones similes inter duas lineas determinandas.",
      pros: "Egregium in inveniendo sublineas altius similes intra textos maiores et diversos insitas.",
      cons: "Computatio magna.",
      bestFor: "Invenire citatus insitos aut passus reusatos in documentis alioquin diversis."
    },
    {
      name: "Copta Conscia (Normalisatio Vocalium et Notarum)",
      description: "Algorithmus specialis qui tractus supralineares et vocales linguae Coptae ante comparationem normalizam.",
      pros: "Altissime accommodata ad realitatem manuscriptorum Coptorum (abbreviationes librariorum, variationes vocalium).",
      cons: "Tantummodo pro textibus Coptis utilis.",
      bestFor: "Collationem manuscriptorum Coptorum."
    },
    {
      name: "FastText-simile (N-Gramma Verba Infra)",
      description: "Fasttext approximat per verba in n-grammata characterum verborum infra dividens ut vectorem frequentiae creet, deinde similitudinem cosini computat.",
      pros: "Variationes morphologicas et verba extra vocabularium optime tractabat.",
      cons: "Haec est approximatio statistica, non rete neurale praecognitum.",
      bestFor: "Linguae altissime inflexae et textos cum multis variantibus morphologicis."
    },
    {
      name: "Word2Vec-simile (Cooccurrentia Localis)",
      description: "Word2Vec approximat per matricem cooccurrentiae localem (finestram contextus) instantaneam aedificantem ut semantica distributiva capiat.",
      pros: "Similitudinem semanticam ex contextu locali capit, etsi verba exacta differunt.",
      cons: "Contextum sufficientem in textibus praebitis necessitet ad vectores significatos aedificandum.",
      bestFor: "Conformatione semantica, invenire circumlocutiones, aut superposition[es] thematicas ubi vocabularium differt."
    }
  ],
  it: [
    {
      name: "SIA — allineamento con test di significatività e pesi informativi (ICoMa)",
      description: "Allinea tratti di qualsiasi lunghezza (senza finestra fissa) con un allineamento locale in cui ogni parola conta per la sua rarità (−log₂ p bit) e per la somiglianza ortografica dopo un ripiegamento fonetico; due o tre parole possono stare di fronte a una sola (diversa divisione dei gruppi legati), i nomina sacra sono sciolti e le corrispondenze lessicali, come le forme dialettali, sono apprese dai testi stessi. Ogni allineamento riceve un valore E dalla stessa ricerca eseguita su testo rimescolato.",
      pros: "Significatività statistica invece di una soglia arbitraria; trova paralleli di lunghezza diversa con omissioni, aggiunte, differenze grafiche o dialettali; apprende corrispondenze (es. saidico ⲁⲩⲱ ~ bohairico ⲟⲩⲟϩ).",
      cons: "Su testi molto lunghi è più lento delle misure a finestra (per calibrare la significatività ripete la ricerca); una frase comune brevissima di parole frequenti raramente risulta significativa.",
      bestFor: "Citazioni, allusioni e versioni dello stesso testo in dialetti o edizioni diversi: il metodo predefinito consigliato.",
    },
    {
      name: "Levenshtein (Distanza di Modifica)",
      description: "Calcola il numero minimo di modifiche a singolo carattere (inserimenti, cancellazioni o sostituzioni) necessarie per trasformare una parola in un'altra.",
      pros: "Altamente accurato per variazioni esatte a livello di carattere (errori di battitura, lievi cambiamenti ortografici).",
      cons: "Computazionalmente costoso per sequenze molto lunghe; rigoroso sull'ordine delle parole.",
      bestFor: "Rilevamento di errori minori di copiatura, testi brevi e varianti ravvicinate."
    },
    {
      name: "Jaccard (Similarità di Insieme)",
      description: "Misura la similarità tra insiemi campione finiti, definita come la dimensione dell'intersezione divisa per la dimensione dell'unione degli insiemi.",
      pros: "Veloce e ignora completamente l'ordine delle parole.",
      cons: "Perde sintassi e contesto; tratta il testo come un 'sacchetto di parole'.",
      bestFor: "Similarità tematica, vocabolario sovrapposto e testi pesantemente riarrangiati."
    },
    {
      name: "N-Gramma a Livello di Parola",
      description: "Confronta sequenze contigue di n parole dai testi.",
      pros: "Cattura l'ordine locale delle parole e le corrispondenze frasali esatte.",
      cons: "Fallisce se una singola parola nella frase viene cambiata, inserita o scritta male.",
      bestFor: "Rilevamento del plagio, identificazione di citazioni verbatim e linguaggio formulaico."
    },
    {
      name: "N-Gramma a Livello di Carattere",
      description: "Confronta sequenze contigue di n caratteri dai testi.",
      pros: "Robusto rispetto a lievi variazioni ortografiche, errori OCR e cambiamenti morfologici.",
      cons: "Può produrre falsi positivi con parole dall'aspetto simile ma semanticamente diverse.",
      bestFor: "Testi con rumore, output OCR e testi con ortografia incoerente."
    },
    {
      name: "Smith-Waterman (Allineamento Locale)",
      description: "Esegue l'allineamento di sequenze locali per determinare regioni simili tra due stringhe.",
      pros: "Eccellente nel trovare sottostringhe altamente simili incorporate in testi più grandi e divergenti.",
      cons: "Computazionalmente pesante.",
      bestFor: "Trovare citazioni incorporate o passaggi riutilizzati in documenti altrimenti diversi."
    },
    {
      name: "Sensibile al Copto (Norm. Vocali e Segni)",
      description: "Un algoritmo specializzato che normalizza i tratti sopralineari e le vocali specifiche della lingua copta prima del confronto.",
      pros: "Altamente adattato alle realtà dei manoscritti copti (abbreviazioni scribali, variazioni vocaliche).",
      cons: "Utile solo per testi copti.",
      bestFor: "Collazione di manoscritti copti."
    },
    {
      name: "Tipo FastText (N-Grammi di Sottoparole)",
      description: "Approssima FastText scomponendo le parole in n-grammi di caratteri sottoparola per creare un vettore di frequenza, poi calcola la similarità del coseno.",
      pros: "Gestisce molto bene le variazioni morfologiche e le parole fuori vocabolario.",
      cons: "È un'approssimazione statistica, non una rete neurale pre-addestrata.",
      bestFor: "Lingue altamente flesse e testi con molte varianti morfologiche."
    },
    {
      name: "Tipo Word2Vec (Co-occorrenza Locale)",
      description: "Approssima Word2Vec costruendo al volo una matrice di co-occorrenza locale (finestra di contesto) per catturare la semantica distribuzionale.",
      pros: "Cattura la similarità semantica basata sul contesto locale, anche se le parole esatte differiscono.",
      cons: "Richiede un contesto sufficiente nei testi forniti per costruire vettori significativi.",
      bestFor: "Corrispondenza semantica, trovare parafrasi o sovrapposizioni tematiche dove il vocabolario differisce."
    }
  ]
};

const intertextualityHelpData: Record<Language, IntertextualityCategoryHelp[]> = {
  en: [
    { name: "Direct Quotation", description: "Verbatim or near-verbatim reproduction of a source text, often with explicit attribution markers.", colorClass: "red" },
    { name: "Allusion", description: "An indirect reference relying on the reader's cultural or literary competence for recognition.", colorClass: "purple" },
    { name: "Echo", description: "A faint, possibly unconscious, verbal or thematic reminiscence.", colorClass: "indigo" },
    { name: "Paraphrase", description: "Restatement in different words preserving the original meaning.", colorClass: "amber" },
    { name: "Structural Parallel", description: "Similarity in organizational structure, argument flow, or narrative pattern.", colorClass: "teal" },
    { name: "Thematic Reuse", description: "Adoption of motifs or topoi without direct verbal borrowing.", colorClass: "cyan" },
    { name: "Formulaic Language", description: "Conventional phrases or genre-specific formulas shared across texts.", colorClass: "lime" },
    { name: "Other", description: "Any other intertextual relationship.", colorClass: "gray" }
  ],
  ja: [
    { name: "直接引用", description: "原文の逐語的またはほぼ逐語的な再現で、しばしば明示的な帰属表示がある。", colorClass: "red" },
    { name: "暗示", description: "読者の文化的または文学的力量を読み取るために頼る間接的参照。", colorClass: "purple" },
    { name: "反響", description: "かすかで、おそらく無意識の、言語的または主題的想起。", colorClass: "indigo" },
    { name: "言い換え", description: "元の意味を保持した別の言葉での言い直し。", colorClass: "amber" },
    { name: "構造的平行", description: "組織構造、議論の流れ、または物語パターンの相似性。", colorClass: "teal" },
    { name: "主題的再利用", description: "直接の言語的借用なしの動機またはトポイの採用。", colorClass: "cyan" },
    { name: "定型表現", description: "テキスト全体で共有される慣用句またはジャンル固有の定型表現。", colorClass: "lime" },
    { name: "その他", description: "その他の中間性的関係。", colorClass: "gray" }
  ],
  zh: [
    { name: "直接引用", description: "源文本的逐字或近似逐字再现，通常带有明确的归属标记。", colorClass: "red" },
    { name: "典故", description: "依赖读者文化或文学能力来识别的间接引用。", colorClass: "purple" },
    { name: "回声", description: "微弱的、可能是无意的言语或主题回忆。", colorClass: "indigo" },
    { name: "释义", description: "用不同的词进行的重述，保持原意不变。", colorClass: "amber" },
    { name: "结构平行", description: "组织结构、论证流或叙事模式的相似性。", colorClass: "teal" },
    { name: "主题重用", description: "没有直接言语借用的动机或格言的采用。", colorClass: "cyan" },
    { name: "程式化语言", description: "文本共享的常规短语或特定于类型的公式。", colorClass: "lime" },
    { name: "其他", description: "任何其他互文性关系。", colorClass: "gray" }
  ],
  ko: [
    { name: "직접 인용", description: "원문의 직역 또는 거의 직역에 가까운 재생산(종종 명시적 속성 표시가 포함됨).", colorClass: "red" },
    { name: "암시", description: "인식을 위해 독자의 문화적 또는 문학적 능력에 의존하는 간접 참조.", colorClass: "purple" },
    { name: "에코", description: "희미하고 아마도 무의식적인 언어적 또는 주제적 상기.", colorClass: "indigo" },
    { name: "의역", description: "원래 의미를 유지하면서 다른 말로 다시 표현함.", colorClass: "amber" },
    { name: "구조적 유사", description: "조직 구조, 논거 흐름 또는 내러티브 패턴의 유사성.", colorClass: "teal" },
    { name: "주제 재사용", description: "직접적인 언어 차용 없이 동기나 토포이를 채택함.", colorClass: "cyan" },
    { name: "정형화 언어", description: "문장 전체에 공유되는 일반적인 구 또는 장르별 공식.", colorClass: "lime" },
    { name: "기타", description: "기타 모든 상호텍스트성 관계.", colorClass: "gray" }
  ],
  de: [
    { name: "Direkte Anführung", description: "Wörtliche oder fast wörtliche Wiedergabe eines Quelltextes, oft mit expliziten Zuordnungsmarkern.", colorClass: "red" },
    { name: "Anspielung", description: "Eine indirekte Referenz, die auf kulturelle oder literarische Kompetenz des Lesers angewiesen ist.", colorClass: "purple" },
    { name: "Echo", description: "Ein schwaches, möglicherweise unbewusstes, verbales oder thematisches Andenken.", colorClass: "indigo" },
    { name: "Paraphrase", description: "Umformulierung in anderen Worten unter Beibehaltung der ursprünglichen Bedeutung.", colorClass: "amber" },
    { name: "Strukturelle Parallele", description: "Ähnlichkeit in Organisationsstruktur, Argumentationsfluss oder Erzählmuster.", colorClass: "teal" },
    { name: "Thematische Wiederverwendung", description: "Übernahme von Motiven oder Topoi ohne direkte sprachliche Entlehnung.", colorClass: "cyan" },
    { name: "Formelhafte Sprache", description: "Herkömmliche Sätze oder Genreformeln, die textubergreifend geteilt werden.", colorClass: "lime" },
    { name: "Sonstige", description: "Jede andere intertextuelle Beziehung.", colorClass: "gray" }
  ],
  la: [
    { name: "Citatio Directa", description: "Verborum repetitio aut prope verborum ex textu fonte, saepe cum notis ascriptione explicitae.", colorClass: "red" },
    { name: "Allusio", description: "Referentia indirecta quae competentiam culturalm aut litterariam lectoris requirit.", colorClass: "purple" },
    { name: "Echo", description: "Reminientia tenue, fortasse incognita, verbalis aut thematicum.", colorClass: "indigo" },
    { name: "Paraphrasis", description: "Iteratio in aliis verbs significationem originalem servans.", colorClass: "amber" },
    { name: "Parallelum Structurale", description: "Similitudo in structura ordinata, flumine argumenti, aut forma narrativa.", colorClass: "teal" },
    { name: "Reusus Thematicus", description: "Adoptio motuum aut toporum sine emphatione verbi directa.", colorClass: "cyan" },
    { name: "Lingua Formulaica", description: "Phrases consuetas aut formulae genuinae quae in textibus distributa participantur.", colorClass: "lime" },
    { name: "Aliud", description: "Omnis alia relatio intertextualis.", colorClass: "gray" }
  ],
  it: [
    { name: "Citazione Diretta", description: "Riproduzione verbatim o quasi-verbatim di un testo fonte, spesso con indicatori espliciti di attribuzione.", colorClass: "red" },
    { name: "Allusione", description: "Riferimento indiretto a un altro testo, che si aspetta che il lettore lo riconosca senza citazione esplicita.", colorClass: "purple" },
    { name: "Eco", description: "Somiglianza verbale sottile che ricorda un testo anteriore, potenzialmente inconscia o parte di una tradizione condivisa.", colorClass: "indigo" },
    { name: "Parafrasi", description: "Riformulazione del contenuto di un testo fonte con parole diverse mantenendo il significato essenziale.", colorClass: "amber" },
    { name: "Parallelo Strutturale", description: "Corrispondenza nella struttura sintattica, retorica o narrativa piuttosto che nella formulazione verbale.", colorClass: "teal" },
    { name: "Riuso Tematico", description: "Condivisione di motivi, topoi o concetti tematici con un testo anteriore senza sovrapposizione verbale.", colorClass: "cyan" },
    { name: "Linguaggio Formulaico", description: "Frasi convenzionali o fisse comuni a un genere, una tradizione o un periodo, non uniche a nessun singolo testo.", colorClass: "lime" },
    { name: "Altro", description: "Qualsiasi altra relazione intertestuale non compresa nelle categorie precedenti.", colorClass: "gray" },
  ]
};

const helpTopicData: Record<Language, Record<string, HelpTopic>> = {
  en: {
    algorithm: {
      title: "Analysis Algorithms",
      body: "Choose the algorithm that best matches your research goals. Each algorithm has different strengths and limitations depending on the type of text reuse you are investigating."
    },
    threshold: {
      title: "Similarity Threshold",
      body: "Determines the minimum similarity score (percentage) required for a match to be highlighted and reported.",
      items: [
        { label: "High Threshold (80% - 100%)", text: "Reduces false positives. Best for finding exact quotes, verbatim copying, or highly conserved passages. Might miss subtle text reuses or heavily edited sections.", colorClass: "green" },
        { label: "Medium Threshold (50% - 79%)", text: "A balanced approach. Good for finding paraphrases, translations, or texts with moderate scribal variations.", colorClass: "amber" },
        { label: "Low Threshold (20% - 49%)", text: "Catches highly fragmented, heavily corrupted, or loosely related texts. Will significantly increase noise and false positives.", colorClass: "red" }
      ],
      tip: "For most scholarly purposes, a medium threshold (50-79%) offers the best balance between sensitivity and specificity."
    },
    nsize: {
      title: "N-Size / Window Size",
      body: "Defines the length of the sequence (number of words or characters) used as the base unit for comparison.",
      items: [
        { label: "Larger N-Size (e.g., 5-10+)", text: "Captures more context and drastically reduces random matches (noise). Best when looking for long, contiguous blocks of reused text. If set too high, it will fail to match texts with frequent small insertions or deletions.", colorClass: "green" },
        { label: "Smaller N-Size (e.g., 1-4)", text: "Highly flexible. Catches fragmented, heavily rearranged, or loosely paraphrased text. However, it will generate many false positives (e.g., matching common stop words or short, coincidental character sequences).", colorClass: "red" }
      ],
      tip: "For word-level algorithms, 3-5 is usually optimal. For character-level algorithms, 5-10 is recommended to avoid matching random syllables."
    },
    witnessAlpha: {
      title: "Witness α",
      body: "The first of the two texts compared, marked α and shown in blue: on the left in the reader (above on a narrow screen), along the horizontal axis of the heatmap, and as the base text of the synopsis, whose apparatus records β’s readings against α’s words. Its name is written in the field above the box and is used in the figures, the reports and the exports; until you give one, the witness is called “Witness α” in the language of the interface (in a report, in the report's language). α and β say which box a text is in, not which text depends on which: whether β quotes α or α quotes β is for the parallels to show.",
      items: [
        { label: "Entering a text", text: "Type or paste it, or open a file with “+ File” or by dropping it on the box: plain text (TXT, Markdown, CSV), TEI/XML, HTML, Word (DOCX) or OpenDocument (ODT). The encoding of plain text is recognised (UTF-8, UTF-16, Shift_JIS, Windows-1252), and a note under the box says what was read and what was left out. A PDF is not read: save its text as TXT, DOCX or TEI first. Two files dropped together go to α and β; an ICoMa package (ZIP) restores both texts with their names and settings.", colorClass: "blue" },
        { label: "TEI", text: "The normalised reading (expan, corr, reg, lem) is read by default; “Use diplomatic reading” under the box reads abbr, sic and orig instead. Notes and deletions are left out, and a word divided at a line break (lb break=\"no\") is joined.", colorClass: "green" },
        { label: "Verse and line labels", text: "When at least 60 % of the non-empty lines of a witness begin with a reference (1:3, § 5, [12]), the references are taken as labels: they cite places in the reader, the index locorum and the exports, and are neither collated nor counted as tokens. The option is under the normalisation in the collation parameters.", colorClass: "amber" },
        { label: "Draft", text: "The texts and their names are kept in this browser while you work and come back when the page is opened again (up to two million characters for both texts together).", colorClass: "gray" },
      ],
      tip: "Put as α the text against which you want to read the other: the apparatus is keyed to α’s words. “Swap” exchanges the two texts with their names.",
    },
    witnessBeta: {
      title: "Witness β",
      body: "The second of the two texts, marked β and shown in amber: on the right in the reader (below on a narrow screen), along the vertical axis of the heatmap, and the text whose readings the apparatus records against α (om., add., orth.). Its name is written in the field above the box (until you give one: “Witness β”). For SIA, β is also the text whose words are put in random order to measure what chance produces (see Significance level).",
      items: [
        { label: "Entering a text", text: "As for α: type, paste, “+ File”, or drop a file on the box. When two files are dropped on either box, the first goes to α and the second to β.", colorClass: "blue" },
        { label: "Examples", text: "“Example” fills both boxes at once with short examples or complete texts (the Coptic Psalter in Sahidic and Bohairic; Mark and Matthew in Bohairic and in Greek; John in Tyndale and the King James Version), and shows their sources and licences above the boxes.", colorClass: "green" },
      ],
      tip: "The order says nothing about dependence: a quotation may stand in either witness. To read α’s words against β instead, exchange the texts with “Swap”.",
    },
    meanSimilarity: {
      title: "Mean Similarity",
      body: "The average similarity score across all detected matches.",
      items: [
        { label: "High values (>90%)", text: "Indicate verbatim quotations or direct copying.", colorClass: "green" },
        { label: "Medium values (60-90%)", text: "Suggest paraphrasing, translation, or textual evolution.", colorClass: "amber" },
        { label: "Low values (<60%)", text: "Indicate loose thematic connections or highly fragmented reuse.", colorClass: "red" }
      ]
    },
    reuseCoverage: {
      title: "Reuse Coverage",
      body: "The percentage of the total text length occupied by detected reuses. A high coverage implies that one witness is largely derived from or identical to the other. A low coverage implies that the texts only share brief quotes or specific terminology."
    },
    alignments: {
      title: "Alignments",
      body: "The number of parallels reported by this collation. It is counted once, when the collation is run: the filter above the views (similarity, phrase, verdict) does not change it.",
      items: [
        { label: "SIA", text: "Each alignment is a stretch of α and a stretch of β whose E-value is within the significance level. A long parallel is reported in pieces where one witness has four or more words that the other lacks, or where ten steps in a row correspond to nothing; each piece is counted. No two alignments share words in both witnesses, but a passage of α that recurs at two places of β is counted twice.", colorClass: "blue" },
        { label: "The other methods", text: "Most compare windows of N words (N-size): every pair of windows whose similarity reaches the threshold is counted. Windows overlap, so one quotation of 20 words can be counted up to 17 times with N = 4; the Findings join such windows into passages.", colorClass: "gray" },
      ],
      tip: "A large number does not by itself mean much reuse: read it with Reuse Coverage, and with the passages and the unique material in the Findings.",
    },
    uniqueNgrams: {
      title: "Unique N-Grams",
      body: "The count of distinct matching sequences (unique text blocks). Unlike 'Alignments', this metric deduplicates the matches. If a specific phrase is reused 10 times, it counts as 10 alignments but only 1 unique N-gram. A large difference between Alignments and Unique N-Grams indicates highly repetitive formulaic language."
    },
    totalTokenCount: {
      title: "Total Token Count",
      body: "The number of words of each witness as the collation counts them: α in blue, β in amber (pointing at a figure shows the witness’s name). A word is a run of letters, combining marks and digits; punctuation and spaces are not counted, and in a text written mostly in Chinese characters or Japanese kana every character is a word. There the paragraph mark ○ at the start or end of a line counts as punctuation; a ○ inside a line, or right beside a numeral (the zero of 二○○八, 一九○○), is a character like any other. References at the beginning of lines (1:3, § 5) are not counted when they are taken as labels. The positions in the figures and the word numbers in the exports count the same words.",
      items: [
        { label: "Reuse Coverage", text: "Computed over both witnesses together: the words of α and β inside a reported parallel, divided by all the words of both (with the semantic method, those of α only). When one witness is much longer than the other, look at each on its own: the Witness Dispersion gives the share of each that parallels cover, and Findings → Unique material lists the stretches that no parallel touches.", colorClass: "blue" },
      ],
      tip: "Normalisation (letter case, diacritics, spelling variants) decides which words count as the same; it does not change how many words there are.",
    },
    macroAlignment: {
      title: "Macro-Level Alignment Flow",
      body: "Two tracks, α above and β below, each from its beginning (left) to its end (right). Every parallel is a ribbon from its place in α to its place in β, as wide as it runs in each witness. Above 350 parallels, the 350 strongest are drawn (and the selected one); the count above the figure says how many.",
      items: [
        { label: "Marks on the tracks", text: "Each track is marked by its witness’s places: by its chapters (1, 2, 3 …) where its references have chapters (1:1, 1:2 … 2:1), else by its verses or sections, else by the numbers of its lines; a witness without line breaks keeps shares of its length (0 %, 25 % … 100 %). Where there is room, the key names what the marks count (“ticks: chapters”).", colorClass: "blue" },
        { label: "Reading the ribbons", text: "Ribbons that run side by side keep the order of α in β (a text followed from beginning to end); ribbons that cross mark passages placed elsewhere in β. A stretch of a track without ribbons has no parallel in the other witness.", colorClass: "green" },
        { label: "Similarity / Transposition", text: "Similarity colours a ribbon by the similarity of its parallel (the darker the teal, the closer). Transposition colours it by how far its place in β departs from its place in α, both measured as shares of each witness: Parallel (under 12 %), Shifted (12–30 %), Transposed (over 30 %).", colorClass: "amber" },
        { label: "Selecting", text: "Point at a ribbon to bring it forward; its tooltip gives both wordings and their places and says how much earlier or later it stands in β. A click selects the parallel in every view; the selected one is red on both tracks.", colorClass: "gray" },
      ],
      tip: "The flow shows order and rearrangement at a glance; the heatmap places each parallel exactly, and Findings → Transpositions lists the passages that moved.",
    },
    matchGallery: {
      title: "Match Gallery",
      body: "A detailed list of all identified parallel passages, sorted by their similarity score. Clicking on any card in the gallery will highlight the corresponding text in the Parallel Viewer and the Macro-Level Alignment Flow. This allows for close-reading and manual verification of the algorithmic results."
    },
    similarityDistribution: {
      title: "Similarity Distribution",
      body: "A histogram showing the frequency of different similarity scores among the detected matches. This helps identify the nature of the text reuse. A peak at 100% suggests verbatim copying, while a bell curve centered around 70% suggests paraphrasing or a different translation tradition."
    },
    clusterView: {
      title: "Cluster View (Network Graph)",
      body: "The strongest matches (30, 60 or 120, by similarity) drawn as a network: each node is one wording — blue in α, orange in β — and each line a match between two wordings, coloured and weighted by its similarity. A wording that recurs in several matches is a single node with several lines, so that formulae and passages used more than once gather into clusters; pairs standing alone are passages that correspond once.",
      items: [
        { label: "Reading it", text: "Point at a node: it and its neighbours are named and the rest fade; the tooltip gives the number of its connections. A click on a node selects its strongest match in every view, a click on a line that match. The tooltip of a line gives both wordings and their places, cited as on the cards (1:3, l. 12 …).", colorClass: "blue" },
        { label: "Labels", text: "Labels keep their size at every zoom and stand beside their own node. As many are shown as fit without covering another node or label: the selected match and the hovered neighbourhood first, then wordings shared by several matches. Zoom in (scroll, or + and −) to make room for more; Fit frames the whole graph again; Labels hides and shows them.", colorClass: "gray" },
        { label: "Layout", text: "When the filters above the results or the number shown change, the nodes that remain keep their places and new ones are added beside their partners or around the graph, so that one picture can be compared with the next. Drag a node to move it; ▶ lets the physics rearrange the whole graph.", colorClass: "gray" },
        { label: "Keyboard", text: "Tab moves into the graph — to the wording last visited, else to the α wording of the selected match, else to the strongest — and on to the next control; the graph is a single stop. The arrow keys move to the nearest wording in that direction, and the view follows when it leaves the frame; Home goes to the strongest. The wording reached is ringed in blue, named with its neighbours and described in a tooltip; a screen reader reads its witness, its wording, the number of its connections and its strongest similarity. Enter or Space selects its strongest match in every view, as a click does; Esc clears the selection. While a wording has the focus, the arrow keys move in the graph instead of stepping through the matches.", colorClass: "gray" },
      ],
      tip: "Distance and direction in this graph say nothing about the texts: they come from the physics of the layout. Where the matches lie in each witness is shown by the heatmap and the dispersion plot.",
    },
    witnessDispersion: {
      title: "Witness Dispersion",
      body: "Two bars, one for each witness from its beginning (0 %) to its end (100 %): α above, β below. Every parallel is a strip at its place in each bar, as long as it runs in that witness and coloured by its similarity (the darker the teal, the closer; the selected parallel is red). Beside each bar stands the share of the witness that parallels cover (“… % covered”).",
      items: [
        { label: "Reading it", text: "Point at a strip: a curve joins its two places and the other strips fade; a click selects the parallel in every view. Strips spread along both bars point to a text followed from beginning to end; strips gathered in one part of β point to a quotation or a borrowed section.", colorClass: "blue" },
        { label: "Many parallels", text: "Above 1,500 parallels, each column of pixels shows the strongest parallel at that place.", colorClass: "gray" },
      ],
      tip: "This figure shows where the parallels lie and how much of each witness they cover; their order is better read from the heatmap and from the Findings (Order preserved, Transpositions).",
    },
    heatmapView: {
      title: "Position Correspondence (Heatmap)",
      body: "Each parallel is a cell placed where it stands in α (across, with the beginning on the left) and in β (down, with the beginning at the top); its width and height show how far it runs in each witness, with a minimum size so that short parallels stay visible. The colour is the similarity: the darker the teal, the closer the agreement; the selected parallel is red. A click selects a parallel in every view.",
      items: [
        { label: "1:1 diagonal", text: "The line from the top left to the bottom right is where the parallels would lie if β followed α evenly from beginning to end (the button “1:1 diagonal” shows or hides it). Cells along it, or along a line beside it, keep the order of α; cells far from it stand elsewhere in β (transpositions, or quotations gathered from elsewhere).", colorClass: "green" },
        { label: "Margins", text: "The bars above the plot (α, blue) and to its right (β, amber) count how many parallels begin in each stretch of the witness.", colorClass: "blue" },
        { label: "Zoom", text: "Scroll to zoom and drag to pan; the button with the zoom factor returns to the whole.", colorClass: "gray" },
      ],
      tip: "Steps in a line of cells mark additions and omissions: where the line goes straight down, β goes on without α; where it goes straight across, α goes on without β.",
    },
    heatmapAxisAlpha: {
      title: "Horizontal axis: position in α",
      body: "Witness α from its beginning (left) to its end (right); the axis bears α’s name under the plot, followed by what its marks count. Where α’s references have chapters (1:1, 1:2 … 2:1), the marks are its chapters (1, 2, 3 …; every second, fifth or tenth when they are many); zoomed in until fewer than three chapters are in view, its verses or sections (3:16). A witness cited by lines is marked by the numbers of its lines, and a witness without line breaks by its words, counted as in Total Token Count, from 0 at its beginning. A mark stands at the first word of its place, and a cell begins where its parallel begins in α.",
      tip: "Both axes are stretched to the plot whatever the lengths of the witnesses: the diagonal always runs from corner to corner, and the same number of words need not take the same room on both axes.",
    },
    heatmapAxisBeta: {
      title: "Vertical axis: position in β",
      body: "Witness β from its beginning (top) to its end (bottom), marked as the horizontal axis is: by its chapters, by its verses or sections when zoomed in, by its lines, or by its words from 0 when it has no line breaks. β’s name and what the marks count stand to the left of the plot, reading downwards as β runs. A cell begins where its parallel begins in β.",
      tip: "A cell below the diagonal stands later in β than its place in α would lead one to expect; a cell above it, earlier.",
    },
  },
  ja: {
    algorithm: {
      title: "分析アルゴリズム",
      body: "研究目標に最もよく合致するアルゴリズムを選択してください。各アルゴリズムは、調査している文本再利用の種類に応じて異なる強みと制限があります。"
    },
    threshold: {
      title: "類似度閾値",
      body: "強調および報告されるマッチに必要な最小類似度スコア（パーセンテージ）を決定します。",
      items: [
        { label: "高閾値（80% - 100%）", text: "偽陽性を削減します。正確な引用、逐語的コピー、または高度に保存されたパッセージを見つけるのに最適です。微妙なテキスト再利用または大幅に編集されたセクションを見落とす可能性があります。", colorClass: "green" },
        { label: "中閾値（50% - 79%）", text: "バランスの取れたアプローチ。言い換え、翻訳、または適度な写字変動を持つテキストを見つけるのに適しています。", colorClass: "amber" },
        { label: "低閾値（20% - 49%）", text: "極度に断片化された、大幅に破損した、または緩く関連したテキストをキャッチします。ノイズと偽陽性が大幅に増加します。", colorClass: "red" }
      ],
      tip: "ほとんどの学術目的では、中程度の閾値（50-79%）が感度と特異性の最適なバランスを提供します。"
    },
    nsize: {
      title: "N-サイズ/ウィンドウサイズ",
      body: "比較の基本単位として使用されるシーケンスの長さ（単語または文字の数）を定義します。",
      items: [
        { label: "大きなN-サイズ（例5-10以上）", text: "より多くのコンテキストをキャプチャし、ランダムマッチ（ノイズ）を劇的に削減します。再利用されたテキストの長く連続したブロックを探すときに最適です。設定が高すぎると、頻繁な小さな挿入または削除を含むテキストのマッチに失敗します。", colorClass: "green" },
        { label: "小さなN-サイズ（例1-4）", text: "高い柔軟性。断片化された、大幅に再配列された、または緩く言い換えられたテキストをキャッチします。ただし、多くの偽陽性（例：共通のストップワードまたは短い偶然の文字シーケンスのマッチング）が生成されます。", colorClass: "red" }
      ],
      tip: "単語レベルのアルゴリズムでは、3-5が通常最適です。文字レベルのアルゴリズムでは、ランダムな音節のマッチングを避けるために5-10が推奨されます。"
    },
    witnessAlpha: {
      title: "証拠文本 α",
      body: "比較する二つのテクストの一つ目で、α と記し、青で示します。対照テクスト・リーダーでは左（幅の狭い画面では上）、ヒートマップでは横軸に置かれ、シノプシスでは底本となって、その校勘注は β の読みを α の語に対して記録します。名前は入力欄の上の欄に書き、図・報告書・書き出しに用いられます。名前を付けるまでは、画面の言語（報告書では報告書の言語）で「証拠文本 α」と表示されます。α と β はテクストがどちらの欄にあるかを示すだけで、依拠関係を意味しません。β が α を引用しているのか、その逆なのかは、並行箇所から判断してください。",
      items: [
        { label: "テクストの入力", text: "直接入力するか貼り付けるか、「+ ファイル」または欄へのドロップでファイルを開きます。読める形式は、プレーンテキスト（TXT・Markdown・CSV）、TEI/XML、HTML、Word（DOCX）、OpenDocument（ODT）です。プレーンテキストの文字コード（UTF-8、UTF-16、Shift_JIS、Windows-1252）は自動で判別され、何を読み込み何を除いたかが欄の下に示されます。PDF は直接読めないので、先にテクストを TXT・DOCX・TEI として保存してください。二つのファイルを同時にドロップすると α と β に入り、ICoMa パッケージ（ZIP）を開くと両方のテクストが名前と設定ごと復元されます。", colorClass: "blue" },
        { label: "TEI", text: "既定では正規化した読み（expan・corr・reg・lem）を読み込みます。欄の下の「ディプロマティックな読みに切替」を押すと、abbr・sic・orig を読みます。注と削除は除かれ、行末で分かれた語（lb break=\"no\"）はつなげて読みます。", colorClass: "green" },
        { label: "章節番号・行番号", text: "証拠文本の空でない行の 60 % 以上が箇所番号（1:3、§ 5、[12]）で始まる場合、番号は箇所の表示として扱われます。リーダー・箇所索引・書き出しで典拠を示すのに用いられ、照合の対象にもトークン数にも含まれません。この設定は照合パラメータの正規化の下にあります。", colorClass: "amber" },
        { label: "下書き", text: "作業中のテクストと名前はこのブラウザに保存され、ページを開き直すと戻ります（二つのテクストの合計で 200 万字まで）。", colorClass: "gray" },
      ],
      tip: "他方をそれに照らして読みたいテクストを α にしてください。校勘注は α の語を基準にします。「入れ替え」で二つのテクストを名前ごと入れ替えられます。",
    },
    witnessBeta: {
      title: "証拠文本 β",
      body: "比較する二つのテクストの二つ目で、β と記し、琥珀色で示します。対照テクスト・リーダーでは右（幅の狭い画面では下）、ヒートマップでは縦軸に置かれ、校勘注で α に対する読み（om.、add.、orth.）が記録されるテクストです。名前は入力欄の上の欄に書きます（付けるまでは「証拠文本 β」）。SIA では、偶然がどの程度のスコアを生むかを測るために語順を無作為に入れ替えるのも β です（「有意水準」を参照）。",
      items: [
        { label: "テクストの入力", text: "α と同じく、直接入力・貼り付け・「+ ファイル」・欄へのドロップで入れます。どちらかの欄に二つのファイルをドロップすると、一つ目が α に、二つ目が β に入ります。", colorClass: "blue" },
        { label: "例", text: "「例」は二つの欄に同時にテクストを入れます。短い例のほか、完全なテクスト（サイード方言とボハイラ方言のコプト語詩篇、ボハイラ方言とギリシア語のマルコ福音書・マタイ福音書、ティンダル訳と欽定訳のヨハネ福音書）があり、出典とライセンスが欄の上に示されます。", colorClass: "green" },
      ],
      tip: "並べる順序は依拠関係を表しません。引用はどちらの証拠文本にもありえます。β を底本にして読みたいときは、「入れ替え」でテクストを入れ替えてください。",
    },
    meanSimilarity: {
      title: "平均類似度",
      body: "検出されたすべてのマッチ全体の平均類似度スコア。",
      items: [
        { label: "高い値（>90%）", text: "逐語的引用または直接的なコピーを示します。", colorClass: "green" },
        { label: "中程度の値（60-90%）", text: "言い換え、翻訳、または文本的進化を示唆します。", colorClass: "amber" },
        { label: "低い値（<60%）", text: "緩い主題的つながりまたは極度に断片化された再利用を示します。", colorClass: "red" }
      ]
    },
    reuseCoverage: {
      title: "再利用カバレッジ",
      body: "検出された再利用によって占められる総テキスト長のパーセンテージ。高いカバレッジは、一つの証人が他の証人から大きく派生しているか同一であることを意味します。低いカバレッジは、テキストが短い引用または特定の専門用語のみを共有していることを意味します。"
    },
    alignments: {
      title: "アラインメント数",
      body: "この照合が報告した並行箇所の数です。照合を実行したときに一度だけ数えられ、表示の上の絞り込み（類似度・語句・判定）では変わりません。",
      items: [
        { label: "SIA", text: "一つ一つのアラインメントは、E 値が有意水準以内である α の範囲と β の範囲の組です。長い並行箇所は、一方の証拠文本に他方にない語が 4 語以上続くところ、または対応のない段階が 10 続くところで分割して報告され、その一つ一つが数えられます。二つのアラインメントが両方の証拠文本で同時に語を共有することはありませんが、α の一節が β の二か所に現れれば二つと数えます。", colorClass: "blue" },
        { label: "その他の手法", text: "多くは N 語の窓（N サイズ）を比較し、類似度が閾値に達した窓の組を一つずつ数えます。窓は重なり合うため、20 語の引用一つが N = 4 では最大 17 回数えられます。「所見」ではこうした窓を並行箇所にまとめます。", colorClass: "gray" },
      ],
      tip: "数が多いことだけでは、再利用が多いことにはなりません。「再利用カバレッジ」や、「所見」の並行箇所・固有部分とあわせて読んでください。",
    },
    uniqueNgrams: {
      title: "一意なN-グラム",
      body: "個別のマッチングシーケンス（一意なテキストブロック）のカウント。「アライメント」とは異なり、このメトリックはマッチを重複排除します。特定のフレーズが10回再利用されている場合、10個のアライメントと数えられますが、1つの一意なN-グラムのみです。アライメントと一意なN-グラムの大きな違いは、高度に繰り返される定型表現を示します。"
    },
    totalTokenCount: {
      title: "トークン総数",
      body: "照合が数える各証拠文本の語数で、α を青、β を琥珀色で示します（ポインターを重ねると名前が出ます）。語とは文字・結合記号・数字の連なりで、句読点と空白は数えません。大半が漢字や仮名で書かれたテクストでは、一字を一語と数えます。その場合も、行頭・行末の段落記号 ○ は句読点として数えません。行の途中の ○ と、数字のすぐ隣の ○（二○○八、一九○○ のゼロ）は、ほかの字と同じく一語です。行頭の箇所番号（1:3、§ 5）は、箇所の表示として扱われる場合には数えません。図中の位置と書き出しの語番号も同じ語を数えています。",
      items: [
        { label: "再利用カバレッジ", text: "二つの証拠文本をあわせて計算します。報告された並行箇所に含まれる α と β の語の数を、両者の語の総数で割ったものです（意味的手法では α のみ）。一方の証拠文本が他方よりずっと長いときは、それぞれを別に見てください。「証拠文本分散」の図には並行箇所が覆う割合が証拠文本ごとに示され、「所見」→「固有部分」には、どの並行箇所にも含まれない範囲が並びます。", colorClass: "blue" },
      ],
      tip: "正規化（大文字・小文字、補助記号、綴りの異同）は、どの語を同じとみなすかを決めるもので、語の数は変えません。",
    },
    macroAlignment: {
      title: "マクロレベルのアラインメントフロー",
      body: "上に α、下に β のトラックを、それぞれ冒頭（左）から末尾（右）まで並べた図です。並行箇所はそれぞれ、α での位置から β での位置へ渡るリボン（帯）で、各証拠文本で続く長さだけの幅をもちます。並行箇所が 350 件を超えるときは類似度の高い 350 件（と選択中のもの）を描き、図の上に何件を描いたかを示します。",
      items: [
        { label: "トラックの目盛り", text: "各トラックには、その証拠文本の箇所が目盛りとして付きます。参照番号に章がある場合（1:1、1:2 … 2:1）は章（1、2、3 …）、章がなければ節や段落の番号、行で引用する証拠文本では行番号です。改行のない証拠文本は、長さに対する割合（0 %、25 % … 100 %）のままです。余地があれば、凡例に目盛りが何を数えているか（「目盛り：章」）を示します。", colorClass: "blue" },
        { label: "リボンの読み方", text: "並んで走るリボンは、α の順序が β でも保たれていること（冒頭から末尾まで追われるテクスト）を示し、交差するリボンは β の別の場所に置かれた箇所を示します。リボンのないトラックの区間には、もう一方の証拠文本に並行箇所がありません。", colorClass: "green" },
        { label: "類似度／転置", text: "「類似度」はリボンを並行箇所の類似度で塗り分けます（濃い青緑ほど近い）。「転置」は、β での位置が α での位置からどれだけ離れているか（それぞれの証拠文本の長さに対する割合で測る）で塗り分けます：平行（12 % 未満）、ずれ（12〜30 %）、転置（30 % 超）。", colorClass: "amber" },
        { label: "選択", text: "リボンにポインタを合わせると前面に出て、ツールチップに両方の文言と箇所、β でどれだけ前方または後方にあるかが示されます。クリックすると、その並行箇所がすべての表示で選択され、両方のトラックで赤く示されます。", colorClass: "gray" },
      ],
      tip: "フローは順序と並べ替えを一目で示します。各並行箇所の正確な位置はヒートマップで、移動した箇所の一覧は「所見」の「転置」で確かめられます。",
    },
    matchGallery: {
      title: "マッチギャラリー",
      body: "類似度スコア順にソートされたすべての識別されたパラレルパッセージの詳細なリスト。ギャラリー内のカードをクリックすると、パラレルビューアーおよびマクロレベルアライメントフローの対応するテキストがハイライトされます。これにより、密接な読み取りとアルゴリズム結果の手動検証が可能になります。"
    },
    similarityDistribution: {
      title: "類似度分布",
      body: "検出されたマッチ間の異なる類似度スコアの頻度を示すヒストグラム。これは文本再利用の性質を特定するのに役立ちます。100%のピークは逐語的なコピーを示唆し、70%を中心とした釣鐘曲線は言い換えまたは異なる翻訳伝統を示唆します。"
    },
    clusterView: {
      title: "クラスタビュー（ネットワークグラフ）",
      body: "類似度の高い一致（上位 30・60・120 件）をネットワークとして描きます。ノードは一つの文言で、α は青、β はオレンジです。線は二つの文言の間の一致で、類似度に応じて色と太さが変わります。同じ文言が複数の一致に現れる場合は一つのノードから複数の線が出るので、定型句や繰り返し用いられる箇所がまとまり（クラスタ）を作ります。孤立した二点の組は、一度だけ対応する箇所です。",
      items: [
        { label: "読み方", text: "ノードにポインターを重ねると、そのノードと隣接するノードの名称が示され、ほかは薄くなります。ツールチップには結びつきの数が出ます。ノードをクリックすると最も強い一致が、線をクリックするとその一致が、すべての表示で選ばれます。線のツールチップには、両方の文言と、カードと同じ書き方の箇所（1:3、l. 12 など）が示されます。", colorClass: "blue" },
        { label: "ラベル", text: "ラベルは拡大・縮小しても同じ大きさで、自分のノードの横に置かれます。ほかのノードやラベルに重ならない範囲で、選択中の一致とポインターを重ねた周辺を最優先に、次に複数の一致に共通する文言から順に表示します。拡大する（スクロール、または ＋ と −）と表示できるラベルが増えます。「全体」でグラフ全体を表示し直し、「ラベル」で表示を切り替えます。", colorClass: "gray" },
        { label: "配置", text: "結果の上の絞り込みや表示する件数を変えても、残るノードは同じ位置にとどまり、新しいノードは相手のノードの横かグラフの周囲に加わります。そのため、前後の図を見比べることができます。ノードはドラッグで動かせ、▶ を押すと物理演算がグラフ全体を配置し直します。", colorClass: "gray" },
        { label: "キーボード", text: "Tab キーでグラフに入ります。入る先は最後に訪れた文言、なければ選択中の一致の α の文言、なければ最も強い文言で、グラフ全体で一つの停止位置なので、もう一度 Tab を押すと次の操作部品へ進みます。矢印キーでその方向にある最も近い文言へ移り、枠の外に出るときは表示が追いかけます。Home キーで最も強い文言へ移ります。移った文言は青い輪で囲まれ、隣接する文言とともに名称が示され、ツールチップに説明が出ます。スクリーンリーダーは証拠文本、文言、結びつきの数、最高類似度を読み上げます。Enter キーまたはスペースで、クリックと同じくその最も強い一致がすべての表示で選ばれ、Esc で選択を解除します。文言にフォーカスがある間、矢印キーは一致の送りではなくグラフ内の移動に使われます。", colorClass: "gray" },
      ],
      tip: "このグラフでの距離や方向は配置の物理演算によるもので、テクストについては何も意味しません。一致が各証拠文本のどこにあるかは、ヒートマップと証拠文本分散で示されます。",
    },
    witnessDispersion: {
      title: "証拠文本分散",
      body: "証拠文本ごとに冒頭（0 %）から末尾（100 %）までを表す帯が 2 本あり、上が α、下が β です。並行箇所は、各帯の該当する位置に、その証拠文本で及ぶ長さの短冊として描かれ、類似度に応じて色が付きます（青緑が濃いほど近く、選択中の並行箇所は赤）。各帯の横には、並行箇所が覆う割合（「… % を網羅」）が示されます。",
      items: [
        { label: "読み方", text: "短冊にポインターを重ねると、その二か所が曲線で結ばれ、ほかの短冊は薄くなります。クリックすると、その並行箇所がすべての表示で選ばれます。両方の帯に満遍なく散らばる短冊は、テクストが初めから終わりまでたどられていることを、β の一部分に集まる短冊は、引用や借用された一節を示唆します。", colorClass: "blue" },
        { label: "並行箇所が多いとき", text: "1,500 件を超えると、画素の列ごとに、その位置で最も強い並行箇所を示します。", colorClass: "gray" },
      ],
      tip: "この図は、並行箇所がどこにあり、各証拠文本のどれだけを覆うかを示します。並びの順序は、ヒートマップや「所見」（順序の保存率・転置）から読み取るほうが適しています。",
    },
    heatmapView: {
      title: "位置対応（ヒートマップ）",
      body: "並行箇所はそれぞれ一つのセルとして、α での位置（横方向、左端が冒頭）と β での位置（縦方向、上端が冒頭）に置かれます。セルの幅と高さは、それぞれの証拠文本で並行箇所が及ぶ長さを表し、短いものも見えるよう最小の大きさがあります。色は類似度を表し、青緑が濃いほど一致が近く、選択中の並行箇所は赤です。クリックすると、その並行箇所がすべての表示で選ばれます。",
      items: [
        { label: "1:1 対角線", text: "左上から右下への線は、β が α を初めから終わりまで一様にたどった場合に並行箇所が並ぶ位置です（「1:1 対角線」ボタンで表示を切り替えます）。この線やそれに平行な線に沿うセルは α の順序を保っており、線から離れたセルは β の別の位置にあります（転置や、別の箇所から集められた引用）。", colorClass: "green" },
        { label: "余白の棒", text: "図の上（α、青）と右（β、琥珀色）の棒は、証拠文本の各区間で始まる並行箇所の数を表します。", colorClass: "blue" },
        { label: "拡大", text: "スクロールで拡大し、ドラッグで移動します。倍率の付いたボタンで全体に戻ります。", colorClass: "gray" },
      ],
      tip: "セルの並ぶ線の段差は、付加と欠落を表します。線が真下に進むところでは β が α なしに続き、真横に進むところでは α が β なしに続いています。",
    },
    heatmapAxisAlpha: {
      title: "横軸：α での位置",
      body: "証拠文本 α を冒頭（左）から末尾（右）まで並べた軸です。図の下に、軸の名前として α の名前と、目盛りが何を数えているかが示されます。α の参照番号に章がある場合（1:1、1:2 … 2:1）は章（1、2、3 …。多いときは 2 章・5 章・10 章ごと）が目盛りで、拡大して見えている章が三つ未満になると節や段落（3:16）に変わります。行で引用する証拠文本は行番号で、改行のない証拠文本は「トークン総数」と同じ数え方の語の位置（冒頭が 0）で目盛ります。目盛りはその箇所の最初の語の位置にあり、セルはその並行箇所が α で始まる位置から始まります。",
      tip: "両軸は、証拠文本の長さにかかわらず図の大きさに合わせて引き伸ばされます。対角線は常に隅から隅へ引かれ、同じ語数でも両軸で同じ長さになるとは限りません。",
    },
    heatmapAxisBeta: {
      title: "縦軸：β での位置",
      body: "証拠文本 β を冒頭（上）から末尾（下）まで並べた軸で、横軸と同じく章、拡大したときは節や段落、行番号、改行がなければ語の位置（冒頭が 0）で目盛ります。図の左に、β の名前と目盛りが何を数えているかが、β の進む向きに合わせて上から下へ示されます。セルは、その並行箇所が β で始まる位置から始まります。",
      tip: "対角線より下のセルは、α での位置から予想されるより β で後ろにあり、上のセルは前にあります。",
    },
  },
  zh: {
    algorithm: {
      title: "分析算法",
      body: "选择最适合您的研究目标的算法。根据您调查的文本重用类型，每种算法具有不同的优势和局限性。"
    },
    threshold: {
      title: "相似度阈值",
      body: "确定突出显示和报告匹配所需的最小相似度分数（百分比）。",
      items: [
        { label: "高阈值（80% - 100%）", text: "减少假阳性。最适合查找精确引用、逐字复制或高度保留的段落。可能会错过微妙的文本重用或大幅编辑的部分。", colorClass: "green" },
        { label: "中阈值（50% - 79%）", text: "平衡方法。适合查找释义、翻译或具有中等抄写变体的文本。", colorClass: "amber" },
        { label: "低阈值（20% - 49%）", text: "捕获高度碎片化、严重损坏或松散相关的文本。将显著增加噪声和假阳性。", colorClass: "red" }
      ],
      tip: "对于大多数学术目的，中等阈值（50-79%）提供了敏感性和特异性之间的最佳平衡。"
    },
    nsize: {
      title: "N-大小/窗口大小",
      body: "定义用作比较基本单位的序列的长度（单词或字符的数量）。",
      items: [
        { label: "较大的N-大小（例如5-10+）", text: "捕获更多上下文，大幅减少随机匹配（噪声）。最适合查找长的、连续的重用文本块。如果设置过高，它将无法匹配频繁有小插入或删除的文本。", colorClass: "green" },
        { label: "较小的N-大小（例如1-4）", text: "高度灵活。捕获碎片化、大幅重新排列或松散意译的文本。但是，它将产生许多假阳性（例如，匹配常见的停用词或短的偶然字符序列）。", colorClass: "red" }
      ],
      tip: "对于词级算法，3-5通常是最优的。对于字符级算法，建议使用5-10以避免匹配随机音节。"
    },
    witnessAlpha: {
      title: "证据文本 α",
      body: "所比较的两篇文本中的第一篇，记为 α，以蓝色显示：在平行文本阅读器中位于左侧（窄屏上位于上方），在热力图中沿横轴排列，并作为对照表的底本，其校勘记以 α 的词为准记录 β 的读法。其名称在文本框上方的字段中填写，并用于图表、报告和导出文件；未命名时，按界面语言（报告则按报告语言）称为“证据文本 α”。α 和 β 只表示文本在哪个框中，并不表示哪篇依赖哪篇：是 β 引用 α 还是 α 引用 β，要由平行段落来说明。",
      items: [
        { label: "输入文本", text: "直接输入或粘贴，或用“+ 文件”打开文件，或把文件拖到框中：纯文本（TXT、Markdown、CSV）、TEI/XML、HTML、Word（DOCX）或 OpenDocument（ODT）。纯文本的编码会自动识别（UTF-8、UTF-16、Shift_JIS、Windows-1252），框下的说明会列出读入了什么、略去了什么。PDF 无法直接读取：请先把其文本另存为 TXT、DOCX 或 TEI。同时拖入两个文件，分别作为 α 和 β；ICoMa 资料包（ZIP）会连同名称和设置恢复两篇文本。", colorClass: "blue" },
        { label: "TEI", text: "默认读取规范化读法（expan、corr、reg、lem）；点击框下的“改用原样读法”则读取 abbr、sic 和 orig。注释和删除部分被略去，在行末断开的词（lb break=\"no\"）会连接起来。", colorClass: "green" },
        { label: "节号与行号", text: "若某证据文本中至少 60 % 的非空行以标号（1:3、§ 5、[12]）开头，这些标号即作为定位标记：在阅读器、出处索引和导出文件中用于标示位置，不参与校勘，也不计入词元数。该选项位于校勘参数中规范化的下方。", colorClass: "amber" },
        { label: "草稿", text: "工作中的文本及其名称保存在本浏览器中，再次打开页面时会恢复（两篇文本合计不超过两百万字符）。", colorClass: "gray" },
      ],
      tip: "请把你想用来对照阅读另一篇的文本设为 α：校勘记以 α 的词为基准。“互换”可连同名称交换两篇文本。",
    },
    witnessBeta: {
      title: "证据文本 β",
      body: "所比较的两篇文本中的第二篇，记为 β，以琥珀色显示：在平行文本阅读器中位于右侧（窄屏上位于下方），在热力图中沿纵轴排列，也是校勘记对照 α 记录其读法（om.、add.、orth.）的文本。其名称在文本框上方的字段中填写（未命名时称为“证据文本 β”）。对于 SIA，β 也是为测量偶然能产生多大得分而把词序随机打乱的文本（见“显著性水平”）。",
      items: [
        { label: "输入文本", text: "与 α 相同：输入、粘贴、“+ 文件”，或把文件拖到框中。在任一框中同时拖入两个文件时，第一个作为 α，第二个作为 β。", colorClass: "blue" },
        { label: "示例", text: "“示例”同时填入两个框：既有短例，也有完整文本（萨希德方言与波海拉方言的科普特语《诗篇》；波海拉方言与希腊语的《马可福音》和《马太福音》；廷代尔译本与钦定本的《约翰福音》），其出处和许可证显示在框的上方。", colorClass: "green" },
      ],
      tip: "排列顺序并不说明依赖关系：引文可能出现在任一证据文本中。若想以 β 为底本阅读，请用“互换”交换两篇文本。",
    },
    meanSimilarity: {
      title: "平均相似度",
      body: "检测到的所有匹配中的平均相似度分数。",
      items: [
        { label: "高值（>90%）", text: "表示逐字引用或直接复制。", colorClass: "green" },
        { label: "中等值（60-90%）", text: "建议释义、翻译或文本演变。", colorClass: "amber" },
        { label: "低值（<60%）", text: "表示松散的主题联系或高度碎片化的重用。", colorClass: "red" }
      ]
    },
    reuseCoverage: {
      title: "重用覆盖范围",
      body: "检测到的重用占据的总文本长度的百分比。高覆盖范围表示一个证人在很大程度上源自或与另一个相同。低覆盖范围表示文本只共享简短引用或特定术语。"
    },
    alignments: {
      title: "对齐数",
      body: "本次校勘所报告的平行段落数。它在运行校勘时计算一次，视图上方的筛选（相似度、短语、评判）不会改变它。",
      items: [
        { label: "SIA", text: "每个比对是 α 的一段与 β 的一段，其 E 值在显著性水平以内。较长的平行段落在一方有四个或更多另一方所无的词之处，或连续十步都没有对应之处被切分报告，每一段都计数。任何两个比对都不会在两个证据文本中同时共有词语，但 α 的一段若在 β 的两处出现，则计为两个。", colorClass: "blue" },
        { label: "其他方法", text: "大多比较 N 个词的窗口（N 值）：相似度达到阈值的每一对窗口都计数。窗口相互重叠，因此在 N = 4 时，一段 20 个词的引文最多可计 17 次；“发现”会把这类窗口合并为段落。", colorClass: "gray" },
      ],
      tip: "数目大本身并不意味着重用多：请结合“重用覆盖率”以及“发现”中的段落和独有内容来解读。",
    },
    uniqueNgrams: {
      title: "唯一N-克",
      body: "不同匹配序列（唯一文本块）的计数。与「对齐」不同，此指标删除了匹配的重复项。如果特定短语重用10次，它计为10个对齐但只有1个唯一N-克。对齐与唯一N-克之间的巨大差异表示高度重复的定型表达。"
    },
    totalTokenCount: {
      title: "令牌总数",
      body: "校勘所计的各证据文本的词数，α 为蓝色，β 为琥珀色（指针停在上面可见其名称）。一个词是一串字母、组合附加符号和数字；标点和空格不计；主要由汉字或日文假名写成的文本中，每个字计为一个词。其中行首、行末的段落符号 ○ 按标点处理，不计；行中的 ○ 以及紧挨数字的 ○（二○○八、一九○○ 中的零）与其他字一样计为一个词。行首的标号（1:3、§ 5）作为定位标记时不计。图中的位置和导出文件中的词序号所计的是同样的词。",
      items: [
        { label: "重用覆盖率", text: "对两个证据文本合并计算：报告的平行段落内 α 和 β 的词数，除以两者的总词数（语义方法只计 α）。当一个证据文本远长于另一个时，请分别查看：“证人文本分散”图给出平行段落在每个证据文本中覆盖的比例，“发现”→“独有内容”列出任何平行段落都未涉及的片段。", colorClass: "blue" },
      ],
      tip: "规范化（大小写、附加符号、拼写异体）决定哪些词算作相同，并不改变词的数量。",
    },
    macroAlignment: {
      title: "宏观层面的对齐流",
      body: "上方为 α、下方为 β 的两条轨道，各自从开头（左）到结尾（右）。每个平行段落是一条从其在 α 中的位置通往其在 β 中的位置的条带，宽度等于它在各证据文本中延续的长度。平行段落超过 350 个时，只画出相似度最高的 350 个（以及选中的那个），图上方注明画出了多少。",
      items: [
        { label: "轨道的刻度", text: "每条轨道按其证据文本的位置标出刻度：参照编号带章时（1:1、1:2 … 2:1）标章（1、2、3 …），无章时标节或段的编号，按行引用的证据文本标行号；没有换行的证据文本仍按其长度的比例标注（0 %、25 % … 100 %）。有空间时，图注会说明刻度所计的单位（“刻度：章”）。", colorClass: "blue" },
        { label: "解读条带", text: "并排延伸的条带表示 β 保持了 α 的顺序（从头到尾依循的文本）；交叉的条带表示被放到 β 中别处的段落。轨道上没有条带的区间，在另一证据文本中没有平行段落。", colorClass: "green" },
        { label: "相似度／换位", text: "“相似度”按平行段落的相似度为条带着色（青绿越深越接近）。“换位”按其在 β 中的位置偏离其在 α 中的位置的程度着色（均以各证据文本长度的比例计）：平行（小于 12 %）、偏移（12–30 %）、换位（大于 30 %）。", colorClass: "amber" },
        { label: "选择", text: "指向一条条带即可将其置于前方；提示框给出两处文字及其位置，并说明它在 β 中靠前或靠后多少。单击即在所有视图中选中该平行段落，选中的段落在两条轨道上显示为红色。", colorClass: "gray" },
      ],
      tip: "对齐流可一眼看出顺序与重排；各平行段落的确切位置见热力图，移动过的段落见“发现”中的“错位”。",
    },
    matchGallery: {
      title: "匹配库",
      body: "所有识别的平行段落的详细列表，按相似度分数排序。单击库中的任何卡将突出显示平行查看器和宏观级对齐流中的相应文本。这允许进行密切阅读和手动验证算法结果。"
    },
    similarityDistribution: {
      title: "相似度分布",
      body: "显示检测到的匹配中不同相似度分数频率的直方图。这有助于识别文本重用的性质。100%的峰值表示逐字复制，而以70%为中心的钟形曲线表示释义或不同的翻译传统。"
    },
    clusterView: {
      title: "群集视图（网络图）",
      body: "将相似度最高的匹配（前 30、60 或 120 个）绘成网络：每个节点是一种措辞，α 为蓝色，β 为橙色；每条线是两种措辞之间的一个匹配，颜色和粗细随相似度而变。同一措辞出现在多个匹配中时，是一个节点连出多条线，因此套语和多次使用的段落会聚成群集；单独成对的两点，是只对应一次的段落。",
      items: [
        { label: "如何阅读", text: "把指针停在节点上：显示它及相邻节点的名称，其余变淡；提示框给出它的连接数。点击节点，在所有视图中选中它最强的匹配；点击线条则选中该匹配。线条的提示框给出两边的措辞及其位置，写法与卡片相同（1:3、l. 12 等）。", colorClass: "blue" },
        { label: "标签", text: "标签在任何缩放比例下大小不变，位于其节点旁。在不遮挡其他节点和标签的范围内尽量多地显示：先是所选匹配和指针所在的邻域，再是多个匹配共有的措辞。放大（滚动，或 + 与 −）可腾出位置显示更多；“适应”重新显示整个图；“标签”切换显示。", colorClass: "gray" },
        { label: "布局", text: "更改结果上方的筛选或显示数量时，留下的节点保持原位，新节点加在其对应节点旁或图的外围，便于前后对比。可拖动节点移动它；按 ▶ 由物理模拟重新排列整个图。", colorClass: "gray" },
        { label: "键盘", text: "按 Tab 进入图：先到最后访问的措辞，否则到所选匹配的 α 措辞，否则到最强的措辞；整个图只占一个停留位置，再按 Tab 即转到下一个控件。方向键移到该方向上最近的措辞，离开画框时视图随之移动；Home 移到最强的措辞。到达的措辞以蓝色圆环标出，与相邻措辞一起显示名称，并在提示框中说明；屏幕阅读器会读出其证据文本、措辞、连接数和最高相似度。回车或空格像点击一样在所有视图中选中其最强匹配；Esc 取消选择。措辞获得焦点时，方向键用于在图中移动，而不是逐个切换匹配。", colorClass: "gray" },
      ],
      tip: "图中的距离和方向来自布局的物理模拟，与文本无关。匹配在各证据文本中的位置，请看热力图和证人文本分散图。",
    },
    witnessDispersion: {
      title: "证人文本分散",
      body: "两条横条，每个证据文本一条，从开头（0 %）到结尾（100 %）：α 在上，β 在下。每个平行段落在每条横条的相应位置画成一个色块，其长度为它在该证据文本中所占的范围，颜色表示相似度（青绿色越深越接近；所选平行段落为红色）。每条横条旁标出平行段落覆盖该证据文本的比例（“覆盖 … %”）。",
      items: [
        { label: "如何阅读", text: "把指针停在色块上：一条曲线连接其两处位置，其他色块变淡；点击则在所有视图中选中该平行段落。在两条横条上均匀分布的色块，表明一篇文本从头到尾被依循；集中在 β 某一部分的色块，则提示引文或借用的段落。", colorClass: "blue" },
        { label: "平行段落很多时", text: "超过 1,500 个时，每一列像素显示该处最强的平行段落。", colorClass: "gray" },
      ],
      tip: "此图显示平行段落在哪里以及覆盖每个证据文本的多少；其先后顺序更宜从热力图和“发现”（顺序保持、错位）中读出。",
    },
    heatmapView: {
      title: "位置对应关系（热力图）",
      body: "每个平行段落是一个单元格，按其在 α 中的位置（横向，左端为开头）和在 β 中的位置（纵向，顶端为开头）放置；宽度和高度表示它在两个证据文本中各占的范围，并有最小尺寸，使短的平行段落也可见。颜色表示相似度：青绿色越深，一致越接近；所选平行段落为红色。点击即在所有视图中选中该平行段落。",
      items: [
        { label: "1:1 对角线", text: "从左上到右下的线，是 β 从头到尾均匀依循 α 时平行段落所在的位置（“1:1 对角线”按钮可显示或隐藏它）。沿着它或沿着与它平行的线排列的单元格保持 α 的顺序；远离它的单元格位于 β 的其他位置（错位，或从别处汇集的引文）。", colorClass: "green" },
        { label: "边缘条形", text: "图上方（α，蓝色）和右侧（β，琥珀色）的条形表示在证据文本各段中开始的平行段落数。", colorClass: "blue" },
        { label: "缩放", text: "滚动缩放，拖动平移；带有缩放倍数的按钮可返回全图。", colorClass: "gray" },
      ],
      tip: "单元格连线中的台阶表示增补和缺漏：线条竖直向下之处，β 继续而 α 没有对应；线条水平延伸之处，α 继续而 β 没有对应。",
    },
    heatmapAxisAlpha: {
      title: "横轴：α 中的位置",
      body: "证据文本 α 从开头（左）到结尾（右）；图下方以 α 的名称及刻度所计的单位标注此轴。α 的参照编号带章时（1:1、1:2 … 2:1），刻度为章（1、2、3 …；章多时每 2、5 或 10 章一个）；放大到可见的章少于三个时，改为节或段（3:16）。按行引用的证据文本以行号为刻度，没有换行的证据文本以词的位置为刻度（按“令牌总数”的计法，从开头的 0 起）。刻度位于该位置的第一个词处，单元格从其平行段落在 α 中开始的位置开始。",
      tip: "无论证据文本长短，两轴都拉伸到图的大小：对角线总是从一角通到对角，同样的词数在两轴上所占的长度未必相同。",
    },
    heatmapAxisBeta: {
      title: "纵轴：β 中的位置",
      body: "证据文本 β 从开头（上）到结尾（下），与横轴一样以章、放大后以节或段、以行号，或在没有换行时以词的位置（从 0 起）为刻度。β 的名称及刻度所计的单位写在图的左侧，顺着 β 的走向自上而下。单元格从其平行段落在 β 中开始的位置开始。",
      tip: "对角线下方的单元格在 β 中的位置比按其在 α 中的位置所预期的靠后；上方的则靠前。",
    },
  },
  ko: {
    algorithm: {
      title: "분석 알고리즘",
      body: "연구 목표에 가장 잘 맞는 알고리즘을 선택하세요. 각 알고리즘은 조사 중인 텍스트 재사용의 유형에 따라 다양한 강점과 제한 사항이 있습니다."
    },
    threshold: {
      title: "유사도 임계값",
      body: "강조되고 보고되는 일치에 필요한 최소 유사도 점수(백분율)를 결정합니다.",
      items: [
        { label: "높은 임계값(80% - 100%)", text: "거짓 양성을 줄입니다. 정확한 인용문, 축자 복사 또는 고도로 보존된 구절을 찾는 데 최적입니다. 미묘한 텍스트 재사용이나 대폭 편집된 섹션을 놓칠 수 있습니다.", colorClass: "green" },
        { label: "중간 임계값(50% - 79%)", text: "균형 잡힌 접근 방식입니다. 의역, 번역 또는 중간 정도의 필경 변형이 있는 텍스트를 찾는 데 좋습니다.", colorClass: "amber" },
        { label: "낮은 임계값(20% - 49%)", text: "심각하게 단편화되고, 심각하게 손상되거나 느슨하게 관련된 텍스트를 포착합니다. 노이즈와 거짓 양성을 크게 증가시킵니다.", colorClass: "red" }
      ],
      tip: "대부분의 학술 목적상 중간 임계값(50-79%)이 민감도와 특이도 간의 최적 균형을 제공합니다."
    },
    nsize: {
      title: "N-크기/윈도우 크기",
      body: "비교의 기본 단위로 사용되는 시퀀스의 길이(단어 또는 문자 수)를 정의합니다.",
      items: [
        { label: "더 큰 N-크기(예: 5-10+)", text: "더 많은 문맥을 캡처하고 무작위 일치(노이즈)를 극적으로 줄입니다. 재사용된 텍스트의 길고 연속된 블록을 찾을 때 최적입니다. 너무 높게 설정하면 빈번한 작은 삽입이나 삭제가 있는 텍스트를 일치시키는 데 실패합니다.", colorClass: "green" },
        { label: "더 작은 N-크기(예: 1-4)", text: "매우 유연합니다. 단편화되고, 대폭 재배열되거나, 느슨하게 의역된 텍스트를 포착합니다. 그러나 많은 거짓 양성(예: 일반적인 불용어 또는 짧은 우발적 문자 시퀀스 일치)을 생성합니다.", colorClass: "red" }
      ],
      tip: "단어 수준 알고리즘의 경우 3-5가 보통 최적입니다. 문자 수준 알고리즘의 경우 무작위 음절 일치를 피하기 위해 5-10이 권장됩니다."
    },
    witnessAlpha: {
      title: "증거 텍스트 α",
      body: "비교하는 두 텍스트 가운데 첫째로, α로 표시하고 파란색으로 나타냅니다. 대조 텍스트 리더에서는 왼쪽(좁은 화면에서는 위), 히트맵에서는 가로축에 놓이며, 대조표의 저본이 되어 교감 주석이 β의 읽기를 α의 단어에 맞대어 기록합니다. 이름은 입력 칸 위의 필드에 쓰며 그림·보고서·내보내기에 쓰입니다. 이름을 붙이기 전에는 화면 언어(보고서에서는 보고서 언어)로 \"증거 텍스트 α\"라고 표시됩니다. α와 β는 텍스트가 어느 칸에 있는지를 나타낼 뿐, 어느 쪽이 어느 쪽에 의존하는지를 뜻하지 않습니다. β가 α를 인용하는지, 그 반대인지는 평행 구절로 판단하십시오.",
      items: [
        { label: "텍스트 입력", text: "직접 입력하거나 붙여 넣거나, \"+ 파일\" 또는 칸에 끌어다 놓기로 파일을 엽니다. 읽을 수 있는 형식은 일반 텍스트(TXT, Markdown, CSV), TEI/XML, HTML, Word(DOCX), OpenDocument(ODT)입니다. 일반 텍스트의 문자 인코딩(UTF-8, UTF-16, Shift_JIS, Windows-1252)은 자동으로 판별되며, 무엇을 읽고 무엇을 뺐는지가 칸 아래에 표시됩니다. PDF는 직접 읽지 못하므로 먼저 텍스트를 TXT, DOCX, TEI로 저장하십시오. 파일 두 개를 함께 놓으면 α와 β에 들어가고, ICoMa 패키지(ZIP)를 열면 두 텍스트가 이름과 설정까지 복원됩니다.", colorClass: "blue" },
        { label: "TEI", text: "기본으로 정규화된 읽기(expan, corr, reg, lem)를 읽습니다. 칸 아래의 \"원문 그대로 읽기로 전환\"을 누르면 abbr, sic, orig를 읽습니다. 주석과 삭제 부분은 빼고, 행 끝에서 나뉜 단어(lb break=\"no\")는 이어서 읽습니다.", colorClass: "green" },
        { label: "장절 번호와 행 번호", text: "증거 텍스트의 비어 있지 않은 행 가운데 60 % 이상이 위치 번호(1:3, § 5, [12])로 시작하면, 번호는 위치 표시로 다룹니다. 리더, 구절 색인, 내보내기에서 출전을 밝히는 데 쓰이며, 대조 대상에도 토큰 수에도 넣지 않습니다. 이 설정은 대조 매개변수의 정규화 아래에 있습니다.", colorClass: "amber" },
        { label: "초안", text: "작업 중인 텍스트와 이름은 이 브라우저에 저장되어, 페이지를 다시 열면 돌아옵니다(두 텍스트를 합쳐 200만 자까지).", colorClass: "gray" },
      ],
      tip: "다른 쪽을 비추어 읽고 싶은 텍스트를 α로 두십시오. 교감 주석은 α의 단어를 기준으로 합니다. \"바꾸기\"로 두 텍스트를 이름까지 맞바꿀 수 있습니다.",
    },
    witnessBeta: {
      title: "증거 텍스트 β",
      body: "비교하는 두 텍스트 가운데 둘째로, β로 표시하고 호박색으로 나타냅니다. 대조 텍스트 리더에서는 오른쪽(좁은 화면에서는 아래), 히트맵에서는 세로축에 놓이며, 교감 주석이 α에 대한 읽기(om., add., orth.)를 기록하는 텍스트입니다. 이름은 입력 칸 위의 필드에 씁니다(붙이기 전에는 \"증거 텍스트 β\"). SIA에서는 우연이 어느 정도의 점수를 만드는지 재기 위해 단어 순서를 무작위로 섞는 텍스트도 β입니다(\"유의 수준\" 참조).",
      items: [
        { label: "텍스트 입력", text: "α와 같이 직접 입력, 붙여 넣기, \"+ 파일\", 칸에 끌어다 놓기로 넣습니다. 어느 칸에든 파일 두 개를 함께 놓으면 첫째는 α에, 둘째는 β에 들어갑니다.", colorClass: "blue" },
        { label: "예시", text: "\"예시\"는 두 칸을 한꺼번에 채웁니다. 짧은 예 말고도 완전한 텍스트(사히드 방언과 보하이르 방언의 콥트어 시편, 보하이르 방언과 그리스어의 마르코 복음·마태오 복음, 틴들 역과 킹 제임스 역의 요한 복음)가 있으며, 출처와 라이선스가 칸 위에 표시됩니다.", colorClass: "green" },
      ],
      tip: "놓는 순서는 의존 관계를 나타내지 않습니다. 인용은 어느 증거 텍스트에나 있을 수 있습니다. β를 저본으로 읽고 싶으면 \"바꾸기\"로 텍스트를 맞바꾸십시오.",
    },
    meanSimilarity: {
      title: "평균 유사도",
      body: "검출된 모든 일치 항목의 평균 유사도 점수입니다.",
      items: [
        { label: "높은 값(>90%)", text: "축자 인용문 또는 직접 복사를 나타냅니다.", colorClass: "green" },
        { label: "중간 값(60-90%)", text: "의역, 번역 또는 텍스트 진화를 나타냅니다.", colorClass: "amber" },
        { label: "낮은 값(<60%)", text: "느슨한 주제 연결 또는 극도로 단편화된 재사용을 나타냅니다.", colorClass: "red" }
      ]
    },
    reuseCoverage: {
      title: "재사용 커버리지",
      body: "감지된 재사용이 차지하는 총 텍스트 길이의 백분율입니다. 높은 커버리지는 한 증인이 크게 다른 증인에서 파생되었거나 동일함을 의미합니다. 낮은 커버리지는 텍스트가 짧은 인용 또는 특정 용어만 공유함을 의미합니다."
    },
    alignments: {
      title: "정렬 수",
      body: "이번 대조가 보고한 평행 구절의 수입니다. 대조를 실행할 때 한 번 세며, 보기 위쪽의 필터(유사도, 구, 판정)로는 바뀌지 않습니다.",
      items: [
        { label: "SIA", text: "정렬 하나하나는 E 값이 유의 수준 이내인 α의 구간과 β의 구간의 짝입니다. 긴 평행 구절은 한쪽에 다른 쪽에 없는 단어가 네 개 이상 이어지는 곳이나, 대응하는 것이 없는 단계가 열 번 이어지는 곳에서 나뉘어 보고되며, 그 하나하나를 셉니다. 두 정렬이 두 증거 텍스트 모두에서 단어를 함께 갖는 일은 없지만, α의 한 구절이 β의 두 곳에 나오면 두 개로 셉니다.", colorClass: "blue" },
        { label: "그 밖의 방법", text: "대개 N개 단어의 창(N 크기)을 비교하여, 유사도가 임계값에 이른 창의 짝을 하나하나 셉니다. 창은 서로 겹치므로 20단어 인용 하나가 N = 4에서는 최대 17번 셈해집니다. \"발견 사항\"에서는 이런 창을 구절로 묶습니다.", colorClass: "gray" },
      ],
      tip: "수가 많다는 것만으로 재사용이 많다는 뜻은 아닙니다. \"재사용 범위\", 그리고 \"발견 사항\"의 구절과 고유 부분과 함께 읽으십시오.",
    },
    uniqueNgrams: {
      title: "고유 N-그램",
      body: "고유한 일치 시퀀스(고유한 텍스트 블록)의 수입니다. \"정렬\"과 달리 이 메트릭은 일치를 중복 제거합니다. 특정 구가 10번 재사용되면 10개의 정렬로 계산되지만 1개의 고유 N-그램만 해당됩니다. 정렬과 고유 N-그램 간의 큰 차이는 매우 반복적인 정형화된 언어를 나타냅니다."
    },
    totalTokenCount: {
      title: "전체 토큰 수",
      body: "대조가 세는 각 증거 텍스트의 단어 수로, α는 파란색, β는 호박색으로 나타냅니다(포인터를 올리면 이름이 나옵니다). 단어는 문자, 결합 부호, 숫자가 이어진 것이며, 문장 부호와 공백은 세지 않습니다. 대부분 한자나 일본어 가나로 쓰인 텍스트에서는 한 글자를 한 단어로 셉니다. 이때 행 첫머리와 끝의 단락 기호 ○는 문장 부호로 보아 세지 않습니다. 행 중간의 ○와 숫자 바로 옆의 ○(二○○八, 一九○○의 영)는 다른 글자처럼 한 단어로 셉니다. 행 첫머리의 위치 번호(1:3, § 5)는 위치 표시로 다룰 때 세지 않습니다. 그림의 위치와 내보내기의 단어 번호도 같은 단어를 셉니다.",
      items: [
        { label: "재사용 범위", text: "두 증거 텍스트를 합쳐 계산합니다. 보고된 평행 구절 안에 있는 α와 β의 단어 수를 둘의 전체 단어 수로 나눈 값입니다(의미 기반 방법에서는 α만). 한쪽이 다른 쪽보다 훨씬 길면 각각을 따로 보십시오. \"증거 텍스트 분산\" 그림에는 평행 구절이 덮는 비율이 증거 텍스트마다 나오고, \"발견 사항\" → \"고유 부분\"에는 어떤 평행 구절에도 들지 않는 구간이 나열됩니다.", colorClass: "blue" },
      ],
      tip: "정규화(대소문자, 보조 기호, 철자 이형)는 어떤 단어를 같다고 볼지를 정할 뿐, 단어의 수는 바꾸지 않습니다.",
    },
    macroAlignment: {
      title: "거시적 수준의 정렬 흐름",
      body: "위에 α, 아래에 β의 트랙을 두고 각각 처음(왼쪽)부터 끝(오른쪽)까지 늘어놓은 그림입니다. 평행 구절마다 α에서의 자리에서 β에서의 자리로 건너가는 리본이 하나씩 있으며, 그 폭은 각 증거 텍스트에서 이어지는 길이와 같습니다. 평행 구절이 350개를 넘으면 유사도가 가장 높은 350개(와 선택된 것)를 그리고, 그림 위에 몇 개를 그렸는지 표시합니다.",
      items: [
        { label: "트랙의 눈금", text: "각 트랙에는 그 증거 텍스트의 자리가 눈금으로 붙습니다. 참조 번호에 장이 있으면(1:1, 1:2 … 2:1) 장(1, 2, 3 …), 장이 없으면 절이나 단락의 번호, 행으로 인용하는 증거 텍스트는 행 번호입니다. 줄바꿈이 없는 증거 텍스트는 길이에 대한 비율(0 %, 25 % … 100 %)로 남습니다. 자리가 있으면 범례에 눈금이 무엇을 세는지(“눈금: 장”)를 표시합니다.", colorClass: "blue" },
        { label: "리본 읽기", text: "나란히 달리는 리본은 β에서도 α의 순서가 지켜짐(처음부터 끝까지 따라가는 텍스트)을, 교차하는 리본은 β의 다른 자리에 놓인 구절을 나타냅니다. 리본이 없는 트랙 구간에는 다른 증거 텍스트에 평행 구절이 없습니다.", colorClass: "green" },
        { label: "유사도 / 전치", text: "“유사도”는 리본을 평행 구절의 유사도로 칠합니다(청록이 짙을수록 가깝습니다). “전치”는 β에서의 자리가 α에서의 자리에서 얼마나 떨어져 있는지(각 증거 텍스트 길이에 대한 비율로 잼)로 칠합니다: 평행(12 % 미만), 이동(12–30 %), 전치(30 % 초과).", colorClass: "amber" },
        { label: "선택", text: "리본을 가리키면 앞으로 나오고, 툴팁에 두 문구와 그 자리, β에서 얼마나 앞이나 뒤에 있는지가 나옵니다. 클릭하면 그 평행 구절이 모든 보기에서 선택되며, 선택된 것은 두 트랙에서 빨간색으로 표시됩니다.", colorClass: "gray" },
      ],
      tip: "흐름은 순서와 재배열을 한눈에 보여 줍니다. 각 평행 구절의 정확한 자리는 히트맵에서, 옮겨진 구절의 목록은 “발견 사항”의 “전치”에서 확인할 수 있습니다.",
    },
    matchGallery: {
      title: "일치 갤러리",
      body: "유사도 점수로 정렬된 식별된 모든 병렬 구절의 상세 목록입니다. 갤러리의 카드를 클릭하면 평행 뷰어 및 매크로 수준 정렬 흐름에서 해당 텍스트가 강조 표시됩니다. 이를 통해 정밀한 읽기와 알고리즘 결과의 수동 검증이 가능합니다."
    },
    similarityDistribution: {
      title: "유사도 분포",
      body: "감지된 일치 항목 중 다양한 유사도 점수의 빈도를 보여주는 히스토그램입니다. 이는 텍스트 재사용의 성질을 식별하는 데 도움이 됩니다. 100%의 피크는 축자 복사를 시사하고 70%을 중심으로 한 종 곡선은 의역 또는 다른 번역 전통을 시사합니다."
    },
    clusterView: {
      title: "클러스터 보기(네트워크 그래프)",
      body: "유사도가 높은 일치(상위 30·60·120개)를 네트워크로 그립니다. 각 노드는 하나의 문구로, α는 파랑, β는 주황입니다. 각 선은 두 문구 사이의 일치이며 유사도에 따라 색과 굵기가 달라집니다. 같은 문구가 여러 일치에 나타나면 하나의 노드에서 여러 선이 나오므로, 정형구나 여러 번 쓰인 구절이 클러스터를 이룹니다. 따로 떨어진 두 점의 쌍은 한 번만 대응하는 구절입니다.",
      items: [
        { label: "읽는 법", text: "노드에 포인터를 올리면 그 노드와 이웃 노드의 이름이 표시되고 나머지는 흐려집니다. 툴팁에는 연결 수가 나옵니다. 노드를 클릭하면 가장 강한 일치가, 선을 클릭하면 그 일치가 모든 보기에서 선택됩니다. 선의 툴팁에는 양쪽 문구와, 카드와 같은 방식으로 적은 위치(1:3, l. 12 등)가 나옵니다.", colorClass: "blue" },
        { label: "레이블", text: "레이블은 확대·축소해도 크기가 같고 자기 노드 옆에 놓입니다. 다른 노드나 레이블을 가리지 않는 범위에서, 선택한 일치와 포인터를 올린 주변을 먼저, 그다음 여러 일치에 공통된 문구 순으로 표시합니다. 확대하면(스크롤 또는 +와 −) 더 많이 표시됩니다. ‘맞춤’은 그래프 전체를 다시 보여 주고, ‘레이블’은 표시를 켜고 끕니다.", colorClass: "gray" },
        { label: "배치", text: "결과 위의 필터나 표시 개수를 바꿔도 남는 노드는 제자리에 있고, 새 노드는 짝이 되는 노드 옆이나 그래프 둘레에 추가됩니다. 그래서 앞뒤 그림을 비교할 수 있습니다. 노드는 끌어서 옮길 수 있고, ▶를 누르면 물리 시뮬레이션이 그래프 전체를 다시 배치합니다.", colorClass: "gray" },
        { label: "키보드", text: "Tab 키로 그래프에 들어갑니다. 마지막으로 방문한 문구, 없으면 선택한 일치의 α 문구, 없으면 가장 강한 문구로 들어가며, 그래프 전체가 하나의 정지 위치이므로 Tab을 한 번 더 누르면 다음 컨트롤로 넘어갑니다. 화살표 키로 그 방향의 가장 가까운 문구로 이동하고, 틀 밖으로 나가면 보기가 따라갑니다. Home 키로 가장 강한 문구로 이동합니다. 이동한 문구는 파란 고리로 표시되고 이웃 문구와 함께 이름이 나타나며 툴팁에 설명이 나옵니다. 스크린 리더는 증거 텍스트, 문구, 연결 수, 최고 유사도를 읽습니다. Enter 키 또는 스페이스를 누르면 클릭과 같이 그 가장 강한 일치가 모든 보기에서 선택되고, Esc로 선택을 해제합니다. 문구에 포커스가 있는 동안 화살표 키는 일치 넘기기가 아니라 그래프 안의 이동에 쓰입니다.", colorClass: "gray" },
      ],
      tip: "이 그래프의 거리와 방향은 배치의 물리 시뮬레이션에서 나온 것으로, 텍스트에 관해서는 아무 의미가 없습니다. 일치가 각 증거 텍스트의 어디에 있는지는 히트맵과 증거 텍스트 분산에서 볼 수 있습니다.",
    },
    witnessDispersion: {
      title: "증거 텍스트 분산",
      body: "증거 텍스트마다 처음(0 %)부터 끝(100 %)까지를 나타내는 막대가 두 개 있으며, 위가 α, 아래가 β입니다. 평행 구절은 각 막대의 해당 위치에 그 증거 텍스트에서 걸치는 길이만큼의 띠로 그려지고, 유사도에 따라 색이 붙습니다(청록색이 진할수록 가깝고, 선택한 평행 구절은 빨강). 각 막대 옆에는 평행 구절이 덮는 비율(\"… % 포함\")이 나옵니다.",
      items: [
        { label: "읽는 법", text: "띠에 포인터를 올리면 두 위치가 곡선으로 이어지고 나머지 띠는 흐려집니다. 클릭하면 그 평행 구절이 모든 보기에서 선택됩니다. 두 막대에 고루 퍼진 띠는 텍스트가 처음부터 끝까지 따라가졌음을, β의 한 부분에 모인 띠는 인용이나 빌려 온 단락을 시사합니다.", colorClass: "blue" },
        { label: "평행 구절이 많을 때", text: "1,500개를 넘으면 픽셀 열마다 그 위치에서 가장 강한 평행 구절을 보여 줍니다.", colorClass: "gray" },
      ],
      tip: "이 그림은 평행 구절이 어디에 있고 각 증거 텍스트의 얼마를 덮는지를 보여 줍니다. 순서는 히트맵과 \"발견 사항\"(순서 보존, 전치)에서 읽는 편이 낫습니다.",
    },
    heatmapView: {
      title: "위치 대응(히트맵)",
      body: "평행 구절 하나하나가 칸 하나로, α에서의 위치(가로, 왼쪽 끝이 처음)와 β에서의 위치(세로, 위쪽 끝이 처음)에 놓입니다. 칸의 너비와 높이는 각 증거 텍스트에서 평행 구절이 걸치는 길이를 나타내며, 짧은 것도 보이도록 최소 크기가 있습니다. 색은 유사도를 나타내어, 청록색이 진할수록 일치가 가깝고, 선택한 평행 구절은 빨강입니다. 클릭하면 그 평행 구절이 모든 보기에서 선택됩니다.",
      items: [
        { label: "1:1 대각선", text: "왼쪽 위에서 오른쪽 아래로 가는 선은 β가 α를 처음부터 끝까지 고르게 따라갔을 때 평행 구절이 놓일 자리입니다(\"1:1 대각선\" 버튼으로 보이거나 숨깁니다). 이 선이나 이와 나란한 선을 따라가는 칸은 α의 순서를 지키고, 선에서 먼 칸은 β의 다른 자리에 있습니다(전치, 또는 다른 곳에서 모아 온 인용).", colorClass: "green" },
        { label: "가장자리 막대", text: "그림 위(α, 파랑)와 오른쪽(β, 호박색)의 막대는 증거 텍스트의 각 구간에서 시작하는 평행 구절의 수를 나타냅니다.", colorClass: "blue" },
        { label: "확대", text: "스크롤로 확대하고 끌어서 이동합니다. 배율이 적힌 버튼으로 전체로 돌아갑니다.", colorClass: "gray" },
      ],
      tip: "칸들이 이루는 선의 계단은 추가와 누락을 나타냅니다. 선이 곧장 아래로 내려가는 곳에서는 β가 α 없이 이어지고, 곧장 옆으로 가는 곳에서는 α가 β 없이 이어집니다.",
    },
    heatmapAxisAlpha: {
      title: "가로축: α에서의 위치",
      body: "증거 텍스트 α를 처음(왼쪽)부터 끝(오른쪽)까지 늘어놓은 축입니다. 그림 아래에 α의 이름과 눈금이 무엇을 세는지가 축 이름으로 붙습니다. α의 참조 번호에 장이 있으면(1:1, 1:2 … 2:1) 장(1, 2, 3 …; 많을 때는 2장, 5장, 10장마다)이 눈금이며, 확대해서 보이는 장이 셋보다 적어지면 절이나 단락(3:16)으로 바뀝니다. 행으로 인용하는 증거 텍스트는 행 번호로, 줄바꿈이 없는 증거 텍스트는 \"전체 토큰 수\"와 같은 방식으로 센 단어의 자리(처음이 0)로 눈금을 매깁니다. 눈금은 그 자리의 첫 단어에 있고, 칸은 그 평행 구절이 α에서 시작하는 자리에서 시작합니다.",
      tip: "두 축은 증거 텍스트의 길이와 관계없이 그림 크기에 맞게 늘어납니다. 대각선은 언제나 모서리에서 모서리로 이어지며, 같은 단어 수라도 두 축에서 같은 길이를 차지하지 않을 수 있습니다.",
    },
    heatmapAxisBeta: {
      title: "세로축: β에서의 위치",
      body: "증거 텍스트 β를 처음(위)부터 끝(아래)까지 늘어놓은 축으로, 가로축과 같이 장, 확대하면 절이나 단락, 행 번호, 줄바꿈이 없으면 단어의 자리(처음이 0)로 눈금을 매깁니다. 그림 왼쪽에 β의 이름과 눈금이 무엇을 세는지가 β가 나아가는 방향대로 위에서 아래로 적힙니다. 칸은 그 평행 구절이 β에서 시작하는 자리에서 시작합니다.",
      tip: "대각선 아래의 칸은 α에서의 자리로 보아 예상되는 것보다 β에서 뒤에 있고, 위의 칸은 앞에 있습니다.",
    },
  },
  de: {
    algorithm: {
      title: "Analysealgorithmen",
      body: "Wählen Sie den Algorithmus, der Ihren Forschungszielen am besten entspricht. Jeder Algorithmus hat unterschiedliche Stärken und Grenzen, je nach Art der Textwiederver wendung, die Sie untersuchen."
    },
    threshold: {
      title: "Ähnlichkeitsschwelle",
      body: "Bestimmt den Mindest-Ähnlichkeitswert (Prozentsatz), der für einen hervorgehobenen und gemeldeten Match erforderlich ist.",
      items: [
        { label: "Hohe Schwelle (80% - 100%)", text: "Reduziert falsch positive Ergebnisse. Am besten für die Suche nach exakten Zitaten, wörtliche Kopien oder hochgradig erhaltene Passagen. Könnten subtile Textwiederver wendungen oder stark bearbeitete Abschnitte übersehen.", colorClass: "green" },
        { label: "Mittlere Schwelle (50% - 79%)", text: "Ein ausgewogener Ansatz. Gut zum Auffinden von Umschreibungen, Übersetzungen oder Texten mit gemäßigten Schreibvariationen.", colorClass: "amber" },
        { label: "Niedrige Schwelle (20% - 49%)", text: "Erfasst hochgradig fragmentiert, stark beschädigte oder lose verwandte Texte. Wird Rauschen und falsch positive Ergebnisse erheblich erhöhen.", colorClass: "red" }
      ],
      tip: "Für die meisten wissenschaftlichen Zwecke bietet eine mittlere Schwelle (50-79%) das beste Gleichgewicht zwischen Empfindlichkeit und Spezifität."
    },
    nsize: {
      title: "N-Größe/Fenstergröße",
      body: "Definiert die Länge der Sequenz (Anzahl der Wörter oder Zeichen), die als Basiseinheit für den Vergleich verwendet wird.",
      items: [
        { label: "Größere N-Größe (z.B. 5-10+)", text: "Erfasst mehr Kontext und reduziert zufällige Übereinstimmungen (Rauschen) drastisch. Am besten bei der Suche nach langen, zusammenhängenden Textwiederverwendungsblöcken. Wenn zu hoch eingestellt, schlägt es bei Texten mit häufigen kleinen Einfügungen oder Löschungen fehl.", colorClass: "green" },
        { label: "Kleinere N-Größe (z.B. 1-4)", text: "Hochgradig flexibel. Erfasst fragmentierte, stark umgeordnete oder lose umschriebene Texte. Es wird jedoch viele falsch positive Ergebnisse erzeugen (z.B. Übereinstimmung häufiger Stoppwörter oder kurzer, zufälliger Zeichenfolgen).", colorClass: "red" }
      ],
      tip: "Für Wort-Ebenen-Algorithmen sind 3-5 normalerweise optimal. Für Zeichen-Ebenen-Algorithmen wird 5-10 empfohlen, um eine Übereinstimmung mit zufälligen Silben zu vermeiden."
    },
    witnessAlpha: {
      title: "Textzeuge α",
      body: "Der erste der beiden verglichenen Texte, mit α bezeichnet und blau dargestellt: links im parallelen Textleser (auf schmalen Bildschirmen oben), entlang der waagrechten Achse der Wärmekarte und als Leittext der Synopse, deren Apparat die Lesarten von β gegen die Wörter von α verzeichnet. Sein Name wird im Feld über dem Textfeld eingetragen und in den Abbildungen, Berichten und Exporten verwendet; solange Sie keinen vergeben, heißt der Zeuge in der Sprache der Oberfläche (im Bericht in dessen Sprache) „Textzeuge α“. α und β sagen, in welchem Feld ein Text steht, nicht welcher von welchem abhängt: Ob β α zitiert oder α β, müssen die Parallelen zeigen.",
      items: [
        { label: "Einen Text eingeben", text: "Tippen oder einfügen, oder eine Datei mit „+ Datei“ öffnen oder auf das Feld ziehen: Klartext (TXT, Markdown, CSV), TEI/XML, HTML, Word (DOCX) oder OpenDocument (ODT). Die Kodierung von Klartext wird erkannt (UTF-8, UTF-16, Shift_JIS, Windows-1252), und ein Hinweis unter dem Feld sagt, was gelesen und was ausgelassen wurde. PDF wird nicht gelesen: Speichern Sie den Text zuerst als TXT, DOCX oder TEI. Zwei zugleich abgelegte Dateien gehen an α und β; ein ICoMa-Paket (ZIP) stellt beide Texte mit ihren Namen und Einstellungen wieder her.", colorClass: "blue" },
        { label: "TEI", text: "Gelesen wird zunächst die normalisierte Lesung (expan, corr, reg, lem); „Diplomatische Lesung verwenden“ unter dem Feld liest stattdessen abbr, sic und orig. Anmerkungen und Tilgungen werden ausgelassen, ein am Zeilenende getrenntes Wort (lb break=\"no\") wird zusammengefügt.", colorClass: "green" },
        { label: "Vers- und Zeilenangaben", text: "Beginnen mindestens 60 % der nichtleeren Zeilen eines Textzeugen mit einer Stellenangabe (1:3, § 5, [12]), gelten die Angaben als Marken: Sie dienen im Leser, im Stellenregister und in den Exporten zum Zitieren und werden weder kollationiert noch als Token gezählt. Die Option steht unter der Normalisierung in den Kollationsparametern.", colorClass: "amber" },
        { label: "Entwurf", text: "Die Texte und ihre Namen werden während der Arbeit in diesem Browser gehalten und kehren zurück, wenn die Seite wieder geöffnet wird (bis zu zwei Millionen Zeichen für beide Texte zusammen).", colorClass: "gray" },
      ],
      tip: "Setzen Sie als α den Text, an dem Sie den anderen lesen wollen: Der Apparat bezieht sich auf die Wörter von α. „Tauschen“ vertauscht die beiden Texte samt Namen.",
    },
    witnessBeta: {
      title: "Textzeuge β",
      body: "Der zweite der beiden Texte, mit β bezeichnet und bernsteinfarben dargestellt: rechts im parallelen Textleser (auf schmalen Bildschirmen unten), entlang der senkrechten Achse der Wärmekarte, und der Text, dessen Lesarten der Apparat gegen α verzeichnet (om., add., orth.). Sein Name wird im Feld über dem Textfeld eingetragen (solange keiner vergeben ist: „Textzeuge β“). Für SIA ist β auch der Text, dessen Wörter zufällig vertauscht werden, um zu messen, was der Zufall hervorbringt (siehe Signifikanzniveau).",
      items: [
        { label: "Einen Text eingeben", text: "Wie bei α: tippen, einfügen, „+ Datei“ oder eine Datei auf das Feld ziehen. Werden zwei Dateien auf eines der Felder gezogen, geht die erste an α und die zweite an β.", colorClass: "blue" },
        { label: "Beispiele", text: "„Beispiel“ füllt beide Felder zugleich, mit kurzen Beispielen oder vollständigen Texten (der koptische Psalter sahidisch und bohairisch; Markus und Matthäus bohairisch und griechisch; Johannes bei Tyndale und in der King-James-Bibel); Quellen und Lizenzen stehen über den Feldern.", colorClass: "green" },
      ],
      tip: "Die Reihenfolge sagt nichts über Abhängigkeit: Ein Zitat kann in jedem der beiden Zeugen stehen. Um die Wörter von α an β zu lesen, vertauschen Sie die Texte mit „Tauschen“.",
    },
    meanSimilarity: {
      title: "Durchschnittliche Ähnlichkeit",
      body: "Der durchschnittliche Ähnlichkeitswert über alle erkannten Übereinstimmungen.",
      items: [
        { label: "Hohe Werte (>90%)", text: "Deuten auf wörtliche Zitate oder direkte Kopien hin.", colorClass: "green" },
        { label: "Mittlere Werte (60-90%)", text: "Deuten auf Umschreibung, Übersetzung oder Textenentwicklung hin.", colorClass: "amber" },
        { label: "Niedrige Werte (<60%)", text: "Deuten auf lockere thematische Verbindungen oder hochgradig fragmentierte Wiederverwendung hin.", colorClass: "red" }
      ]
    },
    reuseCoverage: {
      title: "Wiederverwendungsabdeckung",
      body: "Der Prozentsatz der Gesamttextlänge, der durch erkannte Wiederverwendungen belegt ist. Eine hohe Abdeckung bedeutet, dass ein Zeuge stark vom anderen abgeleitet ist oder mit dem anderen identisch ist. Eine geringe Abdeckung bedeutet, dass die Texte nur kurze Zitate oder spezifische Terminologie gemeinsam haben."
    },
    alignments: {
      title: "Ausrichtungen",
      body: "Die Zahl der Parallelen, die diese Kollation meldet. Sie wird einmal gezählt, wenn die Kollation läuft; der Filter über den Ansichten (Ähnlichkeit, Wendung, Urteil) ändert sie nicht.",
      items: [
        { label: "SIA", text: "Jedes Alignment ist ein Abschnitt von α und ein Abschnitt von β, deren E-Wert innerhalb des Signifikanzniveaus liegt. Eine lange Parallele wird in Stücken gemeldet, wo ein Zeuge vier oder mehr Wörter hat, die dem anderen fehlen, oder wo zehn Schritte nacheinander keine Entsprechung haben; jedes Stück zählt. Zwei Alignments teilen nie in beiden Zeugen zugleich Wörter, doch eine Stelle von α, die an zwei Orten von β wiederkehrt, zählt zweimal.", colorClass: "blue" },
        { label: "Die anderen Methoden", text: "Die meisten vergleichen Fenster von N Wörtern (N-Größe): Jedes Fensterpaar, dessen Ähnlichkeit den Schwellenwert erreicht, zählt. Fenster überlappen sich, sodass ein Zitat von 20 Wörtern bei N = 4 bis zu 17-mal zählen kann; die Befunde fassen solche Fenster zu Passagen zusammen.", colorClass: "gray" },
      ],
      tip: "Eine große Zahl bedeutet für sich noch nicht viel Wiederverwendung: Lesen Sie sie zusammen mit der Wiederverwertungsabdeckung und mit den Passagen und dem Sondergut in den Befunden.",
    },
    uniqueNgrams: {
      title: "Eindeutige N-Gramme",
      body: "Die Anzahl der unterschiedlichen Übereinstimmungssequenzen (eindeutige Textblöcke). Im Gegensatz zu \"Ausrichtungen\" werden bei dieser Metrik die Übereinstimmungen dedupliziert. Wenn eine bestimmte Phrase 10 Mal wiederverwendet wird, zählt dies als 10 Ausrichtungen, aber nur 1 eindeutiges N-Gramm. Ein großer Unterschied zwischen Ausrichtungen und eindeutigen N-Grammen deutet auf hochgradig wiederholte formelhafte Sprache hin."
    },
    totalTokenCount: {
      title: "Gesamtanzahl Tokens",
      body: "Die Zahl der Wörter jedes Zeugen, wie die Kollation sie zählt: α blau, β bernsteinfarben (der Name erscheint, wenn der Zeiger darauf ruht). Ein Wort ist eine Folge von Buchstaben, kombinierenden Zeichen und Ziffern; Satzzeichen und Leerzeichen zählen nicht, und in einem überwiegend in chinesischen Schriftzeichen oder japanischen Kana geschriebenen Text ist jedes Zeichen ein Wort. Dort gilt das Absatzzeichen ○ am Anfang oder Ende einer Zeile als Satzzeichen; ein ○ innerhalb der Zeile oder unmittelbar neben einem Zahlzeichen (die Null in 二○○八, 一九○○) ist ein Zeichen wie jedes andere. Stellenangaben am Zeilenanfang (1:3, § 5) zählen nicht, wenn sie als Marken gelten. Die Positionen in den Abbildungen und die Wortnummern in den Exporten zählen dieselben Wörter.",
      items: [
        { label: "Wiederverwertungsabdeckung", text: "Wird über beide Zeugen zusammen berechnet: die Wörter von α und β innerhalb einer gemeldeten Parallele, geteilt durch alle Wörter beider (bei der semantischen Methode nur die von α). Ist ein Zeuge viel länger als der andere, betrachten Sie jeden für sich: Die Zeugentexte-Streuung gibt den Anteil an, den Parallelen in jedem abdecken, und Befunde → Sondergut verzeichnet die Abschnitte, die keine Parallele berührt.", colorClass: "blue" },
      ],
      tip: "Die Normalisierung (Groß- und Kleinschreibung, diakritische Zeichen, Schreibvarianten) entscheidet, welche Wörter als gleich gelten; an ihrer Zahl ändert sie nichts.",
    },
    macroAlignment: {
      title: "Ausrichtungsfluss auf Makroebene",
      body: "Zwei Spuren, α oben und β unten, jede von ihrem Anfang (links) bis zu ihrem Ende (rechts). Jede Parallele ist ein Band von ihrer Stelle in α zu ihrer Stelle in β, so breit, wie sie in jedem Zeugen läuft. Bei mehr als 350 Parallelen werden die 350 stärksten gezeichnet (und die ausgewählte); die Zahl über der Abbildung sagt, wie viele.",
      items: [
        { label: "Teilung der Spuren", text: "Jede Spur ist nach den Stellen ihres Zeugen geteilt: nach Kapiteln (1, 2, 3 …), wo seine Verweise Kapitel haben (1:1, 1:2 … 2:1), sonst nach Versen oder Abschnitten, sonst nach den Nummern seiner Zeilen; ein Zeuge ohne Zeilenumbrüche behält die Anteile seiner Länge (0 %, 25 % … 100 %). Wo Platz ist, nennt die Legende, was die Teilung zählt („Teilung: Kapitel“).", colorClass: "blue" },
        { label: "Die Bänder lesen", text: "Bänder, die nebeneinander laufen, behalten in β die Reihenfolge von α (ein Text, der vom Anfang bis zum Ende verfolgt wird); Bänder, die sich kreuzen, kennzeichnen Stellen, die in β anderswo stehen. Ein Abschnitt einer Spur ohne Bänder hat im anderen Zeugen keine Parallele.", colorClass: "green" },
        { label: "Ähnlichkeit / Umstellung", text: "„Ähnlichkeit“ färbt ein Band nach der Ähnlichkeit seiner Parallele (je dunkler das Blaugrün, desto näher). „Umstellung“ färbt es danach, wie weit seine Stelle in β von seiner Stelle in α abweicht, beide als Anteil der Länge des Zeugen gemessen: Parallel (unter 12 %), Verschoben (12–30 %), Umgestellt (über 30 %).", colorClass: "amber" },
        { label: "Auswählen", text: "Ein Band unter dem Zeiger tritt hervor; sein Tooltip gibt beide Wortlaute und ihre Stellen und sagt, um wie viel früher oder später es in β steht. Ein Klick wählt die Parallele in allen Ansichten aus; die ausgewählte ist auf beiden Spuren rot.", colorClass: "gray" },
      ],
      tip: "Der Fluss zeigt Reihenfolge und Umstellung auf einen Blick; die Wärmekarte setzt jede Parallele genau, und Befunde → Umstellungen führt die Stellen auf, die gewandert sind.",
    },
    matchGallery: {
      title: "Match-Galerie",
      body: "Eine detaillierte Liste aller identifizierten parallelen Passagen, sortiert nach ihrem Ähnlichkeitswert. Wenn Sie auf eine Karte in der Galerie klicken, wird der entsprechende Text im Parallel Viewer und im Makro-Level-Ausrichtungsfluss hervorgehoben. Dies ermöglicht ein genaues Lesen und eine manuelle Überprüfung der algorithmischen Ergebnisse."
    },
    similarityDistribution: {
      title: "Ähnlichkeitsverteilung",
      body: "Ein Histogramm, das die Häufigkeit verschiedener Ähnlichkeitswerte unter den erkannten Übereinstimmungen zeigt. Dies hilft, die Art der Textwiederver wendung zu identifizieren. Ein Spitzenwert bei 100% deutet auf wörtliche Kopien hin, während eine um 70% zentrierte Glockenkurve auf Umschreibung oder eine andere Übersetzungstradition hindeutet."
    },
    clusterView: {
      title: "Cluster-Ansicht (Netzwerkdiagramm)",
      body: "Die stärksten Treffer (30, 60 oder 120, nach Ähnlichkeit) als Netzwerk: Jeder Knoten ist ein Wortlaut – blau in α, orange in β –, jede Linie ein Treffer zwischen zwei Wortlauten, nach seiner Ähnlichkeit gefärbt und gewichtet. Ein Wortlaut, der in mehreren Treffern wiederkehrt, ist ein einziger Knoten mit mehreren Linien; so sammeln sich Formeln und mehrfach verwendete Stellen zu Clustern. Allein stehende Paare sind Stellen, die einander einmal entsprechen.",
      items: [
        { label: "Lesen", text: "Zeigen Sie auf einen Knoten: Er und seine Nachbarn werden benannt, die übrigen treten zurück; der Tooltip nennt die Zahl seiner Verbindungen. Ein Klick auf einen Knoten wählt seinen stärksten Treffer in allen Ansichten, ein Klick auf eine Linie diesen Treffer. Der Tooltip einer Linie gibt beide Wortlaute und ihre Stellen, zitiert wie auf den Karten (1:3, l. 12 …).", colorClass: "blue" },
        { label: "Beschriftungen", text: "Beschriftungen behalten bei jedem Zoom ihre Größe und stehen neben ihrem eigenen Knoten. Es werden so viele gezeigt, wie Platz finden, ohne einen anderen Knoten oder eine andere Beschriftung zu verdecken: zuerst der gewählte Treffer und die Nachbarschaft unter dem Zeiger, dann Wortlaute, die mehreren Treffern gemeinsam sind. Vergrößern (Scrollen oder + und −) schafft Platz für mehr; „Einpassen“ zeigt wieder das ganze Diagramm; „Beschriftungen“ blendet sie aus und ein.", colorClass: "gray" },
        { label: "Anordnung", text: "Ändern sich die Filter über den Ergebnissen oder die Zahl der gezeigten Treffer, behalten die verbleibenden Knoten ihren Platz, und neue kommen neben ihre Partner oder an den Rand des Diagramms; so lässt sich ein Bild mit dem nächsten vergleichen. Ziehen Sie einen Knoten, um ihn zu verschieben; ▶ lässt die Physik das ganze Diagramm neu ordnen.", colorClass: "gray" },
        { label: "Tastatur", text: "Tab führt in das Diagramm – zum zuletzt besuchten Wortlaut, sonst zum α-Wortlaut des gewählten Treffers, sonst zum stärksten – und weiter zum nächsten Bedienelement; das Diagramm ist ein einziger Halt. Die Pfeiltasten gehen zum nächsten Wortlaut in dieser Richtung, und die Ansicht folgt, wenn er den Rahmen verlässt; Pos1 geht zum stärksten. Der erreichte Wortlaut wird blau umrandet, mit seinen Nachbarn benannt und in einem Tooltip beschrieben; ein Bildschirmleser liest seinen Zeugen, seinen Wortlaut, die Zahl seiner Verbindungen und seine höchste Ähnlichkeit vor. Eingabe oder Leertaste wählt wie ein Klick seinen stärksten Treffer in allen Ansichten; Esc hebt die Auswahl auf. Solange ein Wortlaut den Fokus hat, bewegen die Pfeiltasten im Diagramm, statt durch die Treffer zu blättern.", colorClass: "gray" },
      ],
      tip: "Abstand und Richtung bedeuten in diesem Diagramm nichts über die Texte; sie stammen aus der Physik der Anordnung. Wo die Treffer in jedem Zeugen liegen, zeigen die Wärmekarte und die Zeugentexte-Streuung.",
    },
    witnessDispersion: {
      title: "Zeugentexte-Streuung",
      body: "Zwei Balken, je einer für einen Zeugen von seinem Anfang (0 %) bis zu seinem Ende (100 %): α oben, β unten. Jede Parallele ist ein Streifen an ihrer Stelle in jedem Balken, so lang, wie sie in diesem Zeugen reicht, und nach ihrer Ähnlichkeit gefärbt (je dunkler das Blaugrün, desto enger; die ausgewählte Parallele rot). Neben jedem Balken steht der Anteil des Zeugen, den Parallelen abdecken („… % abgedeckt“).",
      items: [
        { label: "Lesen", text: "Ruht der Zeiger auf einem Streifen, verbindet eine Kurve seine beiden Stellen, und die anderen Streifen treten zurück; ein Klick wählt die Parallele in allen Ansichten. Über beide Balken verteilte Streifen deuten auf einen Text, der von Anfang bis Ende verfolgt wird; in einem Teil von β gehäufte Streifen auf ein Zitat oder einen übernommenen Abschnitt.", colorClass: "blue" },
        { label: "Viele Parallelen", text: "Bei mehr als 1.500 Parallelen zeigt jede Pixelspalte die stärkste Parallele an dieser Stelle.", colorClass: "gray" },
      ],
      tip: "Die Abbildung zeigt, wo die Parallelen liegen und wie viel von jedem Zeugen sie abdecken; ihre Reihenfolge liest man besser an der Wärmekarte und in den Befunden ab (Reihenfolge erhalten, Umstellungen).",
    },
    heatmapView: {
      title: "Positionsentsprechung (Wärmekarte)",
      body: "Jede Parallele ist eine Zelle an ihrer Stelle in α (waagrecht, der Anfang links) und in β (senkrecht, der Anfang oben); Breite und Höhe zeigen, wie weit sie in jedem Zeugen reicht, mit einer Mindestgröße, damit kurze Parallelen sichtbar bleiben. Die Farbe ist die Ähnlichkeit: Je dunkler das Blaugrün, desto enger die Übereinstimmung; die ausgewählte Parallele ist rot. Ein Klick wählt eine Parallele in allen Ansichten.",
      items: [
        { label: "1:1-Diagonale", text: "Die Linie von links oben nach rechts unten ist der Ort, an dem die Parallelen lägen, wenn β α von Anfang bis Ende gleichmäßig folgte (die Schaltfläche „1:1-Diagonale“ blendet sie ein und aus). Zellen entlang dieser Linie oder einer Linie parallel zu ihr wahren die Reihenfolge von α; Zellen fern von ihr stehen in β an anderer Stelle (Umstellungen oder von anderswo gesammelte Zitate).", colorClass: "green" },
        { label: "Ränder", text: "Die Balken über der Abbildung (α, blau) und rechts von ihr (β, bernsteinfarben) zählen, wie viele Parallelen in jedem Abschnitt des Zeugen beginnen.", colorClass: "blue" },
        { label: "Zoom", text: "Scrollen zum Zoomen, Ziehen zum Verschieben; die Schaltfläche mit dem Zoomfaktor kehrt zum Ganzen zurück.", colorClass: "gray" },
      ],
      tip: "Stufen in einer Linie von Zellen zeigen Zusätze und Auslassungen: Wo die Linie senkrecht nach unten geht, läuft β ohne α weiter; wo sie waagrecht geht, läuft α ohne β weiter.",
    },
    heatmapAxisAlpha: {
      title: "Waagrechte Achse: Stelle in α",
      body: "Der Zeuge α von seinem Anfang (links) bis zu seinem Ende (rechts); unter der Abbildung trägt die Achse den Namen von α und sagt, was ihre Teilung zählt. Wo die Verweise von α Kapitel haben (1:1, 1:2 … 2:1), ist sie nach Kapiteln geteilt (1, 2, 3 …; bei vielen jedes zweite, fünfte oder zehnte); ist so weit vergrößert, dass weniger als drei Kapitel zu sehen sind, nach Versen oder Abschnitten (3:16). Ein Zeuge, der nach Zeilen zitiert wird, ist nach den Nummern seiner Zeilen geteilt, ein Zeuge ohne Zeilenumbrüche nach seinen Wörtern, gezählt wie in der Gesamtanzahl Tokens, von 0 an seinem Anfang. Ein Teilstrich steht am ersten Wort seiner Stelle, und eine Zelle beginnt dort, wo ihre Parallele in α beginnt.",
      tip: "Beide Achsen werden auf die Abbildung gestreckt, wie lang die Zeugen auch sind: Die Diagonale läuft stets von Ecke zu Ecke, und gleich viele Wörter nehmen auf beiden Achsen nicht unbedingt gleich viel Raum ein.",
    },
    heatmapAxisBeta: {
      title: "Senkrechte Achse: Stelle in β",
      body: "Der Zeuge β von seinem Anfang (oben) bis zu seinem Ende (unten), geteilt wie die waagrechte Achse: nach Kapiteln, vergrößert nach Versen oder Abschnitten, nach Zeilen, oder ohne Zeilenumbrüche nach Wörtern von 0 an. Links neben der Abbildung stehen der Name von β und was die Teilung zählt, von oben nach unten zu lesen, wie β läuft. Eine Zelle beginnt dort, wo ihre Parallele in β beginnt.",
      tip: "Eine Zelle unterhalb der Diagonale steht in β später, als ihre Stelle in α erwarten ließe; eine Zelle oberhalb früher.",
    },
  },
  la: {
    algorithm: {
      title: "Algorithmata Analytica",
      body: "Eligite algorithma quod propositis vestris maxime congruit. Quodlibet algorithma diversos vires ac limites secundum genus reutilisationis textus quam investigatis habet."
    },
    threshold: {
      title: "Limen Similitudinis",
      body: "Minima puncta similitudinis (percentages) quae ad concordantiam insigniendam et renuntiandam necessaria sunt determinat.",
      items: [
        { label: "Limen Altum (80% - 100%)", text: "Falsas affirmationes minuit. Optimum est ad citatus exactos, copias verbales, aut passus altissime servatos invenientes. Delicatas reutilisationes textus vel fortasse partes late emendatas praetermittere potest.", colorClass: "green" },
        { label: "Limen Medium (50% - 79%)", text: "Ratio aequilibris. Bonus est paraphrases, translationes, aut textos cum variationibus scriptorialibus moderatis invenient es.", colorClass: "amber" },
        { label: "Limen Humile (20% - 49%)", text: "Textos altissime fragmentatos, pessime laesos, aut laxe connexos capit. Sonum et falsas affirmationes valde augebit.", colorClass: "red" }
      ],
      tip: "Ad maxima fere academica, limen medium (50-79%) optimum aequilibrium inter sensibilitatem et specificitatem praebet."
    },
    nsize: {
      title: "N-Magnitudo/Magnitudo Fenestrae",
      body: "Longitudinem sequentiae (numerum verborum aut characterum) quae ut basus comparationis unitas adhibetur definit."
    },
    witnessAlpha: {
      title: "Testis α",
      body: "Prior e duobus textibus comparatis, α notatus et colore caeruleo ostensus: in lectore textuum parallelorum a sinistra (in angusta fenestra supra), secundum axem transversum picturae caloris, et ut textus fundamentalis synopsis, cuius apparatus lectiones β contra verba α refert. Nomen eius in campo supra capsam scribitur et in figuris, relationibus, exportationibus adhibetur; donec nomen dederis, « Testis α » vocatur lingua instrumenti (in relatione lingua relationis). α et β indicant in qua capsa textus sit, non uter ex utro pendeat: utrum β α citet an α β, loci paralleli ostendant.",
      items: [
        { label: "Textum inserere", text: "Scribe vel insere, vel fasciculum aperi per « + Fasciculus » aut in capsam demissum: textum simplicem (TXT, Markdown, CSV), TEI/XML, HTML, Word (DOCX) vel OpenDocument (ODT). Codificatio textus simplicis agnoscitur (UTF-8, UTF-16, Shift_JIS, Windows-1252), et nota sub capsa dicit quid lectum, quid omissum sit. PDF non legitur: textum eius prius ut TXT, DOCX vel TEI serva. Duo fasciculi simul demissi in α et β eunt; fasciculus ICoMa (ZIP) ambos textus cum nominibus et optionibus restituit.", colorClass: "blue" },
        { label: "TEI", text: "Primum lectio normalizata (expan, corr, reg, lem) legitur; « Lectionem diplomaticam adhibe » sub capsa abbr, sic, orig legit. Notae et deleta omittuntur, verbum in fine versus divisum (lb break=\"no\") coniungitur.", colorClass: "green" },
        { label: "Numeri versuum et linearum", text: "Ubi saltem sexaginta centesimae versuum non vacuorum testis a loco (1:3, § 5, [12]) incipiunt, numeri ut notae locorum habentur: in lectore, in indice locorum et in exportationibus ad citandum adhibentur, neque conferuntur neque inter vocabula numerantur. Optio sub normalizatione in parametris collationis posita est.", colorClass: "amber" },
        { label: "Adumbratio", text: "Textus et nomina, dum laboras, in hoc navigatro servantur et pagina iterum aperta redeunt (usque ad vicies centena milia litterarum utriusque textus simul).", colorClass: "gray" },
      ],
      tip: "Pro α eum textum pone ad quem alterum legere vis: apparatus ad verba α refertur. « Permuta » ambos textus cum nominibus permutat.",
    },
    witnessBeta: {
      title: "Testis β",
      body: "Alter e duobus textibus, β notatus et colore electrino ostensus: in lectore textuum parallelorum a dextra (in angusta fenestra infra), secundum axem rectum picturae caloris, et textus cuius lectiones apparatus contra α refert (om., add., orth.). Nomen eius in campo supra capsam scribitur (donec dederis: « Testis β »). In SIA β etiam is textus est cuius verba temere permutantur, ut cognoscatur quid casus efficiat (vide Gradus significantiae).",
      items: [
        { label: "Textum inserere", text: "Ut in α: scribe, insere, « + Fasciculus », vel fasciculum in capsam demitte. Si duo fasciculi in alterutram capsam demittuntur, primus in α, secundus in β it.", colorClass: "blue" },
        { label: "Exempla", text: "« Exemplum » ambas capsas simul implet exemplis brevibus vel textibus integris (Psalterium Copticum Sahidice et Bohairice; Marcus et Matthaeus Bohairice et Graece; Iohannes ex versione Tyndalii et Regis Iacobi), quorum fontes et licentiae supra capsas ostenduntur.", colorClass: "green" },
      ],
      tip: "Ordo nihil de dependentia dicit: citatio in utrovis teste stare potest. Ut verba α ad β legas, textus « Permuta » commuta.",
    },
    meanSimilarity: {
      title: "Similitudine Intima",
      body: "Puncta similitudinis intima per omnes concordantias detectas."
    },
    reuseCoverage: {
      title: "Operimentum Reutilisationis",
      body: "Percentages totius longitudinis textus per reutilisationes detectas occupatae. Operimentum altum quod unus testis valde ex altero fluit aut identicum est. Operimentum humile quod textos tantummodo breves citatos aut terminologiam specificam communicant significat."
    },
    alignments: {
      title: "Congruentia",
      body: "Numerus locorum parallelorum quos haec collatio refert. Semel numeratur, cum collatio fit; filtrum supra conspectus positum (similitudo, locutio, iudicium) eum non mutat.",
      items: [
        { label: "SIA", text: "Unaquaeque alignatio est tractus α et tractus β quorum valor E intra gradum significantiae est. Locus parallelus longus in partibus refertur ubi alter testis quattuor vel plura verba habet quae alteri desunt, vel ubi decem gradus continui nihil respondent; quaeque pars numeratur. Duae alignationes numquam in utroque teste simul verba communia habent, sed locus α qui duobus locis β recurrit bis numeratur.", colorClass: "blue" },
        { label: "Ceterae methodi", text: "Pleraeque fenestras N verborum (magnitudo N) comparant: omne par fenestrarum cuius similitudo limen attingit numeratur. Fenestrae inter se tegunt, ita ut una citatio viginti verborum, ubi N = 4, usque ad septemdecies numerari possit; Inventa tales fenestras in locos coniungunt.", colorClass: "gray" },
      ],
      tip: "Numerus magnus per se non multum usum iteratum significat: lege eum cum « Usus Reiterat Copertio » et cum locis et Propriis in Inventis.",
    },
    uniqueNgrams: {
      title: "N-Grammata Unica",
      body: "Numerus sequentiarum concordantarum distinctarum (blockorum textus singularium). Diversum ab \"Conformationibus\", hoc metrum concordantias duplicatas removet. Si particularis sententia 10ies iteratur, 10 conformationes sed 1 tantummodo N-gramma singulare computatur."
    },
    totalTokenCount: {
      title: "Numerus Totalis Symbolorum",
      body: "Numerus verborum utriusque testis, ut collatio ea numerat: α colore caeruleo, β electrino (nomen apparet cursore superposito). Verbum est series litterarum, signorum coniunctorum et numerorum; interpunctio et spatia non numerantur, et in textu plerumque litteris Sinicis vel kana Iaponicis scripto quaeque littera verbum est. Ibi nota paragraphi ○ in initio vel fine versus ut interpunctio habetur; nota ○ intra versum vel numero proxima (nulla in 二○○八, 一九○○) littera est ut ceterae. Loci initio versuum positi (1:3, § 5) non numerantur, cum ut notae habentur. Positiones in figuris et numeri verborum in exportationibus eadem verba numerant.",
      items: [
        { label: "Usus Reiterat Copertio", text: "In utroque teste simul computatur: verba α et β intra locum parallelum relatum, divisa per omnia verba utriusque (in methodo semantica sola α). Si alter testis multo longior est, utrumque seorsum inspice: Dispersio Testimoniorum partem cuiusque a locis parallelis obtectam dat, et Inventa → Propria tractus enumerant quos nullus locus parallelus tangit.", colorClass: "blue" },
      ],
      tip: "Normalizatio (litterae maiusculae et minusculae, signa diacritica, scripturae variae) decernit quae verba eadem habeantur; numerum verborum non mutat.",
    },
    macroAlignment: {
      title: "Fluxus Congruentiae Macro-Gradus",
      body: "Duae orbitae, α supra et β infra, utraque ab initio suo (a sinistra) ad finem (a dextra). Quisque locus parallelus taenia est a loco suo in α ad locum suum in β, tam lata quam in utroque teste currit. Ubi plures quam 350 loci paralleli sunt, 350 fortissimi (et selectus) pinguntur; numerus supra figuram dicit quot.",
      items: [
        { label: "Notae orbitarum", text: "Quaeque orbita locis testis sui notatur: capitibus (1, 2, 3 …), ubi notae eius capita habent (1:1, 1:2 … 2:1), aliter versibus vel sectionibus, aliter numeris linearum; testis sine lineis partes longitudinis suae servat (0 %, 25 % … 100 %). Ubi spatium est, clavis dicit quid notae numerent («notae: capita»).", colorClass: "blue" },
        { label: "Taeniae legendae", text: "Taeniae iuxta currentes ordinem α in β servant (textus ab initio ad finem secutus); taeniae se transeuntes locos notant in β alibi positos. Pars orbitae sine taeniis in altero teste locum parallelum non habet.", colorClass: "green" },
        { label: "Similitudo / Transpositio", text: "«Similitudo» taeniam colorat secundum similitudinem loci paralleli (quo obscurior viridis-caeruleus, eo propior). «Transpositio» colorat secundum quantum locus eius in β a loco in α distet, utroque ut parte longitudinis testis mensurato: Parallela (infra 12 %), Mota (12–30 %), Transposita (supra 30 %).", colorClass: "amber" },
        { label: "Seligere", text: "Taenia sub indice prodit; titulus eius utraque verba et locos dat et dicit quanto prius vel serius in β stet. Pressus locum parallelum in omnibus aspectibus seligit; selectus in utraque orbita ruber est.", colorClass: "gray" },
      ],
      tip: "Fluxus ordinem et transpositionem uno conspectu ostendit; pictura caloris quemque locum parallelum accurate ponit, et Inventa → Transpositiones locos motos enumerat.",
    },
    matchGallery: {
      title: "Galeria Concordantiarum",
      body: "Catalogus accuratus omnium passuum parallelorum identificatorum, secundum puncta similitudinis ordinatus. Cliccando cartas in galeria, textus congruens in Spectatione Parallela et Fluxu Conformationis Macro-Ordinis illustratur. Hoc lectiones denses et verificationen manualem resultatum algorithmatum concedit."
    },
    similarityDistribution: {
      title: "Distributio Similitudinis",
      body: "Histogramma ostendens frequentiam punctorum similitudinis diversorum inter concordantias detectas. Hoc naturam reutilisationis textus identificare iuvat. Apex ad 100% copiam verbarem significat, cum curvula campana circa 70% centrata paraphrasim aut aliam traditionem translationis significat."
    },
    clusterView: {
      title: "Aspectus Aggregati (Diagramma Retis)",
      body: "Congruentiae fortissimae (30, 60 vel 120, secundum similitudinem) ut rete delineatae: quisque nodus una verborum forma est — caeruleus in α, aurantius in β —, quaeque linea congruentia inter duas formas, pro similitudine colorata et crassa. Forma quae in pluribus congruentiis redit unus nodus est cum pluribus lineis, ita ut formulae et loci saepius adhibiti in aggregata coeant; paria sola loci sunt qui semel inter se respondent.",
      items: [
        { label: "Quomodo legatur", text: "Cursore super nodum posito, ipse et vicini nominantur, ceteri pallescunt; titulus volans numerum nexuum eius dat. Nodus pulsatus congruentiam eius fortissimam in omnibus conspectibus eligit, linea pulsata illam congruentiam. Titulus volans lineae utramque formam et loca eius dat, ut in chartis citantur (1:3, l. 12 …).", colorClass: "blue" },
        { label: "Tituli", text: "Tituli in omni amplificatione magnitudinem suam servant et iuxta nodum suum stant. Tot ostenduntur quot locum inveniunt nec alium nodum nec alium titulum tegentes: primum congruentia electa et vicinia sub cursore, deinde formae pluribus congruentiis communes. Amplifica (volvendo, vel + et −) ut plures locum habeant; «Totum» totum diagramma rursus ostendit; «Tituli» eos celat et ostendit.", colorClass: "gray" },
        { label: "Dispositio", text: "Cum filtra supra eventus vel numerus ostensus mutantur, nodi qui manent locum suum servant, novi iuxta socios suos vel circa diagramma adduntur, ut imago cum sequenti comparari possit. Nodum trahe ut moveas; ▶ vi physica totum diagramma rursus disponit.", colorClass: "gray" },
        { label: "Claviatura", text: "Tab in diagramma ducit — ad formam novissime visitatam, aliter ad formam α congruentiae electae, aliter ad fortissimam — et inde ad instrumentum proximum; diagramma unus locus consistendi est. Sagittae ad formam proximam in ea directione movent, et conspectus sequitur cum forma marginem excedit; Home ad fortissimam ducit. Forma attacta anulo caeruleo cingitur, cum vicinis nominatur et titulo volante describitur; programma voce legens (screen reader) testem, formam, numerum nexuum et similitudinem maximam eius recitat. Enter vel spatium, ut pulsatio, congruentiam eius fortissimam in omnibus conspectibus eligit; Esc electionem tollit. Dum forma focum tenet, sagittae in diagrammate movent, non per congruentias.", colorClass: "gray" },
      ],
      tip: "Distantia et directio in hoc diagrammate nihil de textibus significant: ex vi physica dispositionis oriuntur. Ubi congruentiae in utroque teste iaceant, pictura caloris et dispersio testimoniorum ostendunt.",
    },
    witnessDispersion: {
      title: "Dispersio Testimoniorum",
      body: "Duae taeniae, una pro utroque teste ab initio (0 %) ad finem (100 %): α supra, β infra. Quisque locus parallelus est fascia suo loco in utraque taenia, tam longa quam in eo teste patet, et pro similitudine colorata (quo obscurior color caeruleo-viridis, eo propior; locus electus ruber). Iuxta utramque taeniam pars testis a locis parallelis obtecta stat (« … % obtectum »).",
      items: [
        { label: "Quomodo legatur", text: "Cursore super fasciam posito linea curva duo eius loca iungit et ceterae fasciae pallescunt; fascia pulsata locum parallelum in omnibus conspectibus eligit. Fasciae per utramque taeniam dispersae textum ab initio ad finem secutum indicant; fasciae in una parte β congestae citationem vel sectionem mutuatam.", colorClass: "blue" },
        { label: "Multi loci paralleli", text: "Ubi plures quam 1.500 sunt, quaeque columna punctorum fortissimum locum parallelum eo loco ostendit.", colorClass: "gray" },
      ],
      tip: "Haec figura ostendit ubi loci paralleli iaceant et quantum cuiusque testis tegant; ordo eorum melius ex pictura caloris et ex Inventis (Ordo servatus, Transpositiones) legitur.",
    },
    heatmapView: {
      title: "Positio Correspondentia (Pictura Caloris)",
      body: "Quisque locus parallelus est cellula posita ubi in α stat (transversim, initio a sinistra) et in β (deorsum, initio supra); latitudo et altitudo ostendunt quam late in utroque teste pateat, cum magnitudine minima ut loci breves conspicui maneant. Color est similitudo: quo obscurior caeruleo-viridis, eo artior consensus; locus electus ruber est. Pulsatio locum parallelum in omnibus conspectibus eligit.",
      items: [
        { label: "Diagonalis 1:1", text: "Linea a summo sinistro ad imum dextrum ostendit ubi loci paralleli iacerent, si β α ab initio ad finem aequaliter sequeretur (torculum « Diagonalis 1:1 » eam ostendit vel celat). Cellulae secundum eam vel secundum lineam ei parallelam ordinem α servant; cellulae ab ea remotae alio loco β stant (transpositiones, vel citationes aliunde collectae).", colorClass: "green" },
        { label: "Margines", text: "Taeniae supra figuram (α, caerulea) et a dextra (β, electrina) numerant quot loci paralleli in quoque tractu testis incipiant.", colorClass: "blue" },
        { label: "Amplificatio", text: "Volve ut amplifices, trahe ut moveas; torculum cum gradu amplificationis ad totum redit.", colorClass: "gray" },
      ],
      tip: "Gradus in linea cellularum additamenta et omissiones notant: ubi linea recta deorsum it, β sine α pergit; ubi transversim, α sine β.",
    },
    heatmapAxisAlpha: {
      title: "Axis transversus: locus in α",
      body: "Testis α ab initio (a sinistra) ad finem (a dextra); axis sub figura nomen α fert et quid notae eius numerent. Ubi notae α capita habent (1:1, 1:2 … 2:1), capitibus notatur (1, 2, 3 …; si multa sunt, secundo, quinto vel decimo quoque); amplificatus, donec pauciora quam tria capita videantur, versibus vel sectionibus (3:16). Testis per lineas citatus numeris linearum notatur, testis sine lineis verbis suis, ut in Numero Totali Symbolorum numeratis, a 0 in initio. Nota ad primum verbum loci sui stat, et cellula incipit ubi locus eius parallelus in α incipit.",
      tip: "Ambo axes ad figuram extenduntur, quantacumque sit testium longitudo: diagonalis semper ab angulo ad angulum currit, et totidem verba in utroque axe non necessario idem spatium occupant.",
    },
    heatmapAxisBeta: {
      title: "Axis rectus: locus in β",
      body: "Testis β ab initio (supra) ad finem (infra), ut axis transversus notatus: capitibus, amplificatus versibus vel sectionibus, lineis, aut, si lineas non habet, verbis a 0. Nomen β et quid notae numerent a sinistra figurae stant, desuper deorsum legenda, ut β currit. Cellula incipit ubi locus eius parallelus in β incipit.",
      tip: "Cellula infra diagonalem in β serius stat quam locus eius in α exspectari sinit; cellula supra eam, prius.",
    },
  },
  it: {
    algorithm: {
      title: 'Algoritmi di Analisi',
      body: 'ICoMa offre 8 algoritmi distinti per il rilevamento del riuso testuale. Ogni algoritmo ha punti di forza unici a seconda delle caratteristiche dei testi.',
    },
    threshold: {
      title: 'Soglia di Similarità',
      body: 'La soglia controlla la sensibilità minima per il rilevamento delle corrispondenze. Valori più bassi rilevano più corrispondenze (incluse quelle più deboli), mentre valori più alti mostrano solo corrispondenze forti.',
      items: [
        { label: 'Soglia Alta (80% - 100%)', text: 'Mostra solo citazioni quasi verbatim e corrispondenze molto strette. Ideale per identificare citazioni dirette.', colorClass: 'green' },
        { label: 'Soglia Media (50% - 79%)', text: 'Bilancia tra rilevare parafrasi e ridurre il rumore. Punto di partenza consigliato per la maggior parte delle analisi.', colorClass: 'amber' },
        { label: 'Soglia Bassa (20% - 49%)', text: 'Cattura allusioni tematiche sottili ed echi vaghi. Utile per l\'analisi intertestuale esplorativa ma può produrre molti falsi positivi.', colorClass: 'red' },
      ],
      tip: 'Iniziare con una soglia media (50-60%) e regolare in base ai risultati. Per testi copti con variazioni ortografiche, una soglia leggermente più bassa spesso funziona meglio.',
    },
    nsize: {
      title: 'N-Dimensione / Dimensione Finestra',
      body: 'Questo parametro controlla la dimensione dell\'unità di confronto. Per gli algoritmi N-gram, definisce la lunghezza della sequenza. Per Smith-Waterman, definisce la dimensione della finestra.',
      items: [
        { label: 'N-Dimensione Maggiore (es. 5-10+)', text: 'Rileva corrispondenze frasali più lunghe. Più specifico ma meno sensibile; ideale per trovare citazioni estese o passaggi paralleli.', colorClass: 'blue' },
        { label: 'N-Dimensione Minore (es. 1-4)', text: 'Rileva sovrapposizioni a livello di parola più brevi. Più sensibile ma meno specifico; utile per il riuso lessicale e la condivisione di vocabolario.', colorClass: 'amber' },
      ],
      tip: 'Per la maggior parte dei testi, una N-dimensione di 3-5 offre un buon equilibrio. Per testi copti o testi con strutture morfologiche complesse, iniziare con 2-3.',
    },
    macroAlignment: {
      title: "Flusso di Allineamento Macro",
      body: "Due tracce, α sopra e β sotto, ciascuna dal suo inizio (a sinistra) alla sua fine (a destra). Ogni parallelo è un nastro dal suo luogo in α al suo luogo in β, largo quanto si estende in ciascun testimone. Oltre 350 paralleli si disegnano i 350 più forti (e quello selezionato); il numero sopra la figura dice quanti.",
      items: [
        { label: "Tacche sulle tracce", text: "Ogni traccia è segnata dai luoghi del suo testimone: dai capitoli (1, 2, 3 …), dove i suoi riferimenti hanno capitoli (1:1, 1:2 … 2:1), altrimenti dai versetti o dalle sezioni, altrimenti dai numeri delle righe; un testimone senza a capo conserva le quote della sua lunghezza (0 %, 25 % … 100 %). Dove c’è spazio, la legenda dice che cosa contano le tacche («tacche: capitoli»).", colorClass: "blue" },
        { label: "Leggere i nastri", text: "Nastri che corrono affiancati conservano in β l’ordine di α (un testo seguito dall’inizio alla fine); nastri che si incrociano segnano passi collocati altrove in β. Un tratto di traccia senza nastri non ha parallelo nell’altro testimone.", colorClass: "green" },
        { label: "Somiglianza / Trasposizione", text: "«Somiglianza» colora un nastro secondo la somiglianza del suo parallelo (più scuro il verde acqua, più vicino). «Trasposizione» lo colora secondo quanto il suo luogo in β si discosta dal suo luogo in α, misurati entrambi come quota della lunghezza del testimone: Parallelo (sotto il 12 %), Spostato (12–30 %), Trasposto (oltre il 30 %).", colorClass: "amber" },
        { label: "Selezionare", text: "Un nastro sotto il puntatore passa in primo piano; il suo tooltip dà le due formulazioni e i loro luoghi e dice di quanto sta prima o dopo in β. Un clic seleziona il parallelo in tutte le viste; quello selezionato è rosso su entrambe le tracce.", colorClass: "gray" },
      ],
      tip: "Il flusso mostra ordine e riordinamento a colpo d’occhio; la mappa di calore colloca esattamente ogni parallelo, e Risultati → Trasposizioni elenca i passi spostati.",
    },
    matchGallery: {
      title: 'Galleria delle Corrispondenze',
      body: 'Mostra tutte le corrispondenze rilevate classificate per punteggio di similarità. Cliccare qualsiasi corrispondenza per evidenziarla in tutte le visualizzazioni.',
      tip: 'Usare il pulsante di ingrandimento per vedere le corrispondenze in formato classifica a schermo intero.',
    },
    heatmap: {
      title: 'Corrispondenza Posizionale (Mappa di Calore)',
      body: 'Una matrice bidimensionale dove ogni cella rappresenta una potenziale corrispondenza tra posizioni nei due testi testimoni.',
    },
    similarityDistribution: {
      title: 'Distribuzione della Similarità',
      body: 'Un istogramma che mostra la distribuzione dei punteggi di similarità tra tutte le corrispondenze rilevate.',
      tip: 'Un picco vicino al 100% suggerisce citazione diretta; una distribuzione ampia suggerisce variazione stilistica.',
    },
    clusterView: {
      title: "Vista Cluster (Grafo di Rete)",
      body: "Le corrispondenze più forti (30, 60 o 120, per similarità) disegnate come una rete: ogni nodo è una formulazione — blu in α, arancione in β — e ogni linea una corrispondenza fra due formulazioni, colorata e spessa secondo la sua similarità. Una formulazione che ricorre in più corrispondenze è un solo nodo con più linee, così che formule e passi usati più volte si raccolgono in cluster; le coppie isolate sono passi che si corrispondono una sola volta.",
      items: [
        { label: "Come leggerlo", text: "Passando su un nodo, il nodo e i suoi vicini vengono nominati e gli altri sbiadiscono; il riquadro indica il numero dei suoi collegamenti. Un clic su un nodo seleziona in tutte le viste la sua corrispondenza più forte, un clic su una linea quella corrispondenza. Il riquadro di una linea mostra le due formulazioni e i loro luoghi, citati come sulle schede (1:3, l. 12 …).", colorClass: "blue" },
        { label: "Etichette", text: "Le etichette mantengono la stessa dimensione a ogni zoom e stanno accanto al proprio nodo. Se ne mostrano quante trovano posto senza coprire un altro nodo o un'altra etichetta: prima la corrispondenza selezionata e l'intorno sotto il puntatore, poi le formulazioni comuni a più corrispondenze. Ingrandisci (scorrendo, o con + e −) per fare posto ad altre; «Adatta» mostra di nuovo l'intero grafo; «Etichette» le nasconde e le mostra.", colorClass: "gray" },
        { label: "Disposizione", text: "Quando cambiano i filtri sopra i risultati o il numero mostrato, i nodi che restano mantengono il loro posto e i nuovi si aggiungono accanto al proprio partner o attorno al grafo, così che un'immagine si possa confrontare con la successiva. Trascina un nodo per spostarlo; ▶ fa riordinare l'intero grafo dalla simulazione.", colorClass: "gray" },
        { label: "Tastiera", text: "Tab entra nel grafo — sulla formulazione visitata per ultima, altrimenti sulla formulazione α della corrispondenza selezionata, altrimenti sulla più forte — e prosegue al controllo successivo; il grafo è una sola fermata. I tasti freccia vanno alla formulazione più vicina in quella direzione, e la vista segue quando esce dal riquadro; Home va alla più forte. La formulazione raggiunta è cerchiata di blu, nominata con i suoi vicini e descritta in un riquadro; uno screen reader ne legge il testimone, la formulazione, il numero dei collegamenti e la similarità massima. Invio o Spazio seleziona in tutte le viste la sua corrispondenza più forte, come un clic; Esc annulla la selezione. Finché una formulazione ha il focus, i tasti freccia si muovono nel grafo invece di scorrere le corrispondenze.", colorClass: "gray" },
      ],
      tip: "Distanza e direzione in questo grafo non dicono nulla sui testi: derivano dalla simulazione fisica della disposizione. Dove le corrispondenze si trovino in ciascun testimone lo mostrano la mappa di calore e la dispersione del testimone.",
    },
    witnessDispersion: {
      title: "Dispersione del Testimone",
      body: "Due barre, una per testimone, dall’inizio (0 %) alla fine (100 %): α sopra, β sotto. Ogni parallelo è una striscia nel suo luogo in ciascuna barra, lunga quanto si estende in quel testimone e colorata secondo la somiglianza (quanto più scuro il verde acqua, tanto più vicino; il parallelo selezionato in rosso). Accanto a ogni barra sta la quota del testimone coperta dai paralleli («… % coperto»).",
      items: [
        { label: "Come leggerla", text: "Passando sopra una striscia, una curva ne unisce i due luoghi e le altre strisce si attenuano; un clic seleziona il parallelo in tutte le viste. Strisce sparse lungo entrambe le barre indicano un testo seguito dal principio alla fine; strisce raccolte in una parte di β una citazione o una sezione ripresa.", colorClass: "blue" },
        { label: "Molti paralleli", text: "Oltre 1.500 paralleli, ogni colonna di pixel mostra il parallelo più forte in quel punto.", colorClass: "gray" },
      ],
      tip: "Questa figura mostra dove stanno i paralleli e quanta parte di ciascun testimone coprono; il loro ordine si legge meglio nella mappa di calore e nei Risultati (Ordine conservato, Trasposizioni).",
    },
    heatmapView: {
      title: "Corrispondenza Posizionale (Mappa di Calore)",
      body: "Ogni parallelo è una cella posta dove si trova in α (in orizzontale, con l’inizio a sinistra) e in β (in verticale, con l’inizio in alto); larghezza e altezza mostrano quanto si estende in ciascun testimone, con una misura minima perché i paralleli brevi restino visibili. Il colore è la somiglianza: quanto più scuro il verde acqua, tanto più stretto l’accordo; il parallelo selezionato è rosso. Un clic seleziona un parallelo in tutte le viste.",
      items: [
        { label: "Diagonale 1:1", text: "La linea dall’alto a sinistra al basso a destra indica dove starebbero i paralleli se β seguisse α in modo uniforme dal principio alla fine (il pulsante «Diagonale 1:1» la mostra o la nasconde). Le celle lungo di essa, o lungo una linea a essa parallela, conservano l’ordine di α; le celle lontane da essa stanno altrove in β (trasposizioni, o citazioni raccolte altrove).", colorClass: "green" },
        { label: "Margini", text: "Le barre sopra la figura (α, blu) e alla sua destra (β, ambra) contano quanti paralleli cominciano in ciascun tratto del testimone.", colorClass: "blue" },
        { label: "Zoom", text: "Scorrete per lo zoom e trascinate per spostare; il pulsante con il fattore di zoom torna all’insieme.", colorClass: "gray" },
      ],
      tip: "I gradini in una linea di celle segnano aggiunte e omissioni: dove la linea scende in verticale, β prosegue senza α; dove procede in orizzontale, α prosegue senza β.",
    },
    heatmapAxisAlpha: {
      title: "Asse orizzontale: posizione in α",
      body: "Il testimone α dal suo inizio (a sinistra) alla sua fine (a destra); sotto la figura l’asse porta il nome di α e dice che cosa contano le sue tacche. Dove i riferimenti di α hanno capitoli (1:1, 1:2 … 2:1), le tacche sono i capitoli (1, 2, 3 …; se sono molti ogni secondo, quinto o decimo); ingrandendo finché sono visibili meno di tre capitoli, i versetti o le sezioni (3:16). Un testimone citato per righe è segnato dai numeri delle righe, un testimone senza a capo dalle sue parole, contate come nel Conteggio Totale Token, da 0 al suo inizio. Una tacca sta alla prima parola del suo luogo, e una cella comincia dove il suo parallelo comincia in α.",
      tip: "Entrambi gli assi sono stirati sulla figura, qualunque sia la lunghezza dei testimoni: la diagonale va sempre da angolo ad angolo, e lo stesso numero di parole non occupa necessariamente lo stesso spazio sui due assi.",
    },
    heatmapAxisBeta: {
      title: "Asse verticale: posizione in β",
      body: "Il testimone β dal suo inizio (in alto) alla sua fine (in basso), segnato come l’asse orizzontale: dai capitoli, ingrandendo dai versetti o dalle sezioni, dalle righe, o senza a capo dalle parole da 0. A sinistra della figura stanno il nome di β e che cosa contano le tacche, da leggere dall’alto in basso, come corre β. Una cella comincia dove il suo parallelo comincia in β.",
      tip: "Una cella sotto la diagonale sta in β più avanti di quanto il suo luogo in α lascerebbe attendere; una cella sopra di essa, più indietro.",
    },
    meanSimilarity: {
      title: 'Similarità Media',
      body: 'Il punteggio medio di similarità tra tutte le corrispondenze rilevate. Valori elevati (>90%) indicano citazioni verbatim, mentre valori inferiori suggeriscono parafrasi o evoluzione testuale.',
    },
    reuseCoverage: {
      title: 'Copertura di Riuso',
      body: 'La percentuale della lunghezza totale del testo occupata dai riusi rilevati. Un\'alta copertura implica che un testimone è in gran parte derivato dall\'altro o ad esso identico.',
    },
    alignments: {
      title: "Allineamenti",
      body: "Il numero dei paralleli segnalati da questa collazione. È contato una volta, quando la collazione viene eseguita: il filtro sopra le viste (somiglianza, locuzione, giudizio) non lo cambia.",
      items: [
        { label: "SIA", text: "Ogni allineamento è un tratto di α e un tratto di β il cui valore E rientra nel livello di significatività. Un parallelo lungo è segnalato in pezzi dove un testimone ha quattro o più parole che mancano all’altro, o dove dieci passi di fila non corrispondono a nulla; ogni pezzo è contato. Due allineamenti non condividono mai parole in entrambi i testimoni, ma un passo di α che ricorre in due luoghi di β è contato due volte.", colorClass: "blue" },
        { label: "Gli altri metodi", text: "La maggior parte confronta finestre di N parole (dimensione N): ogni coppia di finestre la cui somiglianza raggiunge la soglia è contata. Le finestre si sovrappongono, sicché una citazione di 20 parole può essere contata fino a 17 volte con N = 4; i Risultati riuniscono tali finestre in passi.", colorClass: "gray" },
      ],
      tip: "Un numero grande non significa di per sé molto riuso: leggetelo con la Copertura di Riuso e con i passi e il materiale proprio nei Risultati.",
    },
    uniqueNgrams: {
      title: 'N-Grammi Unici',
      body: 'A differenza degli "Allineamenti", questa metrica elimina i duplicati. Una grande differenza tra Allineamenti e N-Grammi Unici indica un linguaggio formulaico altamente ripetitivo.',
    },
    totalTokenCount: {
      title: "Conteggio Totale Token",
      body: "Il numero delle parole di ciascun testimone come le conta la collazione: α in blu, β in ambra (il nome compare passando sopra con il puntatore). Una parola è una sequenza di lettere, segni combinanti e cifre; punteggiatura e spazi non contano, e in un testo scritto per lo più in caratteri cinesi o in kana giapponesi ogni carattere è una parola. Lì il segno di paragrafo ○ all'inizio o alla fine di una riga conta come punteggiatura; un ○ all'interno della riga o subito accanto a un numerale (lo zero di 二○○八, 一九○○) è un carattere come gli altri. I riferimenti a inizio riga (1:3, § 5) non sono contati quando sono trattati come etichette. Le posizioni nelle figure e i numeri di parola nelle esportazioni contano le stesse parole.",
      items: [
        { label: "Copertura di Riuso", text: "Si calcola sui due testimoni insieme: le parole di α e di β all’interno di un parallelo segnalato, divise per tutte le parole di entrambi (con il metodo semantico, solo quelle di α). Se un testimone è molto più lungo dell’altro, guardate ciascuno a parte: la Dispersione del Testimone dà la quota di ciascuno coperta dai paralleli, e Risultati → Materiale proprio elenca i tratti che nessun parallelo tocca.", colorClass: "blue" },
      ],
      tip: "La normalizzazione (maiuscole e minuscole, segni diacritici, varianti grafiche) decide quali parole contano come uguali; non cambia quante parole ci sono.",
    },
    witnessAlpha: {
      title: "Testimone α",
      body: "Il primo dei due testi confrontati, contrassegnato α e mostrato in blu: a sinistra nel lettore di testi paralleli (sopra su uno schermo stretto), lungo l’asse orizzontale della mappa di calore e come testo base della sinossi, il cui apparato registra le lezioni di β rispetto alle parole di α. Il suo nome si scrive nel campo sopra la casella ed è usato nelle figure, nei rapporti e nelle esportazioni; finché non gliene date uno, il testimone si chiama «Testimone α» nella lingua dell’interfaccia (nei rapporti, in quella del rapporto). α e β dicono in quale casella sta un testo, non quale dipende da quale: se β citi α o α citi β, devono mostrarlo i paralleli.",
      items: [
        { label: "Inserire un testo", text: "Digitatelo o incollatelo, oppure aprite un file con «+ File» o trascinandolo sulla casella: testo semplice (TXT, Markdown, CSV), TEI/XML, HTML, Word (DOCX) o OpenDocument (ODT). La codifica del testo semplice viene riconosciuta (UTF-8, UTF-16, Shift_JIS, Windows-1252), e una nota sotto la casella dice che cosa è stato letto e che cosa tralasciato. Un PDF non viene letto: salvatene prima il testo come TXT, DOCX o TEI. Due file rilasciati insieme vanno ad α e β; un pacchetto ICoMa (ZIP) ripristina entrambi i testi con i loro nomi e le impostazioni.", colorClass: "blue" },
        { label: "TEI", text: "Si legge dapprima la lettura normalizzata (expan, corr, reg, lem); «Usa la lettura diplomatica» sotto la casella legge invece abbr, sic e orig. Note e cancellature sono tralasciate, e una parola divisa a fine riga (lb break=\"no\") viene riunita.", colorClass: "green" },
        { label: "Numeri di versetto e di riga", text: "Quando almeno il 60 % delle righe non vuote di un testimone comincia con un riferimento (1:3, § 5, [12]), i riferimenti sono trattati come etichette: servono a citare nel lettore, nell’indice dei passi e nelle esportazioni, e non sono né collazionati né contati come token. L’opzione si trova sotto la normalizzazione, nei parametri di collazione.", colorClass: "amber" },
        { label: "Bozza", text: "I testi e i loro nomi sono conservati in questo browser mentre lavorate e tornano quando la pagina viene riaperta (fino a due milioni di caratteri per i due testi insieme).", colorClass: "gray" },
      ],
      tip: "Mettete come α il testo rispetto al quale volete leggere l’altro: l’apparato si riferisce alle parole di α. «Scambia» scambia i due testi con i loro nomi.",
    },
    witnessBeta: {
      title: "Testimone β",
      body: "Il secondo dei due testi, contrassegnato β e mostrato in ambra: a destra nel lettore di testi paralleli (sotto su uno schermo stretto), lungo l’asse verticale della mappa di calore, ed è il testo le cui lezioni l’apparato registra rispetto ad α (om., add., orth.). Il suo nome si scrive nel campo sopra la casella (finché non gliene date uno: «Testimone β»). Per SIA, β è anche il testo le cui parole vengono messe in ordine casuale per misurare che cosa produce il caso (vedi Livello di significatività).",
      items: [
        { label: "Inserire un testo", text: "Come per α: digitare, incollare, «+ File», o trascinare un file sulla casella. Se si rilasciano due file su una delle caselle, il primo va ad α e il secondo a β.", colorClass: "blue" },
        { label: "Esempi", text: "«Esempio» riempie entrambe le caselle insieme, con esempi brevi o testi completi (il Salterio copto in saidico e in bohairico; Marco e Matteo in bohairico e in greco; Giovanni nella versione di Tyndale e nella King James), e ne mostra fonti e licenze sopra le caselle.", colorClass: "green" },
      ],
      tip: "L’ordine non dice nulla della dipendenza: una citazione può trovarsi in entrambi i testimoni. Per leggere le parole di α rispetto a β, scambiate i testi con «Scambia».",
    },
  }
};

export function getAlgorithmHelp(lang: Language): AlgorithmHelp[] {
  return algorithmHelpData[lang];
}

export function getIntertextualityCategoryHelp(lang: Language): IntertextualityCategoryHelp[] {
  return intertextualityHelpData[lang];
}

/**
 * Topics for SIA's own figures (the significance level, the learned correspondences) and for
 * the parallel reader, added in 3.13.3. Before, the "?" beside the significance level and the
 * learned correspondences opened the topic on alignments, and the reader had no help at all.
 */
const guideTopics: Record<Language, Record<string, HelpTopic>> = {
  en: {
    significance: {
      title: 'Significance level (E-value)',
      body: 'SIA reports a parallel only if it is unlikely to be due to chance. Each alignment receives a score in bits: shared words count by their rarity, similar spellings by their similarity, and differences and gaps count against it. To learn what chance produces, the same search is run three times against β with its words in random order. The E-value of an alignment is the number of alignments at least as strong that chance would be expected to produce in a comparison of this size; an alignment is reported if its E-value is at most the level chosen (Advanced settings → Significance; E ≤ 0.01 by default).',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: 'The E-value of one parallel, given in the synopsis, the match details and the exports. The smaller it is, the less chance can explain it. The same passage receives a larger E-value in longer texts, which give chance more opportunities.', colorClass: 'blue' },
        { label: 'Stricter: E ≤ 10⁻³ or 10⁻⁶', text: 'Fewer parallels, only the strongest: long stretches, or stretches with rare words. Useful for long texts full of common formulae.', colorClass: 'green' },
        { label: 'Looser: E ≤ 0.1 or 1', text: 'More and weaker parallels, short phrases among them. At E ≤ 1 up to about one alignment of the whole comparison may be due to chance; judge them one by one with the verdicts.', colorClass: 'amber' },
      ],
      tip: 'A short phrase of common words (et dixit, ⲁⲩⲱ ⲡⲉϫⲁϥ) is rarely significant on its own. The second pass, between neighbouring parallels, tests the gaps with a significance of its own; its parallels are marked “second pass”. Similarity (%) says how close a parallel is; the E-value decides whether it is reported.',
    },
    learned: {
      title: 'Learned correspondences',
      body: 'Pairs of words that SIA treats as similar although they are spelled differently, learned from the two texts themselves. After a first search, the word pairs inside the strongest alignments (E ≤ 10⁻³) are counted. Two different words set opposite each other at least three times, and in at least a quarter of the aligned occurrences of either, count as similar from then on, and the search and its calibration are repeated. Dialect forms, synonyms and the spelling habits of a scribe or an edition thus come to count as agreement.',
      items: [
        { label: 'Where to find them', text: 'In the SIA note under the figures, “… word correspondences learned from the texts” opens the list (at most 60 pairs, the most frequent first); hover a pair for the number of times it was aligned and its similarity. The list is also in the Excel workbook and in the JSON.', colorClass: 'blue' },
        { label: 'Example', text: 'Sahidic against Bohairic Mark: ⲁⲩⲱ ~ ⲟⲩⲟϩ (aligned some 270 times), ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ, ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ.', colorClass: 'green' },
        { label: 'Without learning', text: 'Advanced settings → Learn correspondences. Unticked, only identical words and similar spellings count: the stricter test of verbal agreement.', colorClass: 'amber' },
      ],
      tip: 'The pairs hold for this comparison only: they record how these two texts correspond, not a lexicon. Look through the list before you rely on a parallel that rests on them.',
    },
    reader: {
      title: 'Parallel text reader',
      body: 'The two witnesses side by side, α on the left and β on the right (one above the other on a narrow screen). Words that belong to a parallel among the matches shown are underlined and shaded; the closer the agreement, the darker the shade. The filter above the views (similarity, phrase, verdict) applies here too.',
      items: [
        { label: 'Shades', text: 'Dark: 95 % and above · medium: 80–94 % · light with a dotted line: below 80 %. Unshaded words belong to no parallel shown.', colorClass: 'green' },
        { label: 'Select, cite, inspect', text: 'Click a shaded word to select its parallel: it turns red in both columns, and the bar below gives its places, Copy (a citation) and Inspect diff (the passage word by word). ← and → step through the parallels and Esc clears the selection; Y, U and N record a verdict (Accepted, Uncertain, Rejected) and move on.', colorClass: 'blue' },
        { label: 'Cross-links and the strip', text: 'Hover a word to see the words it is aligned with in the other column. The narrow strip beside each column shows the whole witness: bands are parallels (click one to go there), red is the selection, violet ticks are the occurrences of a search.', colorClass: 'blue' },
        { label: 'Find and concordance', text: 'The search box (key F) looks in both texts at once, by whole words, without regard to case and diacritics. Options stand in the bar under the box once something is typed. Exact form makes case and diacritics count (θεός is then not θεὸς); Normalised as collated compares words as the collation did, case ignored and the normalisation chosen under Advanced settings applied to text and query (with Coptic spellings, ϯ finds ⲧⲓ; with no normalisation, diacritics count). One of the two can be on at a time, and the choice is remembered in this browser. Search in α + β, α or β limits the search to one witness; when that witness has no occurrence, the bar says how many the other has. Several words are looked for as a phrase; * stands for any letters (princip*) and, alone, for any one word (in * erat); a reference such as 1:3 goes to the lines that bear it. Enter and Shift+Enter go to the next and the previous occurrence, Esc clears the box. Concordance lists every occurrence in its context with its place; a row goes there, and the list can be saved as CSV.', colorClass: 'amber' },
        { label: "Going to a place", text: "Open the command palette (? or ⌘K / Ctrl+K) and type a place as the cards cite it: a verse (1:3), a chapter (3), a span (1:3–5), or a line (l. 12) of a witness cited by lines; α or β before it looks in that witness only (β 3:16), and in a witness without lines β 31 is its 31st word. “Go to … in the reader” brings each column to the start of the place in its witness (a column whose witness lacks it stays where it is) and marks its words for a moment; “Show only the matches at …” puts the place in the filter above the views. Each says on the right where it will go or how many matches stand there; a place that neither witness has is said at once.", colorClass: 'blue' },
        { label: 'Sync scroll, Focus matches, verse numbers', text: 'Sync scroll keeps the other column at the same relative place; Focus matches dims the words outside parallels. Where most lines of a witness open with a reference (1:3, § 5, [12]), it is shown as a small verse number, used for citing and left out of the collation (option below the normalisation, in the collation parameters).', colorClass: 'gray' },
      ],
      tip: 'Keys outside a text box: F find · ← → step · Esc clear · Y U N verdicts · 1–4 views · E export · ? all commands.',
    },
  },
  ja: {
    significance: {
      title: '有意水準（E 値）',
      body: 'SIA は、偶然では生じにくい並行箇所だけを報告します。各アラインメントにはビット単位のスコアが付きます。共有する語はその稀さに応じて、似た綴りは類似度に応じて加点され、異なる語と欠落は減点されます。偶然がどの程度のスコアを生むかを知るため、β の語の順序を無作為に入れ替えて同じ探索を 3 回行います。あるアラインメントの E 値とは、この大きさの比較で、それと同等以上に強いアラインメントが偶然に生じると期待される数です。E 値が選んだ水準以下のアラインメントを報告します（詳細設定 → 有意水準。既定は E ≤ 0.01）。',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: '一つの並行箇所の E 値で、シノプシス、一致の詳細、書き出しに示されます。小さいほど偶然では説明できません。同じ箇所でも、テクストが長いほど偶然の機会が増えるため、E 値は大きくなります。', colorClass: 'blue' },
        { label: '厳しく：E ≤ 10⁻³ または 10⁻⁶', text: '並行箇所は減り、最も強いもの（長い範囲や稀な語を含む範囲）だけが残ります。ありふれた定型句の多い長いテクストに向きます。', colorClass: 'green' },
        { label: '緩く：E ≤ 0.1 または 1', text: '短い句を含む、より多くの弱い並行箇所が報告されます。E ≤ 1 では、比較全体で 1 件程度が偶然によるものである可能性があります。判定を付けながら一件ずつ確かめてください。', colorClass: 'amber' },
      ],
      tip: 'ありふれた語だけから成る短い句（et dixit、ⲁⲩⲱ ⲡⲉϫⲁϥ など）は、それだけではほとんど有意になりません。隣り合う並行箇所のあいだを調べる第 2 パスは、その隙間を独自の有意性で判定し、見つけた並行箇所に「第 2 パス」と記します。類似度（%）は並行箇所の近さを表し、報告するかどうかは E 値で決まります。',
    },
    learned: {
      title: '学習した対応',
      body: '綴りが異なっていても SIA が似た語として扱う語の組で、二つのテクスト自体から学習したものです。1 回目の探索の後、最も強いアラインメント（E ≤ 10⁻³）の中で向かい合う語の組を数えます。異なる二語が 3 回以上、しかもどちらかの語の整列された出現の 4 分の 1 以上で向かい合っていれば、以後は似た語とみなし、探索と較正をやり直します。これにより、方言形、同義語、写字生や版の綴りの癖も一致として数えられます。',
      items: [
        { label: '一覧の場所', text: '数値の下の SIA の注記にある「テクストから学習した語の対応 … 組」を押すと一覧が開きます（最大 60 組、多いものから）。組にポインターを重ねると、整列された回数と類似度が表示されます。一覧は Excel ブックと JSON にも含まれます。', colorClass: 'blue' },
        { label: '例', text: 'サイード方言とボハイラ方言のマルコ福音書：ⲁⲩⲱ ~ ⲟⲩⲟϩ（約 270 回整列）、ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ、ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ。', colorClass: 'green' },
        { label: '学習しない場合', text: '詳細設定 →「対応語を学習」。チェックを外すと、同一の語と似た綴りだけが数えられ、語句の一致をより厳しく調べることになります。', colorClass: 'amber' },
      ],
      tip: 'これらの組はこの比較にだけ当てはまります。二つのテクストの対応のしかたを記録したものであって、辞書ではありません。それに依拠する並行箇所を用いる前に、一覧に目を通してください。',
    },
    reader: {
      title: '対照テクスト・リーダー',
      body: '二つの証拠文本を、α を左、β を右に並べて示します（幅の狭い画面では上下に並びます）。表示中の一致に含まれる並行箇所の語には下線と色が付き、一致の度合いが高いほど色が濃くなります。表示の上にある絞り込み（類似度・語句・判定）はここにも適用されます。',
      items: [
        { label: '色の濃さ', text: '濃い：95 % 以上 · 中間：80〜94 % · 淡い点線：80 % 未満。色の付いていない語は、表示中のどの並行箇所にも属しません。', colorClass: 'green' },
        { label: '選択・引用・詳細', text: '色の付いた語をクリックすると、その並行箇所が選ばれて両方の欄で赤く示され、下の帯にその箇所、「コピー」（引用の形）、「差分を見る」（語ごとの対照）が表示されます。← と → で並行箇所を順に移動し、Esc で選択を解除します。Y・U・N で判定（採用・保留・却下）を付けて次へ進みます。', colorClass: 'blue' },
        { label: '対応の表示と縮小図', text: '語にポインターを重ねると、他方の欄で整列された語が示されます。各欄の横の細い帯は証拠文本の全体を表し、色の帯は並行箇所（クリックでそこへ移動）、赤は選択中の箇所、紫の刻みは検索語の出現位置です。', colorClass: 'blue' },
        { label: '検索と用例一覧', text: '検索欄（F キー）は両方のテクストを同時に、語の単位で、大文字・小文字と補助記号を区別せずに検索します。入力すると検索欄の下の帯に設定が現れます。「字形を区別」をオンにすると大文字・小文字と補助記号も区別します（θεός と θεὸς は別の語）。「照合と同じ正規化」をオンにすると照合と同じ基準で、すなわち大文字・小文字を区別せず、詳細設定で選んだ正規化をテクストと検索語に適用して比べます（コプト語の綴りを選んでいれば ϯ で ⲧⲓ も見つかり、正規化を選んでいなければ補助記号は区別されます）。この二つはどちらか一方だけをオンにでき、選択はこのブラウザに保存されます。「検索対象」の α + β・α・β で検索する証拠文本を一つに限れます。限った証拠文本に用例がないときは、もう一方に何件あるかを帯に示します。複数の語は連続する句として検索し、* は任意の文字列（princip*）、単独の * は任意の 1 語（in * erat）を表します。1:3 のような箇所番号を入れると、その番号の行へ移動します。Enter と Shift+Enter で次・前の用例へ、Esc で検索欄を消去します。「用例一覧」はすべての用例を前後の文脈と箇所とともに示し、行をクリックするとその位置へ移動します。一覧は CSV に保存できます。', colorClass: 'amber' },
        { label: "箇所へ移動", text: "コマンドパレット（? または ⌘K / Ctrl+K）を開き、カードと同じ書き方で箇所を入力します：節（1:3）、章（3）、範囲（1:3–5）、または行で引用される証拠文本の行（l. 12）。前に α または β を付けると、その証拠文本だけを見ます（β 3:16）。行のない証拠文本では、β 31 は 31 番目の語です。「リーダーで … へ移動」は、各欄をそれぞれの証拠文本でのその箇所の始まりへ移し、その語をしばらく色で示します（その箇所のない証拠文本の欄は動きません）。「… にある一致だけを表示」は、その箇所を表示の上の絞り込み欄に入れます。どちらも右端に移動先またはその箇所にある一致の数を示し、どちらの証拠文本にもない箇所はその場で知らせます。", colorClass: 'blue' },
        { label: '同期スクロール・一致箇所を強調・節番号', text: '「同期スクロール」は他方の欄を同じ相対位置に保ち、「一致箇所を強調」は並行箇所以外の語を薄くします。証拠文本の大半の行が箇所番号（1:3、§ 5、[12]）で始まる場合、その番号は小さな節番号として示され、典拠の表示に用いられ、照合には含まれません（照合パラメータの正規化の下にある設定）。', colorClass: 'gray' },
      ],
      tip: '入力欄の外でのキー操作：F 検索 · ← → 移動 · Esc 解除 · Y U N 判定 · 1〜4 表示の切り替え · E 出力 · ? すべてのコマンド。',
    },
  },
  zh: {
    significance: {
      title: '显著性水平（E 值）',
      body: 'SIA 只报告不太可能出于偶然的平行段落。每个比对都有一个以比特计的得分：共有的词按其罕见程度加分，相似的拼写按相似度加分，不同的词和空缺则减分。为了解偶然能产生怎样的得分，把 β 的词随机打乱后重复同样的搜索三次。一个比对的 E 值，是在这样规模的比较中，偶然产生至少同样强的比对的期望次数；E 值不超过所选水平的比对才被报告（高级设置 → 显著性；默认 E ≤ 0.01）。',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: '某一平行段落的 E 值，见于对观表、匹配详情和导出文件。值越小，越难以用偶然解释。同一段落在较长的文本中 E 值较大，因为长文本给偶然更多机会。', colorClass: 'blue' },
        { label: '更严：E ≤ 10⁻³ 或 10⁻⁶', text: '平行段落更少，只保留最强的：较长的片段或含有罕见词的片段。适用于充满常见套语的长文本。', colorClass: 'green' },
        { label: '更宽：E ≤ 0.1 或 1', text: '报告更多、更弱的平行段落，其中包括短语。在 E ≤ 1 时，整个比较中可能有约一处出于偶然；请借助评判逐一核查。', colorClass: 'amber' },
      ],
      tip: '仅由常见词构成的短语（et dixit、ⲁⲩⲱ ⲡⲉϫⲁϥ 等）单独很少达到显著。在相邻平行段落之间进行的第二遍以其自身的显著性检验这些空隙，其平行段落标为“第二遍”。相似度（%）表示平行段落有多接近；是否报告由 E 值决定。',
    },
    learned: {
      title: '习得的对应',
      body: 'SIA 视为相似、但拼写不同的词对，从两篇文本本身学得。第一次搜索之后，统计最强比对（E ≤ 10⁻³）中相对排列的词对。两个不同的词若至少三次相对排列，并且占其中任一词被对齐出现次数的四分之一以上，此后即视为相似，并重新进行搜索和校准。这样，方言形式、同义词以及抄写者或版本的拼写习惯都能计为一致。',
      items: [
        { label: '在哪里查看', text: '在统计数字下方的 SIA 说明中，点击“从文本中学到的词语对应 … 组”即可打开列表（最多 60 组，按频次排列）；把指针停在词对上，可看到其被对齐的次数和相似度。列表也包含在 Excel 工作簿和 JSON 中。', colorClass: 'blue' },
        { label: '示例', text: '萨希德方言与波海拉方言的《马可福音》：ⲁⲩⲱ ~ ⲟⲩⲟϩ（约对齐 270 次）、ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ、ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ。', colorClass: 'green' },
        { label: '不学习时', text: '高级设置 →“学习对应词”。取消勾选后，只有相同的词和相似的拼写计为一致，即对字面一致更严格的检验。', colorClass: 'amber' },
      ],
      tip: '这些词对只适用于本次比较：它们记录的是这两篇文本如何对应，而不是一部词典。在依赖以它们为基础的平行段落之前，请先浏览列表。',
    },
    reader: {
      title: '平行文本阅读器',
      body: '两个证据文本并排显示，α 在左，β 在右（窄屏上上下排列）。属于当前所示匹配中平行段落的词加下划线并着色；一致程度越高，颜色越深。视图上方的筛选（相似度、短语、评判）在此同样适用。',
      items: [
        { label: '颜色深浅', text: '深：95 % 及以上 · 中：80–94 % · 浅色虚线：80 % 以下。未着色的词不属于任何所示的平行段落。', colorClass: 'green' },
        { label: '选择、引用、查看', text: '点击着色的词即选中其平行段落：它在两栏中都显示为红色，下方的栏条给出其位置、“复制”（引文格式）和“查看差异”（逐词对照）。用 ← 和 → 逐一移动，Esc 取消选择；Y、U、N 记录评判（采纳、存疑、否决）并前往下一处。', colorClass: 'blue' },
        { label: '交叉链接与缩略条', text: '把指针停在一个词上，可看到另一栏中与之对齐的词。每栏旁边的细条显示整个证据文本：色带是平行段落（点击即前往），红色是所选段落，紫色刻度是搜索结果的位置。', colorClass: 'blue' },
        { label: '查找与语词索引', text: '搜索框（F 键）同时在两篇文本中按整词查找，不区分大小写和附加符号。输入后，搜索框下方的条上出现若干选项：“区分字形”使大小写和附加符号也须一致（此时 θεός 不等于 θεὸς）；“按校勘规范化”按校勘时的方式比较词语，即不区分大小写，并将高级设置中所选的规范化用于文本和查询词（选了科普特语拼写时 ϯ 也能找到 ⲧⲓ；未选规范化时区分附加符号）。两者一次只能开启其一，该选择保存在本浏览器中；“查找范围”中的 α + β、α、β 可把查找限于一个证据文本，该证据文本中没有找到时，条上会显示另一个证据文本中有几处。多个词按连续短语查找；* 代表任意字母（princip*），单独的 * 代表任意一个词（in * erat）；输入 1:3 这样的标号即前往带有该标号的行。Enter 和 Shift+Enter 前往下一处和上一处，Esc 清除搜索框。“语词索引”连同上下文和位置列出每一处；点击某行即前往该处，列表可保存为 CSV。', colorClass: 'amber' },
        { label: "前往某一位置", text: "打开命令面板（? 或 ⌘K / Ctrl+K），按卡片上的写法输入位置：节（1:3）、章（3）、范围（1:3–5），或按行引用的证据文本中的行（l. 12）；前面加 α 或 β 则只在该证据文本中查找（β 3:16），在没有分行的证据文本中，β 31 指其第 31 个词。“在阅读器中前往 …”把每一栏移到该位置在其证据文本中的起点（没有该位置的证据文本，其栏保持不动），并短暂标出其中的词；“只显示位于 … 的匹配”把该位置填入视图上方的筛选框。每一项右侧注明将前往何处或该处有多少匹配；两个证据文本都没有的位置会立即说明。", colorClass: 'blue' },
        { label: '同步滚动、突出匹配、节号', text: '“同步滚动”使另一栏保持在相同的相对位置；“突出匹配”使平行段落以外的词变淡。若某证据文本的大多数行以标号（1:3、§ 5、[12]）开头，标号显示为小号节号，用于引用，不参与校勘（校勘参数中规范化下方的选项）。', colorClass: 'gray' },
      ],
      tip: '在输入框之外的按键：F 查找 · ← → 移动 · Esc 取消 · Y U N 评判 · 1–4 切换视图 · E 导出 · ? 全部命令。',
    },
  },
  ko: {
    significance: {
      title: '유의 수준(E 값)',
      body: 'SIA는 우연으로는 생기기 어려운 평행 구절만 보고합니다. 각 정렬에는 비트 단위의 점수가 매겨집니다. 공유하는 단어는 그 희귀도에 따라, 비슷한 철자는 유사도에 따라 점수를 얻고, 다른 단어와 빈자리는 점수를 잃습니다. 우연이 어느 정도의 점수를 만들어 내는지 알기 위해, β의 단어 순서를 무작위로 섞어 같은 탐색을 세 번 반복합니다. 어떤 정렬의 E 값은 이 크기의 비교에서 그와 같거나 더 강한 정렬이 우연히 생길 것으로 기대되는 개수입니다. E 값이 선택한 수준 이하인 정렬만 보고합니다(고급 설정 → 유의 수준, 기본값 E ≤ 0.01).',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: '한 평행 구절의 E 값으로, 시놉시스, 일치 상세, 내보내기에 표시됩니다. 작을수록 우연으로 설명하기 어렵습니다. 같은 구절이라도 텍스트가 길수록 우연의 기회가 많아지므로 E 값이 커집니다.', colorClass: 'blue' },
        { label: '더 엄격하게: E ≤ 10⁻³ 또는 10⁻⁶', text: '평행 구절이 줄고 가장 강한 것(긴 구간이나 희귀어를 포함한 구간)만 남습니다. 흔한 정형구가 많은 긴 텍스트에 알맞습니다.', colorClass: 'green' },
        { label: '더 느슨하게: E ≤ 0.1 또는 1', text: '짧은 구를 포함해 더 많고 약한 평행 구절이 보고됩니다. E ≤ 1에서는 비교 전체에서 한 건 정도가 우연일 수 있으니, 판정을 붙이며 하나씩 확인하십시오.', colorClass: 'amber' },
      ],
      tip: '흔한 단어로만 이루어진 짧은 구(et dixit, ⲁⲩⲱ ⲡⲉϫⲁϥ 등)는 그것만으로는 거의 유의하지 않습니다. 이웃한 평행 구절 사이를 살피는 두 번째 단계는 그 틈을 독자적인 유의성으로 검정하며, 찾은 평행 구절에 "두 번째 단계"라고 표시합니다. 유사도(%)는 평행 구절이 얼마나 가까운지를 나타내고, 보고 여부는 E 값이 결정합니다.',
    },
    learned: {
      title: '학습한 대응',
      body: '철자가 달라도 SIA가 비슷한 단어로 다루는 단어 쌍으로, 두 텍스트 자체에서 학습한 것입니다. 첫 번째 탐색 뒤에 가장 강한 정렬(E ≤ 10⁻³) 안에서 마주 놓인 단어 쌍을 셉니다. 서로 다른 두 단어가 세 번 이상, 그리고 어느 한 단어의 정렬된 출현 가운데 4분의 1 이상에서 마주 놓이면 그때부터 비슷한 단어로 보고, 탐색과 보정을 다시 합니다. 이렇게 하여 방언형, 동의어, 필사자나 판본의 철자 습관도 일치로 셈합니다.',
      items: [
        { label: '목록 위치', text: '수치 아래 SIA 주석의 "텍스트에서 학습한 단어 대응 …쌍"을 누르면 목록이 열립니다(최대 60쌍, 빈도순). 쌍에 포인터를 올리면 정렬된 횟수와 유사도가 표시됩니다. 목록은 Excel 통합 문서와 JSON에도 들어 있습니다.', colorClass: 'blue' },
        { label: '예', text: '사히드 방언과 보하이르 방언의 마르코 복음: ⲁⲩⲱ ~ ⲟⲩⲟϩ(약 270회 정렬), ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ, ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ.', colorClass: 'green' },
        { label: '학습하지 않을 때', text: '고급 설정 → "대응어 학습". 선택을 해제하면 같은 단어와 비슷한 철자만 일치로 세며, 자구 일치를 더 엄격하게 검사하게 됩니다.', colorClass: 'amber' },
      ],
      tip: '이 쌍들은 이번 비교에만 해당합니다. 두 텍스트가 어떻게 대응하는지를 기록한 것이지 사전이 아닙니다. 이에 근거한 평행 구절을 쓰기 전에 목록을 살펴보십시오.',
    },
    reader: {
      title: '대조 텍스트 리더',
      body: '두 증거 텍스트를 α는 왼쪽, β는 오른쪽에 나란히 보여 줍니다(좁은 화면에서는 위아래로 놓입니다). 표시 중인 일치에 속한 평행 구절의 단어에는 밑줄과 색이 붙고, 일치 정도가 높을수록 색이 진합니다. 보기 위쪽의 필터(유사도, 구, 판정)가 여기에도 적용됩니다.',
      items: [
        { label: '색의 농도', text: '진함: 95 % 이상 · 중간: 80–94 % · 옅은 점선: 80 % 미만. 색이 없는 단어는 표시 중인 어떤 평행 구절에도 속하지 않습니다.', colorClass: 'green' },
        { label: '선택·인용·상세', text: '색이 있는 단어를 클릭하면 그 평행 구절이 선택되어 두 칸 모두에서 빨갛게 표시되고, 아래 막대에 그 위치, "복사"(인용 형식), "차이 보기"(단어별 대조)가 나타납니다. ←와 →로 평행 구절을 차례로 이동하고 Esc로 선택을 해제합니다. Y·U·N으로 판정(채택·보류·기각)을 붙이고 다음으로 넘어갑니다.', colorClass: 'blue' },
        { label: '교차 연결과 축소 띠', text: '단어에 포인터를 올리면 다른 칸에서 그와 정렬된 단어가 표시됩니다. 각 칸 옆의 가는 띠는 증거 텍스트 전체를 나타내며, 색 띠는 평행 구절(클릭하면 그곳으로 이동), 빨강은 선택한 구절, 보라색 눈금은 검색어가 나온 위치입니다.', colorClass: 'blue' },
        { label: '찾기와 용례 색인', text: '검색 상자(F 키)는 두 텍스트를 동시에 단어 단위로, 대소문자와 보조 기호를 구별하지 않고 찾습니다. 입력하면 검색 상자 아래 막대에 설정이 나타납니다. "글자 모양 구별"을 켜면 대소문자와 부가 기호도 구별합니다(θεός와 θεὸς는 다른 단어). "대조와 같은 정규화"를 켜면 대조와 같은 기준으로, 곧 대소문자를 무시하고 고급 설정에서 고른 정규화를 텍스트와 검색어에 적용해 비교합니다(콥트어 철자를 골랐다면 ϯ로 ⲧⲓ도 찾고, 정규화를 고르지 않았다면 부가 기호를 구별합니다). 둘 중 하나만 켤 수 있으며 설정은 이 브라우저에 저장됩니다. "검색 대상"의 α + β·α·β로 검색할 증거 텍스트를 하나로 좁힐 수 있습니다. 좁힌 증거 텍스트에 용례가 없으면 다른 쪽에 몇 곳이 있는지 막대에 표시합니다. 여러 단어는 이어지는 구로 찾고, *는 임의의 문자열(princip*), 단독의 *는 임의의 한 단어(in * erat)를 나타냅니다. 1:3 같은 위치 번호를 넣으면 그 번호의 행으로 갑니다. Enter와 Shift+Enter로 다음·이전 용례로, Esc로 검색 상자를 지웁니다. "용례 색인"은 모든 용례를 앞뒤 문맥과 위치와 함께 보여 주며, 행을 클릭하면 그 위치로 갑니다. 목록은 CSV로 저장할 수 있습니다.', colorClass: 'amber' },
        { label: "위치로 이동", text: "명령 팔레트(? 또는 ⌘K / Ctrl+K)를 열고 카드와 같은 표기로 위치를 입력합니다: 절(1:3), 장(3), 범위(1:3–5), 또는 행으로 인용되는 증거 텍스트의 행(l. 12). 앞에 α나 β를 붙이면 그 증거 텍스트에서만 찾습니다(β 3:16). 행이 없는 증거 텍스트에서는 β 31이 31번째 단어입니다. \"리더에서 …(으)로 이동\"은 각 칸을 자기 증거 텍스트에서 그 위치가 시작되는 곳으로 옮기고 그 단어들을 잠시 표시합니다(그 위치가 없는 증거 텍스트의 칸은 그대로입니다). \"…에 있는 일치 항목만 보기\"는 그 위치를 보기 위쪽의 필터에 넣습니다. 각 항목 오른쪽에 이동할 곳이나 그곳의 일치 개수가 표시되며, 두 증거 텍스트 모두에 없는 위치는 바로 알려 줍니다.", colorClass: 'blue' },
        { label: '동기 스크롤·일치 강조·절 번호', text: '"동기 스크롤"은 다른 칸을 같은 상대 위치에 맞추고, "일치 강조"는 평행 구절 밖의 단어를 흐리게 합니다. 증거 텍스트의 대부분의 행이 위치 번호(1:3, § 5, [12])로 시작하면, 그 번호는 작은 절 번호로 표시되어 인용에 쓰이고 대조에는 포함되지 않습니다(대조 매개변수의 정규화 아래에 있는 설정).', colorClass: 'gray' },
      ],
      tip: '입력 칸 밖에서의 키: F 찾기 · ← → 이동 · Esc 해제 · Y U N 판정 · 1–4 보기 전환 · E 내보내기 · ? 모든 명령.',
    },
  },
  de: {
    significance: {
      title: 'Signifikanzniveau (E-Wert)',
      body: 'SIA meldet eine Parallele nur, wenn sie kaum auf Zufall beruhen kann. Jedes Alignment erhält eine Punktzahl in Bit: Gemeinsame Wörter zählen nach ihrer Seltenheit, ähnliche Schreibungen nach ihrer Ähnlichkeit, abweichende Wörter und Lücken zählen dagegen. Um zu erfahren, was der Zufall hervorbringt, wird dieselbe Suche dreimal gegen β mit zufällig vertauschten Wörtern wiederholt. Der E-Wert eines Alignments ist die Zahl der mindestens ebenso starken Alignments, die in einem Vergleich dieses Umfangs zufällig zu erwarten sind; gemeldet wird ein Alignment, dessen E-Wert höchstens das gewählte Niveau erreicht (Erweiterte Einstellungen → Signifikanz; voreingestellt E ≤ 0.01).',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: 'Der E-Wert einer Parallele, angegeben in der Synopse, in den Details eines Treffers und in den Exporten. Je kleiner er ist, desto weniger kann der Zufall sie erklären. Dieselbe Stelle erhält in längeren Texten einen größeren E-Wert, weil sie dem Zufall mehr Gelegenheiten bieten.', colorClass: 'blue' },
        { label: 'Strenger: E ≤ 10⁻³ oder 10⁻⁶', text: 'Weniger Parallelen, nur die stärksten: lange Abschnitte oder solche mit seltenen Wörtern. Nützlich bei langen Texten voller geläufiger Formeln.', colorClass: 'green' },
        { label: 'Lockerer: E ≤ 0.1 oder 1', text: 'Mehr und schwächere Parallelen, darunter kurze Wendungen. Bei E ≤ 1 kann bis zu etwa ein Alignment des ganzen Vergleichs auf Zufall beruhen; prüfen Sie sie einzeln mit den Urteilen.', colorClass: 'amber' },
      ],
      tip: 'Eine kurze Wendung aus geläufigen Wörtern (et dixit, ⲁⲩⲱ ⲡⲉϫⲁϥ) ist für sich allein selten signifikant. Der zweite Durchgang zwischen benachbarten Parallelen prüft die Lücken mit einer eigenen Signifikanz; seine Parallelen sind als „zweiter Durchgang“ gekennzeichnet. Die Ähnlichkeit (%) sagt, wie nahe eine Parallele ist; ob sie gemeldet wird, entscheidet der E-Wert.',
    },
    learned: {
      title: 'Gelernte Entsprechungen',
      body: 'Wortpaare, die SIA trotz verschiedener Schreibung als ähnlich behandelt, gelernt aus den beiden Texten selbst. Nach einer ersten Suche werden die Wortpaare in den stärksten Alignments (E ≤ 10⁻³) gezählt. Zwei verschiedene Wörter, die mindestens dreimal und in mindestens einem Viertel der alignierten Vorkommen eines von beiden einander gegenüberstehen, gelten fortan als ähnlich, und Suche und Kalibrierung werden wiederholt. So zählen Dialektformen, Synonyme und die Schreibgewohnheiten eines Schreibers oder einer Edition als Übereinstimmung.',
      items: [
        { label: 'Wo man sie findet', text: 'Im SIA-Hinweis unter den Kennzahlen öffnet „… aus den Texten gelernte Wortentsprechungen“ die Liste (höchstens 60 Paare, die häufigsten zuerst); über einem Paar erscheinen die Zahl seiner Alignierungen und seine Ähnlichkeit. Die Liste steht auch in der Excel-Arbeitsmappe und im JSON.', colorClass: 'blue' },
        { label: 'Beispiel', text: 'Sahidisches gegen bohairisches Markusevangelium: ⲁⲩⲱ ~ ⲟⲩⲟϩ (etwa 270-mal aligniert), ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ, ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ.', colorClass: 'green' },
        { label: 'Ohne Lernen', text: 'Erweiterte Einstellungen → Entsprechungen lernen. Ohne Häkchen zählen nur gleiche Wörter und ähnliche Schreibungen: die strengere Prüfung wörtlicher Übereinstimmung.', colorClass: 'amber' },
      ],
      tip: 'Die Paare gelten nur für diesen Vergleich: Sie halten fest, wie diese beiden Texte einander entsprechen, und sind kein Wörterbuch. Sehen Sie die Liste durch, bevor Sie sich auf eine Parallele stützen, die auf ihnen beruht.',
    },
    reader: {
      title: 'Paralleler Textleser',
      body: 'Die beiden Textzeugen nebeneinander, α links und β rechts (auf schmalen Bildschirmen untereinander). Wörter, die zu einer Parallele unter den gezeigten Treffern gehören, sind unterstrichen und getönt; je enger die Übereinstimmung, desto dunkler der Ton. Der Filter über den Ansichten (Ähnlichkeit, Wendung, Urteil) gilt auch hier.',
      items: [
        { label: 'Tönungen', text: 'Dunkel: 95 % und mehr · mittel: 80–94 % · hell mit gepunkteter Linie: unter 80 %. Ungetönte Wörter gehören zu keiner gezeigten Parallele.', colorClass: 'green' },
        { label: 'Auswählen, zitieren, prüfen', text: 'Ein Klick auf ein getöntes Wort wählt seine Parallele: Sie erscheint in beiden Spalten rot, und die Leiste darunter nennt ihre Stellen, „Kopieren“ (ein Zitat) und „Unterschiede ansehen“ (die Stelle Wort für Wort). ← und → gehen die Parallelen durch, Esc hebt die Auswahl auf; Y, U und N vergeben ein Urteil (Angenommen, Unsicher, Verworfen) und gehen weiter.', colorClass: 'blue' },
        { label: 'Querverweise und Leiste', text: 'Über einem Wort erscheinen die Wörter, mit denen es in der anderen Spalte aligniert ist. Die schmale Leiste neben jeder Spalte zeigt den ganzen Textzeugen: Bänder sind Parallelen (ein Klick führt hin), Rot ist die Auswahl, violette Striche sind die Fundstellen einer Suche.', colorClass: 'blue' },
        { label: 'Suche und Konkordanz', text: 'Das Suchfeld (Taste F) sucht in beiden Texten zugleich, nach ganzen Wörtern, ohne Rücksicht auf Groß- und Kleinschreibung und diakritische Zeichen. Sobald etwas eingegeben ist, stehen in der Leiste unter dem Feld Optionen: „Genaue Form“ lässt Schreibung und Diakritika zählen (θεός ist dann nicht θεὸς); „Normalisiert wie bei der Kollation“ vergleicht Wörter wie die Kollation, ohne Rücksicht auf Groß-/Kleinschreibung und mit der unter „Erweiterte Einstellungen“ gewählten Normalisierung für Text und Suchbegriff (mit den koptischen Schreibungen findet ϯ auch ⲧⲓ; ohne Normalisierung zählen Diakritika). Nur eine der beiden kann an sein; die Wahl bleibt in diesem Browser gespeichert. „Suchen in“ α + β, α oder β beschränkt die Suche auf einen Textzeugen; hat dieser keinen Beleg, nennt die Leiste die Zahl der Belege im anderen. Mehrere Wörter werden als Wendung gesucht; * steht für beliebige Buchstaben (princip*) und allein für ein beliebiges Wort (in * erat); eine Stellenangabe wie 1:3 führt zu den Zeilen, die sie tragen. Enter und Umschalt+Enter gehen zur nächsten und vorigen Fundstelle, Esc leert das Feld. „Konkordanz“ listet jede Fundstelle in ihrem Kontext mit ihrer Stelle; eine Zeile führt dorthin, und die Liste lässt sich als CSV speichern.', colorClass: 'amber' },
        { label: "Zu einer Stelle gehen", text: "Öffnen Sie die Befehlspalette (? oder ⌘K / Ctrl+K) und geben Sie eine Stelle so ein, wie die Karten sie zitieren: einen Vers (1:3), ein Kapitel (3), einen Bereich (1:3–5) oder eine Zeile (l. 12) eines nach Zeilen zitierten Textzeugen; α oder β davor sucht nur in diesem Textzeugen (β 3:16), und in einem Textzeugen ohne Zeilen ist β 31 sein 31. Wort. „Im Leser zu … gehen“ bringt jede Spalte zum Anfang der Stelle in ihrem Textzeugen (eine Spalte, deren Textzeuge die Stelle nicht hat, bleibt, wo sie ist) und hebt ihre Wörter kurz hervor; „Nur die Treffer bei … zeigen“ setzt die Stelle in den Filter über den Ansichten. Rechts steht jeweils, wohin es geht oder wie viele Treffer dort stehen; eine Stelle, die keiner der beiden Textzeugen hat, wird sofort gemeldet.", colorClass: 'blue' },
        { label: 'Synchron scrollen, Treffer hervorheben, Versnummern', text: '„Synchron scrollen“ hält die andere Spalte an derselben relativen Stelle; „Treffer hervorheben“ blendet die Wörter außerhalb der Parallelen ab. Beginnen die meisten Zeilen eines Textzeugen mit einer Stellenangabe (1:3, § 5, [12]), erscheint sie als kleine Versnummer, dient dem Zitieren und wird nicht kollationiert (Option unter der Normalisierung in den Kollationsparametern).', colorClass: 'gray' },
      ],
      tip: 'Tasten außerhalb eines Eingabefelds: F Suche · ← → weiter · Esc aufheben · Y U N Urteile · 1–4 Ansichten · E Export · ? alle Befehle.',
    },
  },
  la: {
    significance: {
      title: 'Gradus significantiae (valor E)',
      body: 'SIA locum parallelum ita demum refert, si casu ortus esse vix potest. Unaquaeque alignatio numerum in bitis accipit: verba communia pro raritate sua, scripturae similes pro similitudine numerantur, verba diversa et lacunae detrahunt. Ut cognoscatur quid casus efficiat, eadem quaestio ter contra β repetitur verbis temere permutatis. Valor E alignationis est numerus alignationum saltem aeque fortium quas casus in comparatione huius magnitudinis effecturus esse exspectatur; refertur alignatio cuius valor E gradum electum non excedit (Optiones subtiliores → Significantia; nisi aliter statuitur, E ≤ 0.01).',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: 'Valor E unius loci paralleli, qui in synopsi, in singulis congruentiis inspiciendis et in exportationibus datur. Quo minor est, eo minus casu explicari potest. Idem locus in textibus longioribus maiorem valorem E accipit, quia casui plures occasiones praebent.', colorClass: 'blue' },
        { label: 'Severius: E ≤ 10⁻³ vel 10⁻⁶', text: 'Pauciores loci paralleli, fortissimi tantum: tractus longi vel verbis raris instructi. Utile in textibus longis formulis vulgaribus refertis.', colorClass: 'green' },
        { label: 'Laxius: E ≤ 0.1 vel 1', text: 'Plures et debiliores loci paralleli, inter quos breves locutiones. Ubi E ≤ 1, fieri potest ut una fere totius comparationis alignatio casu orta sit; singulas iudiciis adhibitis examina.', colorClass: 'amber' },
      ],
      tip: 'Brevis locutio verbis vulgaribus constans (et dixit, ⲁⲩⲱ ⲡⲉϫⲁϥ) per se raro significans est. Transitus secundus, inter locos parallelos vicinos, lacunas significantia sua probat; loci eius « transitus secundus » notantur. Similitudo (%) indicat quam propinquus sit locus parallelus; utrum referatur, valor E decernit.',
    },
    learned: {
      title: 'Correspondentiae ex textibus cognitae',
      body: 'Paria verborum quae SIA, quamvis diverse scripta, ut similia tractat, ex ipsis duobus textibus cognita. Post primam quaestionem paria verborum in alignationibus fortissimis (E ≤ 10⁻³) numerantur. Duo verba diversa quae ter saltem, et in quarta saltem parte occurrentium alterutrius alignatorum, inter se opponuntur, deinde ut similia habentur, et quaestio cum calibratione repetitur. Ita formae dialecticae, synonyma et consuetudines scribendi librarii vel editionis pro consensu numerantur.',
      items: [
        { label: 'Ubi inveniantur', text: 'In nota SIA sub numeris posita « … verborum correspondentiae ex textibus didicimus » indicem aperit (sexaginta paria ad summum, frequentissima primum); cursore super par posito apparet quotiens alignatum sit et quanta sit similitudo. Index etiam in libro Excel et in JSON continetur.', colorClass: 'blue' },
        { label: 'Exemplum', text: 'Marcus Sahidicus cum Bohairico comparatus: ⲁⲩⲱ ~ ⲟⲩⲟϩ (circiter ducenties septuagies alignatum), ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ, ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ.', colorClass: 'green' },
        { label: 'Sine discendo', text: 'Optiones subtiliores → Correspondentias discere. Signo remoto sola verba eadem et scripturae similes numerantur: probatio consensus verbalis severior.', colorClass: 'amber' },
      ],
      tip: 'Paria ad hanc solam comparationem pertinent: quomodo hi duo textus inter se respondeant testantur, non sunt lexicon. Indicem perlege antequam loco parallelo qui iis nititur confidas.',
    },
    reader: {
      title: 'Lector textuum parallelorum',
      body: 'Duo testes iuxta positi, α a sinistra, β a dextra (in angusta fenestra alter super alterum). Verba quae ad locum parallelum inter congruentias ostensas pertinent subducta et colorata sunt; quo artior consensus, eo obscurior color. Filtrum supra conspectus positum (similitudo, locutio, iudicium) hic quoque valet.',
      items: [
        { label: 'Colores', text: 'Obscurus: 95 % et supra · medius: 80–94 % · dilutus cum linea punctata: infra 80 %. Verba non colorata ad nullum locum parallelum ostensum pertinent.', colorClass: 'green' },
        { label: 'Eligere, citare, inspicere', text: 'Verbo colorato pulsato locus eius parallelus eligitur: in utraque columna ruber fit, et taenia infra posita loca eius, « Exscribe » (citationem) et « Differentias inspice » (locum verbum pro verbo) praebet. ← et → per locos parallelos procedunt, Esc electionem tollit; Y, U, N iudicium (Probata, Dubia, Reiecta) tribuunt et ad sequentem transeunt.', colorClass: 'blue' },
        { label: 'Nexus et taenia', text: 'Cursore super verbum posito verba quibus in altera columna alignatum est apparent. Angusta taenia iuxta utramque columnam totum testem ostendit: fasciae sunt loci paralleli (pulsata eo ducit), rubrum electio, notae violaceae loca quaesita.', colorClass: 'blue' },
        { label: 'Quaerere et index verborum', text: 'Capsa quaerendi (clavis F) in utroque textu simul quaerit, verbis integris, litteris maiusculis et signis diacriticis neglectis. Cum aliquid scriptum est, in tabella sub capsa optiones apparent: « Forma accurata » litteras maiusculas et signa diacritica distinguit (tum θεός non est θεὸς); « Normalizatio collationis » verba ut collatio comparat, litterarum magnitudine neglecta et normalizatione in « Optionibus subtilioribus » electa textui et quaesito adhibita (scripturis Copticis electis ϯ etiam ⲧⲓ invenit; nulla normalizatione electa signa diacritica distinguuntur). Una tantum ex his duabus eligi potest, et electio in hoc navigatro servatur. « Quaere in » α + β, α aut β quaestionem ad unum testem restringit; si is testis nihil habet, tabella dicit quot loca alter habeat. Plura verba ut locutio quaeruntur; * pro quibuslibet litteris stat (princip*) et solum pro quolibet uno verbo (in * erat); locus ut 1:3 ad versus eum ferentes ducit. Enter et Shift+Enter ad sequentem et priorem locum ducunt, Esc capsam purgat. « Index verborum » omnia loca cum contextu et loco suo enumerat; versus pulsatus eo ducit, et index ut CSV servari potest.', colorClass: 'amber' },
        { label: "Ad locum ire", text: "Tabulam mandatorum aperi (? vel ⌘K / Ctrl+K) et locum scribe ut schedae eum citant: versum (1:3), caput (3), spatium (1:3–5) vel versum (l. 12) testis per versus citati; α vel β praepositum in illo solo teste quaerit (β 3:16), et in teste sine versibus β 31 verbum eius tricesimum primum est. « In lectore ad … i » utramque columnam ad initium loci in teste suo ducit (columna cuius testis eum non habet loco suo manet) et verba eius paulisper notat; « Solas congruentias ad … ostende » locum in colum supra conspectus ponit. Ad dextram utrumque indicat quo ducat aut quot congruentiae ibi stent; locus quem neuter testis habet statim dicitur.", colorClass: 'blue' },
        { label: 'Volutio coniuncta, congruentiae elatae, numeri versuum', text: '« Volutio coniuncta » alteram columnam eodem loco relativo tenet; « Congruentias effer » verba extra locos parallelos obscurat. Ubi plerique versus testis a loco (1:3, § 5, [12]) incipiunt, is ut parvus numerus versus ostenditur, ad citandum adhibetur neque collationi admiscetur (optio sub normalizatione in parametris collationis).', colorClass: 'gray' },
      ],
      tip: 'Claves extra capsam scribendi: F quaerere · ← → procedere · Esc tollere · Y U N iudicia · 1–4 conspectus · E exportare · ? omnia mandata.',
    },
  },
  it: {
    significance: {
      title: 'Livello di significatività (valore E)',
      body: 'SIA segnala un parallelo solo se è improbabile che sia dovuto al caso. Ogni allineamento riceve un punteggio in bit: le parole comuni contano secondo la loro rarità, le grafie simili secondo la loro somiglianza, mentre parole diverse e lacune contano a sfavore. Per sapere che cosa produce il caso, la stessa ricerca viene ripetuta tre volte contro β con le parole in ordine casuale. Il valore E di un allineamento è il numero di allineamenti almeno altrettanto forti che il caso dovrebbe produrre in un confronto di queste dimensioni; un allineamento è segnalato se il suo valore E non supera il livello scelto (Impostazioni avanzate → Significatività; predefinito E ≤ 0.01).',
      items: [
        { label: 'E = 2.3 × 10⁻²⁵', text: 'Il valore E di un parallelo, indicato nella sinossi, nei dettagli della corrispondenza e nelle esportazioni. Quanto più è piccolo, tanto meno il caso può spiegarlo. Lo stesso passo riceve un valore E più grande in testi più lunghi, che offrono al caso più occasioni.', colorClass: 'blue' },
        { label: 'Più severo: E ≤ 10⁻³ o 10⁻⁶', text: 'Meno paralleli, solo i più forti: tratti lunghi o con parole rare. Utile per testi lunghi pieni di formule comuni.', colorClass: 'green' },
        { label: 'Più largo: E ≤ 0.1 o 1', text: 'Paralleli più numerosi e più deboli, tra cui brevi locuzioni. Con E ≤ 1 fino a circa un allineamento dell’intero confronto può essere dovuto al caso; valutateli uno per uno con i giudizi.', colorClass: 'amber' },
      ],
      tip: 'Una breve locuzione di parole comuni (et dixit, ⲁⲩⲱ ⲡⲉϫⲁϥ) raramente è significativa da sola. Il secondo passaggio, tra paralleli vicini, verifica le lacune con una significatività propria; i suoi paralleli sono contrassegnati come «secondo passaggio». La somiglianza (%) dice quanto è vicino un parallelo; se venga segnalato lo decide il valore E.',
    },
    learned: {
      title: 'Corrispondenze apprese',
      body: 'Coppie di parole che SIA tratta come simili benché scritte diversamente, apprese dai due testi stessi. Dopo una prima ricerca si contano le coppie di parole negli allineamenti più forti (E ≤ 10⁻³). Due parole diverse poste l’una di fronte all’altra almeno tre volte, e in almeno un quarto delle occorrenze allineate dell’una o dell’altra, da quel momento contano come simili, e la ricerca e la sua calibrazione vengono ripetute. Così forme dialettali, sinonimi e abitudini grafiche di un copista o di un’edizione contano come accordo.',
      items: [
        { label: 'Dove trovarle', text: 'Nella nota SIA sotto le cifre, «… corrispondenze lessicali apprese dai testi» apre l’elenco (al massimo 60 coppie, le più frequenti per prime); passando sopra una coppia compaiono il numero dei suoi allineamenti e la sua somiglianza. L’elenco è anche nella cartella di lavoro Excel e nel JSON.', colorClass: 'blue' },
        { label: 'Esempio', text: 'Marco saidico contro bohairico: ⲁⲩⲱ ~ ⲟⲩⲟϩ (allineate circa 270 volte), ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ, ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ.', colorClass: 'green' },
        { label: 'Senza apprendimento', text: 'Impostazioni avanzate → Apprendi corrispondenze. Senza il segno di spunta contano solo parole identiche e grafie simili: la prova più severa dell’accordo verbale.', colorClass: 'amber' },
      ],
      tip: 'Le coppie valgono solo per questo confronto: registrano come si corrispondono questi due testi, non sono un lessico. Scorrete l’elenco prima di fondarvi su un parallelo che poggia su di esse.',
    },
    reader: {
      title: 'Lettore di testi paralleli',
      body: 'I due testimoni affiancati, α a sinistra e β a destra (uno sopra l’altro su uno schermo stretto). Le parole che appartengono a un parallelo tra le corrispondenze mostrate sono sottolineate e ombreggiate; quanto più stretto è l’accordo, tanto più scura è l’ombreggiatura. Il filtro sopra le viste (somiglianza, locuzione, giudizio) vale anche qui.',
      items: [
        { label: 'Ombreggiature', text: 'Scura: 95 % e oltre · media: 80–94 % · chiara con linea punteggiata: sotto l’80 %. Le parole non ombreggiate non appartengono ad alcun parallelo mostrato.', colorClass: 'green' },
        { label: 'Selezionare, citare, esaminare', text: 'Un clic su una parola ombreggiata seleziona il suo parallelo: diventa rosso in entrambe le colonne, e la barra sottostante ne dà i luoghi, «Copia» (una citazione) ed «Esamina le differenze» (il passo parola per parola). ← e → scorrono i paralleli, Esc toglie la selezione; Y, U e N registrano un giudizio (Accettata, Incerta, Respinta) e passano oltre.', colorClass: 'blue' },
        { label: 'Collegamenti e striscia', text: 'Passando sopra una parola compaiono le parole con cui è allineata nell’altra colonna. La striscia sottile accanto a ogni colonna mostra l’intero testimone: le bande sono paralleli (un clic vi conduce), il rosso è la selezione, i segni viola sono le occorrenze di una ricerca.', colorClass: 'blue' },
        { label: 'Ricerca e concordanza', text: 'La casella di ricerca (tasto F) cerca in entrambi i testi insieme, per parole intere, senza badare a maiuscole e segni diacritici. Appena si scrive, nella barra sotto la casella compaiono alcune opzioni: «Forma esatta» fa contare maiuscole e segni diacritici (θεός allora non è θεὸς); «Normalizzazione della collazione» confronta le parole come la collazione, senza badare a maiuscole e applicando a testo e ricerca la normalizzazione scelta in «Impostazioni avanzate» (con le grafie copte ϯ trova anche ⲧⲓ; senza normalizzazione i diacritici contano). Solo una delle due può essere attiva, e la scelta resta in questo browser. «Cerca in» α + β, α o β limita la ricerca a un testimone; se quel testimone non ha occorrenze, la barra dice quante ne ha l’altro. Più parole sono cercate come locuzione; * sta per lettere qualsiasi (princip*) e, da solo, per una parola qualsiasi (in * erat); un riferimento come 1:3 porta alle righe che lo recano. Invio e Maiusc+Invio vanno all’occorrenza successiva e precedente, Esc svuota la casella. «Concordanza» elenca ogni occorrenza nel suo contesto con il suo luogo; una riga vi conduce, e l’elenco si può salvare in CSV.', colorClass: 'amber' },
        { label: "Andare a un luogo", text: "Aprite la tavolozza dei comandi (? o ⌘K / Ctrl+K) e scrivete un luogo come lo citano le schede: un versetto (1:3), un capitolo (3), un intervallo (1:3–5) o una riga (l. 12) di un testimone citato per righe; α o β davanti cerca solo in quel testimone (β 3:16), e in un testimone senza righe β 31 è la sua 31ª parola. «Vai a … nel lettore» porta ogni colonna all’inizio del luogo nel suo testimone (una colonna il cui testimone non lo ha resta dov’è) e ne evidenzia per un momento le parole; «Mostra solo le corrispondenze in …» mette il luogo nel filtro sopra le viste. A destra ciascuno dice dove porterà o quante corrispondenze vi si trovano; un luogo che nessuno dei due testimoni ha è segnalato subito.", colorClass: 'blue' },
        { label: 'Scorrimento sincrono, Evidenzia corrispondenze, numeri di versetto', text: '«Scorrimento sincrono» tiene l’altra colonna nella stessa posizione relativa; «Evidenzia corrispondenze» attenua le parole fuori dai paralleli. Dove la maggior parte delle righe di un testimone comincia con un riferimento (1:3, § 5, [12]), questo appare come piccolo numero di versetto, serve a citare e non viene collazionato (opzione sotto la normalizzazione, nei parametri di collazione).', colorClass: 'gray' },
      ],
      tip: 'Tasti fuori da una casella di testo: F ricerca · ← → avanti/indietro · Esc togli · Y U N giudizi · 1–4 viste · E esporta · ? tutti i comandi.',
    },
  },
};

/**
 * The AI analysis and its categories, rewritten in 3.13.7 from the code (services/aiAnalysisService.ts,
 * services/ai/evidence.ts, services/apiKeyStore.ts, api/ai.ts, components/AIAnalysisPanel.tsx). The earlier
 * topic said that keys are “never persisted” and “sent only to the respective API provider”: they may be
 * kept in the tab’s sessionStorage, and on the published site requests pass through the site’s relay. It also
 * did not name OpenRouter, nor what is sent, when the analysis runs, or how far its reading can be trusted;
 * in Italian it was missing.
 */
const aiTopics: Record<Language, Record<string, HelpTopic>> = {
  en: {
    aiIntertextuality: {
      title: "AI intertextuality analysis",
      body: "An optional reading of the two witnesses by a large language model, beside ICoMa’s own results. The collation itself runs in this browser and needs no key; the AI analysis needs an API key of Claude (Anthropic), Gemini (Google), ChatGPT (OpenAI) or OpenRouter (which passes the request on to the provider of the model chosen there). The model is asked to list the relations it sees between α and β — quotations, allusions, echoes, paraphrases, structural and thematic parallels, shared formulae — each with the two passages, a category, a confidence and an explanation, and to close with an overall assessment.",
      items: [
        { label: "What is sent", text: "With “Ground the analysis in ICoMa’s passages and apparatus (recommended)”, available after a collation: the two texts, each up to 12,000 characters, and ICoMa’s evidence — a summary of the collation and at most the 25 most significant parallels (ranked by the information their shared words carry), each with its two passages and its apparatus, up to 14,000 characters in all. Without it, each text up to 30,000 characters. Longer texts are cut, and the model is told so. The names of the witnesses are not sent.", colorClass: "blue" },
        { label: "When it runs", text: "When you click “Run AI intertextuality analysis”: one request to each provider that has a key, so that several models can be compared side by side. Nothing is sent otherwise, unless you tick “Run again after each collation” (off until you tick it; remembered in this browser): then, while this panel is open and a key is set, the analysis runs again, and is billed again, whenever a collation is run or loaded from the History; a comparison opened from a link still waits until you collate or start the analysis yourself. Without that option, the panel says when the collation has been run again since the analysis it shows. “Cancel” stops a run.", colorClass: "green" },
        { label: "Your key and the requests", text: "The key is kept in the memory of this tab; with “Remember keys in this browser tab (sessionStorage)” also in the tab’s session storage, which the browser empties when the tab is closed. It is never kept in lasting storage. On this site the requests pass through its relay, which forwards them to the provider and stores neither the key nor the texts. The provider bills your account for each request.", colorClass: "amber" },
        { label: "Reading the result", text: "The model’s reading is an interpretation to be checked, not a measurement: a passage may be misquoted or a relation invented, and the confidence is the model’s own estimate, not a probability computed by ICoMa. Compare every passage with the texts and with the parallels ICoMa has found. The last analysis goes into the reports, the Excel workbook and the JSON made with Export (key E).", colorClass: "gray" },
      ],
      tip: "“Test API” checks a key and a model before a run; “↻ Fetch list” shows the models your key may use. The answer is written in the interface language unless another is chosen under “Output language:”. The “?” beside the subtitle explains the eight categories.",
    },
    aiIntertextualityMethod: {
      title: "Categories of the AI analysis",
      body: "Each relation the model reports is placed in one of the eight categories below, which are given to the model with short definitions (the usual distinctions of intertextuality studies). The category, like the confidence, is the model’s judgement, not ICoMa’s: the same pair may be a quotation to one model and a paraphrase to another, so read the explanation beside it.",
    },
  },
  ja: {
    aiIntertextuality: {
      title: "AI による間テクスト性分析",
      body: "大規模言語モデルに二つの証拠文本を読ませる任意の機能で、ICoMa 自身の結果とは別に使います。照合そのものはこのブラウザの中で行われ、キーは要りません。AI 分析には、Claude（Anthropic）、Gemini（Google）、ChatGPT（OpenAI）、または OpenRouter（そこで選んだモデルの提供元に要求を取り次ぎます）の API キーが必要です。モデルには、α と β のあいだに認められる関係（引用、暗示、反響、言い換え、構造上・主題上の並行、共通の定型表現）を、二つの箇所、分類、確信度、説明を添えて列挙し、最後に全体の評価を述べるよう求めます。",
      items: [
        { label: "送られるもの", text: "「ICoMa の並行箇所と校勘注に基づいて分析する（推奨）」を選んだ場合（照合後に利用できます）：二つのテクスト（それぞれ 12,000 字まで）と ICoMa の証拠、すなわち照合の要約と、最も有意な並行箇所（共有する語が担う情報量の順）最大 25 件を、それぞれ二つの箇所と校勘注を添えて、全体で 14,000 字まで。選ばない場合：それぞれのテクストを 30,000 字まで。それより長いテクストは切り詰められ、そのことがモデルに伝えられます。証拠文本の名前は送られません。", colorClass: "blue" },
        { label: "実行されるとき", text: "「AI による間テクスト性分析を実行」を押したとき。キーのある提供元ごとに 1 件ずつ要求を送るので、複数のモデルの答えを並べて比べられます。それ以外には何も送られません。ただし「照合のたびに自動で実行する」を選ぶと（選ぶまではオフで、選択はこのブラウザに記憶されます）、このパネルが開いていてキーが設定されている間は、照合を行うたび、また履歴から照合結果を読み込むたびに分析が再び実行され、そのつど課金されます。リンクから開いた比較は、その場合も、自分で照合するか分析を実行するまで待ちます。選ばない場合は、表示中の分析の後に照合が再び実行されると、パネルにそう表示されます。「中止」で実行を止められます。", colorClass: "green" },
        { label: "キーと要求の経路", text: "キーはこのタブのメモリーに保持されます。「このタブでキーを記憶する（sessionStorage）」を選ぶと、タブを閉じるとブラウザが消去するセッションストレージにも保持されます。永続的な保存領域には保存されません。このサイトでは、要求はサイトの中継を経由して提供元に送られ、中継はキーもテクストも保存しません。料金は要求ごとに提供元からあなたのアカウントに請求されます。", colorClass: "amber" },
        { label: "結果の読み方", text: "モデルの読解は確かめるべき解釈であって、測定ではありません。箇所が誤って引用されたり、関係が作り出されたりすることがあり、確信度はモデル自身の見積もりで、ICoMa が計算した確率ではありません。各箇所を、テクスト、および ICoMa が見つけた並行箇所と照らし合わせてください。最後の分析は、「出力」（キー E）で作る報告書、Excel ブック、JSON に含まれます。", colorClass: "gray" },
      ],
      tip: "「API を確認」で実行前にキーとモデルを確かめ、「↻ 一覧を取得」でキーが使えるモデルを表示できます。回答は、「出力言語：」で別の言語を選ばない限り、画面の言語で書かれます。副題の横の「?」で八つの分類を説明しています。",
    },
    aiIntertextualityMethod: {
      title: "AI 分析の分類",
      body: "モデルが報告する関係は、下の八つの分類のいずれかに入れられます。分類は、短い定義とともにモデルに与えられています（間テクスト性研究で通常用いられる区別です）。分類は確信度と同じくモデルの判断であって、ICoMa の判断ではありません。同じ組が、あるモデルには引用、別のモデルには言い換えとされることもあるので、添えられた説明を読んでください。",
    },
  },
  zh: {
    aiIntertextuality: {
      title: "AI 互文性分析",
      body: "让大型语言模型阅读两个证据文本的可选功能，与 ICoMa 本身的结果分开使用。校勘本身在本浏览器中进行，无需密钥；AI 分析需要 Claude（Anthropic）、Gemini（Google）、ChatGPT（OpenAI）或 OpenRouter（它把请求转交给在其上所选模型的提供方）的 API 密钥。模型被要求列出它在 α 与 β 之间看到的关系（引文、典故、回响、释义、结构和主题上的平行、共同的程式化语言），每条附上两段文字、类别、置信度和说明，最后给出总体评价。",
      items: [
        { label: "发送的内容", text: "勾选“以 ICoMa 的平行段落与校勘记为依据进行分析（推荐）”时（校勘后可用）：两个文本（各至多 12,000 字符）以及 ICoMa 的证据，即校勘的概要和至多 25 个最显著的平行段落（按其共有词所含信息量排序），每个附上两段文字及其校勘记，总计至多 14,000 字符。不勾选时：每个文本至多 30,000 字符。更长的文本会被截断，并告知模型。证据文本的名称不会发送。", colorClass: "blue" },
        { label: "何时运行", text: "点击“运行 AI 互文性分析”时：向每个有密钥的提供方各发送一个请求，因此可以并列比较多个模型的回答。除此之外不会发送任何内容；但勾选“每次校勘后自动运行”后（勾选之前为关闭；选择记在本浏览器中），只要此面板打开且已设置密钥，每次运行校勘或从历史记录载入校勘结果后，分析都会再次运行并再次计费；从链接打开的比较仍会等到您自己校勘或开始分析。不勾选时，若在所显示的分析之后再次运行了校勘，面板会加以提示。“取消”可停止运行。", colorClass: "green" },
        { label: "密钥与请求的路径", text: "密钥保存在此标签页的内存中；勾选“在此浏览器标签页中记住密钥（sessionStorage）”后，也保存在此标签页的会话存储中，浏览器在标签页关闭时将其清空。密钥从不写入持久存储。在本站，请求经由本站中继转发给提供方，中继既不保存密钥也不保存文本。提供方按每次请求向您的账户计费。", colorClass: "amber" },
        { label: "如何看待结果", text: "模型的解读是需要核实的解释，而非测量：段落可能被误引，关系可能是编造的；置信度是模型自己的估计，不是 ICoMa 计算的概率。请把每段文字与原文以及 ICoMa 找到的平行段落对照。最近一次分析会写入用“导出”（E 键）生成的报告、Excel 工作簿和 JSON。", colorClass: "gray" },
      ],
      tip: "“测试 API”可在运行前检查密钥和模型，“↻ 获取列表”显示您的密钥可用的模型。除非在“输出语言：”中选择了其他语言，回答以界面语言写成。副标题旁的“?”解释八个类别。",
    },
    aiIntertextualityMethod: {
      title: "AI 分析的类别",
      body: "模型报告的每一种关系都归入下列八个类别之一；这些类别连同简短的定义一并提供给模型（即互文性研究中常用的区分）。类别与置信度一样，是模型的判断，而非 ICoMa 的判断：同一对段落，一个模型可能视为引文，另一个则视为释义，因此请阅读旁边的说明。",
    },
  },
  ko: {
    aiIntertextuality: {
      title: "AI 상호텍스트성 분석",
      body: "대규모 언어 모델에게 두 증거 텍스트를 읽게 하는 선택 기능으로, ICoMa 자체의 결과와는 별도로 사용합니다. 대조 자체는 이 브라우저 안에서 이루어지며 키가 필요 없습니다. AI 분석에는 Claude(Anthropic), Gemini(Google), ChatGPT(OpenAI) 또는 OpenRouter(거기서 선택한 모델의 제공자에게 요청을 전달함)의 API 키가 필요합니다. 모델에게는 α와 β 사이에서 보이는 관계(인용, 암시, 반향, 의역, 구조적·주제적 평행, 공통의 정형화 표현)를 두 구절, 분류, 확신도, 설명과 함께 나열하고 마지막에 전체 평가를 쓰도록 요청합니다.",
      items: [
        { label: "전송되는 것", text: "“ICoMa의 평행 구절과 교감 주석에 근거해 분석(권장)”을 선택한 경우(대조 후 사용 가능): 두 텍스트(각각 12,000자까지)와 ICoMa의 증거, 즉 대조의 요약과 가장 유의한 평행 구절(공유하는 단어가 지닌 정보량 순) 최대 25개를 각각 두 구절과 교감 주석과 함께, 전체 14,000자까지. 선택하지 않으면 각 텍스트를 30,000자까지. 이보다 긴 텍스트는 잘리며, 그 사실이 모델에 전달됩니다. 증거 텍스트의 이름은 전송되지 않습니다.", colorClass: "blue" },
        { label: "실행되는 때", text: "“AI 상호텍스트성 분석 실행”을 누를 때. 키가 있는 제공자마다 요청을 하나씩 보내므로 여러 모델의 답을 나란히 비교할 수 있습니다. 그 밖에는 아무것도 전송되지 않습니다. 다만 “대조할 때마다 자동으로 실행”을 선택하면(선택하기 전에는 꺼져 있으며, 선택은 이 브라우저에 기억됩니다) 이 패널이 열려 있고 키가 설정되어 있는 동안 대조를 실행하거나 기록에서 대조 결과를 불러올 때마다 분석이 다시 실행되고 그때마다 요금이 청구됩니다. 링크로 연 비교는 이 경우에도 직접 대조하거나 분석을 실행할 때까지 기다립니다. 선택하지 않으면, 표시된 분석 이후 대조가 다시 실행되었을 때 패널이 그렇게 알려 줍니다. “취소”로 실행을 멈출 수 있습니다.", colorClass: "green" },
        { label: "키와 요청의 경로", text: "키는 이 탭의 메모리에 보관됩니다. “이 브라우저 탭에서 키 기억(sessionStorage)”을 선택하면, 탭을 닫을 때 브라우저가 비우는 이 탭의 세션 저장소에도 보관됩니다. 영구 저장소에는 저장되지 않습니다. 이 사이트에서는 요청이 사이트의 중계를 거쳐 제공자에게 전달되며, 중계는 키도 텍스트도 저장하지 않습니다. 요금은 요청마다 제공자가 사용자 계정에 청구합니다.", colorClass: "amber" },
        { label: "결과를 읽는 법", text: "모델의 읽기는 확인해야 할 해석이지 측정이 아닙니다. 구절이 잘못 인용되거나 관계가 지어질 수 있으며, 확신도는 모델 자신의 추정이지 ICoMa가 계산한 확률이 아닙니다. 각 구절을 텍스트 및 ICoMa가 찾은 평행 구절과 대조해 보십시오. 마지막 분석은 “내보내기”(E 키)로 만드는 보고서, Excel 통합 문서, JSON에 포함됩니다.", colorClass: "gray" },
      ],
      tip: "“API 확인”으로 실행 전에 키와 모델을 확인하고, “↻ 목록 가져오기”로 키가 사용할 수 있는 모델을 볼 수 있습니다. “출력 언어:”에서 다른 언어를 고르지 않으면 답은 화면 언어로 작성됩니다. 부제 옆의 “?”가 여덟 가지 분류를 설명합니다.",
    },
    aiIntertextualityMethod: {
      title: "AI 분석의 분류",
      body: "모델이 보고하는 관계는 아래 여덟 가지 분류 중 하나에 들어갑니다. 분류는 짧은 정의와 함께 모델에 주어집니다(상호텍스트성 연구에서 흔히 쓰는 구분). 분류는 확신도와 마찬가지로 모델의 판단이며 ICoMa의 판단이 아닙니다. 같은 쌍이 어떤 모델에게는 인용, 다른 모델에게는 의역이 될 수 있으므로 옆의 설명을 읽어 보십시오.",
    },
  },
  de: {
    aiIntertextuality: {
      title: "KI-Analyse der Intertextualität",
      body: "Eine wahlweise Lektüre der beiden Textzeugen durch ein großes Sprachmodell, neben den Ergebnissen von ICoMa selbst. Die Kollation läuft in diesem Browser und braucht keinen Schlüssel; die KI-Analyse braucht einen API-Schlüssel von Claude (Anthropic), Gemini (Google), ChatGPT (OpenAI) oder OpenRouter (das die Anfrage an den Anbieter des dort gewählten Modells weitergibt). Das Modell wird gebeten, die Beziehungen aufzulisten, die es zwischen α und β sieht – Zitate, Anspielungen, Anklänge, Paraphrasen, strukturelle und thematische Parallelen, gemeinsame Formeln –, jeweils mit beiden Stellen, einer Kategorie, einer Konfidenz und einer Erklärung, und mit einer Gesamtbewertung zu schließen.",
      items: [
        { label: "Was gesendet wird", text: "Mit „Analyse auf ICoMas Parallelstellen und Apparat stützen (empfohlen)“, verfügbar nach einer Kollation: die beiden Texte, je bis zu 12.000 Zeichen, und ICoMas Befund – eine Zusammenfassung der Kollation und höchstens die 25 bedeutsamsten Parallelen (geordnet nach der Information, die ihre gemeinsamen Wörter tragen), jede mit ihren beiden Stellen und ihrem Apparat, insgesamt bis zu 14.000 Zeichen. Ohne diese Option: jeder Text bis zu 30.000 Zeichen. Längere Texte werden gekürzt, und das Modell erfährt es. Die Namen der Textzeugen werden nicht gesendet.", colorClass: "blue" },
        { label: "Wann sie läuft", text: "Wenn Sie „KI-Intertextualitätsanalyse starten“ wählen: eine Anfrage an jeden Anbieter mit Schlüssel, sodass sich mehrere Modelle nebeneinander vergleichen lassen. Sonst wird nichts gesendet, es sei denn, Sie kreuzen „Nach jeder Kollation automatisch starten“ an (aus, bis Sie es ankreuzen; in diesem Browser gemerkt): Dann läuft die Analyse, solange dieses Feld offen und ein Schlüssel gesetzt ist, erneut – und wird erneut berechnet –, sobald eine Kollation ausgeführt oder aus dem Verlauf geladen wird; ein über einen Link geöffneter Vergleich wartet auch dann, bis Sie selbst kollationieren oder die Analyse starten. Ohne diese Option meldet das Feld, wenn seit der angezeigten Analyse erneut kollationiert wurde. „Abbrechen“ hält einen Lauf an.", colorClass: "green" },
        { label: "Ihr Schlüssel und die Anfragen", text: "Der Schlüssel bleibt im Speicher dieses Tabs; mit „Schlüssel in diesem Browser-Tab merken (sessionStorage)“ auch im Sitzungsspeicher des Tabs, den der Browser beim Schließen des Tabs leert. Dauerhaft gespeichert wird er nie. Auf dieser Website gehen die Anfragen über ihr Relay, das sie an den Anbieter weitergibt und weder den Schlüssel noch die Texte speichert. Der Anbieter berechnet jede Anfrage Ihrem Konto.", colorClass: "amber" },
        { label: "Das Ergebnis lesen", text: "Die Lektüre des Modells ist eine zu prüfende Deutung, keine Messung: Eine Stelle kann falsch zitiert, eine Beziehung erfunden sein, und die Konfidenz ist die eigene Schätzung des Modells, keine von ICoMa berechnete Wahrscheinlichkeit. Vergleichen Sie jede Stelle mit den Texten und mit den Parallelen, die ICoMa gefunden hat. Die letzte Analyse geht in die Berichte, die Excel-Arbeitsmappe und das JSON ein, die mit „Export“ (Taste E) entstehen.", colorClass: "gray" },
      ],
      tip: "„API testen“ prüft vor einem Lauf Schlüssel und Modell, „↻ Liste abrufen“ zeigt die Modelle, die Ihr Schlüssel nutzen darf. Die Antwort wird in der Sprache der Oberfläche geschrieben, sofern unter „Ausgabesprache:“ keine andere gewählt ist. Das „?“ neben dem Untertitel erklärt die acht Kategorien.",
    },
    aiIntertextualityMethod: {
      title: "Kategorien der KI-Analyse",
      body: "Jede Beziehung, die das Modell meldet, wird einer der acht Kategorien unten zugeordnet, die dem Modell mit kurzen Definitionen vorgegeben werden (die üblichen Unterscheidungen der Intertextualitätsforschung). Die Kategorie ist wie die Konfidenz ein Urteil des Modells, nicht von ICoMa: Dasselbe Paar kann für ein Modell ein Zitat, für ein anderes eine Paraphrase sein; lesen Sie daher die Erklärung daneben.",
    },
  },
  la: {
    aiIntertextuality: {
      title: "Analysis intertextualis per AI",
      body: "Lectio duorum testium a magno exemplari linguae (LLM) facta, quae praeter ipsius ICoMa eventus ad libitum adhibetur. Collatio ipsa in hoc navigatro fit nec clavem requirit; analysis per AI clavem API requirit Claude (Anthropic), Gemini (Google), ChatGPT (OpenAI) aut OpenRouter (qui petitionem ad praebitorem exemplaris ibi electi transmittit). Exemplar rogatur ut necessitudines quas inter α et β videt enumeret — citationes, allusiones, echus, paraphrases, parallela structurae et argumenti, formulas communes —, singulas cum utroque loco, genere, fiducia et explicatione, ac denique iudicium universum scribat.",
      items: [
        { label: "Quid mittatur", text: "Si “Analysin in locis et apparatu ICoMa fundare (commendatur)” electum est (post collationem praesto): duo textus, uterque usque ad 12 000 litteras, et testimonia ICoMa — summa collationis et loci paralleli maxime significantes, non plures quam 25 (ex informatione verborum communium ordinati), singuli cum utroque loco et apparatu, omnino usque ad 14 000 litteras. Sine hac optione: uterque textus usque ad 30 000 litteras. Textus longiores truncantur, idque exemplari dicitur. Nomina testium non mittuntur.", colorClass: "blue" },
        { label: "Quando fiat", text: "Cum “Analysin intertextualem per AI exsequere” premis: singulae petitiones ad singulos praebitores qui clavem habent, ut plura exemplaria inter se comparari possint. Aliter nihil mittitur, nisi “Post singulas collationes sponte exsequere” eligis (exstinctum, donec eligis; in hoc navigatro memoratur): tum, dum haec tabula aperta est et clavis posita, analysis iterum fit, iterumque imputatur, quotiens collatio fit aut ex Historia oneratur; comparatio per nexum aperta etiam tum exspectat dum ipse conferas aut analysin exsequaris. Sine hac optione tabula indicat, si post analysin ostensam collatio iterum facta est. “Desiste” cursum sistit.", colorClass: "green" },
        { label: "Clavis et petitiones", text: "Clavis in memoria huius tabulae servatur; si “Claves in hac tabula navigatri retine (sessionStorage)” electum est, etiam in repositorio sessionis huius tabulae, quod navigatrum tabula clausa exhaurit. Numquam in repositorio perpetuo servatur. In hoc situ petitiones per translationem situs ad praebitorem mittuntur, quae nec clavem nec textus servat. Praebitor pro singulis petitionibus rationi tuae pretium imputat.", colorClass: "amber" },
        { label: "Eventum legere", text: "Lectio exemplaris interpretatio est probanda, non mensura: locus perperam citari aut necessitudo fingi potest, et fiducia est aestimatio ipsius exemplaris, non probabilitas ab ICoMa computata. Singulos locos cum textibus et cum locis parallelis ab ICoMa inventis confer. Analysis ultima in relationes, librum Excel et JSON inseritur, quae per “Exportatio” (clavis E) fiunt.", colorClass: "gray" },
      ],
      tip: "“API proba” clavem et exemplar ante cursum probat; “↻ Indicem arcesse” exemplaria ostendit quibus clavis tua uti potest. Responsum lingua interfaciei scribitur, nisi alia sub “Lingua eventus:” eligitur. Signum “?” iuxta subtitulum octo genera explicat.",
    },
    aiIntertextualityMethod: {
      title: "Genera analysis per AI",
      body: "Quaeque necessitudo ab exemplari nuntiata in unum ex octo generibus infra positis ponitur, quae exemplari cum brevibus definitionibus dantur (distinctiones usitatae studiorum intertextualium). Genus, sicut fiducia, iudicium exemplaris est, non ICoMa: idem par uni exemplari citatio, alteri paraphrasis videri potest; lege igitur explicationem adiunctam.",
    },
  },
  it: {
    aiIntertextuality: {
      title: "Analisi dell’intertestualità con IA",
      body: "Una lettura facoltativa dei due testimoni da parte di un grande modello linguistico, accanto ai risultati di ICoMa stesso. La collazione si svolge in questo browser e non richiede chiavi; l’analisi con IA richiede una chiave API di Claude (Anthropic), Gemini (Google), ChatGPT (OpenAI) o OpenRouter (che inoltra la richiesta al fornitore del modello scelto lì). Al modello si chiede di elencare le relazioni che vede tra α e β — citazioni, allusioni, echi, parafrasi, paralleli strutturali e tematici, formule comuni —, ciascuna con i due passi, una categoria, un grado di confidenza e una spiegazione, e di concludere con una valutazione complessiva.",
      items: [
        { label: "Che cosa viene inviato", text: "Con «Basa l’analisi sui passi e sull’apparato di ICoMa (consigliato)», disponibile dopo una collazione: i due testi, ciascuno fino a 12.000 caratteri, e le prove di ICoMa — un riepilogo della collazione e al massimo i 25 paralleli più significativi (ordinati per l’informazione portata dalle parole comuni), ciascuno con i due passi e il suo apparato, fino a 14.000 caratteri in tutto. Senza l’opzione: ciascun testo fino a 30.000 caratteri. I testi più lunghi vengono troncati, e il modello ne è informato. I nomi dei testimoni non vengono inviati.", colorClass: "blue" },
        { label: "Quando viene eseguita", text: "Quando premi «Avvia l'analisi dell'intertestualità con IA»: una richiesta a ciascun fornitore che ha una chiave, così che più modelli si possano confrontare affiancati. Altrimenti non viene inviato nulla, a meno che tu non selezioni «Esegui di nuovo dopo ogni collazione» (disattivato finché non lo selezioni; ricordato in questo browser): allora, finché questo pannello è aperto e una chiave è impostata, l’analisi viene ripetuta, e addebitata di nuovo, ogni volta che una collazione viene eseguita o caricata dalla Cronologia; un confronto aperto da un link attende comunque che tu collazioni o avvii l’analisi. Senza l’opzione, il pannello segnala quando la collazione è stata eseguita di nuovo dopo l’analisi mostrata. «Annulla» interrompe un’esecuzione.", colorClass: "green" },
        { label: "La chiave e le richieste", text: "La chiave resta nella memoria di questa scheda; con «Ricorda le chiavi in questa scheda (sessionStorage)» anche nella memoria di sessione della scheda, che il browser svuota quando la scheda viene chiusa. Non è mai conservata in una memoria permanente. Su questo sito le richieste passano per il relay del sito, che le inoltra al fornitore e non conserva né la chiave né i testi. Il fornitore addebita ogni richiesta al tuo account.", colorClass: "amber" },
        { label: "Leggere il risultato", text: "La lettura del modello è un’interpretazione da verificare, non una misura: un passo può essere citato in modo errato o una relazione inventata, e il grado di confidenza è la stima del modello stesso, non una probabilità calcolata da ICoMa. Confronta ogni passo con i testi e con i paralleli trovati da ICoMa. L’ultima analisi entra nei rapporti, nella cartella Excel e nel JSON prodotti con «Esporta» (tasto E).", colorClass: "gray" },
      ],
      tip: "«Prova API» verifica chiave e modello prima di un’esecuzione; «↻ Recupera elenco» mostra i modelli che la tua chiave può usare. La risposta è scritta nella lingua dell’interfaccia, a meno che non se ne scelga un’altra in «Lingua di uscita:». Il «?» accanto al sottotitolo spiega le otto categorie.",
    },
    aiIntertextualityMethod: {
      title: "Categorie dell’analisi con IA",
      body: "Ogni relazione segnalata dal modello è assegnata a una delle otto categorie qui sotto, che vengono date al modello con brevi definizioni (le distinzioni consuete degli studi sull’intertestualità). La categoria, come il grado di confidenza, è un giudizio del modello, non di ICoMa: la stessa coppia può essere una citazione per un modello e una parafrasi per un altro; leggi quindi la spiegazione accanto.",
    },
  },
};

/**
 * Help on three panels of the results whose “?” was never shown (3.14.6): the synopsis and critical apparatus, the
 * Findings and the match table took a `help` prop that App.tsx did not fill. Written from the components
 * (SynopsisPanel, FindingsPanel, MatchTable, insights.ts, textDiff.ts); the labels quoted are those of the interface
 * in each language.
 */
const panelTopics: Record<Language, Record<string, HelpTopic>> = {
  en: {
    synopsis: {
      title: 'Synopsis and critical apparatus',
      body: 'Every parallel passage among the matches shown, compared word by word. Words are compared as the collation compared them: case, accents and supralinear strokes do not make two words different, but such differences are shown as orthographic variants. Synopsis sets the wording of each passage in α and in β side by side (one above the other on a narrow screen) and marks every difference; Apparatus gives the same differences as a negative apparatus with α as base text, as in an edition: an entry only where β differs, keyed to α’s place — the verse, section or line where α has them, with a raised numeral when the word recurs in that place (et², the second et of the verse), else the word number, which the tooltip of each place gives in any case.',
      items: [
        { label: 'Reading a passage', text: 'Each passage is headed by its number (§, counted in the order of α), its places in α and β (verse, section or line where the witness has them, else word numbers), the agreement of its words, the information the two wordings share in bits (rare words weigh more than common ones) and, with SIA, its E-value. “formulaic?” marks a passage of few and frequent shared words, which may be a common formula rather than a sign of dependence. Point at a marked word for the kind of its difference. “Show in reader →” takes the passage to the parallel text reader; “✦ AI commentary” asks your AI provider for translations and an assessment of each variant (with a key only).', colorClass: 'blue' },
        { label: 'Kinds of difference', text: 'Substitutions: β reads another word — spelling (phonetic: the same once vowel interchange, iotacism, aspirates or doubled letters are set aside), word form (another form of the same word) or lexical (another word). Transpositions: the same words in another order. om. in β and add. in β: words of α that β lacks, words of β that α lacks. Orthographic: the same word spelled otherwise. The chips above the list count the entries of each kind and hide or show them; in Synopsis, Identical shows the passages without any difference. An omission or addition that a mechanical cause would explain — an eye-skip between similar endings or beginnings (homoeot., homoeoarct.), a repeated word written once or twice (haplogr., dittogr.) — is marked as a possibility, not a proof.', colorClass: 'amber' },
        { label: 'Order', text: 'α order lists the passages as they stand in α (the § numbers always follow this order); Significance puts first the passages whose shared words carry the most information; Extent puts first the longest passages, weighted by their similarity.', colorClass: 'green' },
        { label: 'Copy and download', text: 'Copy apparatus and Download .txt give the apparatus as plain text, headed by the names of the witnesses and the version of ICoMa, with the kinds of difference that are switched on. They can be used once every passage has been compared: long comparisons run in the background, the passages on screen first. The reports (Export, key E) contain the synopsis and the apparatus as well.', colorClass: 'gray' },
      ],
      tip: 'The synopsis follows the filter above the views: filter by a phrase, a place or a verdict to read only those passages. The key under the buttons explains the marks: dotted underline, same word in another spelling; yellow, variant reading; violet, transposition; blue and brown underline, only in α or only in β; ⁁, where text of the other witness stands.',
    },
    findings: {
      title: 'Findings',
      body: 'A read-out of the matches shown at the level of passages: overlapping and neighbouring matches are merged into parallel passages, which the tiles and the four lists describe. Everything here is computed from the matches that pass the filter above the views (similarity, phrase or place, verdict), so a filter changes the findings too; the line beside the lists says from how many matches.',
      items: [
        { label: 'The tiles', text: 'Parallel passages, and how many matches were merged into them. Order preserved: the share of the parallel text (by its length in α) that lies on the longest chain of passages standing in the same order in both witnesses, with Kendall’s τ over the starts of all passages (1: the same order throughout; 0: no relation; −1: reversed). Transposed passages: those off that chain. Unique to α and Unique to β: the share of each witness that no match touches. Longest parallel: its length in words and its place in α.', colorClass: 'blue' },
        { label: 'Index locorum', text: 'Every passage by its place in one witness — By α → β or By β → α — with the corresponding places in the other and the highest similarity. Places are cited by the witness’s own references (a verse 1:3, a section § 5, a line), by word numbers where the witness has no line breaks; a passage that runs through several verses is entered under each. Copy table pastes into Word or a spreadsheet; ↓ CSV saves the index.', colorClass: 'green' },
        { label: 'Transpositions', text: 'The passages off the longest order-preserving chain, the longest first. Drift is how far a passage has moved, as a share of the text — earlier in β or later in β. Material that one witness repeats appears here too.', colorClass: 'amber' },
        { label: 'Unique material and formulae', text: 'Unique material lists the longest stretches of each witness that no match touches (three words or more): additions, omissions, or material from another source. Recurring formulae lists phrases matched more than once in at least one witness — formulae, refrains, stock expressions — with the number of their occurrences in α and in β.', colorClass: 'gray' },
      ],
      tip: 'A place in the index, or a row of the transpositions or the formulae, selects its match in every view (the reader, the gallery, the figures). “Match table & export →” opens the table of all matches.',
    },
    matchTable: {
      title: 'Match table',
      body: 'Every match shown, one row each, in the order of the gallery: # is the place of a match in that order, set by the sort menu beside the filter above the views. The columns give the similarity, the places in α and β, the length and both wordings. The table follows the filter and stays quick with tens of thousands of rows, since only the rows in view are drawn.',
      items: [
        { label: 'Sorting', text: 'Click a column heading to sort by it, and again to reverse the order; ▲ or ▼ marks the column. Similarity and length begin with the largest; the wordings sort alphabetically, without regard to case and accents. Sorting the table does not change the order of the gallery.', colorClass: 'green' },
        { label: 'Selecting', text: 'Click a row to select its match in every view (the reader, the gallery, the figures); the selected row is red. In the table (reached with Tab), ↓ and ↑ select the next and the previous row, and a match selected elsewhere is scrolled into view. A verdict you have given stands before the number.', colorClass: 'blue' },
        { label: 'On a phone', text: 'On a narrow screen (below 640 px, as on a phone) each match is a card with the same items: the verdict and #, Sim. (with the E-value under SIA, which wide screens give in the tooltip), Len., α pos. and β pos., and both wordings, marked α and β. Sort by above the cards chooses the order — # (order of the gallery), Similarity, Place in α, Place in β, Length, Wording of α, Wording of β — and the button beside it (Ascending, Descending) reverses it. Fifty cards are shown at a time; “Show 50 more” adds the next. A tap selects the card’s match; ↓ and ↑ move from card to card.', colorClass: 'gray' },
        { label: 'Places and length', text: 'α pos. and β pos. cite each match as the cards do — verse, section or line where the witness has them, else the word numbers counted from 1, which the tooltip gives in any case. Len. is the length in words of α. With SIA, the tooltip of the similarity gives the E-value and the score in bits.', colorClass: 'gray' },
        { label: 'Export', text: 'CSV · matches, Excel and TEI XML save at once the matches that pass the current filter; Export … opens every format (reports, data, edition, figures, everything in one package), as the key E does.', colorClass: 'amber' },
      ],
      tip: 'To find a place quickly, type it in the filter above the views (1:3, β 3:16): the table then holds only its matches.',
    },
  },
  ja: {
    synopsis: {
      title: 'シノプシスと校勘注',
      body: '表示中の一致に含まれるすべての並行箇所を、語ごとに比べます。語は照合と同じ基準で比べられ、大文字・小文字、アクセント、上線の有無は語の違いとしませんが、そうした違いは表記の差として示されます。「シノプシス」は各並行箇所の α と β の文言を左右に並べ（幅の狭い画面では上下に並びます）、すべての違いに印を付けます。「校勘注」は同じ違いを、校訂本と同じく α を底本とする消極的校勘注として示します。β が異なる箇所にだけ項目があり、位置は α の典拠（章節・段落・行の番号）で示します。同じ箇所に同じ語が繰り返し現れるときは、何番目のものかを上付き数字で添えます（et² は、その節の 2 番目の et）。改行のないテクストでは語番号で示し、語番号は各箇所にポインタを合わせると常に表示されます。',
      items: [
        { label: '並行箇所の見方', text: '各並行箇所の見出しには、番号（§、α の順に数えます）、α と β での箇所（証拠文本に節・段・行の番号があればそれ、なければ語番号）、語の一致率、二つの文言が共有する情報量（ビット。稀な語ほど重く数えます）、SIA では E 値が並びます。「定型句？」は、共有する語が少なく頻出語ばかりの並行箇所に付き、直接の依存関係ではなく、ありふれた定型句である可能性を示します。印の付いた語にポインターを重ねると、その違いの種類が表示されます。「リーダーで表示 →」でその箇所を対照テクスト・リーダーに表示し、「✦ AI 注解」で AI の提供元に訳と各異読の評価を求めます（キーを設定した場合のみ）。', colorClass: 'blue' },
        { label: '違いの種類', text: '「置換」は β が別の語を読むもので、綴り（音韻的：母音の交替、イオタシズム、帯気音、重子音などを除けば同じ）、語形（同じ語の別の形）、語彙（別の語）に分かれます。「語順の入れ替え」は同じ語が別の順に並ぶもの、「β で欠落（om.）」と「β で付加（add.）」は β にない α の語と α にない β の語、「表記の差」は同じ語の別の綴りです。一覧の上のチップは種類ごとの項目数を示し、クリックで表示・非表示を切り替えます。「シノプシス」では「完全一致」で違いのない並行箇所も表示できます。欠落や付加が機械的な原因、すなわち似た語尾・語頭による目移り（homoeot.、homoeoarct.）や、重複する語の脱落・重複（haplogr.、dittogr.）で説明できる場合には印を付けますが、可能性を示すもので、断定ではありません。', colorClass: 'amber' },
        { label: '並べ方', text: '「α の順」は並行箇所を α に現れる順に並べます（§ の番号は常にこの順です）。「有意性順」は共有する語の情報量が多いものから、「規模順」は長いものから（類似度で重み付けして）並べます。', colorClass: 'green' },
        { label: 'コピーとダウンロード', text: '「校勘注をコピー」と「.txt をダウンロード」は、校勘注をプレーンテキストで出力します。冒頭に証拠文本の名前と ICoMa の版を記し、表示をオンにしている種類の違いだけを含めます。すべての並行箇所の比較が終わると使えます（長い比較は、画面に見えている箇所から順に裏で進みます）。シノプシスと校勘注は、「出力」（キー E）で作る報告書にも含まれます。', colorClass: 'gray' },
      ],
      tip: 'シノプシスは表示の上にある絞り込みに従います。語句・箇所・判定で絞り込めば、その並行箇所だけを読めます。ボタンの下の凡例が印の意味を示します：点線の下線は同語・綴りの違い、黄色は異読、紫は語順の入れ替え、青と茶色の下線は α のみ・β のみ、⁁ はもう一方の証拠文本にのみある語の位置です。',
    },
    findings: {
      title: '所見',
      body: '表示中の一致を並行箇所の単位で読み取ったものです。重なり合う一致や隣り合う一致を並行箇所にまとめ、上のタイルと四つの一覧でそれを示します。ここに示すものはすべて、表示の上にある絞り込み（類似度・語句や箇所・判定）を通った一致から計算されるため、絞り込みを変えると所見も変わります。一覧の横の行に、いくつの一致から計算したかを示します。',
      items: [
        { label: 'タイル', text: '「並行箇所」はその数と、まとめられた一致の数です。「順序の保存率」は、並行箇所のうち（α での長さで数えて）両方の証拠文本で同じ順に並ぶ最長の連鎖に乗る割合で、すべての並行箇所の開始位置についてのケンドールの τ を添えます（1：全体が同じ順、0：無関係、−1：逆順）。「転置された一節」はその連鎖から外れた並行箇所、「α のみ」「β のみ」は各証拠文本のうちどの一致にも含まれない部分の割合、「最長の並行箇所」はその長さ（語数）と α での箇所です。', colorClass: 'blue' },
        { label: '箇所索引', text: 'すべての並行箇所を一方の証拠文本での箇所の順に（「α 順（α → β）」または「β 順（β → α）」）、他方での対応箇所と最高の類似度を添えて示します。箇所は証拠文本自身の番号（節 1:3、段 § 5、行）で示し、改行のない証拠文本では語番号で示します。複数の節にまたがる並行箇所は各節の下に掲げます。「表をコピー」で Word や表計算ソフトに貼り付けられ、「↓ CSV」で保存できます。', colorClass: 'green' },
        { label: '転置', text: '順序を保つ最長の連鎖から外れた並行箇所を、長いものから示します。「ドリフト」は箇所が動いた距離をテクスト全体に対する割合で表し、「β で前方へ」「β で後方へ」と示します。一方の証拠文本が繰り返す部分もここに現れます。', colorClass: 'amber' },
        { label: '固有部分と反復定型句', text: '「固有部分」は、各証拠文本のうちどの一致にも含まれない最長の部分（3 語以上）で、付加、欠落、あるいは別の典拠に由来する部分にあたります。「反復定型句」は、少なくとも一方の証拠文本で 2 回以上一致した句（定型句、リフレイン、慣用表現）を、α と β での出現回数とともに示します。', colorClass: 'gray' },
      ],
      tip: '箇所索引の箇所、転置や反復定型句の行をクリックすると、その一致がすべての表示（リーダー、ギャラリー、図）で選ばれます。「マッチ表とエクスポート →」ですべての一致の表を開きます。',
    },
    matchTable: {
      title: 'マッチ表',
      body: '表示中のすべての一致を 1 行ずつ、ギャラリーと同じ順に示します。「#」はその順での番号で、順は表示の上の絞り込み欄の横にある並べ替えメニューで決まります。各列は類似度、α と β での位置、長さ、両方の文言です。表は絞り込みに従い、見えている行だけを描くため、数万行でも軽く動きます。',
      items: [
        { label: '並べ替え', text: '列の見出しをクリックするとその列で並べ替え、もう一度クリックすると逆順になります。▲・▼ が並べ替えた列を示します。類似度と長さは大きいものから始まり、文言は大文字・小文字やアクセントを区別せず文字の順に並びます。表を並べ替えても、ギャラリーの順は変わりません。', colorClass: 'green' },
        { label: '選択', text: '行をクリックすると、その一致がすべての表示（リーダー、ギャラリー、図）で選ばれ、選んだ行は赤く示されます。表の中で（Tab で移動）↓ と ↑ を押すと、次・前の行を選べます。ほかの場所で選んだ一致は、表の中で見える位置までスクロールされます。付けた判定は番号の前に表示されます。', colorClass: 'blue' },
        { label: 'スマートフォンでは', text: '幅の狭い画面（640 px 未満、スマートフォンなど）では、各一致を同じ項目のカードで示します。判定と「#」、「類似度」（SIA では E 値も。広い画面ではツールチップに出るもの）、「長さ」、「α 位置」と「β 位置」、α・β の印を付けた両方の文言です。カードの上の「並べ替え」で順を選び（「#（ギャラリーの順）」「類似度」「α 位置」「β 位置」「長さ」「α 本文」「β 本文」）、横のボタン（「昇順」「降順」）で逆にします。カードは 50 件ずつ表示し、「さらに 50 件表示」で次を加えます。カードをタップするとその一致が選ばれ、↓ と ↑ でカードからカードへ移ります。', colorClass: 'gray' },
        { label: '位置と長さ', text: '「α 位置」「β 位置」はカードと同じく、証拠文本に節・段・行の番号があればそれで、なければ 1 から数えた語番号で示します（語番号はツールチップに常に示されます）。「長さ」は α の語数です。SIA では、類似度のツールチップに E 値とビット単位のスコアが示されます。', colorClass: 'gray' },
        { label: '書き出し', text: '「CSV · マッチ」「Excel」「TEI XML」は、現在の絞り込みを通った一致をすぐに保存します。「出力 …」はすべての形式（報告書、データ、校訂、図、すべてを一つにまとめたパッケージ）を開きます。キー E でも同じです。', colorClass: 'amber' },
      ],
      tip: '特定の箇所を探すには、表示の上の絞り込み欄に箇所（1:3、β 3:16 など）を入力してください。表にはその箇所の一致だけが残ります。',
    },
  },
  zh: {
    synopsis: {
      title: '对照与校勘记',
      body: '逐词比较当前所显示匹配中的每一处平行段落。词的比较标准与校勘相同：大小写、重音符号和字母上方的横线不算作不同的词，但这类差别会作为书写差异标出。“对照”把每处平行段落在 α 与 β 中的文字左右并列（窄屏上下排列），并标出每一处差别；“校勘记”以 α 为底本，按校勘本的做法，把同样的差别写成消极校勘记：只在 β 有异之处出条，以 α 的出处（节、段或行编号）标明位置；同一出处中重复出现的词，加上标数字标明是第几次出现（et² 即该节的第二个 et）。无换行的文本用词序号；指针停在出处上总会显示词序号。',
      items: [
        { label: '如何阅读一处段落', text: '每处段落的标题依次给出：编号（§，按 α 的顺序编号）、在 α 和 β 中的出处（证据文本有节、段、行编号时用编号，否则用词序号）、词的一致率、两段文字共有的信息量（以比特计，罕见词的权重大于常见词），使用 SIA 时还有 E 值。“套语？”标在共有词少而多为常用词的段落上，表示它可能是通行的套语，而非直接依存的迹象。把指针移到带标记的词上，可看到该差别的类型。“在阅读器中显示 →”在平行文本阅读器中打开该段落；“✦ AI 注释”请您的 AI 服务商提供译文及各异文的评价（仅在设置了密钥时）。', colorClass: 'blue' },
        { label: '差别的类型', text: '“替换”：β 读作另一个词，分为拼写（语音的：撇开元音交替、i 音化、送气音、双写字母等即相同）、词形（同一词的另一形式）和词汇（另一个词）。“语序互换”：相同的词顺序不同。“β 脱文（om.）”和“β 衍文（add.）”：β 缺少的 α 之词，α 所无的 β 之词。“书写差异”：同一个词的不同写法。列表上方的标签显示各类条目的数量，点击可显示或隐藏；在“对照”中，“完全一致”可显示没有任何差别的段落。脱文或衍文若可用机械成因解释——因相似词尾或词首而跳读（homoeot.、homoeoarct.），重复词少写或多写（haplogr.、dittogr.）——会加以标注，但仅表示可能性，并非定论。', colorClass: 'amber' },
        { label: '排列顺序', text: '“按 α 顺序”按段落在 α 中出现的顺序排列（§ 编号始终依此顺序）；“按显著性”把共有词信息量最大的段落排在前面；“按规模”把最长的段落排在前面（以相似度加权）。', colorClass: 'green' },
        { label: '复制与下载', text: '“复制校勘记”和“下载 .txt”以纯文本输出校勘记，开头注明证据文本的名称和 ICoMa 的版本，只包含当前开启的差别类型。所有段落比较完毕后方可使用：较长的比较在后台进行，先比较屏幕上可见的段落。用“导出”（快捷键 E）生成的报告中也包含对照与校勘记。', colorClass: 'gray' },
      ],
      tip: '对照遵循视图上方的筛选：按短语、出处或评判筛选，即可只读这些段落。按钮下方的图例说明各种标记：虚线下划线为同词异写，黄色为异文，紫色为语序互换，蓝色与棕色下划线为仅见于 α、仅见于 β，⁁ 为仅见于另一证据文本的文字的位置。',
    },
    findings: {
      title: '发现',
      body: '在段落层面解读当前显示的匹配：重叠或相邻的匹配合并为平行段落，上方的统计卡片和四个列表对其加以描述。这里的一切都根据通过视图上方筛选（相似度、短语或出处、评判）的匹配计算，因此筛选也会改变这些发现；列表旁的一行说明计算所依据的匹配数。',
      items: [
        { label: '统计卡片', text: '“平行段落”：段落数及合并入其中的匹配数。“顺序保持”：平行文本中（按其在 α 中的长度计）位于两证据文本中顺序一致的最长段落链上的比例，并给出所有段落起点的肯德尔 τ（1：顺序完全一致；0：无关；−1：完全相反）。“错位段落”：不在该链上的段落。“α 独有”和“β 独有”：各证据文本中不属于任何匹配的部分所占比例。“最长平行段落”：其长度（词数）及在 α 中的出处。', colorClass: 'blue' },
        { label: '出处索引', text: '按一个证据文本中的出处排列每处段落——“按 α（α → β）”或“按 β（β → α）”——并给出另一证据文本中的对应出处和最高相似度。出处用证据文本自身的编号（节 1:3、段 § 5、行）表示；证据文本没有换行时用词序号。跨越数节的段落在每一节下都列出。“复制表格”可粘贴到 Word 或电子表格中；“↓ CSV”保存索引。', colorClass: 'green' },
        { label: '错位', text: '不在保持顺序的最长链上的段落，按长度由长到短排列。“漂移”表示段落移动的距离占全文的比例——“在 β 中提前”或“在 β 中推后”。某一证据文本重复的内容也会出现在这里。', colorClass: 'amber' },
        { label: '独有内容与反复套语', text: '“独有内容”列出各证据文本中不属于任何匹配的最长片段（三个词以上）：增文、脱文，或出自其他来源的内容。“反复套语”列出至少在一个证据文本中匹配两次以上的短语——套语、叠句、惯用语——并给出其在 α 和 β 中的出现次数。', colorClass: 'gray' },
      ],
      tip: '点击索引中的出处，或错位、反复套语中的一行，即可在所有视图（阅读器、匹配库、图表）中选中该匹配。“匹配表与导出 →”打开全部匹配的表格。',
    },
    matchTable: {
      title: '匹配表',
      body: '当前显示的每个匹配各占一行，顺序与匹配库相同：“#”是匹配在该顺序中的序号，顺序由视图上方筛选框旁的排序菜单决定。各列依次为相似度、在 α 和 β 中的位置、长度和两段文字。表格遵循筛选；由于只绘制可见的行，即使有数万行也运行流畅。',
      items: [
        { label: '排序', text: '点击列标题即按该列排序，再次点击则顺序反转；▲ 或 ▼ 标出所排序的列。相似度和长度从大到小开始；文字按字母顺序排列，不区分大小写和重音。对表格排序不会改变匹配库的顺序。', colorClass: 'green' },
        { label: '选择', text: '点击一行，即在所有视图（阅读器、匹配库、图表）中选中该匹配，选中的行显示为红色。在表格中（用 Tab 键进入）按 ↓ 和 ↑ 可选择下一行和上一行；在其他地方选中的匹配会滚动到可见位置。您所作的评判显示在序号之前。', colorClass: 'blue' },
        { label: '在手机上', text: '在窄屏上（宽度不足 640 px，如手机），每个匹配显示为一张卡片，项目与表格相同：评判与“#”、“相似度”（使用 SIA 时还有 E 值，宽屏上它显示在工具提示中）、“长度”、“α 位置”和“β 位置”，以及标有 α 和 β 的两段文字。卡片上方的“排序方式”选择顺序（“#（匹配库的顺序）”“相似度”“α 位置”“β 位置”“长度”“α 文本”“β 文本”），旁边的按钮（“升序”“降序”）将其反转。卡片每次显示 50 张，“再显示 50 个”加入后面的卡片。点击卡片即选中其匹配；↓ 和 ↑ 在卡片之间移动。', colorClass: 'gray' },
        { label: '位置与长度', text: '“α 位置”和“β 位置”与卡片一样引用每个匹配：证据文本有节、段、行编号时用编号，否则用从 1 起算的词序号（提示框中总会给出词序号）。“长度”为 α 的词数。使用 SIA 时，相似度的提示框给出 E 值和以比特计的得分。', colorClass: 'gray' },
        { label: '导出', text: '“CSV · 匹配”、“Excel”和“TEI XML”立即保存通过当前筛选的匹配；“导出 …”打开所有格式（报告、数据、校勘本、图表，以及汇总一切的数据包），快捷键 E 亦然。', colorClass: 'amber' },
      ],
      tip: '要快速找到某一出处，可在视图上方的筛选框中输入出处（如 1:3、β 3:16）：表格中便只留下该处的匹配。',
    },
  },
  ko: {
    synopsis: {
      title: '대조표와 교감 주석',
      body: '표시 중인 일치에 포함된 모든 병행 구절을 단어 단위로 비교합니다. 단어는 대조와 같은 기준으로 비교되어 대소문자, 악센트, 위줄은 단어의 차이로 보지 않지만, 그런 차이는 표기 차이로 표시됩니다. "대조표"는 각 병행 구절의 α와 β 문구를 좌우로 나란히 놓고(좁은 화면에서는 위아래) 모든 차이를 표시합니다. "교감 주석"은 같은 차이를 교정본처럼 α를 저본으로 하는 소극적 교감 주석으로 보여 줍니다. β가 다른 곳에만 항목이 있으며, 위치는 α의 전거(장절·단락·행 번호)로 나타냅니다. 같은 위치에 같은 단어가 되풀이되면 몇 번째인지를 위첨자 숫자로 덧붙입니다(et²는 그 절의 두 번째 et). 줄바꿈이 없는 텍스트는 단어 번호로 나타내며, 각 위치에 포인터를 올리면 단어 번호가 늘 표시됩니다.',
      items: [
        { label: '구절 읽는 법', text: '각 구절의 머리에는 번호(§, α 순서로 셈), α와 β에서의 위치(증거 텍스트에 절·단락·행 번호가 있으면 그 번호, 없으면 단어 번호), 단어의 일치율, 두 문구가 공유하는 정보량(비트, 드문 단어일수록 무겁게 셈), SIA에서는 E값이 표시됩니다. "정형구?"는 공유하는 단어가 적고 대부분 흔한 단어인 구절에 붙으며, 직접적 의존이 아니라 흔한 정형구일 가능성을 나타냅니다. 표시된 단어에 포인터를 올리면 그 차이의 종류가 나타납니다. "리더에서 보기 →"는 그 구절을 대조 텍스트 리더에 표시하고, "✦ AI 주해"는 AI 제공자에게 번역과 각 이독에 대한 평가를 요청합니다(키를 설정한 경우에만).', colorClass: 'blue' },
        { label: '차이의 종류', text: '"대체"는 β가 다른 단어를 읽는 경우로, 철자(음운적: 모음 교체, 이오타시즘, 기식음, 겹자음 등을 제외하면 같음), 어형(같은 단어의 다른 형태), 어휘(다른 단어)로 나뉩니다. "어순 도치"는 같은 단어가 다른 순서로 놓인 경우, "β 결락 (om.)"과 "β 추가 (add.)"는 β에 없는 α의 단어와 α에 없는 β의 단어, "표기 차이"는 같은 단어의 다른 철자입니다. 목록 위의 칩은 종류별 항목 수를 보여 주며 클릭하면 표시하거나 숨깁니다. "대조표"에서는 "완전 일치"로 차이가 없는 구절도 표시할 수 있습니다. 결락이나 추가가 기계적 원인, 곧 비슷한 어미·어두로 인한 건너뛰기(homoeot., homoeoarct.)나 반복어의 누락·중복(haplogr., dittogr.)으로 설명될 수 있으면 표시하지만, 가능성일 뿐 단정은 아닙니다.', colorClass: 'amber' },
        { label: '정렬 순서', text: '"α 순서"는 구절을 α에 나오는 순서로 나열합니다(§ 번호는 항상 이 순서를 따릅니다). "유의성순"은 공유 단어의 정보량이 큰 구절부터, "규모순"은 긴 구절부터(유사도로 가중하여) 나열합니다.', colorClass: 'green' },
        { label: '복사와 다운로드', text: '"교감 주석 복사"와 ".txt 다운로드"는 교감 주석을 일반 텍스트로 내보냅니다. 첫머리에 증거 텍스트의 이름과 ICoMa의 버전을 적고, 켜 둔 종류의 차이만 담습니다. 모든 구절의 비교가 끝나면 사용할 수 있습니다(긴 비교는 화면에 보이는 구절부터 백그라운드에서 진행됩니다). "내보내기"(키 E)로 만드는 보고서에도 대조표와 교감 주석이 들어 있습니다.', colorClass: 'gray' },
      ],
      tip: '대조표는 보기 위쪽의 필터를 따릅니다. 구·위치·판정으로 거르면 해당 구절만 읽을 수 있습니다. 버튼 아래의 범례가 표시의 뜻을 알려 줍니다: 점선 밑줄은 같은 단어·다른 철자, 노란색은 이독, 보라색은 어순 도치, 파란색과 갈색 밑줄은 α에만·β에만, ⁁는 다른 증거 텍스트에만 있는 말의 자리입니다.',
    },
    findings: {
      title: '발견 사항',
      body: '표시 중인 일치를 구절 단위로 읽어 낸 것입니다. 겹치거나 이웃한 일치를 병행 구절로 묶고, 위의 타일과 네 가지 목록으로 보여 줍니다. 여기의 모든 값은 보기 위쪽의 필터(유사도, 구나 위치, 판정)를 통과한 일치로 계산되므로, 필터를 바꾸면 발견 사항도 바뀝니다. 목록 옆의 줄에 몇 개의 일치로 계산했는지 나옵니다.',
      items: [
        { label: '타일', text: '"병행 구절"은 그 수와 묶인 일치의 수입니다. "순서 보존"은 병행 텍스트 가운데(α에서의 길이로 셈) 두 증거 텍스트에서 같은 순서로 놓인 가장 긴 구절 사슬에 속하는 비율이며, 모든 구절의 시작 위치에 대한 켄달의 τ를 함께 보여 줍니다(1: 전체가 같은 순서, 0: 무관, −1: 역순). "전치된 구절"은 그 사슬에서 벗어난 구절, "α에만"과 "β에만"은 각 증거 텍스트에서 어떤 일치에도 속하지 않는 부분의 비율, "가장 긴 병행 구절"은 그 길이(단어 수)와 α에서의 위치입니다.', colorClass: 'blue' },
        { label: '구절 색인', text: '모든 구절을 한쪽 증거 텍스트에서의 위치 순서로—"α 순(α → β)" 또는 "β 순(β → α)"—다른 쪽의 대응 위치와 최고 유사도와 함께 보여 줍니다. 위치는 증거 텍스트 자체의 번호(절 1:3, 단락 § 5, 행)로, 줄바꿈이 없는 증거 텍스트는 단어 번호로 나타냅니다. 여러 절에 걸친 구절은 각 절 아래에 실립니다. "표 복사"로 Word나 스프레드시트에 붙여 넣을 수 있고, "↓ CSV"로 색인을 저장합니다.', colorClass: 'green' },
        { label: '전치', text: '순서를 보존하는 가장 긴 사슬에서 벗어난 구절을 긴 것부터 보여 줍니다. "이동"은 구절이 옮겨 간 거리를 전체 텍스트에 대한 비율로 나타내며 "β에서 앞으로" 또는 "β에서 뒤로"로 표시합니다. 한쪽 증거 텍스트가 반복하는 부분도 여기에 나타납니다.', colorClass: 'amber' },
        { label: '고유 부분과 반복 정형구', text: '"고유 부분"은 각 증거 텍스트에서 어떤 일치에도 속하지 않는 가장 긴 부분(3단어 이상)으로, 추가·결락 또는 다른 출전에서 온 부분입니다. "반복 정형구"는 적어도 한쪽 증거 텍스트에서 두 번 이상 일치한 구(정형구, 후렴, 관용 표현)를 α와 β에서의 출현 횟수와 함께 보여 줍니다.', colorClass: 'gray' },
      ],
      tip: '색인의 위치나 전치·반복 정형구의 행을 클릭하면 그 일치가 모든 보기(리더, 갤러리, 그림)에서 선택됩니다. "일치 표와 내보내기 →"로 모든 일치의 표를 엽니다.',
    },
    matchTable: {
      title: '일치 표',
      body: '표시 중인 모든 일치를 한 줄씩, 갤러리와 같은 순서로 보여 줍니다. "#"은 그 순서에서의 번호이며, 순서는 보기 위쪽 필터 옆의 정렬 메뉴로 정합니다. 각 열은 유사도, α와 β에서의 위치, 길이, 두 문구입니다. 표는 필터를 따르며, 보이는 줄만 그리므로 수만 줄이어도 가볍게 움직입니다.',
      items: [
        { label: '정렬', text: '열 제목을 클릭하면 그 열로 정렬하고, 다시 클릭하면 순서가 뒤집힙니다. ▲ 또는 ▼가 정렬한 열을 나타냅니다. 유사도와 길이는 큰 것부터 시작하고, 문구는 대소문자와 악센트를 구별하지 않고 문자 순으로 정렬됩니다. 표를 정렬해도 갤러리의 순서는 바뀌지 않습니다.', colorClass: 'green' },
        { label: '선택', text: '줄을 클릭하면 그 일치가 모든 보기(리더, 갤러리, 그림)에서 선택되고, 선택한 줄은 빨갛게 표시됩니다. 표 안에서(Tab으로 이동) ↓와 ↑를 누르면 다음 줄과 이전 줄을 선택합니다. 다른 곳에서 선택한 일치는 표 안에서 보이는 위치로 스크롤됩니다. 내린 판정은 번호 앞에 표시됩니다.', colorClass: 'blue' },
        { label: '스마트폰에서', text: '폭이 좁은 화면(640 px 미만, 스마트폰 등)에서는 각 일치를 같은 항목의 카드로 보여 줍니다. 판정과 "#", "유사도"(SIA에서는 E값도. 넓은 화면에서는 툴팁에 나오는 것), "길이", "α 위치"와 "β 위치", α·β 표시를 붙인 두 문구입니다. 카드 위의 "정렬 기준"으로 순서를 고르고("#(갤러리 순서)", "유사도", "α 위치", "β 위치", "길이", "α 본문", "β 본문"), 옆의 버튼("오름차순", "내림차순")으로 뒤집습니다. 카드는 50개씩 보이며, "50개 더 보기"로 다음 카드를 더합니다. 카드를 누르면 그 일치가 선택되고, ↓와 ↑로 카드 사이를 옮겨 다닙니다.', colorClass: 'gray' },
        { label: '위치와 길이', text: '"α 위치"와 "β 위치"는 카드와 같이, 증거 텍스트에 절·단락·행 번호가 있으면 그 번호로, 없으면 1부터 센 단어 번호로 나타냅니다(단어 번호는 툴팁에 항상 나옵니다). "길이"는 α의 단어 수입니다. SIA에서는 유사도의 툴팁에 E값과 비트 단위 점수가 나옵니다.', colorClass: 'gray' },
        { label: '내보내기', text: '"CSV · 일치", "Excel", "TEI XML"은 현재 필터를 통과한 일치를 바로 저장합니다. "내보내기 …"는 모든 형식(보고서, 데이터, 교정본, 그림, 모든 것을 하나로 묶은 패키지)을 엽니다. 키 E도 같습니다.', colorClass: 'amber' },
      ],
      tip: '특정 위치를 빨리 찾으려면 보기 위쪽의 필터에 위치(1:3, β 3:16 등)를 입력하세요. 표에는 그 위치의 일치만 남습니다.',
    },
  },
  de: {
    synopsis: {
      title: 'Synopse und kritischer Apparat',
      body: 'Jede Parallelpassage unter den gezeigten Treffern, Wort für Wort verglichen. Die Wörter werden verglichen, wie die Kollation sie verglichen hat: Groß- und Kleinschreibung, Akzente und Supralinearstriche machen zwei Wörter nicht verschieden, werden aber als orthographische Varianten angezeigt. „Synopse“ stellt den Wortlaut jeder Passage in α und in β nebeneinander (auf schmalen Bildschirmen untereinander) und markiert jeden Unterschied; „Apparat“ gibt dieselben Unterschiede als negativen Apparat mit α als Basistext, wie in einer Edition: ein Eintrag nur, wo β abweicht, bezogen auf die Stelle in α – Vers, Abschnitt oder Zeile, wo α sie hat, mit einer hochgestellten Ziffer, wenn das Wort an dieser Stelle wiederkehrt (et², das zweite et des Verses), sonst die Wortnummer, die der Tooltip jeder Stelle ohnehin nennt.',
      items: [
        { label: 'Eine Passage lesen', text: 'Über jeder Passage stehen ihre Nummer (§, in der Folge von α gezählt), ihre Stellen in α und β (Vers, Abschnitt oder Zeile, wo der Textzeuge sie hat, sonst Wortnummern), die Übereinstimmung ihrer Wörter, die Information, die beide Wortlaute teilen, in Bit (seltene Wörter wiegen mehr als häufige) und bei SIA ihr E-Wert. „formelhaft?“ kennzeichnet eine Passage aus wenigen und häufigen gemeinsamen Wörtern, die eher eine geläufige Formel als ein Zeichen von Abhängigkeit sein kann. Zeigen Sie auf ein markiertes Wort, um die Art seines Unterschieds zu sehen. „Im Leser zeigen →“ bringt die Passage in den parallelen Textleser; „✦ KI-Kommentar“ bittet Ihren KI-Anbieter um Übersetzungen und eine Beurteilung jeder Variante (nur mit Schlüssel).', colorClass: 'blue' },
        { label: 'Arten von Unterschieden', text: '„Ersetzungen“: β liest ein anderes Wort — Schreibung (lautlich: gleich, sobald Vokalwechsel, Itazismus, Aspiraten oder Doppelkonsonanten beiseitegelassen sind), Wortform (eine andere Form desselben Wortes) oder lexikalisch (ein anderes Wort). „Umstellungen“: dieselben Wörter in anderer Folge. „om. in β“ und „add. in β“: Wörter von α, die β fehlen, und Wörter von β, die α fehlen. „Orthographisch“: dasselbe Wort anders geschrieben. Die Chips über der Liste zählen die Einträge jeder Art und blenden sie aus oder ein; in der Synopse zeigt „Identisch“ die Passagen ohne jeden Unterschied. Eine Auslassung oder Hinzufügung, die eine mechanische Ursache erklären würde — ein Augensprung zwischen ähnlichen Endungen oder Anfängen (homoeot., homoeoarct.), ein wiederholtes Wort einmal oder doppelt geschrieben (haplogr., dittogr.) —, wird als Möglichkeit markiert, nicht als Beweis.', colorClass: 'amber' },
        { label: 'Reihenfolge', text: '„α-Folge“ ordnet die Passagen, wie sie in α stehen (die §-Nummern folgen immer dieser Ordnung); „Signifikanz“ stellt die Passagen voran, deren gemeinsame Wörter die meiste Information tragen; „Umfang“ stellt die längsten Passagen voran, gewichtet nach ihrer Ähnlichkeit.', colorClass: 'green' },
        { label: 'Kopieren und herunterladen', text: '„Apparat kopieren“ und „.txt herunterladen“ geben den Apparat als reinen Text aus, mit den Namen der Textzeugen und der Version von ICoMa am Kopf und mit den eingeschalteten Arten von Unterschieden. Sie stehen bereit, sobald jede Passage verglichen ist: Lange Vergleiche laufen im Hintergrund, die sichtbaren Passagen zuerst. Auch die Berichte (Export, Taste E) enthalten Synopse und Apparat.', colorClass: 'gray' },
      ],
      tip: 'Die Synopse folgt dem Filter über den Ansichten: Filtern Sie nach einer Wendung, einer Stelle oder einem Urteil, um nur diese Passagen zu lesen. Die Legende unter den Schaltflächen erklärt die Zeichen: gepunktet unterstrichen, gleiches Wort, andere Schreibung; gelb, Variante; violett, Umstellung; blau und braun unterstrichen, nur in α oder nur in β; ⁁, Stelle von Text, der nur im anderen Zeugen steht.',
    },
    findings: {
      title: 'Befunde',
      body: 'Eine Auswertung der gezeigten Treffer auf der Ebene der Passagen: Überlappende und benachbarte Treffer werden zu Parallelpassagen zusammengefasst, die die Kacheln und die vier Listen beschreiben. Alles hier wird aus den Treffern berechnet, die den Filter über den Ansichten passieren (Ähnlichkeit, Wendung oder Stelle, Urteil); ein Filter ändert also auch die Befunde. Die Zeile neben den Listen sagt, aus wie vielen Treffern.',
      items: [
        { label: 'Die Kacheln', text: '„Parallelpassagen“ und wie viele Treffer darin zusammengefasst sind. „Reihenfolge erhalten“: der Anteil des parallelen Textes (nach seiner Länge in α), der auf der längsten Kette von Passagen liegt, die in beiden Textzeugen in derselben Folge stehen, dazu Kendalls τ über die Anfänge aller Passagen (1: durchweg dieselbe Folge; 0: kein Zusammenhang; −1: umgekehrt). „Umgestellte Passagen“: die Passagen außerhalb dieser Kette. „Nur in α“ und „Nur in β“: der Anteil jedes Textzeugen, den kein Treffer berührt. „Längste Parallele“: ihre Länge in Wörtern und ihre Stelle in α.', colorClass: 'blue' },
        { label: 'Stellenregister', text: 'Jede Passage nach ihrer Stelle in einem Textzeugen — „Nach α → β“ oder „Nach β → α“ — mit den entsprechenden Stellen im anderen und der höchsten Ähnlichkeit. Die Stellen werden nach den eigenen Angaben des Textzeugen zitiert (ein Vers 1:3, ein Abschnitt § 5, eine Zeile), nach Wortnummern, wo er keine Zeilenumbrüche hat; eine Passage, die über mehrere Verse läuft, steht unter jedem. „Tabelle kopieren“ fügt sich in Word oder eine Tabellenkalkulation ein; „↓ CSV“ speichert das Register.', colorClass: 'green' },
        { label: 'Umstellungen', text: 'Die Passagen außerhalb der längsten ordnungserhaltenden Kette, die längsten zuerst. „Drift“ gibt an, wie weit eine Passage gewandert ist, als Anteil des Textes — „früher in β“ oder „später in β“. Was ein Textzeuge wiederholt, erscheint ebenfalls hier.', colorClass: 'amber' },
        { label: 'Sondergut und Formeln', text: '„Sondergut“ nennt die längsten Abschnitte jedes Textzeugen, die kein Treffer berührt (drei Wörter oder mehr): Zusätze, Auslassungen oder Material aus einer anderen Quelle. „Wiederkehrende Formeln“ nennt Wendungen, die in mindestens einem Textzeugen mehr als einmal getroffen wurden — Formeln, Refrains, stehende Ausdrücke —, mit der Zahl ihrer Vorkommen in α und in β.', colorClass: 'gray' },
      ],
      tip: 'Eine Stelle im Register oder eine Zeile der Umstellungen oder der Formeln wählt ihren Treffer in jeder Ansicht (Leser, Galerie, Abbildungen). „Treffertabelle & Export →“ öffnet die Tabelle aller Treffer.',
    },
    matchTable: {
      title: 'Treffertabelle',
      body: 'Jeder gezeigte Treffer in einer Zeile, in der Ordnung der Galerie: # ist die Stelle eines Treffers in dieser Ordnung, die das Sortiermenü neben dem Filter über den Ansichten festlegt. Die Spalten geben die Ähnlichkeit, die Stellen in α und β, die Länge und beide Wortlaute. Die Tabelle folgt dem Filter und bleibt auch bei Zehntausenden von Zeilen flüssig, da nur die sichtbaren Zeilen gezeichnet werden.',
      items: [
        { label: 'Sortieren', text: 'Ein Klick auf eine Spaltenüberschrift sortiert nach ihr, ein weiterer kehrt die Folge um; ▲ oder ▼ kennzeichnet die Spalte. Ähnlichkeit und Länge beginnen mit dem größten Wert; die Wortlaute werden alphabetisch sortiert, ohne Rücksicht auf Groß- und Kleinschreibung und Akzente. Das Sortieren der Tabelle ändert die Ordnung der Galerie nicht.', colorClass: 'green' },
        { label: 'Auswählen', text: 'Ein Klick auf eine Zeile wählt ihren Treffer in jeder Ansicht (Leser, Galerie, Abbildungen); die gewählte Zeile ist rot. In der Tabelle (mit Tab erreichbar) wählen ↓ und ↑ die nächste und die vorige Zeile, und ein anderswo gewählter Treffer wird in den sichtbaren Bereich gerollt. Ein vergebenes Urteil steht vor der Nummer.', colorClass: 'blue' },
        { label: 'Auf dem Telefon', text: 'Auf einem schmalen Bildschirm (unter 640 px, etwa einem Telefon) ist jeder Treffer eine Karte mit denselben Angaben: das Urteil und #, Ähnl. (unter SIA mit dem E-Wert, den breite Bildschirme im Tooltip geben), Länge, α Pos. und β Pos. sowie beide Wortlaute, mit α und β bezeichnet. „Sortieren nach“ über den Karten wählt die Ordnung — # (Reihenfolge der Galerie), Ähnlichkeit, Stelle in α, Stelle in β, Länge, Wortlaut von α, Wortlaut von β —, und die Schaltfläche daneben (Aufsteigend, Absteigend) kehrt sie um. Es werden je fünfzig Karten gezeigt; „50 weitere zeigen“ fügt die nächsten hinzu. Ein Tippen wählt den Treffer der Karte; ↓ und ↑ gehen von Karte zu Karte.', colorClass: 'gray' },
        { label: 'Stellen und Länge', text: '„α Pos.“ und „β Pos.“ zitieren jeden Treffer wie die Karten — Vers, Abschnitt oder Zeile, wo der Textzeuge sie hat, sonst die von 1 an gezählten Wortnummern, die der Tooltip in jedem Fall nennt. „Länge“ ist die Länge in Wörtern von α. Bei SIA nennt der Tooltip der Ähnlichkeit den E-Wert und die Punktzahl in Bit.', colorClass: 'gray' },
        { label: 'Export', text: '„CSV · Treffer“, „Excel“ und „TEI XML“ speichern sofort die Treffer, die den aktuellen Filter passieren; „Export …“ öffnet alle Formate (Berichte, Daten, Edition, Abbildungen, alles in einem Paket), wie die Taste E.', colorClass: 'amber' },
      ],
      tip: 'Um eine Stelle schnell zu finden, geben Sie sie in den Filter über den Ansichten ein (1:3, β 3:16): Die Tabelle enthält dann nur ihre Treffer.',
    },
  },
  la: {
    synopsis: {
      title: 'Synopsis et apparatus criticus',
      body: 'Omnes loci paralleli inter concordantias ostensas verbum pro verbo comparantur, eodem modo quo collatio verba comparavit: litterae maiores et minores, accentus, lineolae superpositae verba diversa non faciunt, sed tales differentiae ut varietates orthographicae ostenduntur. « Synopsis » verba uniuscuiusque loci in α et in β iuxta ponit (in angusta fenestra alterum super alterum) et omnem differentiam notat; « Apparatus » easdem differentias ut apparatum negativum praebet, α textu fundamenti, ut in editione: lemma ibi tantum ubi β discrepat, loco α designatum – versu, sectione vel linea, ubi α eas habet, cum numero superscripto si verbum eodem loco iteratur (et², alterum et versus), aliter numero verbi, quem titulus cuiusque loci semper praebet.',
      items: [
        { label: 'Locum legere', text: 'Super quemque locum stant numerus eius (§, ordine α numeratus), loca in α et in β (versus, sectio vel linea, ubi testis eas habet, aliter numeri verborum), consensus verborum, informatio quam utraque verba communicant, in bits (verba rara plus valent quam frequentia), et, cum SIA, valor E. « formula? » locum notat paucorum et frequentium verborum communium, qui formula usitata potius quam signum dependentiae esse potest. Verbum notatum indica, ut genus differentiae eius videas. « In lectore monstra → » locum in lectorem textuum parallelorum fert; « ✦ Commentarius AI » a provisore AI tuo translationes et iudicium de qualibet varia lectione petit (clave tantum posita).', colorClass: 'blue' },
        { label: 'Genera differentiarum', text: '« Substitutiones »: β aliud verbum legit — scriptura (phonetica: eadem, si permutatio vocalium, iotacismus, aspiratae vel litterae geminatae seponuntur), forma verbi (alia forma eiusdem verbi) vel lexicalis (aliud verbum). « Transpositiones »: eadem verba alio ordine. « om. β » et « add. β »: verba α quae β desunt, verba β quae α desunt. « Orthographica »: idem verbum aliter scriptum. Tesserae super indicem numerum lemmatum cuiusque generis praebent eaque celant vel ostendunt; in synopsi « Congruentes » locos sine ulla differentia ostendit. Omissio vel additio quam causa mechanica explicet — saltus oculi inter similes exitus vel initia (homoeot., homoeoarct.), verbum iteratum semel vel bis scriptum (haplogr., dittogr.) — ut possibilis notatur, non ut certa.', colorClass: 'amber' },
        { label: 'Ordo', text: '« ordine α » locos ponit ut in α stant (numeri § semper hunc ordinem sequuntur); « Pondus » eos praeponit quorum verba communia plurimum informationis ferunt; « amplitudine » longissimos praeponit, similitudine ponderatos.', colorClass: 'green' },
        { label: 'Exscribere et depromere', text: '« Apparatum exscribe » et « .txt depromere » apparatum ut textum simplicem praebent, nominibus testium et versione ICoMa in capite, cum generibus differentiarum quae ostenduntur. Praesto sunt postquam omnes loci comparati sunt: comparationes longae in occulto fiunt, loci in fenestra conspicui primi. Relationes quoque (Exporta, clavis E) synopsin et apparatum continent.', colorClass: 'gray' },
      ],
      tip: 'Synopsis filtrum supra conspectus positum sequitur: per locutionem, locum vel iudicium filtra, ut eos tantum locos legas. « Signa » sub globulis notas explicant: linea punctata subducta, idem verbum, alia scriptura; flavum, varia lectio; violaceum, transpositio; linea caerulea vel fusca subducta, solum in α vel solum in β; ⁁, locus textus qui solum in altero teste est.',
    },
    findings: {
      title: 'Inventa',
      body: 'Concordantiae ostensae ad locorum rationem redactae: concordantiae quae se tegunt vel contiguae in locos parallelos coniunguntur, quos tesserae et quattuor indices describunt. Omnia hic ex concordantiis computantur quae filtrum supra conspectus positum transeunt (similitudo, locutio vel locus, iudicium), ut filtrum inventa quoque mutet; versus iuxta indices dicit ex quot concordantiis.',
      items: [
        { label: 'Tesserae', text: '« Loci paralleli », et quot concordantiae in eos coniunctae sint. « Ordo servatus »: pars textus paralleli (longitudine in α mensa) quae in longissima catena locorum iacet qui in utroque teste eodem ordine stant, cum τ Kendalli super initia omnium locorum (1: idem ordo ubique; 0: nulla ratio; −1: ordo inversus). « Loci transpositi »: qui extra hanc catenam iacent. « Solum in α » et « Solum in β »: pars cuiusque testis quam nulla concordantia tangit. « Locus parallelus longissimus »: longitudo eius in verbis et locus in α.', colorClass: 'blue' },
        { label: 'Index locorum', text: 'Omnis locus secundum locum suum in uno teste — « Secundum α → β » vel « Secundum β → α » — cum locis respondentibus in altero et similitudine maxima. Loca notis ipsius testis citantur (versus 1:3, sectio § 5, linea), numeris verborum ubi testis lineas non dividit; locus per plures versus pertinens sub quoque ponitur. « Tabulam exscribe » in Word vel tabulam computatoriam inseritur; « ↓ CSV » indicem servat.', colorClass: 'green' },
        { label: 'Transpositiones', text: 'Loci extra longissimam catenam ordinem servantem, longissimi primi. « migratio » dicit quantum locus motus sit, ut pars textus — « prius in β » vel « posterius in β ». Quae testis alteruter iterat hic quoque apparent.', colorClass: 'amber' },
        { label: 'Propria et formulae', text: '« Propria » longissima spatia cuiusque testis enumerant quae nulla concordantia tangit (tria verba vel plura): additiones, omissiones, vel materiam ex alio fonte. « Formulae iteratae » locutiones enumerant saepius quam semel in uno saltem teste congruentes — formulas, versus intercalares, dictiones sollemnes — cum numero occurrentiarum in α et in β.', colorClass: 'gray' },
      ],
      tip: 'Locus in indice, vel versus transpositionum aut formularum, concordantiam suam in omni conspectu eligit (lector, peristasium, figurae). « Tabula concordantiarum et exportatio → » tabulam omnium concordantiarum aperit.',
    },
    matchTable: {
      title: 'Tabula concordantiarum',
      body: 'Omnis concordantia ostensa suo versu, ordine peristasii: # locus concordantiae in hoc ordine est, quem index ordinandi iuxta filtrum supra conspectus positum statuit. Columnae similitudinem, loca in α et in β, longitudinem et utraque verba praebent. Tabula filtrum sequitur et etiam decem milibus versuum celeris manet, quia versus tantum conspicui pinguntur.',
      items: [
        { label: 'Ordinare', text: 'Titulum columnae preme ut secundum eam ordines, iterum ut ordinem invertas; ▲ vel ▼ columnam notat. Similitudo et longitudo a maximo incipiunt; verba ordine alphabetico ponuntur, litteris maioribus minoribusque et accentibus neglectis. Tabula ordinata ordinem peristasii non mutat.', colorClass: 'green' },
        { label: 'Eligere', text: 'Versum preme ut concordantiam eius in omni conspectu eligas (lector, peristasium, figurae); versus electus ruber est. In tabula (clave Tab adita) ↓ et ↑ versum sequentem et priorem eligunt, et concordantia alibi electa in conspectum volvitur. Iudicium quod dedisti ante numerum stat.', colorClass: 'blue' },
        { label: 'In telephono', text: 'In angusto quadro (infra 640 px, ut in telephono) quaeque concordantia scheda est eadem praebens: iudicium et #, Simil. (sub SIA cum valore E, quem lata quadra in titulo ostendunt), Long., α locus et β locus, utraque verba signis α et β notata. „Ordina secundum“ supra schedas ordinem eligit — # (series peristasii), Similitudo, Locus in α, Locus in β, Longitudo, Verba α, Verba β —, et globulus iuxta positus (Ascendens, Descendens) eum invertit. Quinquaginta schedae simul ostenduntur; „Ostende 50 plures“ sequentes addit. Scheda tacta concordantiam suam eligit; ↓ et ↑ a scheda ad schedam movent.', colorClass: 'gray' },
        { label: 'Loca et longitudo', text: '« α locus » et « β locus » quamque concordantiam ut chartulae citant — versum, sectionem vel lineam, ubi testis eas habet, aliter numeros verborum ab 1 numeratos, quos titulus fluitans semper praebet. « Long. » longitudo in verbis α est. Cum SIA titulus fluitans similitudinis valorem E et punctorum summam in bits praebet.', colorClass: 'gray' },
        { label: 'Exportatio', text: '« CSV · concordantiae », « Excel » et « TEI XML » concordantias quae filtrum praesens transeunt statim servant; « Exporta … » omnes formas aperit (relationes, data, editionem, figuras, omnia in uno fasciculo), ut clavis E.', colorClass: 'amber' },
      ],
      tip: 'Ut locum cito invenias, eum in filtrum supra conspectus positum scribe (1:3, β 3:16): tabula tum eius tantum concordantias continet.',
    },
  },
  it: {
    synopsis: {
      title: 'Sinossi e apparato critico',
      body: 'Ogni passo parallelo tra le corrispondenze mostrate, confrontato parola per parola. Le parole sono confrontate come le ha confrontate la collazione: maiuscole e minuscole, accenti e lineette soprascritte non rendono diverse due parole, ma queste differenze sono mostrate come varianti ortografiche. «Sinossi» affianca il testo di ogni passo in α e in β (uno sopra l’altro su uno schermo stretto) e ne segna ogni differenza; «Apparato» dà le stesse differenze come apparato negativo con α come testo base, come in un’edizione: una voce solo dove β diverge, riferita al luogo di α – versetto, sezione o riga, dove α li ha, con un numero in apice quando la parola ricorre in quel luogo (et², il secondo et del versetto), altrimenti al numero della parola, che il tooltip di ogni luogo dà comunque.',
      items: [
        { label: 'Leggere un passo', text: 'In testa a ogni passo stanno il suo numero (§, contato nell’ordine di α), i suoi luoghi in α e in β (versetto, sezione o riga dove il testimone li ha, altrimenti i numeri delle parole), l’accordo delle sue parole, l’informazione che i due testi condividono in bit (le parole rare pesano più di quelle comuni) e, con SIA, il suo valore E. «formulare?» segnala un passo di poche parole comuni e frequenti, che può essere una formula corrente piuttosto che un segno di dipendenza. Punta una parola segnata per vedere il tipo della sua differenza. «Mostra nel lettore →» porta il passo nel lettore di testi paralleli; «✦ Commento IA» chiede al tuo fornitore di IA traduzioni e una valutazione di ogni variante (solo con una chiave).', colorClass: 'blue' },
        { label: 'Tipi di differenza', text: '«Sostituzioni»: β legge un’altra parola — grafia (fonetica: la stessa, messi da parte scambi vocalici, iotacismo, aspirate o consonanti doppie), forma della parola (un’altra forma della stessa parola) o lessicale (un’altra parola). «Trasposizioni»: le stesse parole in altro ordine. «om. in β» e «add. in β»: parole di α che mancano in β, parole di β che mancano in α. «Ortografiche»: la stessa parola scritta diversamente. I pulsanti sopra l’elenco contano le voci di ciascun tipo e le nascondono o mostrano; nella sinossi «Identici» mostra i passi senza alcuna differenza. Un’omissione o un’aggiunta che una causa meccanica spiegherebbe — un salto da simile a simile tra finali o iniziali (homoeot., homoeoarct.), una parola ripetuta scritta una o due volte (haplogr., dittogr.) — è segnata come possibilità, non come prova.', colorClass: 'amber' },
        { label: 'Ordine', text: '«ordine di α» dispone i passi come stanno in α (i numeri § seguono sempre quest’ordine); «Rilevanza» mette prima i passi le cui parole comuni portano più informazione; «estensione» mette prima i passi più lunghi, pesati per la somiglianza.', colorClass: 'green' },
        { label: 'Copiare e scaricare', text: '«Copia apparato» e «Scarica .txt» danno l’apparato come testo semplice, con i nomi dei testimoni e la versione di ICoMa in testa, limitato ai tipi di differenza attivi. Si possono usare quando ogni passo è stato confrontato: i confronti lunghi procedono in background, prima i passi visibili. Anche i rapporti («Esporta», tasto E) contengono la sinossi e l’apparato.', colorClass: 'gray' },
      ],
      tip: 'La sinossi segue il filtro sopra le viste: filtra per locuzione, luogo o giudizio per leggere solo quei passi. La legenda sotto i pulsanti spiega i segni: sottolineatura punteggiata, stessa parola, grafia diversa; giallo, variante; viola, trasposizione; sottolineatura blu e marrone, solo in α o solo in β; ⁁, posizione di testo presente solo nell’altro testimone.',
    },
    findings: {
      title: 'Risultati',
      body: 'Una lettura delle corrispondenze mostrate al livello dei passi: le corrispondenze sovrapposte e vicine sono riunite in passi paralleli, che i riquadri e i quattro elenchi descrivono. Tutto qui è calcolato dalle corrispondenze che passano il filtro sopra le viste (somiglianza, locuzione o luogo, giudizio), sicché un filtro cambia anche i risultati; la riga accanto agli elenchi dice da quante corrispondenze.',
      items: [
        { label: 'I riquadri', text: '«Passi paralleli», e quante corrispondenze vi sono state riunite. «Ordine conservato»: la quota del testo parallelo (per la sua lunghezza in α) che si trova sulla catena più lunga di passi disposti nello stesso ordine in entrambi i testimoni, con il τ di Kendall sugli inizi di tutti i passi (1: lo stesso ordine dappertutto; 0: nessuna relazione; −1: ordine inverso). «Passi trasposti»: quelli fuori da quella catena. «Solo in α» e «Solo in β»: la quota di ciascun testimone che nessuna corrispondenza tocca. «Parallelo più lungo»: la sua lunghezza in parole e il suo luogo in α.', colorClass: 'blue' },
        { label: 'Indice dei passi', text: 'Ogni passo secondo il suo luogo in un testimone — «Per α → β» o «Per β → α» — con i luoghi corrispondenti nell’altro e la somiglianza massima. I luoghi sono citati con i riferimenti del testimone stesso (un versetto 1:3, una sezione § 5, una riga), con i numeri delle parole dove il testimone non va a capo; un passo che attraversa più versetti è registrato sotto ciascuno. «Copia tabella» si incolla in Word o in un foglio di calcolo; «↓ CSV» salva l’indice.', colorClass: 'green' },
        { label: 'Trasposizioni', text: 'I passi fuori dalla catena più lunga che conserva l’ordine, i più lunghi prima. Lo «spostamento» dice quanto un passo si è mosso, come quota del testo — «prima in β» o «dopo in β». Anche il materiale che un testimone ripete compare qui.', colorClass: 'amber' },
        { label: 'Materiale proprio e formule', text: '«Materiale proprio» elenca i tratti più lunghi di ciascun testimone che nessuna corrispondenza tocca (tre parole o più): aggiunte, omissioni o materiale da un’altra fonte. «Formule ricorrenti» elenca le locuzioni corrisposte più di una volta in almeno un testimone — formule, ritornelli, espressioni fisse — con il numero delle occorrenze in α e in β.', colorClass: 'gray' },
      ],
      tip: 'Un luogo dell’indice, o una riga delle trasposizioni o delle formule, seleziona la sua corrispondenza in ogni vista (lettore, galleria, figure). «Tabella ed esportazione →» apre la tabella di tutte le corrispondenze.',
    },
    matchTable: {
      title: 'Tabella delle corrispondenze',
      body: 'Ogni corrispondenza mostrata su una riga, nell’ordine della galleria: # è il posto di una corrispondenza in quell’ordine, stabilito dal menu di ordinamento accanto al filtro sopra le viste. Le colonne danno la somiglianza, i luoghi in α e in β, la lunghezza ed entrambi i testi. La tabella segue il filtro e resta fluida anche con decine di migliaia di righe, perché solo le righe visibili vengono disegnate.',
      items: [
        { label: 'Ordinare', text: 'Un clic sull’intestazione di una colonna ordina secondo quella colonna, un altro inverte l’ordine; ▲ o ▼ segnala la colonna. Somiglianza e lunghezza cominciano dal valore più alto; i testi sono ordinati alfabeticamente, senza badare a maiuscole e accenti. Ordinare la tabella non cambia l’ordine della galleria.', colorClass: 'green' },
        { label: 'Selezionare', text: 'Un clic su una riga seleziona la sua corrispondenza in ogni vista (lettore, galleria, figure); la riga selezionata è rossa. Nella tabella (raggiunta con Tab) ↓ e ↑ selezionano la riga successiva e la precedente, e una corrispondenza selezionata altrove viene portata in vista. Un giudizio che hai dato sta prima del numero.', colorClass: 'blue' },
        { label: 'Sul telefono', text: 'Su uno schermo stretto (sotto i 640 px, come su un telefono) ogni corrispondenza è una scheda con le stesse voci: il giudizio e #, Simil. (con SIA anche il valore E, che gli schermi larghi danno nel tooltip), Lung., Pos. α e Pos. β, ed entrambi i testi, segnati α e β. «Ordina per» sopra le schede sceglie l’ordine — # (sequenza della galleria), Somiglianza, Posizione in α, Posizione in β, Lunghezza, Testo di α, Testo di β — e il pulsante accanto (Crescente, Decrescente) lo inverte. Le schede si mostrano cinquanta alla volta; «Mostra altre 50» aggiunge le successive. Un tocco seleziona la corrispondenza della scheda; ↓ e ↑ passano da una scheda all’altra.', colorClass: 'gray' },
        { label: 'Luoghi e lunghezza', text: '«Pos. α» e «Pos. β» citano ogni corrispondenza come le schede — versetto, sezione o riga dove il testimone li ha, altrimenti i numeri delle parole contati da 1, che il suggerimento dà in ogni caso. «Lung.» è la lunghezza in parole di α. Con SIA il suggerimento della somiglianza dà il valore E e il punteggio in bit.', colorClass: 'gray' },
        { label: 'Esportazione', text: '«CSV · corrispondenze», «Excel» e «TEI XML» salvano subito le corrispondenze che passano il filtro attuale; «Esporta …» apre tutti i formati (rapporti, dati, edizione, figure, tutto in un pacchetto), come il tasto E.', colorClass: 'amber' },
      ],
      tip: 'Per trovare in fretta un luogo, scrivilo nel filtro sopra le viste (1:3, β 3:16): la tabella conterrà allora solo le sue corrispondenze.',
    },
  },
};

const mergedTopics: Partial<Record<Language, Record<string, HelpTopic>>> = {};

/** A topic missing in one language falls back to English, so that every "?" opens its help
 *  (before 3.13.4 the heatmap's three topics were missing in Italian and their "?" did nothing). */
export function getHelpContent(lang: Language): Record<string, HelpTopic> {
  return (mergedTopics[lang] ??= { ...helpTopicData.en, ...guideTopics.en, ...aiTopics.en, ...panelTopics.en, ...helpTopicData[lang], ...guideTopics[lang], ...aiTopics[lang], ...panelTopics[lang] });
}
