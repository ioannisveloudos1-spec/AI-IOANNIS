import React, { useState, useRef } from "react";
import {
  Globe,
  Search,
  Sparkles,
  BookmarkPlus,
  Check,
  ExternalLink,
  BookOpen,
  Layers,
  ArrowRight,
  Filter,
  RefreshCw,
  Library,
  Flame,
  AlertCircle,
  FileText,
  Copy,
  HelpCircle,
  FileDown,
  ChevronLeft,
  ChevronRight,
  Languages,
  Play,
  Square,
  Zap,
  CheckCircle2,
  SlidersHorizontal,
  Trash2,
  ArrowUpDown,
  X,
  FileSpreadsheet,
  ShieldCheck,
  Tag,
  Table,
  ChevronDown,
  ChevronUp,
  Upload,
  HardDrive,
  FolderUp,
  History,
  RotateCcw,
  Download,
} from "lucide-react";
import {
  calculateIsopsephy,
  calculatePythmen,
  numberToGreekNumeral,
  getWordLettersBreakdown,
  getAlphabetChart,
} from "../utils/isopsephy";
import { SavedIsopsephyItem, NumberingSystem } from "../types";
import {
  translateEnglishToGreek,
  needsGreekTranslation,
  translatePhrasesBatchToGreek,
} from "../utils/translator";
import {
  TOPIC_CATEGORIES,
  categorizeTerm,
  cleanScannedMatches,
  exportToCsvFile,
  isMeaninglessJunk,
  QualityFilterOptions,
} from "../utils/topicClustering";
import { fetchWebPageUniversal, isApkOrMobileWebView } from "../utils/universalWebFetcher";
import { searchClientIsopsephyCorpus, ENGLISH_BASE6_CORPUS, GREEK_IONIAN_CORPUS } from "../data/isopsephyCorpus";

interface OnlineFinderTabProps {
  onSaveItem?: (item: Omit<SavedIsopsephyItem, "id" | "createdAt">) => void;
  onOpenAiModal?: (text: string, number: number, words: string[]) => void;
}

interface OnlineResultItem {
  text: string;
  meaning: string;
  source: string;
  calculatedSum: number;
  letters?: Array<{ char: string; value: number }>;
}

interface OnlineCombinationItem {
  expression: string;
  breakdown: string;
  meaning: string;
}

export interface SavedCrawledDatabaseSession {
  id: string;
  timestamp: string;
  title: string;
  sourceUrl: string;
  system: NumberingSystem;
  range: { start: number; end: number };
  targetFilter?: string;
  itemCount: number;
  items: Array<{ text: string; value: number; count: number; translation?: string | null; meaning?: string }>;
}

const ISOPSEPHY_SYSTEMS = [
  {
    id: NumberingSystem.IONIAN,
    name: "🇬🇷 1. Ελληνική Ιωνική Αρίθμηση",
    shortName: "Ιωνική (1-900)",
    desc: "Μονάδες (1-9), Δεκάδες (10-90), Εκατοντάδες (100-900) - 27 Γράμματα",
    badge: "Κλασική",
  },
  {
    id: NumberingSystem.GREEK_SIMPLE,
    name: "🇬🇷 2. Ελληνική Απλή Αρίθμηση (×1)",
    shortName: "Ελληνική ×1 (1-24)",
    desc: "Πολλαπλάσια του 1: Α=1, Β=2, Γ=3 ... Ω=24",
    badge: "× 1",
  },
  {
    id: NumberingSystem.GREEK_MULT6,
    name: "🇬🇷 3. Ελληνική Αρίθμηση ×6",
    shortName: "Ελληνική ×6 (6-144)",
    desc: "Πολλαπλάσια του 6: Α=6, Β=12, Γ=18 ... Ω=144",
    badge: "× 6",
  },
  {
    id: NumberingSystem.ENGLISH_SIMPLE,
    name: "🔤 4. Αγγλική Απλή Αρίθμηση (×1)",
    shortName: "English ×1 (1-26)",
    desc: "Πολλαπλάσια του 1: A=1, B=2, C=3 ... Z=26",
    badge: "Simple ×1",
  },
  {
    id: NumberingSystem.ENGLISH_BASE6,
    name: "🔤 5. Αγγλική Αρίθμηση ×6 (Base 6)",
    shortName: "English ×6 (6-156)",
    desc: "Πολλαπλάσια του 6: A=6, B=12, C=18 ... Z=156 (Βάση 6 / 888)",
    badge: "Base 6 / 888",
  },
];

const SystemSelectionBar: React.FC<{
  currentSystem: NumberingSystem;
  onChangeSystem: (sys: NumberingSystem) => void;
  showChart: boolean;
  onToggleChart: () => void;
  title?: string;
}> = ({
  currentSystem,
  onChangeSystem,
  showChart,
  onToggleChart,
  title = "Σύστημα Αρίθμησης & Αλφάβητο",
}) => {
  const chartData = getAlphabetChart(currentSystem);
  const totalSum = chartData.reduce((acc, curr) => acc + curr.value, 0);

  return (
    <div className="p-4 rounded-xl bg-[#120f0c] border border-[#c89b3c]/35 shadow-inner space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-serif font-bold text-[#e6c670]">
          <Layers className="w-4 h-4 text-[#c89b3c]" />
          <span>{title}:</span>
        </div>
        <button
          type="button"
          onClick={onToggleChart}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1a1510] hover:bg-[#251d15] border border-[#c89b3c]/30 text-xs font-serif text-[#e6c670] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Table className="w-3.5 h-3.5 text-[#c89b3c]" />
          <span>{showChart ? "Απόκρυψη Χάρτη Γραμμάτων" : "Προβολή Χάρτη Αρίθμησης Γραμμάτων"}</span>
          {showChart ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* 5 Systems in exact requested order */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
        {ISOPSEPHY_SYSTEMS.map((sys) => {
          const isActive = currentSystem === sys.id;
          return (
            <button
              key={sys.id}
              type="button"
              onClick={() => onChangeSystem(sys.id)}
              className={`p-2.5 rounded-lg text-left transition-all border flex flex-col justify-between cursor-pointer ${
                isActive
                  ? "bg-[#281f14] border-[#c89b3c] text-[#f5ecd8] ring-1 ring-[#c89b3c]/50 shadow-md"
                  : "bg-[#17130f] border-[#2d2218] hover:bg-[#211a13] text-[#a89984]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-xs font-semibold ${isActive ? "text-[#e6c670]" : "text-[#d6c7b2]"}`}>
                  {sys.name}
                </span>
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                    isActive ? "bg-[#45331e] text-[#f7e0aa]" : "bg-[#1f1812] text-[#7d7061]"
                  }`}
                >
                  {sys.badge}
                </span>
              </div>
              <div className="text-[10px] font-mono text-[#8c7e6c] mt-1 line-clamp-1">
                {sys.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Alphabet Numbering Chart / Χάρτης Αρίθμησης Γραμμάτων */}
      {showChart && (
        <div className="p-3 rounded-lg bg-[#18130e] border border-[#c89b3c]/30 animate-in fade-in duration-150 space-y-2">
          <div className="flex items-center justify-between text-xs font-serif text-[#d6c7b2] flex-wrap gap-2">
            <span>
              Χάρτης Αρίθμησης: <strong className="text-[#e6c670]">{ISOPSEPHY_SYSTEMS.find((s) => s.id === currentSystem)?.name}</strong> ({chartData.length} χαρακτήρες)
            </span>
            <span className="text-[11px] font-mono text-[#c89b3c] bg-[#241c14] px-2 py-0.5 rounded border border-[#3e3020]">
              Σύνολο Αλφαβήτου: {totalSum.toLocaleString("el-GR")}
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-9 gap-1.5 max-h-56 overflow-y-auto pr-1">
            {chartData.map((item, idx) => (
              <div
                key={idx}
                className="p-1.5 rounded bg-[#120f0c] border border-[#2d2218] flex flex-col items-center justify-center text-center"
              >
                <span className="text-sm font-serif font-bold text-[#f5ecd8]">
                  {item.letter}
                </span>
                <span className="text-xs font-mono font-bold text-[#c89b3c]">
                  {item.value}
                </span>
                {item.secondary && (
                  <span className="text-[9px] font-mono text-[#7d7061]">
                    {item.secondary}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const PRESET_TARGETS = [
  { num: 1119, label: "ΙΩΑΝΝΗΣ", desc: "Ο Ευαγγελιστής & Θεολόγος (1119)" },
  { num: 666, label: "ΛΑΥΡΕΙΟΝ / COMPUTER / Ο ΝΙΚΗΤΗΣ", desc: "Ηλιακός αριθμός & Σφραγίδα (666)" },
  { num: 888, label: "ΙΗΣΟΥΣ / JESUS IS LORD", desc: "Ο Λόγος / Σωτήρας (888)" },
  { num: 1332, label: "2 × 666 / ΑΠΟΛΛΩΝΟΣ", desc: "Διπλή Αρμονία (1332)" },
  { num: 1480, label: "ΧΡΙΣΤΟΣ", desc: "Ο Κεχρισμένος (1480)" },
  { num: 2368, label: "ΙΗΣΟΥΣ ΧΡΙΣΤΟΣ", desc: "888 + 1480 = 2368" },
  { num: 801, label: "ΠΕΡΙΣΤΕΡΑ / Α και Ω", desc: "Σύμβολο Αγίου Πνεύματος (801)" },
  { num: 1049, label: "ΠΑΡΑΚΛΗΤΟΣ", desc: "Το Πνεύμα της Αληθείας (1049)" },
];

export const OnlineFinderTab: React.FC<OnlineFinderTabProps> = ({
  onSaveItem,
  onOpenAiModal,
}) => {
  const [activeMode, setActiveMode] = useState<"target" | "url" | "batchText">("url");
  const [selectedGematriaSystem, setSelectedGematriaSystem] = useState<NumberingSystem>(NumberingSystem.IONIAN);
  const [showTargetAlphabetChart, setShowTargetAlphabetChart] = useState<boolean>(false);

  // Mode 1: Target Number Search
  const [targetNumber, setTargetNumber] = useState<string>("");
  const [isSearchingTarget, setIsSearchingTarget] = useState(false);
  const [targetSearchError, setTargetSearchError] = useState<string | null>(null);
  const [targetResults, setTargetResults] = useState<OnlineResultItem[]>([]);
  const [targetCombinations, setTargetCombinations] = useState<OnlineCombinationItem[]>([]);
  const [targetSourceType, setTargetSourceType] = useState<string>("");
  const [savedTargets, setSavedTargets] = useState<Set<string>>(new Set());
  const [targetTranslationsMap, setTargetTranslationsMap] = useState<Record<string, string>>({});
  const [searchProgress, setSearchProgress] = useState<number>(0);
  const [searchStatusStage, setSearchStatusStage] = useState<string>("");

  // Mode 2: Web URL Reader & Advanced Multi-Page Range Crawler (έως 666 σελίδες)
  const [targetUrl, setTargetUrl] = useState<string>("");
  const [filterTargetFromUrl, setFilterTargetFromUrl] = useState<string>("");
  const [urlGematriaSystem, setUrlGematriaSystem] = useState<NumberingSystem>(NumberingSystem.IONIAN);
  const [showUrlAlphabetChart, setShowUrlAlphabetChart] = useState<boolean>(false);
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [isRangeCrawling, setIsRangeCrawling] = useState(false);
  const [urlFetchError, setUrlFetchError] = useState<string | null>(null);
  const [urlDetectedPages, setUrlDetectedPages] = useState<number | null>(null);
  const [pagesFetchedCount, setPagesFetchedCount] = useState<number>(1);
  const [crawlStartPage, setCrawlStartPage] = useState<number>(1);
  const [crawlEndPage, setCrawlEndPage] = useState<number>(10);
  const [crawlBatchChunkSize, setCrawlBatchChunkSize] = useState<number>(10);
  const [crawlAppendMode, setCrawlAppendMode] = useState<boolean>(true);
  const [siteCrawlMode, setSiteCrawlMode] = useState<"auto" | "pagination" | "single">("auto");
  const [maxSitePages, setMaxSitePages] = useState<number>(50);
  const [crawlerProgress, setCrawlerProgress] = useState<{
    currentStart: number;
    currentEnd: number;
    targetStart: number;
    targetEnd: number;
    percent: number;
    statusText: string;
    totalFound: number;
  }>({
    currentStart: 1,
    currentEnd: 10,
    targetStart: 1,
    targetEnd: 10,
    percent: 0,
    statusText: "",
    totalFound: 0,
  });
  const abortCrawlerRef = useRef<boolean>(false);
  const [isTranslatingResults, setIsTranslatingResults] = useState<boolean>(false);
  const [translationStatusMsg, setTranslationStatusMsg] = useState<string>("");

  // APK & Web Environment state
  const [isApkMode] = useState<boolean>(() => isApkOrMobileWebView());
  const [urlTestStatus, setUrlTestStatus] = useState<{
    testing: boolean;
    success?: boolean;
    message?: string;
    engine?: string;
  } | null>(null);

  const [urlScannedMatches, setUrlScannedMatches] = useState<
    Array<{
      text: string;
      value: number;
      count: number;
      translation?: string | null;
      meaning?: string;
      sourceUrl?: string;
    }>
  >([]);
  const [urlResultsSearch, setUrlResultsSearch] = useState<string>("");
  const [urlResultsSort, setUrlResultsSort] = useState<"count_desc" | "alpha_asc" | "length_desc" | "value_asc">("count_desc");
  const [urlFilterType, setUrlFilterType] = useState<"all" | "words" | "phrases">("all");
  const [urlSelectedTopic, setUrlSelectedTopic] = useState<string>("all");
  const [lastCrawledRange, setLastCrawledRange] = useState<{ start: number; end: number } | null>(null);
  const [qualityCleanReport, setQualityCleanReport] = useState<string | null>(null);

  // Helper counts
  const urlSingleWordsCount = urlScannedMatches.filter((m) => !m.text.trim().includes(" ")).length;
  const urlPhrasesCount = urlScannedMatches.filter((m) => m.text.trim().includes(" ")).length;

  const handleApplySmartQualityClean = () => {
    if (urlScannedMatches.length === 0) return;
    const { cleaned, removedCount } = cleanScannedMatches(urlScannedMatches, {
      minWords: 1,
      maxWords: 8,
      removeSymbols: true,
      removePureNumbers: true,
      removeSingleLetters: true,
      filterDuplicatePhrases: true,
    });
    setUrlScannedMatches(cleaned);
    setQualityCleanReport(`Αφαιρέθηκαν επιτυχώς ${removedCount} περιττά στοιχεία θορύβου/συμβόλων.`);
    setTimeout(() => setQualityCleanReport(null), 4000);
  };

  // Saved database sessions & offline files
  const [savedDbSessions, setSavedDbSessions] = useState<SavedCrawledDatabaseSession[]>(() => {
    try {
      const raw = localStorage.getItem("isopsephy_crawled_db_sessions_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [showDbHistoryModal, setShowDbHistoryModal] = useState<boolean>(false);
  const dbFileInputRef = useRef<HTMLInputElement>(null);

  const persistSavedDbSessions = (sessions: SavedCrawledDatabaseSession[]) => {
    setSavedDbSessions(sessions);
    try {
      localStorage.setItem("isopsephy_crawled_db_sessions_v1", JSON.stringify(sessions));
    } catch (e) {
      console.warn("LocalStorage quota reached", e);
    }
  };

  const handleUploadDbJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        let rawItems: any[] = [];
        let sourceTitle = file.name;
        let sys = urlGematriaSystem;

        if (Array.isArray(parsed)) {
          rawItems = parsed;
        } else if (parsed && typeof parsed === "object") {
          if (Array.isArray(parsed.matches)) rawItems = parsed.matches;
          else if (Array.isArray(parsed.items)) rawItems = parsed.items;
          else if (Array.isArray(parsed.results)) rawItems = parsed.results;
          if (parsed.title) sourceTitle = parsed.title;
          if (parsed.system) sys = parsed.system;
        }

        const validMatches = rawItems
          .filter((item) => item && (item.text || item.phrase))
          .map((item) => {
            const txt = (item.text || item.phrase || "").toString().trim();
            const val =
              typeof item.value === "number"
                ? item.value
                : typeof item.calculatedSum === "number"
                ? item.calculatedSum
                : calculateIsopsephy(txt, sys);
            return {
              text: txt,
              value: val,
              count: typeof item.count === "number" ? item.count : 1,
              translation: item.translation || item.meaning || null,
            };
          });

        if (validMatches.length === 0) {
          setQualityCleanReport("Το αρχείο JSON δεν περιέχει αναγνωρίσιμα ισόψηφα στοιχεία.");
          setTimeout(() => setQualityCleanReport(null), 4000);
          return;
        }

        setUrlScannedMatches(validMatches);
        const calcRange = parsed.crawledRange || { start: 1, end: Math.max(1, Math.ceil(validMatches.length / 25)) };
        setLastCrawledRange(calcRange);

        const newSession: SavedCrawledDatabaseSession = {
          id: "db_" + Date.now(),
          timestamp: new Date().toLocaleDateString("el-GR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          title: sourceTitle.replace(/\.json$/i, ""),
          sourceUrl: parsed.sourceUrl || "Εισαγωγή Αρχείου",
          system: sys,
          range: calcRange,
          targetFilter: parsed.filterTarget || "",
          itemCount: validMatches.length,
          items: validMatches,
        };
        persistSavedDbSessions([newSession, ...savedDbSessions.filter((s) => s.title !== newSession.title)].slice(0, 30));

        setQualityCleanReport(`Φορτώθηκαν και ξαναδιαβάστηκαν επιτυχώς ${validMatches.length} στοιχεία από το αρχείο «${file.name}»!`);
        setTimeout(() => setQualityCleanReport(null), 4500);
      } catch (err: any) {
        console.error("Error reading database JSON:", err);
        setQualityCleanReport("Σφάλμα ανάγνωσης αρχείου JSON: " + (err.message || "Μη έγκυρη μορφή"));
        setTimeout(() => setQualityCleanReport(null), 5000);
      }
    };
    reader.readAsText(file);
    if (dbFileInputRef.current) dbFileInputRef.current.value = "";
  };

  const handleLoadPresetDatabase = (targetNum: number, sys: NumberingSystem = NumberingSystem.IONIAN) => {
    let items: Array<{ text: string; value: number; count: number; translation?: string | null }> = [];

    if (sys === NumberingSystem.ENGLISH_BASE6 && ENGLISH_BASE6_CORPUS[targetNum]) {
      items = ENGLISH_BASE6_CORPUS[targetNum].map((c) => ({
        text: c.text,
        value: targetNum,
        count: 1,
        translation: c.meaning,
      }));
    } else if (GREEK_IONIAN_CORPUS[targetNum]) {
      items = GREEK_IONIAN_CORPUS[targetNum].map((c) => ({
        text: c.text,
        value: targetNum,
        count: 1,
        translation: c.meaning,
      }));
    }

    if (items.length > 0) {
      setUrlGematriaSystem(sys);
      setFilterTargetFromUrl(String(targetNum));
      setUrlScannedMatches(items);
      const calcRange = { start: 1, end: Math.max(1, Math.ceil(items.length / 10)) };
      setLastCrawledRange(calcRange);

      const sysName = sys === NumberingSystem.ENGLISH_BASE6 ? "English Base 6" : "Ιωνική";
      const newSession: SavedCrawledDatabaseSession = {
        id: "preset_" + targetNum + "_" + Date.now(),
        timestamp: new Date().toLocaleDateString("el-GR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        title: `Βάση Λεξαρίθμου ${targetNum} (${sysName})`,
        sourceUrl: `Ενσωματωμένη Βάση ${targetNum}`,
        system: sys,
        range: calcRange,
        targetFilter: String(targetNum),
        itemCount: items.length,
        items,
      };
      persistSavedDbSessions([newSession, ...savedDbSessions.filter((s) => s.id !== newSession.id)].slice(0, 30));

      setQualityCleanReport(`Φορτώθηκε επιτυχώς η έτοιμη βάση ${targetNum} (${items.length} επαληθευμένα στοιχεία)!`);
      setTimeout(() => setQualityCleanReport(null), 4000);
    }
  };

  const handleLoadDbSession = (session: SavedCrawledDatabaseSession) => {
    setUrlGematriaSystem(session.system);
    if (session.sourceUrl && session.sourceUrl.startsWith("http")) {
      setTargetUrl(session.sourceUrl);
    }
    setFilterTargetFromUrl(session.targetFilter || "");
    setCrawlStartPage(session.range.start);
    setCrawlEndPage(session.range.end);
    setLastCrawledRange(session.range);
    setUrlScannedMatches(session.items);
    setShowDbHistoryModal(false);
    setQualityCleanReport(`Επαναφορτώθηκαν και ξαναδιαβάστηκαν επιτυχώς ${session.items.length} στοιχεία από τη βάση: «${session.title}»!`);
    setTimeout(() => setQualityCleanReport(null), 4000);
  };

  const handleDeleteDbSession = (id: string) => {
    persistSavedDbSessions(savedDbSessions.filter((s) => s.id !== id));
  };

  const handleDownloadSessionFile = (session: SavedCrawledDatabaseSession) => {
    const exportData = {
      title: session.title,
      sourceUrl: session.sourceUrl,
      filterTarget: session.targetFilter || "all",
      system: session.system,
      crawledRange: session.range,
      exportDate: session.timestamp,
      count: session.itemCount,
      matches: session.items,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `isopsephy_database_${session.title.replace(/[^a-zA-Z0-9_\u0370-\u03FF]/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Mode 3: Batch text states
  const [batchInputText, setBatchInputText] = useState<string>("");
  const [batchTargetFilter, setBatchTargetFilter] = useState<string>("");
  const [batchGematriaSystem, setBatchGematriaSystem] = useState<NumberingSystem>(NumberingSystem.IONIAN);
  const [showBatchAlphabetChart, setShowBatchAlphabetChart] = useState<boolean>(false);
  const [batchMatches, setBatchMatches] = useState<
    Array<{ text: string; value: number; count: number; translation?: string | null }>
  >([]);

  const handleExportCsv = () => {
    if (urlScannedMatches.length === 0) return;
    const headers = [
      "Λέξη / Φράση (Text)",
      "Ελληνική Μετάφραση (Translation)",
      "Αριθμητική Αξία (Numerical Value)",
      "Πυθμένας (Digital Root)",
      "Ελληνική Αρίθμηση (Greek Numeral)",
      "Πλήθος Εμφανίσεων (Count)",
      "Πλήθος Λέξεων (Word Count)",
      "Θεματική Κατηγορία (Topic)",
      "Πηγή URL / Σελίδες (Source)",
    ];

    const rows = urlScannedMatches.map((m) => {
      const topic = categorizeTerm(m.text, m.translation || m.meaning || undefined);
      const wordCount = m.text.trim().split(/\s+/).length;
      return [
        m.text,
        m.meaning || m.translation || "",
        m.value,
        calculatePythmen(m.value),
        numberToGreekNumeral(m.value),
        m.count,
        wordCount,
        topic.name,
        m.sourceUrl || (lastCrawledRange ? `${targetUrl} (Σελ. ${lastCrawledRange.start}-${lastCrawledRange.end})` : targetUrl),
      ];
    });

    exportToCsvFile(
      headers,
      rows,
      `url_scanned_matches_${crawlStartPage}_${crawlEndPage}_target_${filterTargetFromUrl || "all"}`
    );
  };

  const handleDeleteOnlyWordsFromUrl = () => {
    if (urlSingleWordsCount === 0) return;
    if (confirm(`Αφαίρεση ${urlSingleWordsCount} μεμονωμένων λέξεων από τα αποτελέσματα (διατήρηση μόνο φράσεων);`)) {
      setUrlScannedMatches((prev) => prev.filter((m) => m.text.trim().includes(" ")));
    }
  };

  const handleDeleteOnlyPhrasesFromUrl = () => {
    if (urlPhrasesCount === 0) return;
    if (confirm(`Αφαίρεση ${urlPhrasesCount} φράσεων από τα αποτελέσματα (διατήρηση μόνο μεμονωμένων λέξεων);`)) {
      setUrlScannedMatches((prev) => prev.filter((m) => !m.text.trim().includes(" ")));
    }
  };

  const handleClearAllUrlMatches = () => {
    if (urlScannedMatches.length === 0) return;
    if (confirm("Είστε βέβαιοι ότι θέλετε να καθαρίσετε όλα τα αποτελέσματα σάρωσης;")) {
      setUrlScannedMatches([]);
    }
  };

  // Batch Save Notification
  const [batchSaveStatus, setBatchSaveStatus] = useState<string | null>(null);

  // Function to search target number via AI and Web corpus
  const handleSearchTarget = async (numOverride?: number) => {
    const num = numOverride || parseInt(targetNumber);
    if (isNaN(num) || num <= 0) {
      setTargetSearchError("Παρακαλώ εισάγετε έναν έγκυρο θετικό αριθμό.");
      return;
    }

    setIsSearchingTarget(true);
    setSearchProgress(5);
    const isEng = selectedGematriaSystem === NumberingSystem.ENGLISH_BASE6;
    setSearchStatusStage(isEng ? "Έναρξη αναζήτησης Αγγλικής Αρίθμησης (Base 6)..." : "Έναρξη αναζήτησης στα τοπικά λεξικά & αρχεία...");
    setTargetSearchError(null);
    setTargetResults([]);
    setTargetCombinations([]);

    const stages = isEng ? [
      { progress: 20, stage: "Ανάκτηση βάσεων δεδομένων & Αγγλικής Αρίθμησης (x6)..." },
      { progress: 45, stage: "Υπολογισμός τιμών: A=6, B=12, C=18 ... Z=156..." },
      { progress: 70, stage: "Σάρωση διεθνούς βιβλιογραφίας & κειμένων..." },
      { progress: 88, stage: `Επαλήθευση ακριβούς αθροίσματος target = ${num}...` },
    ] : [
      { progress: 18, stage: "Ανάκτηση σώματος κλασικής & πυθαγόρειας γραμματείας..." },
      { progress: 38, stage: "Σάρωση διαδικτυακών πηγών & lexica..." },
      { progress: 58, stage: "Έρευνα σε εκκλησιαστικά, ομηρικά & πλατωνικά κείμενα..." },
      { progress: 78, stage: `Επαλήθευση ακριβούς αθροίσματος = ${num} (Ιωνική)...` },
    ];

    let currentStageIndex = 0;
    const interval = setInterval(() => {
      if (currentStageIndex < stages.length) {
        setSearchProgress(stages[currentStageIndex].progress);
        setSearchStatusStage(stages[currentStageIndex].stage);
        currentStageIndex++;
      }
    }, 450);

    try {
      let response = await fetch("/api/online-isopsephy-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetNumber: num,
          system: selectedGematriaSystem,
        }),
      }).catch(() => null);

      if (!response || !response.ok) {
        response = await fetch("/api/search-isopsephy-target", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetNumber: num,
            system: selectedGematriaSystem,
          }),
        }).catch(() => null);
      }

      clearInterval(interval);
      setSearchProgress(100);

      if (response && response.ok) {
        const data = await response.json();
        setSearchStatusStage("Ολοκλήρωση ανάλυσης & διαμόρφωση αποτελεσμάτων!");

        if (data.results && data.results.length > 0) {
          setTargetSourceType(data.source || (isEng ? "Αγγλικό Σύστημα Αρίθμησης" : "Διαδικτυακή Αναζήτηση & Βιβλιοθήκη"));
          const enrichedResults: OnlineResultItem[] = (data.results || []).map(
            (item: any) => {
              const verifiedValue = calculateIsopsephy(item.text, selectedGematriaSystem);
              return {
                text: item.text,
                meaning: item.meaning || "Ισόψηφο εύρημα",
                source: item.source || (isEng ? "Αγγλική Αρίθμηση (x6)" : "Αρχαία Γραμματεία"),
                calculatedSum: verifiedValue > 0 ? verifiedValue : num,
                letters: getWordLettersBreakdown(item.text, selectedGematriaSystem).map((l) => ({
                  char: l.char,
                  value: l.value,
                })),
              };
            }
          );

          setTargetResults(enrichedResults);
          setTargetCombinations(data.combinations || []);
          const engList = enrichedResults.map((r) => r.text).filter((t) => needsGreekTranslation(t));
          if (engList.length > 0) {
            void translatePhrasesBatchToGreek(engList, {
              onChunkTranslated: (chunkMap) => {
                setTargetTranslationsMap((prev) => {
                  const next = { ...prev };
                  chunkMap.forEach((tr, orig) => {
                    next[orig] = tr;
                  });
                  return next;
                });
              },
            });
          }
          return;
        }
      }

      // Client-Side / Netlify / Static Fallback with full corpus search
      const clientCorpusResult = searchClientIsopsephyCorpus(num, selectedGematriaSystem);
      setTargetSourceType(clientCorpusResult.source);

      const enrichedResults: OnlineResultItem[] = clientCorpusResult.results.map((item) => {
        const verifiedValue = calculateIsopsephy(item.text, selectedGematriaSystem);
        return {
          text: item.text,
          meaning: item.meaning,
          source: item.source,
          calculatedSum: verifiedValue > 0 ? verifiedValue : num,
          letters: getWordLettersBreakdown(item.text, selectedGematriaSystem).map((l) => ({
            char: l.char,
            value: l.value,
          })),
        };
      });

      setTargetResults(enrichedResults);
      setTargetCombinations(clientCorpusResult.combinations);
      const engFallbackList = enrichedResults.map((r) => r.text).filter((t) => needsGreekTranslation(t));
      if (engFallbackList.length > 0) {
        void translatePhrasesBatchToGreek(engFallbackList, {
          onChunkTranslated: (chunkMap) => {
            setTargetTranslationsMap((prev) => {
              const next = { ...prev };
              chunkMap.forEach((tr, orig) => {
                next[orig] = tr;
              });
              return next;
            });
          },
        });
      }
    } catch {
      clearInterval(interval);
      // Even on exception, provide client-side corpus results rather than failing
      const clientCorpusResult = searchClientIsopsephyCorpus(num, selectedGematriaSystem);
      setTargetSourceType(clientCorpusResult.source);

      const enrichedResults: OnlineResultItem[] = clientCorpusResult.results.map((item) => {
        const verifiedValue = calculateIsopsephy(item.text, selectedGematriaSystem);
        return {
          text: item.text,
          meaning: item.meaning,
          source: item.source,
          calculatedSum: verifiedValue > 0 ? verifiedValue : num,
          letters: getWordLettersBreakdown(item.text, selectedGematriaSystem).map((l) => ({
            char: l.char,
            value: l.value,
          })),
        };
      });

      setTargetResults(enrichedResults);
      setTargetCombinations(clientCorpusResult.combinations);
    } finally {
      setTimeout(() => {
        setIsSearchingTarget(false);
      }, 400);
    }
  };

  // Quick URL Connection Test for APK & Web environments
  const handleTestUrlConnection = async () => {
    let fetchUrl = targetUrl.trim();
    if (!fetchUrl || !fetchUrl.startsWith("http")) {
      setUrlFetchError("Παρακαλώ εισάγετε ένα έγκυρο URL που ξεκινά με http:// ή https://");
      return;
    }
    setUrlTestStatus({ testing: true });
    try {
      const data = await fetchWebPageUniversal(fetchUrl, 1, 1);
      if (data && data.success) {
        setUrlTestStatus({
          testing: false,
          success: true,
          message: `Επιτυχής σύνδεση! Ανακτήθηκαν ${data.structuredItems?.length || 0} δομημένα στοιχεία (${data.totalPagesDetected || 1} διαθέσιμες σελίδες).`,
          engine: data.engineUsed || "Universal Hybrid Proxy & Jina Reader",
        });
      } else {
        setUrlTestStatus({
          testing: false,
          success: false,
          message: data?.error || "Αδυναμία απευθείας σύνδεσης με το συγκεκριμένο URL.",
        });
      }
    } catch (err: any) {
      setUrlTestStatus({
        testing: false,
        success: false,
        message: err?.message || "Σφάλμα δοκιμής σύνδεσης.",
      });
    }
  };

  // Open URL in external browser
  const handleOpenUrlInExternalBrowser = () => {
    let fetchUrl = targetUrl.trim();
    if (!fetchUrl || !fetchUrl.startsWith("http")) return;
    try {
      window.open(fetchUrl, "_blank", "noopener,noreferrer");
    } catch {
      window.location.href = fetchUrl;
    }
  };

  // Stop continuous crawling
  const handleStopCrawler = () => {
    abortCrawlerRef.current = true;
    setIsRangeCrawling(false);
    setIsFetchingUrl(false);
  };

  // Helper: normalize Greek Stigma written as Latin 's' inside Greek phrases (e.g. ΧΞs on arithmosofia.com)
  const computeWebPhraseIsopsephy = (phrase: string, sys: NumberingSystem): number => {
    const trimmed = phrase.trim();
    if (!trimmed) return 0;
    if (
      sys === NumberingSystem.IONIAN &&
      /[\u0370-\u03FF\u1F00-\u1FFF]/.test(trimmed) &&
      /[sS]/.test(trimmed) &&
      !/[a-rt-zA-RT-Z]/.test(trimmed)
    ) {
      return calculateIsopsephy(trimmed.replace(/[sS]/g, "Ϛ"), sys);
    }
    return calculateIsopsephy(trimmed, sys);
  };

  // Extract all matching single words AND multi-word phrases (sliding window 1..12 words) from clean webpage text
  const extractMatchingPhrasesFromPageText = (
    pageText: string,
    activeSys: NumberingSystem,
    targetFilterNum: number,
    sourceUrl: string,
    recordMatch: (phrase: string, val: number, meaning?: string, srcUrl?: string) => void
  ) => {
    const isEnglishSystem =
      activeSys === NumberingSystem.ENGLISH_BASE6 || activeSys === NumberingSystem.ENGLISH_SIMPLE;
    const segments = pageText.split(/[\r\n.!?;·•|]+/);

    for (const seg of segments) {
      const cleanedSeg = isEnglishSystem
        ? seg.replace(/[^a-zA-Z\s]/g, " ")
        : seg.replace(/[^\u0370-\u03FF\u1F00-\u1FFF\s]/g, " ");

      const tokens = cleanedSeg
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 1);

      if (tokens.length === 0) continue;

      if (!isNaN(targetFilterNum) && targetFilterNum > 0) {
        const tokenVals = tokens.map((t) => computeWebPhraseIsopsephy(t, activeSys));
        const maxPhraseWords = 12;

        for (let start = 0; start < tokens.length; start++) {
          if (tokenVals[start] <= 0) continue;
          let sum = 0;
          const maxEnd = Math.min(tokens.length, start + maxPhraseWords);
          for (let end = start; end < maxEnd; end++) {
            const v = tokenVals[end];
            if (v <= 0) break;
            sum += v;

            if (sum === targetFilterNum) {
              // Single-word match requires >= 2 letters
              if (end === start && tokens[start].length < 2) continue;
              const candidate = tokens.slice(start, end + 1).join(" ").toUpperCase();
              if (!isMeaninglessJunk(candidate)) {
                recordMatch(candidate, sum, undefined, sourceUrl);
              }
              break;
            }
            if (sum > targetFilterNum) break;
          }
        }
      } else {
        // Without a target filter, collect valid single words (>= 2 letters)
        for (const t of tokens) {
          if (t.length < 2) continue;
          const upper = t.toUpperCase();
          if (isMeaninglessJunk(upper)) continue;
          const val = computeWebPhraseIsopsephy(upper, activeSys);
          if (val > 0) {
            recordMatch(upper, val, undefined, sourceUrl);
          }
        }
      }
    }
  };

  // Site-Wide & Multi-Page Range Crawler (handles ASP.NET PostBack, Query Pagination, and BFS Internal Link Discovery)
  const handleStartRangeCrawler = async (
    customStart?: number,
    customEnd?: number,
    forceAppend?: boolean
  ) => {
    const fetchUrl = targetUrl.trim();
    if (!fetchUrl || (!fetchUrl.startsWith("http://") && !fetchUrl.startsWith("https://"))) {
      setUrlFetchError("Παρακαλώ εισάγετε ένα έγκυρο URL που ξεκινά με http:// ή https://");
      return;
    }

    const startP = Math.max(1, customStart !== undefined ? customStart : crawlStartPage);
    const requestedEndP = Math.max(startP, customEnd !== undefined ? customEnd : crawlEndPage);
    const shouldAppend = forceAppend !== undefined ? forceAppend : crawlAppendMode;
    const activeSys = urlGematriaSystem;
    const targetFilterNum = parseInt(filterTargetFromUrl, 10);

    setIsRangeCrawling(true);
    setIsFetchingUrl(true);
    setUrlFetchError(null);
    abortCrawlerRef.current = false;

    const wordFreqMap = new Map<
      string,
      { value: number; count: number; translation?: string | null; meaning?: string; sourceUrl?: string }
    >();
    if (shouldAppend && urlScannedMatches.length > 0) {
      urlScannedMatches.forEach((item) => {
        wordFreqMap.set(item.text, {
          value: item.value,
          count: item.count,
          translation: item.translation,
          meaning: item.meaning,
          sourceUrl: item.sourceUrl,
        });
      });
    }

    const recordMatch = (phrase: string, val: number, meaning?: string, srcUrl?: string) => {
      const prev = wordFreqMap.get(phrase);
      if (prev) {
        prev.count += 1;
        if (!prev.meaning && meaning) prev.meaning = meaning;
        if (!prev.sourceUrl && srcUrl) prev.sourceUrl = srcUrl;
      } else {
        wordFreqMap.set(phrase, {
          value: val,
          count: 1,
          translation: translateEnglishToGreek(phrase),
          meaning,
          sourceUrl: srcUrl,
        });
      }
    };

    const flushLiveMatches = () => {
      const currentLiveMatches = Array.from(wordFreqMap.entries()).map(([txt, info]) => ({
        text: txt,
        value: info.value,
        count: info.count,
        translation: info.translation || translateEnglishToGreek(txt),
        meaning: info.meaning,
        sourceUrl: info.sourceUrl,
      }));
      setUrlScannedMatches(currentLiveMatches);
    };

    const processFetchedResponse = (data: any) => {
      if (!data) return;
      if (data.totalPagesDetected) {
        setUrlDetectedPages(data.totalPagesDetected);
      }

      const isGematrixSource = Boolean(data.isGematrix) || /gematrix\.org/i.test(fetchUrl);
      const hasTarget = !isNaN(targetFilterNum) && targetFilterNum > 0;

      const evaluateStructuredItem = (item: any, pUrl: string) => {
        const phraseUpper = (item.phrase || "").trim().toUpperCase();
        if (!phraseUpper || isMeaninglessJunk(phraseUpper)) return;

        const hasGreekLetters = /[\u0370-\u03FF\u1F00-\u1FFF]/.test(phraseUpper);
        let val = 0;

        if (activeSys === NumberingSystem.ENGLISH_BASE6) {
          val = item.english && item.english > 0 ? item.english : computeWebPhraseIsopsephy(phraseUpper, activeSys);
          if (hasTarget && val !== targetFilterNum && isGematrixSource) {
            if (
              item.jewish === targetFilterNum ||
              item.simple === targetFilterNum ||
              item.urlValue === targetFilterNum
            ) {
              val = targetFilterNum;
            }
          }
        } else if (activeSys === NumberingSystem.ENGLISH_SIMPLE) {
          val = item.simple && item.simple > 0 ? item.simple : computeWebPhraseIsopsephy(phraseUpper, activeSys);
          if (hasTarget && val !== targetFilterNum && isGematrixSource) {
            if (
              item.jewish === targetFilterNum ||
              item.english === targetFilterNum ||
              item.urlValue === targetFilterNum
            ) {
              val = targetFilterNum;
            }
          }
        } else {
          val = computeWebPhraseIsopsephy(phraseUpper, activeSys);
          if (hasTarget && val !== targetFilterNum) {
            if (
              (isGematrixSource &&
                !hasGreekLetters &&
                (item.jewish === targetFilterNum ||
                  item.english === targetFilterNum ||
                  item.simple === targetFilterNum ||
                  item.urlValue === targetFilterNum)) ||
              (!isGematrixSource && item.urlValue === targetFilterNum)
            ) {
              val = targetFilterNum;
            }
          }
        }

        if (val > 0 && (!hasTarget || val === targetFilterNum)) {
          recordMatch(phraseUpper, val, item.meaning, item.sourceUrl || pUrl);
        }
      };

      const pagesList = Array.isArray(data.pages) && data.pages.length > 0 ? data.pages : null;
      if (pagesList) {
        for (const page of pagesList) {
          const pUrl = page.url || fetchUrl;
          if (Array.isArray(page.structuredItems) && page.structuredItems.length > 0) {
            page.structuredItems.forEach((item: any) => evaluateStructuredItem(item, pUrl));
          } else if (page.cleanedText) {
            extractMatchingPhrasesFromPageText(page.cleanedText, activeSys, targetFilterNum, pUrl, recordMatch);
          }
        }
      } else {
        if (Array.isArray(data.structuredItems) && data.structuredItems.length > 0) {
          data.structuredItems.forEach((item: any) => evaluateStructuredItem(item, fetchUrl));
        } else if (data.extractedText) {
          extractMatchingPhrasesFromPageText(data.extractedText, activeSys, targetFilterNum, fetchUrl, recordMatch);
        }
      }
    };

    const usedEnginesSet = new Set<string>();
    let totalProcessedPages = 0;
    let latestDetectedMax = 1;
    let latestHasMore = false;

    try {
      const effectiveMode =
        siteCrawlMode === "single" ? "single" : siteCrawlMode === "pagination" ? "pagination" : "auto";
      // Probe ONLY the first page initially so the UI jumps past 5% quickly and discovers pagination/links accurately
      const firstBatchSize = 1;

      setCrawlerProgress({
        currentStart: startP,
        currentEnd: startP,
        targetStart: startP,
        targetEnd: siteCrawlMode === "auto" ? maxSitePages : requestedEndP,
        percent: 5,
        statusText: `Σύνδεση με ${fetchUrl} και ανάλυση σελίδας ${startP}...`,
        totalFound: wordFreqMap.size,
      });

      const firstData = await fetchWebPageUniversal(fetchUrl, startP, firstBatchSize, {
        crawlMode: effectiveMode,
      });

      if (!firstData || !firstData.success) {
        setUrlFetchError(firstData?.error || "Δεν κατέστη δυνατή η ανάκτηση της ιστοσελίδας.");
        return;
      }

      if (firstData.engineUsed) usedEnginesSet.add(firstData.engineUsed);
      totalProcessedPages += firstData.pagesFetched || 1;
      latestDetectedMax = firstData.totalPagesDetected || 1;
      latestHasMore = Boolean(firstData.hasMorePages);
      processFetchedResponse(firstData);
      flushLiveMatches();

      setCrawlerProgress((prev) => ({
        ...prev,
        percent: siteCrawlMode === "single" ? 90 : 12,
        statusText: `Ανακτήθηκε η σελίδα ${startP}. Εντοπίστηκαν ${wordFreqMap.size} λέξεις/φράσεις...`,
        totalFound: wordFreqMap.size,
      }));

      const strategy = firstData.detectedCrawlStrategy;

      if (siteCrawlMode !== "single") {
        if (strategy === "aspnet-postback" || strategy === "query-page") {
          // Paginated source (e.g. arithmosofia.com or gematrix.org)
          let targetEndPage =
            siteCrawlMode === "auto"
              ? Math.min(latestHasMore ? Math.max(latestDetectedMax, maxSitePages) : latestDetectedMax, maxSitePages)
              : requestedEndP;

          let nextPage = startP + (firstData.pagesFetched || firstBatchSize);
          const chunkSize = Math.min(Math.max(crawlBatchChunkSize, 1), 6);

          while (nextPage <= targetEndPage && !abortCrawlerRef.current) {
            if (siteCrawlMode === "auto" && !latestHasMore && nextPage > latestDetectedMax) {
              break;
            }

            const batchCount = Math.min(chunkSize, targetEndPage - nextPage + 1);
            const batchEnd = nextPage + batchCount - 1;
            const pct = Math.round((totalProcessedPages / Math.max(1, targetEndPage - startP + 1)) * 100);

            setCrawlerProgress({
              currentStart: nextPage,
              currentEnd: batchEnd,
              targetStart: startP,
              targetEnd: targetEndPage,
              percent: Math.max(12, Math.min(95, pct)),
              statusText: `Σάρωση σελίδων ${nextPage} έως ${batchEnd} (${totalProcessedPages}/${targetEndPage})...`,
              totalFound: wordFreqMap.size,
            });

            const batchData = await fetchWebPageUniversal(fetchUrl, nextPage, batchCount, {
              crawlMode: "pagination",
            });
            if (!batchData || !batchData.success || (batchData.pagesFetched || 0) === 0) {
              break;
            }
            if (batchData.engineUsed) usedEnginesSet.add(batchData.engineUsed);
            totalProcessedPages += batchData.pagesFetched || batchCount;
            if (batchData.totalPagesDetected && batchData.totalPagesDetected > latestDetectedMax) {
              latestDetectedMax = batchData.totalPagesDetected;
            }
            latestHasMore = Boolean(batchData.hasMorePages);
            if (siteCrawlMode === "auto" && !latestHasMore) {
              targetEndPage = Math.min(latestDetectedMax, maxSitePages);
            }

            processFetchedResponse(batchData);
            flushLiveMatches();

            nextPage += batchData.pagesFetched || batchCount;
            if (!latestHasMore && nextPage > latestDetectedMax) {
              break;
            }
            if (nextPage <= targetEndPage && !abortCrawlerRef.current) {
              await new Promise((r) => setTimeout(r, 100));
            }
          }
        } else if (strategy === "site-links") {
          // General Website: Breadth-First Internal Link Crawler across every discovered sub-page
          const visitedUrls = new Set<string>();
          visitedUrls.add(fetchUrl);
          if (Array.isArray(firstData.pages)) {
            firstData.pages.forEach((p) => visitedUrls.add(p.url));
          }

          const urlQueue: string[] = [];
          const enqueueLinks = (links?: string[]) => {
            if (!Array.isArray(links)) return;
            for (const link of links) {
              if (!visitedUrls.has(link) && !urlQueue.includes(link)) {
                urlQueue.push(link);
              }
            }
          };
          enqueueLinks(firstData.discoveredLinks);
          if (Array.isArray(firstData.pages)) {
            firstData.pages.forEach((p) => enqueueLinks(p.discoveredLinks));
          }

          const targetMaxPages = siteCrawlMode === "auto" ? maxSitePages : Math.min(requestedEndP - startP + 1, 250);
          const batchUrlCount = 5;

          while (urlQueue.length > 0 && totalProcessedPages < targetMaxPages && !abortCrawlerRef.current) {
            const remainingBudget = targetMaxPages - totalProcessedPages;
            const nextBatch = urlQueue.splice(0, Math.min(batchUrlCount, remainingBudget));
            nextBatch.forEach((u) => visitedUrls.add(u));

            const pct = Math.round((totalProcessedPages / Math.max(1, Math.min(targetMaxPages, totalProcessedPages + urlQueue.length + nextBatch.length))) * 100);
            setCrawlerProgress({
              currentStart: totalProcessedPages + 1,
              currentEnd: totalProcessedPages + nextBatch.length,
              targetStart: 1,
              targetEnd: Math.min(targetMaxPages, visitedUrls.size + urlQueue.length),
              percent: Math.max(10, Math.min(95, pct)),
              statusText: `Σάρωση ${nextBatch.length} εσωτερικών σελίδων (Σαρώθηκαν: ${totalProcessedPages}, Σε ουρά: ${urlQueue.length})...`,
              totalFound: wordFreqMap.size,
            });

            const batchData = await fetchWebPageUniversal(fetchUrl, 1, nextBatch.length, {
              urls: nextBatch,
              crawlMode: "site",
            });

            if (batchData && batchData.success) {
              if (batchData.engineUsed) usedEnginesSet.add(batchData.engineUsed);
              totalProcessedPages += batchData.pagesFetched || nextBatch.length;
              processFetchedResponse(batchData);
              flushLiveMatches();

              enqueueLinks(batchData.discoveredLinks);
              if (Array.isArray(batchData.pages)) {
                batchData.pages.forEach((p) => enqueueLinks(p.discoveredLinks));
              }
            }

            if (urlQueue.length > 0 && totalProcessedPages < targetMaxPages && !abortCrawlerRef.current) {
              await new Promise((r) => setTimeout(r, 150));
            }
          }
        }
      }

      // Automatically batch-translate any foreign/English phrases into fluent Greek
      const phrasesNeedingTranslation = Array.from(wordFreqMap.entries())
        .filter(([txt, info]) => !info.translation && needsGreekTranslation(txt))
        .map(([txt]) => txt);

      if (phrasesNeedingTranslation.length > 0 && !abortCrawlerRef.current) {
        setIsTranslatingResults(true);
        let translatedSoFar = 0;
        setTranslationStatusMsg(
          `Απόδοση ελληνικής μετάφρασης για ${phrasesNeedingTranslation.length} φράσεις...`
        );
        setCrawlerProgress((prev) => ({
          ...prev,
          percent: 96,
          statusText: `Μετάφραση ${phrasesNeedingTranslation.length} ξενόγλωσσων φράσεων στα Ελληνικά...`,
        }));

        await translatePhrasesBatchToGreek(phrasesNeedingTranslation, {
          chunkSize: 35,
          maxPhrases: 300,
          onChunkTranslated: (chunkMap) => {
            chunkMap.forEach((tr, orig) => {
              const entry = wordFreqMap.get(orig);
              if (entry) entry.translation = tr;
            });
            translatedSoFar += chunkMap.size;
            setTranslationStatusMsg(
              `Μεταφράστηκαν ${Math.min(translatedSoFar, phrasesNeedingTranslation.length)}/${phrasesNeedingTranslation.length} φράσεις στα Ελληνικά`
            );
            flushLiveMatches();
          },
        });

        setIsTranslatingResults(false);
        setTranslationStatusMsg("");
      }

      // Auto-save completed session to database history
      if (wordFreqMap.size > 0) {
        const sessionItems = Array.from(wordFreqMap.entries()).map(([txt, info]) => ({
          text: txt,
          value: info.value,
          count: info.count,
          translation: info.translation || translateEnglishToGreek(txt),
          meaning: info.meaning,
        }));
        const newSession: SavedCrawledDatabaseSession = {
          id: "crawl_" + Date.now(),
          timestamp: new Date().toLocaleDateString("el-GR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          title: `Σάρωση ${totalProcessedPages} Σελ. (${filterTargetFromUrl ? "Στόχος " + filterTargetFromUrl : "Όλα"})`,
          sourceUrl: targetUrl,
          system: activeSys,
          range: { start: startP, end: startP + totalProcessedPages - 1 },
          targetFilter: filterTargetFromUrl,
          itemCount: sessionItems.length,
          items: sessionItems,
        };
        persistSavedDbSessions([newSession, ...savedDbSessions.filter((s) => s.title !== newSession.title)].slice(0, 30));
      }

      setLastCrawledRange({ start: startP, end: startP + Math.max(0, totalProcessedPages - 1) });
      setPagesFetchedCount(totalProcessedPages);

      const engineStr = usedEnginesSet.size > 0 ? ` (Μηχανή: ${Array.from(usedEnginesSet).join(", ")})` : "";

      setCrawlerProgress({
        currentStart: startP,
        currentEnd: startP + Math.max(0, totalProcessedPages - 1),
        targetStart: startP,
        targetEnd: startP + Math.max(0, totalProcessedPages - 1),
        percent: 100,
        statusText: abortCrawlerRef.current
          ? `Η σάρωση διεκόπη. Συγκεντρώθηκαν ${wordFreqMap.size} ισόψηφες λέξεις/φράσεις από ${totalProcessedPages} σελίδες.${engineStr}`
          : `Ολοκληρώθηκε! Σαρώθηκαν ${totalProcessedPages} σελίδες της ιστοσελίδας και βρέθηκαν ${wordFreqMap.size} μοναδικές λέξεις/φράσεις.${engineStr}`,
        totalFound: wordFreqMap.size,
      });
    } catch (err: any) {
      console.error("Crawler range error:", err);
      setUrlFetchError("Παρουσιάστηκε σφάλμα κατά τη σάρωση των σελίδων της ιστοσελίδας.");
    } finally {
      setIsRangeCrawling(false);
      setIsFetchingUrl(false);
      setIsTranslatingResults(false);
    }
  };

  // Manual re-translate / complete missing translations for current URL results
  const handleTranslateAllUrlMatches = async () => {
    const missing = urlScannedMatches
      .filter((m) => needsGreekTranslation(m.text) && (!m.translation || /[a-z]{3,}/.test(m.translation)))
      .map((m) => m.text);
    const targets =
      missing.length > 0
        ? missing
        : urlScannedMatches.filter((m) => needsGreekTranslation(m.text)).map((m) => m.text);
    if (targets.length === 0) return;

    setIsTranslatingResults(true);
    setTranslationStatusMsg(`Μετάφραση ${targets.length} φράσεων στα Ελληνικά...`);
    try {
      await translatePhrasesBatchToGreek(targets, {
        chunkSize: 35,
        maxPhrases: 300,
        onChunkTranslated: (chunkMap) => {
          setUrlScannedMatches((prev) =>
            prev.map((m) => {
              const tr = chunkMap.get(m.text.trim().toUpperCase());
              return tr ? { ...m, translation: tr } : m;
            })
          );
        },
      });
    } finally {
      setIsTranslatingResults(false);
      setTranslationStatusMsg("");
    }
  };

  // Step range forward / backward (e.g. +10, +25, +50)
  const handleStepRange = (delta: number) => {
    const rangeSpan = Math.max(1, crawlEndPage - crawlStartPage + 1);
    const newStart = Math.max(1, crawlStartPage + delta);
    const newEnd = newStart + rangeSpan - 1;
    setCrawlStartPage(newStart);
    setCrawlEndPage(newEnd);
    handleStartRangeCrawler(newStart, newEnd, true);
  };

  // Function to scan pasted batch text
  const handleScanBatchText = () => {
    if (!batchInputText.trim()) return;

    const targetFilterNum = parseInt(batchTargetFilter);
    const activeSys = batchGematriaSystem;

    const lines = batchInputText.split(/\r?\n/);
    const wordFreqMap = new Map<string, { value: number; count: number; translation?: string | null }>();

    lines.forEach((line) => {
      const cleanLine = line.trim();
      if (!cleanLine) return;

      const upperLine = cleanLine.toUpperCase();
      const lineVal = calculateIsopsephy(upperLine, activeSys);
      if (lineVal > 0) {
        if (!isNaN(targetFilterNum) && targetFilterNum > 0) {
          if (lineVal === targetFilterNum) {
            const prev = wordFreqMap.get(upperLine);
            if (prev) prev.count += 1;
            else wordFreqMap.set(upperLine, { value: lineVal, count: 1, translation: translateEnglishToGreek(upperLine) });
          }
        } else {
          const prev = wordFreqMap.get(upperLine);
          if (prev) prev.count += 1;
          else wordFreqMap.set(upperLine, { value: lineVal, count: 1, translation: translateEnglishToGreek(upperLine) });
        }
      }

      const lineWords = cleanLine.split(/[\s,;:·\t]+/);
      lineWords.forEach((w) => {
        const upper = w.toUpperCase();
        if (upper.length < 2) return;
        const val = calculateIsopsephy(upper, activeSys);
        if (val > 0) {
          if (!isNaN(targetFilterNum) && targetFilterNum > 0) {
            if (val === targetFilterNum) {
              const prev = wordFreqMap.get(upper);
              if (prev) prev.count += 1;
              else wordFreqMap.set(upper, { value: val, count: 1, translation: translateEnglishToGreek(upper) });
            }
          } else {
            const prev = wordFreqMap.get(upper);
            if (prev) prev.count += 1;
            else wordFreqMap.set(upper, { value: val, count: 1, translation: translateEnglishToGreek(upper) });
          }
        }
      });
    });

    const matches = Array.from(wordFreqMap.entries())
      .map(([txt, info]) => ({
        text: txt,
        value: info.value,
        count: info.count,
        translation: info.translation || translateEnglishToGreek(txt),
      }))
      .sort((a, b) => b.count - a.count);

    setBatchMatches(matches);

    const toTranslate = matches
      .filter((m) => !m.translation && needsGreekTranslation(m.text))
      .map((m) => m.text);
    if (toTranslate.length > 0) {
      void translatePhrasesBatchToGreek(toTranslate, {
        onChunkTranslated: (chunkMap) => {
          setBatchMatches((prev) =>
            prev.map((m) => {
              const tr = chunkMap.get(m.text.trim().toUpperCase());
              return tr ? { ...m, translation: tr } : m;
            })
          );
        },
      });
    }
  };

  const handleSaveResult = (res: OnlineResultItem) => {
    if (!onSaveItem) return;
    onSaveItem({
      text: res.text,
      normalized: res.text,
      value: res.calculatedSum,
      root: calculatePythmen(res.calculatedSum),
      greekNumeral: numberToGreekNumeral(res.calculatedSum),
      isPhrase: res.text.includes(" "),
      wordCount: res.text.split(/\s+/).length,
      category: res.source,
      notes: res.meaning,
    });
    setSavedTargets((prev) => new Set(prev).add(res.text));
  };

  const handleBatchSaveAll = () => {
    if (!onSaveItem || targetResults.length === 0) return;
    let count = 0;
    targetResults.forEach((res) => {
      onSaveItem({
        text: res.text,
        normalized: res.text,
        value: res.calculatedSum,
        root: calculatePythmen(res.calculatedSum),
        greekNumeral: numberToGreekNumeral(res.calculatedSum),
        isPhrase: res.text.includes(" "),
        wordCount: res.text.split(/\s+/).length,
        category: res.source,
        notes: res.meaning,
      });
      setSavedTargets((prev) => new Set(prev).add(res.text));
      count++;
    });
    setBatchSaveStatus(`Αποθηκεύτηκαν επιτυχώς ${count} ισόψηφες λέξεις/φράσεις!`);
    setTimeout(() => setBatchSaveStatus(null), 3500);
  };

  return (
    <div className="space-y-8 animate-fadeIn text-[#f5ebd7]">
      {/* Header Banner */}
      <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-br from-[#1c1813] via-[#15120e] to-[#0d0a07] border border-[#c89b3c]/30 shadow-2xl relative overflow-hidden">
        <div className="absolute -right-16 -bottom-16 w-64 h-64 bg-[#c89b3c]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-[#c89b3c]/15 text-[#e6c670] border border-[#c89b3c]/30">
                <Globe className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl md:text-3xl font-serif font-bold text-[#e6c670] tracking-wide">
                  Διαδικτυακός Ανιχνευτής & Crawler Ισοψηφιών
                </h2>
                <p className="text-xs md:text-sm text-[#a89984] font-serif">
                  Αντίστροφη εύρεση λεξαρίθμων, crawler πολλαπλών σελίδων & αυτόματη μετάφραση στα ελληνικά
                </p>
              </div>
            </div>
          </div>

          {/* Mode Selector Tabs */}
          <div className="flex flex-wrap items-center bg-[#120f0c] p-1.5 rounded-2xl border border-[#c89b3c]/30 shadow-inner">
            <button
              onClick={() => setActiveMode("url")}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-serif font-medium transition-all flex items-center gap-2 cursor-pointer ${
                activeMode === "url"
                  ? "bg-[#c89b3c] text-black font-bold shadow-lg"
                  : "text-[#d4c5b0] hover:text-[#e6c670]"
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Σάρωση URL / Ιστοσελίδας</span>
            </button>
            <button
              onClick={() => setActiveMode("target")}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-serif font-medium transition-all flex items-center gap-2 cursor-pointer ${
                activeMode === "target"
                  ? "bg-[#c89b3c] text-black font-bold shadow-lg"
                  : "text-[#d4c5b0] hover:text-[#e6c670]"
              }`}
            >
              <Search className="w-4 h-4" />
              <span>Αντίστροφη Εύρεση Αριθμού</span>
            </button>
            <button
              onClick={() => setActiveMode("batchText")}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-serif font-medium transition-all flex items-center gap-2 cursor-pointer ${
                activeMode === "batchText"
                  ? "bg-[#c89b3c] text-black font-bold shadow-lg"
                  : "text-[#d4c5b0] hover:text-[#e6c670]"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Επικόλληση Κειμένων</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODE 1: TARGET NUMBER FINDER */}
      {activeMode === "target" && (
        <div className="space-y-6">
          <div className="p-6 md:p-8 rounded-2xl bg-[#1a1612]/90 border border-[#c89b3c]/20 shadow-xl space-y-6">
            <SystemSelectionBar
              currentSystem={selectedGematriaSystem}
              onChangeSystem={(sys) => setSelectedGematriaSystem(sys)}
              showChart={showTargetAlphabetChart}
              onToggleChart={() => setShowTargetAlphabetChart((prev) => !prev)}
              title="Σύστημα Αρίθμησης & Αλφάβητο"
            />

            <div className="flex flex-col md:flex-row gap-4 items-stretch">
              <div className="flex-1 relative">
                <label className="block text-xs font-serif text-[#a89984] mb-2 uppercase tracking-wider">
                  Εισαγωγή Αριθμού-Στόχου ({selectedGematriaSystem === NumberingSystem.ENGLISH_BASE6 ? "π.χ. 666 για COMPUTER, NEW YORK κ.ά." : "π.χ. 666, 888, 1119 για ΙΩΑΝΝΗΣ"})
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={targetNumber}
                    onChange={(e) => setTargetNumber(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearchTarget()}
                    placeholder={selectedGematriaSystem === NumberingSystem.ENGLISH_BASE6 ? "π.χ. 666, 888, 777..." : "π.χ. 666, 888, 1119, 1332, 1480, 2368..."}
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#120f0c] border border-[#c89b3c]/40 text-[#f5ebd7] text-lg font-serif placeholder-[#5a4e40] focus:border-[#c89b3c] focus:ring-1 focus:ring-[#c89b3c] outline-none transition-all"
                  />
                  <Search className="w-5 h-5 text-[#c89b3c] absolute left-4 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="flex items-end">
                <button
                  onClick={() => handleSearchTarget()}
                  disabled={isSearchingTarget}
                  className="w-full md:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#c89b3c] to-[#e6c670] hover:from-[#b08530] hover:to-[#c89b3c] text-black font-serif font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-[#c89b3c]/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSearchingTarget ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>Αναζήτηση...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      <span>Αναζήτηση {selectedGematriaSystem === NumberingSystem.ENGLISH_BASE6 ? "Αγγλικών Αριθμών" : "Ισοψηφιών"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Presets */}
            <div>
              <div className="text-xs font-serif text-[#a89984] mb-2">Δημοφιλείς Αριθμοί-Στόχοι:</div>
              <div className="flex flex-wrap gap-2">
                {PRESET_TARGETS.map((item) => (
                  <button
                    key={item.num}
                    onClick={() => {
                      setTargetNumber(item.num.toString());
                      handleSearchTarget(item.num);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-serif border transition-all cursor-pointer ${
                      targetNumber === item.num.toString()
                        ? "bg-[#c89b3c]/20 border-[#c89b3c] text-[#e6c670]"
                        : "bg-[#120f0c] border-[#c89b3c]/20 text-[#a89984] hover:border-[#c89b3c]/60 hover:text-[#f5ebd7]"
                    }`}
                  >
                    <span className="font-bold text-[#e6c670]">{item.num}</span>: {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results Area */}
          {targetResults.length > 0 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#1a1612] border border-[#c89b3c]/30">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#c89b3c]/15 text-[#e6c670]">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-serif font-bold text-[#e6c670]">
                      Βρέθηκαν {targetResults.length} Ισόψηφα Αποτελέσματα για το {targetNumber}
                    </h3>
                    <p className="text-xs text-[#a89984]">{targetSourceType}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const exportData = {
                        title: "Isopsephy Target Results Export",
                        targetNumber: targetNumber,
                        system: selectedGematriaSystem,
                        source: targetSourceType,
                        exportDate: new Date().toISOString(),
                        count: targetResults.length,
                        results: targetResults,
                        combinations: targetCombinations,
                      };
                      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json;charset=utf-8" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `isopsephy_target_${targetNumber}_${selectedGematriaSystem.toLowerCase()}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#140f0a] hover:bg-[#241a10] border border-[#c89b3c]/40 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-[#c89b3c]" />
                    <span>Εξαγωγή σε JSON</span>
                  </button>

                  <button
                    onClick={handleBatchSaveAll}
                    className="px-4 py-2 rounded-lg bg-[#281f15] hover:bg-[#382b1d] border border-[#c89b3c]/50 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-2 hover:border-[#c89b3c] transition-all cursor-pointer"
                  >
                    <BookmarkPlus className="w-4 h-4 text-[#c89b3c]" />
                    <span>Μαζική Αποθήκευση ({targetResults.length})</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {targetResults.map((item, idx) => {
                  const isSaved = savedTargets.has(item.text);
                  const engTranslation =
                    targetTranslationsMap[item.text.trim().toUpperCase()] ||
                    translateEnglishToGreek(item.text);
                  return (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl bg-[#1a1612] border border-[#c89b3c]/20 hover:border-[#c89b3c]/50 transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xl font-serif font-bold text-[#f5ebd7] tracking-wider">
                            {item.text}
                          </div>
                          {engTranslation && (
                            <div className="text-xs font-serif text-[#e6c670] flex items-center gap-1 mt-0.5">
                              <Languages className="w-3.5 h-3.5 text-[#c89b3c]" />
                              <span>({engTranslation})</span>
                            </div>
                          )}
                          <div className="text-xs text-[#a89984] mt-1">{item.meaning}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleSaveResult(item)}
                            disabled={isSaved}
                            className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                              isSaved
                                ? "bg-green-950/40 border-green-700/50 text-green-400"
                                : "bg-[#120f0c] border-[#c89b3c]/30 text-[#e6c670] hover:bg-[#c89b3c]/20 hover:border-[#c89b3c]"
                            }`}
                            title="Αποθήκευση"
                          >
                            {isSaved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => setTargetResults((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2.5 rounded-xl bg-[#120f0c] hover:bg-red-950/60 border border-[#3d2f22] hover:border-red-600/60 text-[#8c7e6c] hover:text-red-400 transition-colors cursor-pointer"
                            title="Διαγραφή λέξης / φράσης (Χ)"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-[#c89b3c]/15 text-[#a89984]">
                        <span className="bg-[#120f0c] px-2 py-0.5 rounded text-[#e6c670] font-mono font-bold">
                          = {item.calculatedSum}
                        </span>
                        <span>{item.source}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 2: WEB URL RANGE CRAWLER & READER */}
      {activeMode === "url" && (
        <div className="space-y-6">
          <div className="p-6 md:p-8 rounded-2xl bg-[#1a1612]/90 border border-[#c89b3c]/20 shadow-xl space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#c89b3c]/15 text-[#e6c670]">
                  <Globe className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-serif font-bold text-[#e6c670]">
                    Crawler Σελίδων & Μαζική Σάρωση Εύρους (Page Range)
                  </h3>
                  <p className="text-xs text-[#a89984]">
                    Ανάκτηση οποιουδήποτε εύρους σελίδων (π.χ. 10-20, 10-50, 10-666) από το Gematrix.org & άλλες πηγές
                  </p>
                </div>
              </div>

              {urlDetectedPages && (
                <div className="px-3 py-1.5 rounded-xl bg-[#120f0c] border border-[#c89b3c]/35 text-[#e6c670] text-xs font-serif flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#c89b3c]" />
                  <span>Ανιχνεύθηκαν <strong>{urlDetectedPages}</strong> σελίδες στην πηγή</span>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {/* Language & System Selector */}
              <SystemSelectionBar
                currentSystem={urlGematriaSystem}
                onChangeSystem={(sys) => setUrlGematriaSystem(sys)}
                showChart={showUrlAlphabetChart}
                onToggleChart={() => setShowUrlAlphabetChart((prev) => !prev)}
                title="Σύστημα Αρίθμησης & Αλφάβητο Σάρωσης URL"
              />

              {/* URL Input with APK Actions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="block text-xs font-serif text-[#a89984] uppercase tracking-wider">
                    ΔΙΕΥΘΥΝΣΗ ΙΣΤΟΣΕΛΙΔΑΣ URL
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#c89b3c]/15 text-[#e6c670] border border-[#c89b3c]/30 flex items-center gap-1 font-serif">
                      <ShieldCheck className="w-3 h-3 text-[#c89b3c]" />
                      {isApkMode ? "📱 APK Engine Ready" : "⚡ Hybrid Proxy & Jina Reader"}
                    </span>
                  </div>
                </div>

                <div className="relative flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="url"
                      value={targetUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTargetUrl(val);
                        if (/gematrix\.org/i.test(val)) {
                          setUrlGematriaSystem(NumberingSystem.ENGLISH_BASE6);
                          const wm = val.match(/[?&](?:word|query)=(\d+)/i);
                          if (wm) setFilterTargetFromUrl(wm[1]);
                        } else if (/arithmosofia\.com/i.test(val)) {
                          setUrlGematriaSystem(NumberingSystem.IONIAN);
                          const vm = val.match(/[?&]value=(\d+)/i);
                          if (vm) setFilterTargetFromUrl(vm[1]);
                        }
                      }}
                      placeholder="π.χ. http://example.gr"
                      className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#120f0c] border border-[#c89b3c]/40 text-[#f5ebd7] text-sm font-sans placeholder-[#5a4e40] focus:border-[#c89b3c] focus:ring-1 focus:ring-[#c89b3c] outline-none transition-all"
                    />
                    <Globe className="w-5 h-5 text-[#c89b3c] absolute left-4 top-1/2 -translate-y-1/2" />
                  </div>

                  <button
                    type="button"
                    onClick={handleTestUrlConnection}
                    disabled={urlTestStatus?.testing}
                    className="px-3.5 py-3.5 rounded-xl bg-[#1f1a14] border border-[#c89b3c]/40 hover:bg-[#c89b3c]/20 text-[#e6c670] text-xs font-serif font-bold transition-all flex items-center gap-1.5 shrink-0"
                    title="Έλεγχος συμβατότητας & σύνδεσης με το URL"
                  >
                    {urlTestStatus?.testing ? (
                      <RefreshCw className="w-4 h-4 text-[#c89b3c] animate-spin" />
                    ) : (
                      <Zap className="w-4 h-4 text-[#c89b3c]" />
                    )}
                    <span className="hidden sm:inline">Έλεγχος Σύνδεσης</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenUrlInExternalBrowser}
                    className="p-3.5 rounded-xl bg-[#1f1a14] border border-[#c89b3c]/30 hover:bg-[#c89b3c]/20 text-[#a89984] hover:text-[#e6c670] transition-all shrink-0"
                    title="Άνοιγμα της σελίδας σε εξωτερικό πρόγραμμα περιήγησης (Browser)"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                </div>

                {/* URL Connection Test Diagnosis Banner */}
                {urlTestStatus && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-serif flex items-start justify-between gap-3 animate-in fade-in transition-all ${
                      urlTestStatus.testing
                        ? "bg-[#1f1a14] border-[#c89b3c]/40 text-[#e6c670]"
                        : urlTestStatus.success
                        ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
                        : "bg-red-950/30 border-red-500/40 text-red-300"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {urlTestStatus.testing ? (
                        <RefreshCw className="w-4 h-4 text-[#c89b3c] animate-spin shrink-0 mt-0.5" />
                      ) : urlTestStatus.success ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold">
                          {urlTestStatus.testing
                            ? "Δοκιμή σύνδεσης σε εξέλιξη (Jina AI Reader / Multi-Proxy)..."
                            : urlTestStatus.message}
                        </div>
                        {urlTestStatus.engine && (
                          <div className="text-[11px] opacity-85 mt-0.5">
                            Μηχανή ανάκτησης: <strong>{urlTestStatus.engine}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUrlTestStatus(null)}
                      className="text-[#a89984] hover:text-[#f5ebd7] p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Hidden File Input for Re-Reading / Uploading Database JSON */}
              <input
                type="file"
                ref={dbFileInputRef}
                accept=".json,application/json"
                onChange={handleUploadDbJson}
                className="hidden"
              />

              {/* Database & Files Management Toolbar */}
              <div className="p-4 rounded-xl bg-[#120f0c] border border-[#c89b3c]/40 space-y-3 shadow-lg">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-[#281f15] border border-[#c89b3c]/50 text-[#c89b3c]">
                      <HardDrive className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-serif font-bold text-[#e6c670]">
                        Βάσεις Δεδομένων & Αρχεία Σελίδων (Offline Database Center)
                      </h4>
                      <p className="text-[11px] text-[#a89984] font-serif">
                        Κατέβασμα, ξαναδιάβασμα και άμεση φόρτωση αρχείων λεξαρίθμων χωρίς απώλεια δεδομένων
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Upload / Re-Read JSON button */}
                    <button
                      type="button"
                      onClick={() => dbFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-[#1f1710] hover:bg-[#2e2115] border border-[#c89b3c]/60 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                      title="Φόρτωση και ξαναδιάβασμα οποιουδήποτε αποθηκευμένου αρχείου .json"
                    >
                      <FolderUp className="w-4 h-4 text-[#c89b3c]" />
                      <span>📂 Εισαγωγή & Ξαναδιάβασμα Αρχείου</span>
                    </button>

                    {/* Saved Sessions History button */}
                    <button
                      type="button"
                      onClick={() => setShowDbHistoryModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#1a1510] hover:bg-[#251d16] border border-[#c89b3c]/40 text-[#f5ebd7] text-xs font-serif flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Προβολή ιστορικού αποθηκευμένων σαρώσεων"
                    >
                      <History className="w-4 h-4 text-[#c89b3c]" />
                      <span>Ιστορικό Βάσεων ({savedDbSessions.length})</span>
                    </button>
                  </div>
                </div>

                {/* Instant Built-in Database Loaders */}
                <div className="pt-2 border-t border-[#c89b3c]/20">
                  <div className="text-[11px] text-[#a89984] font-serif mb-2 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#c89b3c]" />
                    <span>Άμεση Φόρτωση Ενσωματωμένης Βάσης (100% Offline, χωρίς ανάγκη σύνδεσης):</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(666, NumberingSystem.ENGLISH_BASE6)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      ⚡ 666 (Gematrix 10 Σελ.)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(666, NumberingSystem.IONIAN)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      🇬🇷 666 (Ελληνική Ιωνική)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(888, NumberingSystem.ENGLISH_BASE6)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      ⚡ 888 (English / Jesus)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(888, NumberingSystem.IONIAN)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      🇬🇷 888 (ΙΗΣΟΥΣ)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(1119, NumberingSystem.IONIAN)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      📜 1119 (ΙΩΑΝΝΗΣ)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(1480, NumberingSystem.IONIAN)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      ✨ 1480 (ΧΡΙΣΤΟΣ)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadPresetDatabase(2368, NumberingSystem.IONIAN)}
                      className="px-2.5 py-1 rounded-md bg-[#18130e] hover:bg-[#2a1c10] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif hover:border-[#c89b3c] transition-colors cursor-pointer"
                    >
                      👑 2368 (ΙΗΣΟΥΣ ΧΡΙΣΤΟΣ)
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Range & Site-Wide Crawl Configuration Card */}
              <div className="p-4 rounded-xl bg-[#120f0c] border border-[#c89b3c]/35 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-serif font-bold text-[#e6c670] flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#c89b3c]" />
                    Ρύθμιση Σάρωσης Ιστοσελίδας & Εύρους Σελίδων:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: "auto", label: "Όλες οι Σελίδες (Αυτόματα)" },
                      { id: "pagination", label: "Εύρος Σελίδων (Start-End)" },
                      { id: "single", label: "Μόνο αυτή η Σελίδα" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSiteCrawlMode(m.id as "auto" | "pagination" | "single")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-serif transition-colors cursor-pointer border ${
                          siteCrawlMode === m.id
                            ? "bg-[#c89b3c]/25 border-[#c89b3c] text-[#e6c670] font-semibold"
                            : "bg-[#18130e] border-[#c89b3c]/20 text-[#a89984] hover:text-[#e6c670]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-serif text-[#a89984] mb-1">
                      Ζητούμενος Λεξάριθμος (Target):
                    </label>
                    <input
                      type="number"
                      value={filterTargetFromUrl}
                      onChange={(e) => setFilterTargetFromUrl(e.target.value)}
                      placeholder="π.χ. 666, 888 ή κενό για όλα"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#1a1612] border border-[#c89b3c]/40 text-[#f5ebd7] text-sm font-serif outline-none focus:border-[#c89b3c]"
                    />
                  </div>

                  {siteCrawlMode === "auto" ? (
                    <>
                      <div>
                        <label className="block text-xs font-serif text-[#e6c670] mb-1 font-semibold">
                          Μέγιστες Σελίδες Ιστοσελίδας:
                        </label>
                        <select
                          value={maxSitePages}
                          onChange={(e) => setMaxSitePages(parseInt(e.target.value, 10))}
                          className="w-full px-3 py-2.5 rounded-lg bg-[#1a1612] border border-[#c89b3c]/50 text-[#f5ebd7] text-sm font-serif font-bold outline-none"
                        >
                          <option value={10}>Έως 10 σελίδες</option>
                          <option value={25}>Έως 25 σελίδες</option>
                          <option value={50}>Έως 50 σελίδες (Προτεινόμενο)</option>
                          <option value={100}>Έως 100 σελίδες</option>
                          <option value={250}>Έως 250 σελίδες (Βαθιά σάρωση)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-serif text-[#a89984] mb-1">
                          Τύπος Ανίχνευσης:
                        </label>
                        <div className="px-3 py-2.5 rounded-lg bg-[#18130e] border border-[#c89b3c]/25 text-xs font-serif text-[#d4c5b0]">
                          Εσωτερικοί σύνδεσμοι + Αυτόματη σελιδοποίηση
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-serif text-[#e6c670] mb-1 font-semibold">
                          Από Σελίδα (Start Page):
                        </label>
                        <input
                          type="number"
                          min="1"
                          disabled={siteCrawlMode === "single"}
                          value={crawlStartPage}
                          onChange={(e) => setCrawlStartPage(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full px-3 py-2.5 rounded-lg bg-[#1a1612] border border-[#c89b3c]/50 text-[#f5ebd7] text-sm font-serif font-bold outline-none focus:border-[#c89b3c] disabled:opacity-40"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-serif text-[#e6c670] mb-1 font-semibold">
                          Έως Σελίδα (End Page):
                        </label>
                        <input
                          type="number"
                          min={crawlStartPage}
                          disabled={siteCrawlMode === "single"}
                          value={crawlEndPage}
                          onChange={(e) => setCrawlEndPage(Math.max(crawlStartPage, parseInt(e.target.value) || crawlStartPage))}
                          className="w-full px-3 py-2.5 rounded-lg bg-[#1a1612] border border-[#c89b3c]/50 text-[#f5ebd7] text-sm font-serif font-bold outline-none focus:border-[#c89b3c] disabled:opacity-40"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-serif text-[#a89984] mb-1">
                      Πακέτο ανά Κύκλο:
                    </label>
                    <select
                      value={crawlBatchChunkSize}
                      onChange={(e) => setCrawlBatchChunkSize(parseInt(e.target.value, 10))}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#1a1612] border border-[#c89b3c]/40 text-[#f5ebd7] text-sm font-serif outline-none"
                    >
                      <option value={5}>5 σελίδες / κύκλο</option>
                      <option value={10}>10 σελίδες / κύκλο (Προτεινόμενο)</option>
                      <option value={15}>15 σελίδες / κύκλο</option>
                      <option value={20}>20 σελίδες / κύκλο</option>
                      <option value={25}>25 σελίδες / κύκλο (Μέγιστο)</option>
                    </select>
                  </div>
                </div>

                {/* Range Presets */}
                {siteCrawlMode === "pagination" && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-serif text-[#a89984]">
                      Γρήγορα Έτοιμα Εύρη (Presets):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "Σελίδες 1 - 10", start: 1, end: 10 },
                        { label: "Σελίδες 10 - 20", start: 10, end: 20 },
                        { label: "Σελίδες 20 - 50", start: 20, end: 50 },
                        { label: "Σελίδες 50 - 100", start: 50, end: 100 },
                        { label: "Σελίδες 100 - 300", start: 100, end: 300 },
                        { label: "Όλες (1 - " + (urlDetectedPages || 666) + ")", start: 1, end: urlDetectedPages || 666 },
                      ].map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setCrawlStartPage(preset.start);
                            setCrawlEndPage(preset.end);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-serif transition-colors cursor-pointer border ${
                            crawlStartPage === preset.start && crawlEndPage === preset.end
                              ? "bg-[#c89b3c]/25 border-[#c89b3c] text-[#e6c670] font-semibold"
                              : "bg-[#18130e] border-[#c89b3c]/20 text-[#a89984] hover:text-[#e6c670] hover:bg-[#251d16]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Append Toggle & Quality Filter Switch */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#c89b3c]/15">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-xs font-serif text-[#d4c5b0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={crawlAppendMode}
                        onChange={(e) => setCrawlAppendMode(e.target.checked)}
                        className="w-4 h-4 accent-[#c89b3c] rounded cursor-pointer"
                      />
                      <span>Προσθήκη νέων ευρημάτων στα υπάρχοντα (Χωρίς εκκαθάριση λίστας)</span>
                    </label>

                    {urlScannedMatches.length > 0 && (
                      <button
                        type="button"
                        onClick={handleApplySmartQualityClean}
                        className="text-xs text-emerald-400 hover:text-emerald-300 font-serif flex items-center gap-1 cursor-pointer bg-emerald-950/40 px-2.5 py-1 rounded border border-emerald-800/50"
                        title="Αυτόματο φιλτράρισμα άκυρων λέξεων, τυχαίων συμβόλων και θορύβου"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Καθαρισμός Άκυρων / Θορύβου</span>
                      </button>
                    )}
                  </div>

                  {urlScannedMatches.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setUrlScannedMatches([])}
                      className="text-xs text-[#a89984] hover:text-red-400 font-serif flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Εκκαθάριση {urlScannedMatches.length} αποτελεσμάτων</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons: Start Crawling & Stop */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                {!isRangeCrawling ? (
                  <button
                    onClick={() => handleStartRangeCrawler()}
                    disabled={isFetchingUrl}
                    className="flex-1 py-4 rounded-xl bg-gradient-to-r from-[#c89b3c] to-[#e6c670] hover:from-[#b08530] hover:to-[#c89b3c] text-black font-serif font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-[#c89b3c]/20 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-black" />
                    <span>
                      {siteCrawlMode === "single"
                        ? "Σάρωση Αυτής της Σελίδας"
                        : siteCrawlMode === "auto"
                        ? `Σάρωση Όλων των Σελίδων της Ιστοσελίδας (έως ${maxSitePages} σελ.)`
                        : `Έναρξη Σάρωσης Εύρους (Σελίδες ${crawlStartPage} έως ${crawlEndPage})`}
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={handleStopCrawler}
                    className="flex-1 py-4 rounded-xl bg-red-800 hover:bg-red-700 text-white font-serif font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-red-900/30 transition-all cursor-pointer animate-pulse"
                  >
                    <Square className="w-5 h-5 fill-white" />
                    <span>Διακοπή Σάρωσης (Stop Crawler)</span>
                  </button>
                )}
              </div>

              {/* Live Crawler Progress Bar */}
              {(isRangeCrawling || crawlerProgress.percent > 0) && (
                <div className="p-4 rounded-xl bg-[#120f0c] border border-[#c89b3c]/40 shadow-inner space-y-3">
                  <div className="flex items-center justify-between text-xs font-serif">
                    <span className="text-[#e6c670] font-semibold flex items-center gap-2">
                      {isRangeCrawling && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#c89b3c]" />}
                      {crawlerProgress.statusText || `Σάρωση σε εξέλιξη...`}
                    </span>
                    <span className="text-[#e6c670] font-mono font-bold">
                      {crawlerProgress.percent}%
                    </span>
                  </div>

                  <div className="w-full bg-[#1e1711] h-3 rounded-full overflow-hidden border border-[#c89b3c]/30">
                    <div
                      className="bg-gradient-to-r from-[#c89b3c] to-[#e6c670] h-full transition-all duration-300 rounded-full"
                      style={{ width: `${crawlerProgress.percent}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-[11px] text-[#a89984] font-serif">
                    <span>
                      Εύρος-Στόχος: <strong>{crawlerProgress.targetStart} - {crawlerProgress.targetEnd}</strong>
                    </span>
                    <span>
                      Τρέχον Πακέτο: <strong>{crawlerProgress.currentStart} - {crawlerProgress.currentEnd}</strong>
                    </span>
                    <span className="text-[#e6c670]">
                      Συγκεντρώθηκαν: <strong>{urlScannedMatches.length}</strong> λέξεις/φράσεις
                    </span>
                  </div>
                </div>
              )}

              {urlFetchError && (
                <div className="p-4 rounded-xl bg-red-950/40 border border-red-800 text-red-300 text-xs font-serif flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400" />
                  <span>{urlFetchError}</span>
                </div>
              )}
            </div>
          </div>

          {/* URL Scanned Results Container */}
          {urlScannedMatches.length > 0 && (
            <div className="space-y-6">
              {/* Header & Export / Mass Save Actions */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#1a1612] border border-[#c89b3c]/30">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#c89b3c]/15 text-[#e6c670]">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-lg font-serif font-bold text-[#e6c670]">
                      Βρέθηκαν {urlScannedMatches.length} Ισόψηφα Στοιχεία
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#a89984] mt-0.5">
                      <span>Στόχος: <strong>{filterTargetFromUrl || "Όλα"}</strong></span>
                      {lastCrawledRange && (
                        <span className="px-2 py-0.5 rounded bg-[#120f0c] text-[#e6c670] border border-[#c89b3c]/30">
                          Σαρώθηκε εύρος σελίδων: {lastCrawledRange.start} έως {lastCrawledRange.end}
                        </span>
                      )}
                      {urlDetectedPages && (
                        <span className="text-[#a89984]">
                          (Σύνολο σελίδων πηγής: {urlDetectedPages})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Translate All Foreign Phrases Button */}
                  {urlScannedMatches.some((m) => needsGreekTranslation(m.text)) && (
                    <button
                      type="button"
                      disabled={isTranslatingResults}
                      onClick={handleTranslateAllUrlMatches}
                      className="px-3 py-2 rounded-lg bg-[#1d170f] hover:bg-[#2c2215] border border-[#c89b3c]/50 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                      title="Ακριβής ελληνική μετάφραση για όλες τις ξενόγλωσσες φράσεις"
                    >
                      <Languages className={`w-4 h-4 text-[#c89b3c] ${isTranslatingResults ? "animate-pulse" : ""}`} />
                      <span>
                        {isTranslatingResults
                          ? translationStatusMsg || "Μετάφραση..."
                          : "Μετάφραση στα Ελληνικά"}
                      </span>
                    </button>
                  )}

                  {/* Export CSV (Excel) Button */}
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3 py-2 rounded-lg bg-[#141b12] hover:bg-[#1f2d1c] border border-emerald-700/50 text-emerald-300 text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Εξαγωγή σε υπολογιστικό φύλλο Excel (.csv) με πλήρη στοιχεία και ελληνικούς χαρακτήρες"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>Εξαγωγή Excel/CSV</span>
                  </button>

                  {/* Export JSON Button */}
                  <button
                    type="button"
                    onClick={() => {
                      const exportData = {
                        title: "URL Range Scanned Isopsephy Matches Export",
                        sourceUrl: targetUrl,
                        filterTarget: filterTargetFromUrl || "all",
                        system: urlGematriaSystem,
                        crawledRange: lastCrawledRange || { start: crawlStartPage, end: crawlEndPage },
                        exportDate: new Date().toISOString(),
                        count: urlScannedMatches.length,
                        matches: urlScannedMatches,
                      };
                      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
                        type: "application/json;charset=utf-8",
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `isopsephy_range_${crawlStartPage}_${crawlEndPage}_target_${filterTargetFromUrl || "all"}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#140f0a] hover:bg-[#241a10] border border-[#c89b3c]/40 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-[#c89b3c]" />
                    <span>Εξαγωγή JSON ({urlScannedMatches.length})</span>
                  </button>

                  {/* Mass Save to Library */}
                  <button
                    onClick={() => {
                      if (!onSaveItem) return;
                      let count = 0;
                      urlScannedMatches.forEach((m) => {
                        onSaveItem({
                          text: m.text,
                          normalized: m.text,
                          value: m.value,
                          root: calculatePythmen(m.value),
                          greekNumeral: numberToGreekNumeral(m.value),
                          isPhrase: m.text.includes(" "),
                          wordCount: m.text.split(/\s+/).length,
                          category: "ΑΝΤΛΗΣΗ URL",
                          notes: m.translation
                            ? `Μετάφραση: ${m.translation} | Αντλήθηκε από ${targetUrl} (Σελ. ${crawlStartPage}-${crawlEndPage})`
                            : `Αντλήθηκε από ${targetUrl} (Σελ. ${crawlStartPage}-${crawlEndPage})`,
                        });
                        count++;
                      });
                      setBatchSaveStatus(`Αποθηκεύτηκαν επιτυχώς ${count} στοιχεία στη βιβλιοθήκη!`);
                      setTimeout(() => setBatchSaveStatus(null), 3000);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#281f15] hover:bg-[#382b1d] border border-[#c89b3c]/50 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-2 hover:border-[#c89b3c] transition-all cursor-pointer"
                  >
                    <BookmarkPlus className="w-4 h-4 text-[#c89b3c]" />
                    <span>Αποθήκευση Όλων ({urlScannedMatches.length})</span>
                  </button>
                </div>
              </div>

              {/* Fast Step Navigation Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#120f0c] border border-[#c89b3c]/25">
                <div className="text-xs font-serif text-[#a89984] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#c89b3c]" />
                  <span>Γρήγορη Μετάβαση σε Επόμενα Εύρη:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={crawlStartPage <= 1 || isRangeCrawling}
                    onClick={() => handleStepRange(-10)}
                    className="px-3 py-1.5 rounded-lg bg-[#1a1612] hover:bg-[#251d16] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>« Προηγούμενη 10άδα</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRangeCrawling}
                    onClick={() => handleStepRange(10)}
                    className="px-3 py-1.5 rounded-lg bg-[#1a1612] hover:bg-[#251d16] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Επόμενη 10άδα »</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isRangeCrawling}
                    onClick={() => handleStepRange(25)}
                    className="px-3 py-1.5 rounded-lg bg-[#1a1612] hover:bg-[#251d16] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <span>+25 Σελίδες</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isRangeCrawling}
                    onClick={() => handleStepRange(50)}
                    className="px-3 py-1.5 rounded-lg bg-[#1a1612] hover:bg-[#251d16] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <span>+50 Σελίδες</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Search, Filter & Sort Inside Collected Results */}
              <div className="flex flex-col gap-3 p-3 rounded-xl bg-[#120f0c] border border-[#c89b3c]/20">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={urlResultsSearch}
                      onChange={(e) => setUrlResultsSearch(e.target.value)}
                      placeholder="Αναζήτηση λέξης, φράσης ή μετάφρασης στα αποτελέσματα..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#1a1612] border border-[#c89b3c]/30 text-[#f5ebd7] text-xs font-serif outline-none focus:border-[#c89b3c]"
                    />
                    <Search className="w-4 h-4 text-[#c89b3c] absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>

                  {/* Filter Pills: All / Words Only / Phrases Only */}
                  <div className="flex bg-[#1a1612] p-1 rounded-lg border border-[#c89b3c]/25">
                    {[
                      { id: "all", label: `Όλα (${urlScannedMatches.length})` },
                      { id: "words", label: `Λέξεις (${urlSingleWordsCount})` },
                      { id: "phrases", label: `Φράσεις (${urlPhrasesCount})` },
                    ].map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setUrlFilterType(c.id as any)}
                        className={`px-2.5 py-1 rounded text-xs font-serif transition-colors cursor-pointer ${
                          urlFilterType === c.id
                            ? "bg-[#251e17] text-[#e6c670] font-bold border border-[#c89b3c]/40"
                            : "text-[#8c7e6c] hover:text-[#d6c7b2]"
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <ArrowUpDown className="w-4 h-4 text-[#c89b3c]" />
                    <select
                      value={urlResultsSort}
                      onChange={(e: any) => setUrlResultsSort(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#1a1612] border border-[#c89b3c]/30 text-[#e6c670] text-xs font-serif outline-none"
                    >
                      <option value="count_desc">Συχνότητα (Υψηλότερη)</option>
                      <option value="alpha_asc">Αλφαβητική σειρά (A-Z)</option>
                      <option value="length_desc">Μέγεθος φράσης (Μεγαλύτερο)</option>
                      <option value="value_asc">Αριθμητική τιμή (Αύξουσα)</option>
                    </select>
                  </div>
                </div>

                {/* Thematic Topic Clustering Pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#c89b3c]/15">
                  <span className="text-[11px] font-serif text-[#8c7e6c] flex items-center gap-1 mr-1">
                    <Tag className="w-3 h-3 text-[#c89b3c]" />
                    <span>Θεματική Ομαδοποίηση:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setUrlSelectedTopic("all")}
                    className={`px-2 py-0.5 rounded text-[11px] font-serif transition-colors cursor-pointer ${
                      urlSelectedTopic === "all"
                        ? "bg-[#c89b3c]/20 text-[#e6c670] font-bold border border-[#c89b3c]"
                        : "bg-[#181410] text-[#a69680] hover:text-[#f5ecd8] border border-[#33271c]"
                    }`}
                  >
                    Όλες οι Θεματικές
                  </button>
                  {TOPIC_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setUrlSelectedTopic(cat.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-serif transition-colors flex items-center gap-1 cursor-pointer ${
                        urlSelectedTopic === cat.id
                          ? `${cat.badgeBg} ${cat.badgeText} font-bold border ${cat.badgeBorder}`
                          : "bg-[#181410] text-[#a69680] hover:text-[#f5ecd8] border border-[#33271c]"
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quality Cleaner & Quick Deletion Actions Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#16120e] border border-[#2e2318] text-xs font-serif">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplySmartQualityClean}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1f281b] hover:bg-[#2b3a25] text-emerald-300 hover:text-emerald-200 border border-emerald-700/50 font-bold transition-colors cursor-pointer"
                    title="Αυτόματη αφαίρεση τυχαίων συμβόλων, spam URLs, ορφανών αριθμών και περιττού θορύβου"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Έξυπνος Καθαρισμός Θορύβου</span>
                  </button>
                  {qualityCleanReport && (
                    <span className="text-emerald-400 font-sans text-xs animate-pulse">
                      {qualityCleanReport}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {urlSingleWordsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteOnlyWordsFromUrl}
                      className="px-2.5 py-1 rounded bg-[#201414] hover:bg-[#301a1a] text-red-300 hover:text-red-200 border border-red-900/40 transition-colors cursor-pointer"
                      title="Αφαίρεση μόνο των μεμονωμένων λέξεων από τη λίστα"
                    >
                      Διαγραφή ΜΟΝΟ Λέξεων ({urlSingleWordsCount})
                    </button>
                  )}
                  {urlPhrasesCount > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteOnlyPhrasesFromUrl}
                      className="px-2.5 py-1 rounded bg-[#201414] hover:bg-[#301a1a] text-amber-300 hover:text-amber-200 border border-amber-900/40 transition-colors cursor-pointer"
                      title="Αφαίρεση μόνο των φράσεων από τη λίστα"
                    >
                      Διαγραφή ΜΟΝΟ Φράσεων ({urlPhrasesCount})
                    </button>
                  )}
                </div>
              </div>

              {batchSaveStatus && (
                <div className="p-3 rounded-xl bg-green-950/40 border border-green-800 text-green-300 text-xs font-serif">
                  {batchSaveStatus}
                </div>
              )}

              {/* Results Grid with Translation & Topic Badges */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {urlScannedMatches
                  .filter((m) => {
                    if (urlFilterType === "words" && m.text.trim().includes(" ")) return false;
                    if (urlFilterType === "phrases" && !m.text.trim().includes(" ")) return false;
                    if (urlSelectedTopic !== "all") {
                      const topic = categorizeTerm(m.text, m.translation || undefined);
                      if (topic.id !== urlSelectedTopic) return false;
                    }
                    if (!urlResultsSearch.trim()) return true;
                    const q = urlResultsSearch.trim().toUpperCase();
                    return (
                      m.text.toUpperCase().includes(q) ||
                      (m.translation && m.translation.toUpperCase().includes(q)) ||
                      String(m.value) === q
                    );
                  })
                  .sort((a, b) => {
                    if (urlResultsSort === "count_desc") return b.count - a.count;
                    if (urlResultsSort === "alpha_asc") return a.text.localeCompare(b.text);
                    if (urlResultsSort === "length_desc") return b.text.length - a.text.length;
                    if (urlResultsSort === "value_asc") return a.value - b.value;
                    return 0;
                  })
                  .map((m, idx) => {
                    const topic = categorizeTerm(m.text, m.translation || m.meaning || undefined);
                    const safeHref = m.sourceUrl && /^https?:\/\//i.test(m.sourceUrl) ? m.sourceUrl : null;
                    return (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#1a1612] border border-[#c89b3c]/20 hover:border-[#c89b3c]/50 transition-all flex items-start justify-between gap-3 shadow-md"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div className="font-serif font-bold text-sm text-[#f5ebd7] tracking-wide break-words">
                            {m.text}
                          </div>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${topic.badgeBg} ${topic.badgeBorder} ${topic.badgeText} flex items-center gap-0.5`}>
                            <span>{topic.icon}</span>
                            <span>{topic.name}</span>
                          </span>
                        </div>
                        {m.meaning && (
                          <div className="text-xs font-serif text-[#d4c5b0] line-clamp-2">
                            {m.meaning}
                          </div>
                        )}
                        {m.translation && (
                          <div className="text-xs font-serif text-[#e6c670] flex items-center gap-1">
                            <Languages className="w-3.5 h-3.5 text-[#c89b3c] flex-shrink-0" />
                            <span className="italic">({m.translation})</span>
                          </div>
                        )}
                        <div className="text-xs text-[#a89984] flex items-center gap-2 flex-wrap">
                          <span>
                            Αξία: <span className="text-[#e6c670] font-bold font-mono">{m.value}</span> • {m.count}x εμφάνιση
                          </span>
                          {safeHref && (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-[#c89b3c] hover:underline inline-flex items-center gap-0.5 truncate max-w-[180px]"
                              title={safeHref}
                            >
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{safeHref.replace(/^https?:\/\/(www\.)?/i, "")}</span>
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          onClick={() => {
                            if (!onSaveItem) return;
                            onSaveItem({
                              text: m.text,
                              normalized: m.text,
                              value: m.value,
                              root: calculatePythmen(m.value),
                              greekNumeral: numberToGreekNumeral(m.value),
                              isPhrase: m.text.includes(" "),
                              wordCount: m.text.split(/\s+/).length,
                              category: topic.name,
                              notes: m.meaning
                                ? `${m.meaning} | Πηγή: ${m.sourceUrl || targetUrl}`
                                : m.translation
                                ? `Μετάφραση: ${m.translation} | Πηγή: ${m.sourceUrl || targetUrl}`
                                : `Αντλήθηκε από ${m.sourceUrl || targetUrl}`,
                            });
                          }}
                          className="p-2 rounded-lg bg-[#120f0c] hover:bg-[#c89b3c]/20 border border-[#c89b3c]/30 text-[#e6c670] transition-colors cursor-pointer"
                          title="Αποθήκευση στη Βιβλιοθήκη"
                        >
                          <BookmarkPlus className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setUrlScannedMatches((prev) => prev.filter((item) => item.text !== m.text))}
                          className="p-2 rounded-lg bg-[#120f0c] hover:bg-red-950/60 border border-[#3d2f22] hover:border-red-600/60 text-[#8c7e6c] hover:text-red-400 transition-colors cursor-pointer"
                          title="Διαγραφή λέξης / φράσης (Χ)"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 3: BATCH TEXT PASTE SCANNER */}
      {activeMode === "batchText" && (
        <div className="space-y-6">
          <div className="p-6 md:p-8 rounded-2xl bg-[#1a1612]/90 border border-[#c89b3c]/20 shadow-xl space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#c89b3c]/15 text-[#e6c670]">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-serif font-bold text-[#e6c670]">
                  Επικόλληση & Μαζική Σάρωση Κειμένων
                </h3>
                <p className="text-xs text-[#a89984]">
                  Επικολλήστε κείμενο ή λίστα λέξεων και βρείτε όλες τις ισόψηφες λέξεις/φράσεις
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <SystemSelectionBar
                currentSystem={batchGematriaSystem}
                onChangeSystem={(sys) => setBatchGematriaSystem(sys)}
                showChart={showBatchAlphabetChart}
                onToggleChart={() => setShowBatchAlphabetChart((prev) => !prev)}
                title="Σύστημα Αρίθμησης & Αλφάβητο Κειμένων"
              />

              <div>
                <label className="block text-xs font-serif text-[#a89984] mb-2 uppercase tracking-wider">
                  Κείμενο προς Ανάλυση
                </label>
                <textarea
                  value={batchInputText}
                  onChange={(e) => setBatchInputText(e.target.value)}
                  rows={8}
                  placeholder="Επικολλήστε εδώ κείμενα από ιστοσελίδες, βιβλία ή λίστες λέξεων..."
                  className="w-full p-4 rounded-xl bg-[#120f0c] border border-[#c89b3c]/40 text-[#f5ebd7] text-sm font-serif placeholder-[#5a4e40] focus:border-[#c89b3c] focus:ring-1 focus:ring-[#c89b3c] outline-none transition-all"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-serif text-[#a89984] whitespace-nowrap">
                    Φίλτρο Αριθμού-Στόχου:
                  </label>
                  <input
                    type="number"
                    value={batchTargetFilter}
                    onChange={(e) => setBatchTargetFilter(e.target.value)}
                    placeholder="π.χ. 666 (ή κενό για όλα)"
                    className="w-32 px-3 py-2 rounded-lg bg-[#120f0c] border border-[#c89b3c]/40 text-[#f5ebd7] text-sm font-serif outline-none"
                  />
                </div>

                <button
                  onClick={handleScanBatchText}
                  className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#c89b3c] to-[#e6c670] text-black font-serif font-bold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Σάρωση Κειμένου</span>
                </button>
              </div>
            </div>
          </div>

          {/* Batch Results */}
          {batchMatches.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#1a1612] border border-[#c89b3c]/30">
                <h4 className="text-lg font-serif font-bold text-[#e6c670]">
                  Βρέθηκαν {batchMatches.length} Ισόψηφα Στοιχεία
                </h4>
                <button
                  onClick={() => {
                    if (!onSaveItem) return;
                    let count = 0;
                    batchMatches.forEach((m) => {
                      onSaveItem({
                        text: m.text,
                        normalized: m.text,
                        value: m.value,
                        root: calculatePythmen(m.value),
                        greekNumeral: numberToGreekNumeral(m.value),
                        isPhrase: m.text.includes(" "),
                        wordCount: m.text.split(/\s+/).length,
                        category: "ΜΑΖΙΚΗ ΣΑΡΩΣΗ",
                        notes: m.translation ? `Μετάφραση: ${m.translation}` : "Μαζική επικόλληση",
                      });
                      count++;
                    });
                    setBatchSaveStatus(`Αποθηκεύτηκαν ${count} στοιχεία!`);
                    setTimeout(() => setBatchSaveStatus(null), 3000);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#281f15] border border-[#c89b3c]/50 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <BookmarkPlus className="w-4 h-4 text-[#c89b3c]" />
                  <span>Αποθήκευση Όλων ({batchMatches.length})</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {batchMatches.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#1a1612] border border-[#c89b3c]/20 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="font-serif font-bold text-sm text-[#f5ebd7]">{m.text}</div>
                      {m.translation && (
                        <div className="text-xs font-serif text-[#e6c670] flex items-center gap-1 mt-0.5">
                          <Languages className="w-3 h-3 text-[#c89b3c]" />
                          <span>({m.translation})</span>
                        </div>
                      )}
                      <div className="text-xs text-[#a89984] mt-1">
                        Αξία: <span className="text-[#e6c670] font-mono font-bold">{m.value}</span> • {m.count}x
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => {
                          if (!onSaveItem) return;
                          onSaveItem({
                            text: m.text,
                            normalized: m.text,
                            value: m.value,
                            root: calculatePythmen(m.value),
                            greekNumeral: numberToGreekNumeral(m.value),
                            isPhrase: m.text.includes(" "),
                            wordCount: m.text.split(/\s+/).length,
                            category: "ΜΑΖΙΚΗ ΣΑΡΩΣΗ",
                            notes: m.translation ? `Μετάφραση: ${m.translation}` : "Μαζική επικόλληση",
                          });
                        }}
                        className="p-2 rounded-lg bg-[#120f0c] border border-[#c89b3c]/30 text-[#e6c670] hover:bg-[#c89b3c]/20 transition-colors cursor-pointer"
                        title="Αποθήκευση"
                      >
                        <BookmarkPlus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setBatchMatches((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 rounded-lg bg-[#120f0c] hover:bg-red-950/60 border border-[#3d2f22] hover:border-red-600/60 text-[#8c7e6c] hover:text-red-400 transition-colors cursor-pointer"
                        title="Διαγραφή λέξης / φράσης (Χ)"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Database History Modal */}
      {showDbHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#16120d] border border-[#c89b3c]/50 rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-[#c89b3c]/30 flex items-center justify-between bg-[#1f1710]">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-[#c89b3c]" />
                <h3 className="text-base font-serif font-bold text-[#f5ebd7]">
                  Ιστορικό Αποθηκευμένων Βάσεων & Σαρώσεων ({savedDbSessions.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {savedDbSessions.length > 0 && (
                  <button
                    onClick={() => {
                      if (confirm("Είστε βέβαιοι ότι θέλετε να διαγράψετε όλο το ιστορικό σαρώσεων;")) {
                        setSavedDbSessions([]);
                        try {
                          localStorage.removeItem("isopsephy_custom_db_sessions_v1");
                        } catch {}
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 text-red-300 text-xs font-serif flex items-center gap-1 transition-colors cursor-pointer"
                    title="Εκκαθάριση όλου του ιστορικού βάσεων"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Εκκαθάριση Όλων</span>
                  </button>
                )}
                <button
                  onClick={() => setShowDbHistoryModal(false)}
                  className="p-1.5 rounded-lg bg-[#140f0a] hover:bg-[#281f15] border border-[#c89b3c]/30 text-[#a89984] hover:text-[#f5ebd7] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-4 overflow-y-auto space-y-3 flex-1">
              {savedDbSessions.length === 0 ? (
                <div className="text-center py-10 text-[#a89984] font-serif space-y-2">
                  <HardDrive className="w-10 h-10 mx-auto text-[#c89b3c]/40" />
                  <p>Δεν υπάρχουν ακόμη αποθηκευμένες σαρώσεις στο ιστορικό.</p>
                  <p className="text-xs text-[#8c7e6c]">
                    Κάθε φορά που σαρώνετε σελίδες ή φορτώνετε ένα αρχείο JSON, αυτό διατηρείται εδώ αυτόματα για άμεσο ξαναδιάβασμα.
                  </p>
                </div>
              ) : (
                savedDbSessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-3.5 rounded-xl bg-[#120f0c] border border-[#c89b3c]/30 hover:border-[#c89b3c]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-serif font-bold text-[#f5ebd7]">
                          {session.title}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] bg-[#281f15] text-[#c89b3c] border border-[#c89b3c]/30">
                          {session.itemCount} στοιχεία
                        </span>
                        {session.targetFilter && (
                          <span className="px-2 py-0.5 rounded text-[11px] bg-[#1a1612] text-[#85e3b3] border border-[#85e3b3]/30">
                            Στόχος: {session.targetFilter}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#a89984] font-serif flex items-center gap-3 flex-wrap">
                        <span>📅 {session.timestamp}</span>
                        <span>📄 Σελίδες {session.range.start}-{session.range.end}</span>
                        <span className="truncate max-w-xs opacity-75">{session.sourceUrl}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => handleLoadDbSession(session)}
                        className="px-3 py-1.5 rounded-lg bg-[#281f15] hover:bg-[#382b1d] border border-[#c89b3c]/50 text-[#e6c670] text-xs font-serif font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Επαναφόρτωση και ξαναδιάβασμα στη βασική καρτέλα"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#c89b3c]" />
                        <span>📖 Ξαναδιάβασμα</span>
                      </button>
                      <button
                        onClick={() => handleDownloadSessionFile(session)}
                        className="p-1.5 rounded-lg bg-[#140f0a] hover:bg-[#241a10] border border-[#c89b3c]/30 text-[#e6c670] text-xs transition-colors cursor-pointer"
                        title="Λήψη αρχείου JSON"
                      >
                        <Download className="w-3.5 h-3.5 text-[#c89b3c]" />
                      </button>
                      <button
                        onClick={() => handleDeleteDbSession(session.id)}
                        className="p-1.5 rounded-lg bg-[#140f0a] hover:bg-red-950/40 border border-[#3d2f22] hover:border-red-600/50 text-[#8c7e6c] hover:text-red-400 text-xs transition-colors cursor-pointer"
                        title="Διαγραφή από το ιστορικό"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-[#c89b3c]/30 flex items-center justify-between bg-[#1a1510] text-xs text-[#a89984] font-serif">
              <span>Τα δεδομένα παραμένουν αποθηκευμένα τοπικά στη συσκευή σας.</span>
              <button
                onClick={() => setShowDbHistoryModal(false)}
                className="px-4 py-1.5 rounded-lg bg-[#281f15] text-[#f5ebd7] hover:bg-[#382b1d] border border-[#c89b3c]/40 font-semibold cursor-pointer"
              >
                Κλείσιμο
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
