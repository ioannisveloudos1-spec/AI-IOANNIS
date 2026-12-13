import React, { useState, useRef } from "react";
import { toPng, toJpeg, toBlob } from "html-to-image";
import jsPDF from "jspdf";
import {
  Download,
  Copy,
  Share2,
  Check,
  X,
  Sparkles,
  Palette,
  Image as ImageIcon,
  Layers,
  Settings,
  RefreshCw,
  FileText,
  Maximize2,
  CheckCircle2,
} from "lucide-react";
import { NumberingSystem } from "../types";

export interface ExportCardImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  expression: string;
  totalValue: number;
  greekNumeral?: string;
  system: NumberingSystem;
  systemName: string;
  mathProps: {
    pythmen: number;
    isPrime?: boolean;
    isTriangular?: boolean;
    triangularRoot?: number;
    isSquare?: boolean;
    squareRoot?: number;
    isEven?: boolean;
    divisors?: number[];
  };
  wordBreakdowns: Array<{
    rawWord: string;
    normalizedWord: string;
    value: number;
    root: number;
    letters: Array<{ char: string; originalChar: string; value: number }>;
  }>;
  stepsExplanation?: string;
}

type CardTheme = "dark-gold" | "parchment" | "solar" | "cosmic";
type CardAspect = "auto" | "square" | "landscape" | "story" | "compact";
type ExportResolution = "1x" | "2x" | "3x";

export const ExportCardImageModal: React.FC<ExportCardImageModalProps> = ({
  isOpen,
  onClose,
  expression,
  totalValue,
  greekNumeral,
  system,
  systemName,
  mathProps,
  wordBreakdowns,
  stepsExplanation,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const [theme, setTheme] = useState<CardTheme>("dark-gold");
  const [aspect, setAspect] = useState<CardAspect>("auto");
  const [resolution, setResolution] = useState<ExportResolution>("2x");
  const [activeTab, setActiveTab] = useState<"card" | "options">("card");

  const [showLetterBreakdown, setShowLetterBreakdown] = useState<boolean>(true);
  const [showMathProps, setShowMathProps] = useState<boolean>(true);
  const [showGreekNumeral, setShowGreekNumeral] = useState<boolean>(true);
  const [showWatermark, setShowWatermark] = useState<boolean>(true);
  const [showDate, setShowDate] = useState<boolean>(true);
  const [researcherSignature, setResearcherSignature] = useState<string>("Ελληνική Ισοψηφία & Λεξάριθμοι");

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("" );

  const isEnglish =
    system === NumberingSystem.ENGLISH_BASE6 || system === NumberingSystem.ENGLISH_SIMPLE;

  const dateFormatted = new Date().toLocaleDateString("el-GR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const getCleanFileName = (ext: "png" | "jpg" | "pdf" = "png") => {
    const cleanExpr = expression
      .trim()
      .replace(/[^a-zA-Z0-9α-ωΑ-Ωά-ώΆ-Ώ]/g, "_")
      .slice(0, 24);
    return `isopsephy-${cleanExpr || "card"}-${totalValue}.${ext}`;
  };

  const getPixelRatio = () => {
    switch (resolution) {
      case "1x":
        return 1;
      case "3x":
        return 3;
      case "2x":
      default:
        return 2;
    }
  };

  const getCaptureOptions = () => {
    return {
      cacheBust: true,
      pixelRatio: getPixelRatio(),
      fontEmbedCSS: "",
      filter: (domNode: HTMLElement) => {
        return !domNode.classList?.contains?.("print-exclude");
      },
    };
  };

  // Card Aspect Container Classes
  const getAspectContainerClass = () => {
    switch (aspect) {
      case "square":
        return "w-full max-w-[560px] aspect-square min-h-[500px]";
      case "landscape":
        return "w-full max-w-[680px] aspect-[1.78/1] min-h-[380px]";
      case "story":
        return "w-full max-w-[420px] aspect-[9/16] min-h-[640px]";
      case "compact":
        return "w-full max-w-[520px] min-h-[260px]";
      case "auto":
      default:
        return "w-full max-w-[620px]";
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    setErrorMessage("");
    try {
      const options = getCaptureOptions();
      const dataUrl = await toPng(cardRef.current, options);
      const link = document.createElement("a");
      link.download = getCleanFileName("png");
      link.href = dataUrl;
      link.click();
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch (err) {
      console.error("PNG export error:", err);
      setErrorMessage("Παρουσιάστηκε σφάλμα κατά τη δημιουργία της εικόνας PNG.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadJpg = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    setErrorMessage("");
    try {
      const options = {
        ...getCaptureOptions(),
        quality: 0.96,
      };
      const dataUrl = await toJpeg(cardRef.current, options);
      const link = document.createElement("a");
      link.download = getCleanFileName("jpg");
      link.href = dataUrl;
      link.click();
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch (err) {
      console.error("JPG export error:", err);
      setErrorMessage("Παρουσιάστηκε σφάλμα κατά τη δημιουργία της εικόνας JPG.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    setErrorMessage("");
    try {
      const options = getCaptureOptions();
      const dataUrl = await toPng(cardRef.current, options);

      const isLandscape = aspect === "landscape" || aspect === "auto";
      const pdf = new jsPDF({
        orientation: isLandscape ? "landscape" : "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 12;
      const maxW = pageWidth - margin * 2;
      const maxH = pageHeight - margin * 2;

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = dataUrl;
      });

      const imgAspect = img.naturalWidth / img.naturalHeight;
      let renderW = maxW;
      let renderH = maxW / imgAspect;

      if (renderH > maxH) {
        renderH = maxH;
        renderW = maxH * imgAspect;
      }

      const posX = (pageWidth - renderW) / 2;
      const posY = (pageHeight - renderH) / 2;

      pdf.addImage(dataUrl, "PNG", posX, posY, renderW, renderH, undefined, "FAST");
      pdf.save(getCleanFileName("pdf"));
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch (err) {
      console.error("PDF export error:", err);
      setErrorMessage("Παρουσιάστηκε σφάλμα κατά τη δημιουργία του εγγράφου PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    setErrorMessage("");
    try {
      const options = getCaptureOptions();
      const blob = await toBlob(cardRef.current, options);
      if (!blob) throw new Error("Could not create blob");

      if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "image/png": blob,
          }),
        ]);
        setCopiedSuccess(true);
        setTimeout(() => setCopiedSuccess(false), 2500);
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = getCleanFileName();
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        setDownloadSuccess(true);
        setTimeout(() => setDownloadSuccess(false), 2500);
      }
    } catch (err) {
      console.error("Copy image error:", err);
      setErrorMessage("Η αντιγραφή εικόνας δεν υποστηρίζεται απευθείας στη συσκευή. Χρησιμοποιήστε «Λήψη PNG».");
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareNative = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    setErrorMessage("");
    try {
      const options = getCaptureOptions();
      const blob = await toBlob(cardRef.current, options);
      if (!blob) throw new Error("Could not create blob");

      const file = new File([blob], getCleanFileName(), { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Ισοψηφία: ${expression} = ${totalValue}`,
          text: `Υπολογισμός Ισοψηφίας & Λεξαρίθμου: ${expression} = ${totalValue} (Πυθμένας: ${mathProps.pythmen})`,
          files: [file],
        });
      } else if (navigator.share) {
        await navigator.share({
          title: `Ισοψηφία: ${expression} = ${totalValue}`,
          text: `Υπολογισμός Ισοψηφίας: ${expression} = ${totalValue} [${greekNumeral || ""}] - Σύστημα: ${systemName}`,
        });
      } else {
        handleDownloadPng();
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        console.error("Share error:", err);
        handleDownloadPng();
      }
    } finally {
      setIsExporting(false);
    }
  };

  const getThemeStyles = () => {
    switch (theme) {
      case "parchment":
        return {
          bg: "bg-[#fbf7ee]",
          border: "border-2 border-[#b89758]",
          textPrimary: "text-[#2a1b0c]",
          textSecondary: "text-[#73512e]",
          accent: "text-[#9e6f21]",
          numColor: "#8f5e17",
          badgeBg: "bg-[#f0e4cc] border-[#b89758]/60 text-[#543513]",
          innerCard: "bg-[#f5ebd7] border-[#d8c5a4]",
          watermarkText: "text-[#b89758]/25",
          glowColor: "rgba(184, 151, 88, 0.15)",
          cornerColor: "#9e6f21",
        };
      case "solar":
        return {
          bg: "bg-gradient-to-br from-[#fffdf5] via-[#fff5d6] to-[#ffeed0]",
          border: "border-2 border-[#e69d00]",
          textPrimary: "text-[#2d1900]",
          textSecondary: "text-[#874f00]",
          accent: "text-[#d97706]",
          numColor: "#c26300",
          badgeBg: "bg-[#fde68a]/70 border-[#f59e0b]/60 text-[#78350f]",
          innerCard: "bg-[#fffbeb] border-[#fde68a]",
          watermarkText: "text-[#f59e0b]/25",
          glowColor: "rgba(245, 158, 11, 0.2)",
          cornerColor: "#d97706",
        };
      case "cosmic":
        return {
          bg: "bg-gradient-to-b from-[#060b18] via-[#0b1329] to-[#040814]",
          border: "border-2 border-[#38bdf8]/70",
          textPrimary: "text-[#f0f9ff]",
          textSecondary: "text-[#7dd3fc]",
          accent: "text-[#38bdf8]",
          numColor: "#38bdf8",
          badgeBg: "bg-[#0c2340] border-[#38bdf8]/50 text-[#bae6fd]",
          innerCard: "bg-[#09152b] border-[#1e3a5f]",
          watermarkText: "text-[#38bdf8]/20",
          glowColor: "rgba(56, 189, 248, 0.25)",
          cornerColor: "#38bdf8",
        };
      case "dark-gold":
      default:
        return {
          bg: "bg-gradient-to-b from-[#181410] via-[#120f0c] to-[#0a0806]",
          border: "border-2 border-[#d4af37]",
          textPrimary: "text-[#fdfaf2]",
          textSecondary: "text-[#a89984]",
          accent: "text-[#e6c670]",
          numColor: "#ffd700",
          badgeBg: "bg-[#251d14] border-[#594223] text-[#f5ebd8]",
          innerCard: "bg-[#16120e] border-[#332617]",
          watermarkText: "text-[#d4af37]/20",
          glowColor: "rgba(212, 175, 55, 0.2)",
          cornerColor: "#ffd700",
        };
    }
  };

  const tStyles = getThemeStyles();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn overflow-y-auto" style={{ zIndex: 100 }}>
      <div className="relative w-full max-w-5xl bg-[#14110e] border border-[#3e3223] rounded-2xl shadow-2xl shadow-black/80 flex flex-col max-h-[94vh] overflow-hidden my-auto">
        
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 border-b border-[#2d2419] flex items-center justify-between bg-[#191511] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#292015] border border-[#523e25] text-[#e6c670]">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-serif font-bold text-[#f5ecd8] flex items-center gap-2">
                <span>Αποθήκευση Κάρτας</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#2e2316] text-[#ffd700] border border-[#4d3a22] hidden sm:inline-block">
                  {resolution} • {aspect === "auto" ? "Έξυπνο" : aspect}
                </span>
              </h2>
              <p className="text-[11px] text-[#a69680]">
                Προεπισκόπηση & άμεση αποθήκευση της κάρτας λεξαρίθμου.
              </p>
            </div>
          </div>

          {/* Mobile Tab Switcher & Close */}
          <div className="flex items-center gap-2">
            {/* Tabs for small screens: Switch between Card Preview & Customization Options */}
            <div className="lg:hidden flex items-center bg-[#12100d] p-1 rounded-xl border border-[#362b1e]">
              <button
                type="button"
                onClick={() => setActiveTab("card")}
                className={`px-2.5 py-1 rounded-lg text-xs font-serif font-medium cursor-pointer transition-all ${
                  activeTab === "card"
                    ? "bg-[#2d2216] text-[#ffd700] border border-[#c89b3c]/50 shadow-sm"
                    : "text-[#8c7e6c]"
                }`}
              >
                Κάρτα
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("options")}
                className={`px-2.5 py-1 rounded-lg text-xs font-serif font-medium cursor-pointer transition-all ${
                  activeTab === "options"
                    ? "bg-[#2d2216] text-[#ffd700] border border-[#c89b3c]/50 shadow-sm"
                    : "text-[#8c7e6c]"
                }`}
              >
                Επιλογές
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-lg text-[#8c7e6c] hover:text-[#f5ecd8] hover:bg-[#251d16] transition-colors cursor-pointer"
              title="Κλείσιμο"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body: Two columns on desktop, Tab-switchable on mobile */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          
          {/* Controls Column (5 cols on desktop, shown when activeTab === 'options' on mobile) */}
          <div className={`space-y-4 lg:col-span-5 ${activeTab === "options" ? "block" : "hidden lg:block"}`}>
            
            {/* 1. Size & Resolution Selector */}
            <div className="p-3 rounded-xl bg-[#1a1511] border border-[#2d2419] space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-serif font-bold text-[#e6c670] flex items-center gap-1.5 uppercase tracking-wider">
                  <Maximize2 className="w-3.5 h-3.5 text-[#c89b3c]" />
                  <span>Μέγεθος & Ποιότητα Εικόνας</span>
                </label>
                <span className="text-[10px] font-mono text-[#a69680]">
                  {resolution === "1x" ? "~1080px (Chat)" : resolution === "2x" ? "~2160px (HD)" : "~3240px (Ultra)"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "1x" as ExportResolution, label: "1x Κανονικό", desc: "Μικρό αρχείο" },
                  { id: "2x" as ExportResolution, label: "2x HD", desc: "Προτεινόμενο" },
                  { id: "3x" as ExportResolution, label: "3x Ultra", desc: "Μέγιστη ευκρίνεια" },
                ].map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => setResolution(res.id)}
                    className={`p-2 rounded-xl text-left text-xs font-serif transition-all border cursor-pointer ${
                      resolution === res.id
                        ? "bg-[#2d2216] border-[#ffd700] text-[#f5ecd8] ring-1 ring-[#ffd700]/40 font-bold"
                        : "bg-[#14110e] border-[#292017] hover:bg-[#1f1913] text-[#a69680]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{res.id}</span>
                      {resolution === res.id && <CheckCircle2 className="w-3 h-3 text-[#ffd700]" />}
                    </div>
                    <div className="text-[10px] text-[#7d7061] mt-0.5 leading-tight">{res.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Format / Aspect Ratio Selector */}
            <div className="p-3 rounded-xl bg-[#1a1511] border border-[#2d2419] space-y-2">
              <label className="text-xs font-serif font-bold text-[#e6c670] flex items-center gap-1.5 uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5 text-[#c89b3c]" />
                <span>Διάταξη & Αναλογία Κάρτας</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "auto" as CardAspect, label: "✨ Έξυπνο / Πλήρες", desc: "Χωρίς κανένα κόψιμο" },
                  { id: "square" as CardAspect, label: "Τετράγωνο (1:1)", desc: "Feed, Instagram Post" },
                  { id: "landscape" as CardAspect, label: "Οριζόντιο (16:9)", desc: "X, Facebook, Banner" },
                  { id: "story" as CardAspect, label: "Ιστορία (9:16)", desc: "Stories, TikTok, Reels" },
                  { id: "compact" as CardAspect, label: "Συμπαγής Κάρτα", desc: "Μόνο λεξάριθμος & τίτλος" },
                ].map((asp) => (
                  <button
                    key={asp.id}
                    type="button"
                    onClick={() => setAspect(asp.id)}
                    className={`p-2 rounded-xl text-left text-xs font-serif transition-all border cursor-pointer ${
                      asp.id === "compact" ? "col-span-2" : ""
                    } ${
                      aspect === asp.id
                        ? "bg-[#2d2216] border-[#ffd700] text-[#f5ecd8] ring-1 ring-[#ffd700]/40 font-bold"
                        : "bg-[#14110e] border-[#292017] hover:bg-[#1f1913] text-[#a69680]"
                    }`}
                  >
                    <div className="font-semibold flex items-center justify-between">
                      <span>{asp.label}</span>
                      {aspect === asp.id && <CheckCircle2 className="w-3 h-3 text-[#ffd700]" />}
                    </div>
                    <div className="text-[10px] text-[#7d7061] mt-0.5">{asp.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Theme Selector */}
            <div className="p-3 rounded-xl bg-[#1a1511] border border-[#2d2419] space-y-2">
              <label className="text-xs font-serif font-bold text-[#e6c670] flex items-center gap-1.5 uppercase tracking-wider">
                <Palette className="w-3.5 h-3.5 text-[#c89b3c]" />
                <span>Αισθητικό Θέμα Κάρτας</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "dark-gold" as CardTheme, label: "Χρυσό & Οψιδιανός", icon: "🏛️" },
                  { id: "parchment" as CardTheme, label: "Αρχαία Περγαμηνή", icon: "📜" },
                  { id: "solar" as CardTheme, label: "Ηλιακός Απόλλων", icon: "☀️" },
                  { id: "cosmic" as CardTheme, label: "Κοσμικό Αιθέριο", icon: "🌌" },
                ].map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setTheme(th.id)}
                    className={`px-3 py-2 rounded-xl text-left text-xs font-serif transition-all border flex items-center gap-2 cursor-pointer ${
                      theme === th.id
                        ? "bg-[#2d2216] border-[#ffd700] text-[#f5ecd8] ring-1 ring-[#ffd700]/40 font-bold"
                        : "bg-[#14110e] border-[#292017] hover:bg-[#1f1913] text-[#a69680]"
                    }`}
                  >
                    <span className="text-sm">{th.icon}</span>
                    <span>{th.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Content Elements Checkboxes */}
            <div className="p-3 rounded-xl bg-[#1a1511] border border-[#2d2419] space-y-2.5">
              <label className="text-xs font-serif font-bold text-[#e6c670] flex items-center gap-1.5 uppercase tracking-wider">
                <Settings className="w-3.5 h-3.5 text-[#c89b3c]" />
                <span>Στοιχεία που θα Εμφανίζονται</span>
              </label>

              <div className="space-y-2 text-xs font-serif">
                {aspect !== "compact" && (
                  <>
                    <label className="flex items-center gap-2 text-[#d6c7b2] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showLetterBreakdown}
                        onChange={(e) => setShowLetterBreakdown(e.target.checked)}
                        className="rounded border-[#443625] text-[#c89b3c] focus:ring-[#c89b3c] bg-[#14110e]"
                      />
                      <span>Αποδόμηση Γραμμάτων & Πλήρες Άθροισμα</span>
                    </label>

                    <label className="flex items-center gap-2 text-[#d6c7b2] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showMathProps}
                        onChange={(e) => setShowMathProps(e.target.checked)}
                        className="rounded border-[#443625] text-[#c89b3c] focus:ring-[#c89b3c] bg-[#14110e]"
                      />
                      <span>Μαθηματικές Ιδιότητες (Πυθμένας, Πρώτος κ.λπ.)</span>
                    </label>
                  </>
                )}

                {greekNumeral && (
                  <label className="flex items-center gap-2 text-[#d6c7b2] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGreekNumeral}
                      onChange={(e) => setShowGreekNumeral(e.target.checked)}
                      className="rounded border-[#443625] text-[#c89b3c] focus:ring-[#c89b3c] bg-[#14110e]"
                    />
                    <span>Εμφάνιση Ιωνικού Αριθμού ({greekNumeral})</span>
                  </label>
                )}

                <label className="flex items-center gap-2 text-[#d6c7b2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showWatermark}
                    onChange={(e) => setShowWatermark(e.target.checked)}
                    className="rounded border-[#443625] text-[#c89b3c] focus:ring-[#c89b3c] bg-[#14110e]"
                  />
                  <span>Υπογραφή Ερευνητή</span>
                </label>

                <label className="flex items-center gap-2 text-[#d6c7b2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDate}
                    onChange={(e) => setShowDate(e.target.checked)}
                    className="rounded border-[#443625] text-[#c89b3c] focus:ring-[#c89b3c] bg-[#14110e]"
                  />
                  <span>Ημερομηνία Έκδοσης</span>
                </label>
              </div>

              {showWatermark && (
                <div className="pt-2 border-t border-[#292017]">
                  <label className="text-[11px] text-[#8c7e6c] font-serif block mb-1">
                    Κείμενο Υπογραφής:
                  </label>
                  <input
                    type="text"
                    value={researcherSignature}
                    onChange={(e) => setResearcherSignature(e.target.value)}
                    placeholder="π.χ. Ελληνική Ισοψηφία"
                    className="w-full px-2.5 py-1.5 bg-[#12100e] border border-[#3e3020] rounded-lg text-xs font-serif text-[#f5ecd8] focus:border-[#c89b3c] outline-none"
                  />
                </div>
              )}
            </div>

            {/* Error banner if any */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200">
                {errorMessage}
              </div>
            )}
          </div>

          {/* Preview Column (7 cols on desktop, shown when activeTab === 'card' on mobile) */}
          <div className={`flex flex-col lg:col-span-7 ${activeTab === "card" ? "flex" : "hidden lg:flex"}`}>
            
            {/* Header label above preview */}
            <div className="w-full flex items-center justify-between mb-2">
              <span className="text-xs font-serif text-[#8c7e6c] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#c89b3c]" />
                <span>Προεπισκόπηση Κάρτας</span>
              </span>
              <span className="text-[11px] text-[#a69680] font-mono">
                {aspect === "auto" ? "Αυτόματη διάσταση" : aspect}
              </span>
            </div>

            {/* Container where card is directly visible and WYSIWYG rendered */}
            <div className="w-full flex-1 min-h-[360px] bg-[#0b0a08] p-3 sm:p-5 rounded-2xl border border-[#2a2218] flex items-center justify-center overflow-auto shadow-inner">
              
              {/* THE EXPORTABLE CARD NODE - Directly visible and cleanly captured */}
              <div className="w-full flex justify-center">
                <div
                  ref={cardRef}
                  className={`${getAspectContainerClass()} ${tStyles.bg} ${tStyles.border} rounded-2xl p-5 sm:p-7 relative overflow-visible flex flex-col justify-between shadow-2xl transition-all select-none box-border my-auto`}
                  style={{
                    boxShadow: `0 20px 40px -15px ${tStyles.glowColor}`,
                  }}
                >
                  {/* Decorative Corner Accents */}
                  <div
                    className="absolute top-2.5 left-3 text-xs font-serif opacity-40 pointer-events-none"
                    style={{ color: tStyles.cornerColor }}
                  >
                    ╔════
                  </div>
                  <div
                    className="absolute top-2.5 right-3 text-xs font-serif opacity-40 pointer-events-none"
                    style={{ color: tStyles.cornerColor }}
                  >
                    ════╗
                  </div>
                  <div
                    className="absolute bottom-2.5 left-3 text-xs font-serif opacity-40 pointer-events-none"
                    style={{ color: tStyles.cornerColor }}
                  >
                    ╚════
                  </div>
                  <div
                    className="absolute bottom-2.5 right-3 text-xs font-serif opacity-40 pointer-events-none"
                    style={{ color: tStyles.cornerColor }}
                  >
                    ════╝
                  </div>

                  {/* Big Background Watermark Numeral */}
                  <div
                    className={`absolute right-4 bottom-2 text-[100px] sm:text-[140px] font-serif font-black ${tStyles.watermarkText} pointer-events-none select-none leading-none overflow-hidden`}
                  >
                    {greekNumeral || (isEnglish ? "G" : "Ω")}
                  </div>

                  {/* Top Card Header: App Branding & System */}
                  <div className="flex items-center justify-between gap-2 relative z-10 border-b pb-2.5 border-current/10 shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-base">🏛️</span>
                      <div>
                        <div className={`text-xs sm:text-sm font-serif font-bold uppercase tracking-wider ${tStyles.accent}`}>
                          ΛΕΞΑΡΙΘΜΟΣ • ΙΣΟΨΗΦΙΑ
                        </div>
                        <div className={`text-[10px] sm:text-[11px] font-mono ${tStyles.textSecondary}`}>
                          {systemName.split("(")[0]}
                        </div>
                      </div>
                    </div>

                    {showDate && (
                      <div className={`text-[10px] sm:text-[11px] font-mono ${tStyles.textSecondary}`}>
                        {dateFormatted}
                      </div>
                    )}
                  </div>

                  {/* Main Content Area */}
                  <div className="my-auto py-3.5 relative z-10 space-y-3 sm:space-y-4">
                    
                    {/* Phrase / Word Display */}
                    <div>
                      <div className={`text-[10px] sm:text-[11px] font-mono uppercase tracking-widest ${tStyles.textSecondary}`}>
                        {isEnglish ? "Αγγλική Έκφραση (Ισοψηφία)" : "ΕΛΛΗΝΙΚΗ ΕΚΦΡΑΣΗ / ΛΕΞΗ"}
                      </div>
                      <div
                        className={`text-xl sm:text-2xl lg:text-3xl font-ancient-greek font-black tracking-wide ${tStyles.textPrimary} mt-0.5 break-words leading-snug`}
                      >
                        «{expression.trim()}»
                      </div>
                    </div>

                    {/* Big Number & Numeral Hero Block - Generous right padding to NEVER cut off last digit */}
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 overflow-visible py-1">
                      <div className="flex items-baseline overflow-visible">
                        <span
                          className="text-4xl sm:text-5xl lg:text-6xl font-serif font-black tracking-tight leading-none inline-block pr-4 pb-1 overflow-visible"
                          style={{
                            color: tStyles.numColor,
                            textShadow: "0 2px 8px rgba(0,0,0,0.35)",
                          }}
                        >
                          {totalValue.toLocaleString("el-GR")}
                        </span>
                      </div>

                      {showGreekNumeral && greekNumeral && (
                        <div
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${tStyles.badgeBg} shadow-sm shrink-0 whitespace-nowrap`}
                        >
                          <span className="text-[11px] font-sans opacity-70">Ιωνικό:</span>
                          <span className="text-base sm:text-lg font-serif font-bold tracking-wider">
                            {greekNumeral}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Mathematical Properties Badges */}
                    {showMathProps && aspect !== "compact" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${tStyles.badgeBg}`}
                        >
                          <span className="opacity-70">Πυθμένας:</span>
                          <span className="font-bold">{mathProps.pythmen}</span>
                        </div>
                        {mathProps.isPrime && (
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-900/30 border border-emerald-500/50 text-emerald-600 dark:text-emerald-300 text-[11px] font-mono font-bold">
                            Πρώτος Αριθμός
                          </span>
                        )}
                        {mathProps.isTriangular && (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-900/30 border border-amber-500/50 text-amber-600 dark:text-amber-300 text-[11px] font-mono font-bold">
                            Τρίγωνος (T{mathProps.triangularRoot})
                          </span>
                        )}
                        {mathProps.isSquare && (
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-900/30 border border-indigo-500/50 text-indigo-600 dark:text-indigo-300 text-[11px] font-mono font-bold">
                            Τετράγωνος ({mathProps.squareRoot}²)
                          </span>
                        )}
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono ${tStyles.badgeBg}`}>
                          {mathProps.isEven ? "Άρτιος" : "Περιττός"}
                        </span>
                      </div>
                    )}

                    {/* Letter Breakdown Formula */}
                    {showLetterBreakdown && aspect !== "compact" && wordBreakdowns.length > 0 && (
                      <div
                        className={`p-2.5 sm:p-3 rounded-xl border ${tStyles.innerCard} text-[11px] font-mono space-y-1`}
                      >
                        <div className={`text-[10px] font-serif font-bold uppercase tracking-wider ${tStyles.textSecondary}`}>
                          Ανάλυση Γραμμάτων & Αθροίσματος:
                        </div>
                        <div className={`${tStyles.textPrimary} break-words leading-relaxed font-semibold`}>
                          {wordBreakdowns
                            .flatMap((wb) => wb.letters.map((l) => `${l.char}(${l.value})`))
                            .join(" + ")}{" "}
                          = <span className={`${tStyles.accent} font-bold`}>{totalValue}</span>
                        </div>
                      </div>
                    )}

                    {stepsExplanation && aspect !== "compact" && (
                      <div className={`text-[10px] font-mono ${tStyles.textSecondary} italic break-words`}>
                        {stepsExplanation}
                      </div>
                    )}
                  </div>

                  {/* Bottom Card Footer: Watermark / Signature ONLY (No hashtags) */}
                  {showWatermark && (
                    <div className="pt-2.5 border-t border-current/10 flex items-center justify-between text-[11px] font-serif relative z-10 shrink-0">
                      <span className={`${tStyles.textSecondary} font-semibold flex items-center gap-1.5`}>
                        <Sparkles className="w-3.5 h-3.5 text-[#c89b3c]" />
                        <span>{researcherSignature || "Ελληνική Ισοψηφία & Λεξάριθμοι"}</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* Modal Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[#2d2419] bg-[#191511] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 pb-6 sm:pb-4">
          <div className="text-xs text-[#8c7e6c] font-serif hidden lg:flex items-center gap-2">
            <span>Ανάλυση εξαγωγής:</span>
            <span className="font-mono text-[#e6c670] font-bold">
              {resolution} ({getPixelRatio()}x)
            </span>
            <span>•</span>
            <span>Μορφή:</span>
            <span className="font-mono text-[#e6c670]">
              {aspect === "auto" ? "Έξυπνο / Πλήρες" : aspect === "square" ? "Τετράγωνο 1:1" : aspect === "landscape" ? "Οριζόντιο 16:9" : aspect === "story" ? "Story 9:16" : "Συμπαγές"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* Copy to Clipboard */}
              <button
                type="button"
                onClick={handleCopyImage}
                disabled={isExporting}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#251d15] hover:bg-[#34271c] border border-[#443625] text-xs font-serif text-[#d6c7b2] transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
                title="Αντιγραφή εικόνας στο Πρόχειρο"
              >
                {copiedSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-300 font-bold">Αντιγράφηκε!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#c89b3c]" />
                    <span>Αντιγραφή</span>
                  </>
                )}
              </button>

              {/* Native Share */}
              <button
                type="button"
                onClick={handleShareNative}
                disabled={isExporting}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#282015] hover:bg-[#382b1c] border border-[#c89b3c]/40 text-xs font-serif text-[#e6c670] transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
                title="Κοινοποίηση σε εφαρμογές"
              >
                <Share2 className="w-4 h-4" />
                <span>Κοινοποίηση</span>
              </button>
            </div>

            {/* Export Format Buttons: JPG, PDF, PNG */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* JPG Button */}
              <button
                type="button"
                onClick={handleDownloadJpg}
                disabled={isExporting}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#221c15] hover:bg-[#30261c] border border-[#d4af37]/40 text-[#f5ecd8] text-xs font-serif font-bold transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
                title="Λήψη ως εικόνα JPG"
              >
                <Download className="w-3.5 h-3.5 text-[#c89b3c]" />
                <span>JPG</span>
              </button>

              {/* PDF Button */}
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExporting}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#221c15] hover:bg-[#30261c] border border-[#d4af37]/40 text-[#f5ecd8] text-xs font-serif font-bold transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
                title="Λήψη ως έγγραφο PDF A4"
              >
                <FileText className="w-3.5 h-3.5 text-[#c89b3c]" />
                <span>PDF</span>
              </button>

              {/* Primary PNG Button */}
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isExporting}
                className="flex-2 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8a6825] via-[#c89b3c] to-[#dbaa42] hover:from-[#a0792c] hover:to-[#ebbb4e] text-[#120f0c] text-xs sm:text-sm font-bold font-serif shadow-lg shadow-[#c89b3c]/20 transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#120f0c]" />
                    <span>Εξαγωγή...</span>
                  </>
                ) : downloadSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-950 font-black" />
                    <span>Επιτυχία!</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-[#120f0c]" />
                    <span>Λήψη PNG</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
