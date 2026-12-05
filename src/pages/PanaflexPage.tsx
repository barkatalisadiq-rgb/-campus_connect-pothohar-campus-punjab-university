import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import QRCode from 'qrcode';
import type { AppPage } from '../context/AuthContext';

interface PanaflexPageProps {
  onNavigate: (page: AppPage) => void;
}

type PanaflexThemeId = 'cobalt' | 'navy' | 'crimson';

interface PanaflexTheme {
  id: PanaflexThemeId;
  label: string;
  headerBg: string;
  bodyBg: string;
  cardBg: string;
  accent: string;
  gold: string;
  border: string;
  ink: string;
  muted: string;
}

interface GroupMember {
  id: string;
  name: string;
  rollNo: string;
}

const PANAFLEX_THEMES: Record<PanaflexThemeId, PanaflexTheme> = {
  cobalt: {
    id: 'cobalt',
    label: 'University Cobalt & Cream',
    headerBg: '#1E3A8A',
    bodyBg: '#FBF9F5',
    cardBg: '#FFFFFF',
    accent: '#7C2D12',
    gold: '#F59E0B',
    border: '#D6CEBE',
    ink: '#1C1917',
    muted: '#57534E',
  },
  navy: {
    id: 'navy',
    label: 'Royal Navy & Gold',
    headerBg: '#0F1E4A',
    bodyBg: '#FAF8F3',
    cardBg: '#FFFFFF',
    accent: '#B45309',
    gold: '#FBBF24',
    border: '#D9D2C5',
    ink: '#1C1917',
    muted: '#57534E',
  },
  crimson: {
    id: 'crimson',
    label: 'PU Heritage Crimson',
    headerBg: '#7C2D12',
    bodyBg: '#FBF9F5',
    cardBg: '#FFFFFF',
    accent: '#1E3A8A',
    gold: '#F59E0B',
    border: '#DFD6C7',
    ink: '#1C1917',
    muted: '#57534E',
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        for (let j = i + 1; j < words.length; j += 1) {
          const rest = `${current} ${words[j]}`;
          if (ctx.measureText(rest).width <= maxWidth) {
            current = rest;
          } else {
            break;
          }
        }
        lines.push(current);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export function PanaflexPage({ onNavigate }: PanaflexPageProps) {
  const [themeId, setThemeId] = useState<PanaflexThemeId>('navy');
  const [exhibitionTag, setExhibitionTag] = useState('ANNUAL PROJECT EXHIBITION · 2026');
  const [projectTitle, setProjectTitle] = useState('Campus Connect');
  const [tagline, setTagline] = useState(
    'Smart Campus Events, Digital Student Passes & Official Notice Portal'
  );
  const [departmentLine, setDepartmentLine] = useState(
    'Department of Information Technology · PU Pothohar Campus, Gujar Khan'
  );
  const [supervisorLine, setSupervisorLine] = useState('');
  const [members, setMembers] = useState<GroupMember[]>([
    { id: 'm1', name: 'Member 1 Name', rollNo: 'Roll No / Semester' },
    { id: 'm2', name: 'Member 2 Name', rollNo: 'Roll No / Semester' },
    { id: 'm3', name: 'Member 3 Name', rollNo: 'Roll No / Semester' },
    { id: 'm4', name: 'Member 4 Name', rollNo: 'Roll No / Semester' },
  ]);
  const [siteUrl, setSiteUrl] = useState('https://pu-pothohar-campus.web.app');

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');

  const theme = PANAFLEX_THEMES[themeId];
  const cleanUrl = siteUrl.trim() || 'https://pu-pothohar-campus.web.app';
  const displayHost = cleanUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const activeMembers = members.filter((m) => m.name.trim() !== '' || m.rollNo.trim() !== '');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(cleanUrl, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'H',
      color: { dark: '#1C1917', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [cleanUrl]);

  const updateMember = (id: string, field: 'name' | 'rollNo', value: string) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, [field]: value } : m)));
  };

  const addMember = () => {
    if (members.length >= 6) return;
    setMembers((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}`,
        name: `Member ${prev.length + 1} Name`,
        rollNo: 'Roll No / Semester',
      },
    ]);
  };

  const removeMember = (id: string) => {
    if (members.length <= 1) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    setExportMessage('');
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      // Exact 2 ft x 4 ft (24 in x 48 in) @ 100 DPI = 2400 x 4800 px (2:4 / 1:2 ratio)
      const W = 2400;
      const H = 4800;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');

      // Base background
      ctx.fillStyle = theme.bodyBg;
      ctx.fillRect(0, 0, W, H);

      // Subtle outer framing line
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, W - 72, H - 72);

      // 1. TOP INSTITUTIONAL HEADER (0..520)
      ctx.fillStyle = theme.headerBg;
      ctx.fillRect(0, 0, W, 520);

      ctx.fillStyle = theme.gold;
      ctx.fillRect(0, 504, W, 16);

      // Crest White Frame
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(130, 95, 245, 245);
      ctx.strokeStyle = theme.gold;
      ctx.lineWidth = 8;
      ctx.strokeRect(130, 95, 245, 245);

      try {
        const crestImg = await loadImage('/assets/aistudio/image_880278d4.png');
        const pad = 20;
        const scale = Math.min((245 - pad * 2) / crestImg.width, (245 - pad * 2) / crestImg.height);
        const dw = crestImg.width * scale;
        const dh = crestImg.height * scale;
        ctx.drawImage(crestImg, 130 + (245 - dw) / 2, 95 + (245 - dh) / 2, dw, dh);
      } catch {
        ctx.fillStyle = theme.headerBg;
        ctx.font = '700 64px Fraunces, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('PU', 252, 240);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FDE68A';
      ctx.font = '600 36px "JetBrains Mono", monospace';
      ctx.fillText('UNIVERSITY OF THE PUNJAB', 425, 160);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 64px Fraunces, Georgia, serif';
      ctx.fillText('Pothohar Campus · Gujar Khan', 425, 244);

      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(425, 292, 1180, 72);
      ctx.strokeStyle = theme.gold;
      ctx.lineWidth = 3;
      ctx.strokeRect(425, 292, 1180, 72);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(exhibitionTag.toUpperCase() || 'PROJECT EXHIBITION · 2026', 458, 340);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '500 30px "JetBrains Mono", monospace';
      ctx.fillText('OFFICIAL DIGITAL PORTAL', W - 130, 462);

      // 2. HERO TITLE BAND (520..1130)
      ctx.textAlign = 'center';
      ctx.fillStyle = theme.accent;
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText('CAMPUS EVENTS · PASSES · NOTICES', W / 2, 615);

      ctx.fillStyle = theme.ink;
      ctx.font = '700 158px Fraunces, Georgia, serif';
      ctx.fillText(projectTitle || 'Campus Connect', W / 2, 775);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 50px "Plus Jakarta Sans", sans-serif';
      const taglineLines = wrapTextLines(ctx, tagline, 1980, 2);
      taglineLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, 870 + idx * 66);
      });

      ctx.fillStyle = theme.accent;
      ctx.fillRect(W / 2 - 200, 985, 400, 7);

      const highlights = ['Live Seat Tracking', 'Instant Digital Pass', 'Real-Time Notices'];
      highlights.forEach((label, idx) => {
        const bx = 130 + idx * 725;
        ctx.fillStyle = theme.cardBg;
        ctx.fillRect(bx, 1025, 690, 92);
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 4;
        ctx.strokeRect(bx, 1025, 690, 92);
        ctx.fillStyle = theme.headerBg;
        ctx.font = '700 35px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, bx + 345, 1083);
      });

      // 3. CAMPUS SHOWCASE PHOTO (1150..1885)
      ctx.fillStyle = theme.cardBg;
      ctx.fillRect(130, 1150, 2140, 735);
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 6;
      ctx.strokeRect(130, 1150, 2140, 735);

      try {
        const campusImg = await loadImage('/assets/aistudio/image_f282cf78.png');
        drawCoverImage(ctx, campusImg, 150, 1170, 2100, 615);
      } catch {
        ctx.fillStyle = '#E7E0D3';
        ctx.fillRect(150, 1170, 2100, 615);
      }

      ctx.fillStyle = theme.ink;
      ctx.font = '600 35px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('University of the Punjab — Pothohar Campus, Gujar Khan', 165, 1848);
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.accent;
      ctx.font = '600 32px "JetBrains Mono", monospace';
      ctx.fillText('LIVE WEB SYSTEM', 2235, 1848);

      // 4. KEY SYSTEM FEATURES GRID (1925..2935)
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.accent;
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText('SYSTEM HIGHLIGHTS & CAPABILITIES', 130, 1975);

      const features = [
        {
          num: '01',
          title: 'Campus Event Registration',
          desc: 'Browse Academic, Technical & Sports events with live seats and instant passes.',
        },
        {
          num: '02',
          title: 'Official Notice Board',
          desc: 'Pinned circulars, exam schedules & transport alerts directly from departments.',
        },
        {
          num: '03',
          title: 'Multi-Mode Authentication',
          desc: 'Secure student access via Google Sign-In, Email/Password & SMS OTP.',
        },
        {
          num: '04',
          title: 'Admin Command Console',
          desc: 'Publish events, approve cancellations, track attendance & review feedback.',
        },
      ];

      features.forEach((feat, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = 130 + col * 1100;
        const cy = 2015 + row * 475;
        const cw = 1040;
        const ch = 435;

        ctx.fillStyle = theme.cardBg;
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 5;
        ctx.strokeRect(cx, cy, cw, ch);

        ctx.fillStyle = idx % 2 === 0 ? theme.headerBg : theme.accent;
        ctx.fillRect(cx, cy, cw, 14);

        ctx.fillStyle = theme.accent;
        ctx.font = '700 36px "JetBrains Mono", monospace';
        ctx.fillText(feat.num, cx + 54, cy + 78);

        ctx.fillStyle = theme.ink;
        ctx.font = '700 48px Fraunces, Georgia, serif';
        const titleLines = wrapTextLines(ctx, feat.title, cw - 108, 2);
        titleLines.forEach((line, lIdx) => {
          ctx.fillText(line, cx + 54, cy + 148 + lIdx * 58);
        });

        ctx.fillStyle = theme.muted;
        ctx.font = '400 35px "Plus Jakarta Sans", sans-serif';
        const descLines = wrapTextLines(ctx, feat.desc, cw - 108, 3);
        const descStartY = cy + 148 + titleLines.length * 58 + 18;
        descLines.forEach((line, lIdx) => {
          ctx.fillText(line, cx + 54, descStartY + lIdx * 47);
        });
      });

      // 5. HIGH-CONTRAST QR CODE CTA BAND (2975..3735)
      ctx.fillStyle = theme.headerBg;
      ctx.fillRect(130, 2975, 2140, 760);
      ctx.strokeStyle = theme.gold;
      ctx.lineWidth = 10;
      ctx.strokeRect(130, 2975, 2140, 760);

      const qrBoxSize = 590;
      const qrBoxX = 215;
      const qrBoxY = 3060;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, cleanUrl, {
        width: 520,
        margin: 1,
        errorCorrectionLevel: 'H',
        color: { dark: '#1C1917', light: '#FFFFFF' },
      });
      ctx.drawImage(qrCanvas, qrBoxX + 35, qrBoxY + 35, 520, 520);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FDE68A';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText('TRY THE LIVE PLATFORM NOW', 890, 3145);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 86px Fraunces, Georgia, serif';
      ctx.fillText('Scan to Visit Live', 890, 3255);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '400 40px "Plus Jakarta Sans", sans-serif';
      const qrDescLines = wrapTextLines(
        ctx,
        'Point your mobile camera at the QR code to explore campus events, claim student passes, and view official notices.',
        1280,
        3
      );
      qrDescLines.forEach((line, idx) => {
        ctx.fillText(line, 890, 3338 + idx * 54);
      });

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(890, 3530, 1280, 128);
      ctx.fillStyle = theme.headerBg;
      ctx.font = '700 44px "JetBrains Mono", monospace';
      ctx.fillText(displayHost, 932, 3610);

      // 6. DEDICATED GROUP MEMBERS SECTION (3780..4730)
      ctx.fillStyle = '#F3EFE6';
      ctx.fillRect(130, 3780, 2140, 950);
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 5;
      ctx.strokeRect(130, 3780, 2140, 950);

      ctx.fillStyle = theme.headerBg;
      ctx.fillRect(130, 3780, 2140, 16);

      ctx.textAlign = 'center';
      ctx.fillStyle = theme.accent;
      ctx.font = '700 36px "JetBrains Mono", monospace';
      ctx.fillText('PROJECT GROUP MEMBERS', W / 2, 3865);

      const hasSupervisor = supervisorLine.trim().length > 0;
      if (hasSupervisor) {
        ctx.fillStyle = theme.muted;
        ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(supervisorLine.trim(), W / 2, 3922);
      }

      const memberList =
        activeMembers.length > 0
          ? activeMembers
          : [{ id: 'fallback', name: 'Campus Connect Project Team', rollNo: 'BS IT' }];

      const gridTop = hasSupervisor ? 3965 : 3920;
      const totalRows = Math.ceil(memberList.length / 2);
      const cardGapX = 56;
      const cardGapY = totalRows >= 3 ? 26 : 34;
      const cardW = memberList.length === 1 ? 1400 : 960;
      const cardH = totalRows >= 3 ? 172 : totalRows === 2 ? 225 : 260;
      const startX = memberList.length === 1 ? (W - cardW) / 2 : 212;

      memberList.forEach((member, idx) => {
        const col = memberList.length === 1 ? 0 : idx % 2;
        const row = memberList.length === 1 ? 0 : Math.floor(idx / 2);
        const isLastOdd =
          memberList.length > 1 && memberList.length % 2 === 1 && idx === memberList.length - 1;
        const mx = isLastOdd ? (W - cardW) / 2 : startX + col * (cardW + cardGapX);
        const my = gridTop + row * (cardH + cardGapY);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(mx, my, cardW, cardH);
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 4;
        ctx.strokeRect(mx, my, cardW, cardH);

        ctx.fillStyle = idx % 2 === 0 ? theme.headerBg : theme.accent;
        ctx.fillRect(mx, my, 16, cardH);

        ctx.textAlign = 'left';
        ctx.fillStyle = theme.accent;
        ctx.font = `700 ${totalRows >= 3 ? 30 : 34}px "JetBrains Mono", monospace`;
        ctx.fillText(String(idx + 1).padStart(2, '0'), mx + 48, my + (totalRows >= 3 ? 52 : 64));

        ctx.fillStyle = theme.ink;
        ctx.font = `700 ${totalRows >= 3 ? 46 : 54}px Fraunces, Georgia, serif`;
        ctx.fillText(
          member.name.trim() || `Member ${idx + 1}`,
          mx + 48,
          my + (totalRows >= 3 ? 104 : 132)
        );

        if (member.rollNo.trim()) {
          ctx.fillStyle = theme.muted;
          ctx.font = `600 ${totalRows >= 3 ? 32 : 35}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText(member.rollNo.trim(), mx + 48, my + (totalRows >= 3 ? 148 : 186));
        }
      });

      // Department line inside bottom of Group Members band
      ctx.textAlign = 'center';
      ctx.fillStyle = theme.headerBg;
      ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
      const deptLines = wrapTextLines(ctx, departmentLine, 1980, 2);
      deptLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, (deptLines.length > 1 ? 4605 : 4645) + idx * 48);
      });

      // Bottom Solid Bar
      ctx.fillStyle = theme.headerBg;
      ctx.fillRect(0, 4748, W, 52);
      ctx.fillStyle = theme.gold;
      ctx.fillRect(0, 4735, W, 13);

      const pngDataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = 'Campus_Connect_Panaflex_2x4ft.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportMessage(
        'Print-ready PNG (2400 × 4800 px, exact 2 ft × 4 ft) downloaded! Take this file to any panaflex printer.'
      );
    } catch (err) {
      console.error('Export failed:', err);
      setExportMessage('Could not export PNG. Please try again or use Save PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      {/* Top Bar */}
      <div className="panaflex-no-print mb-8 flex flex-wrap items-center justify-between gap-4 border border-[#E5DEC9] bg-[#FBF9F5]/96 p-6 shadow-sm backdrop-blur-sm">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1E3A8A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Portal
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7C2D12]">
            Exhibition Print Studio · Exact 2 ft × 4 ft (24&quot; × 48&quot;)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
            Exhibition Panaflex Standee
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Add your group members&apos; names and roll numbers below, then download the
            print-ready <span className="font-mono font-semibold text-[#1C1917]">2400 × 4800 px</span>{' '}
            PNG for 2×4 ft panaflex printing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-2 border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:border-[#1C1917] hover:bg-[#F3EFE6]"
          >
            <Printer className="h-4 w-4" />
            Save PDF (2×4 ft)
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPng}
            className="inline-flex cursor-pointer items-center gap-2 bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Generating 2400×4800 PNG...' : 'Download PNG (2×4 ft)'}
          </button>
        </div>
      </div>

      {exportMessage && (
        <div className="panaflex-no-print mb-6 flex items-center gap-2.5 border border-[#1E3A8A]/25 bg-[#FBF9F5] px-5 py-3.5 text-sm font-medium text-[#1E3A8A] shadow-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{exportMessage}</span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[380px_1fr] lg:items-start">
        {/* Left Customization Controls */}
        <aside className="panaflex-no-print space-y-5 border border-[#E5DEC9] bg-[#FBF9F5]/96 p-6 shadow-sm">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#1C1917]">
              Customize Panaflex
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Every edit updates the live 2×4 ft standee and QR code immediately.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              Color Palette
            </label>
            <div className="space-y-2">
              {(Object.values(PANAFLEX_THEMES) as PanaflexTheme[]).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setThemeId(item.id)}
                  className={`flex w-full cursor-pointer items-center justify-between border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                    themeId === item.id
                      ? 'border-[#1E3A8A] bg-[#1E3A8A]/8 text-[#1E3A8A]'
                      : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#1C1917]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-3.5 w-3.5 border border-black/15"
                      style={{ backgroundColor: item.headerBg }}
                    />
                    <span
                      className="inline-block h-3.5 w-3.5 border border-black/15"
                      style={{ backgroundColor: item.gold }}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Group Members Editor */}
          <div className="border-t border-[#E5DEC9] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#7C2D12]">
                Group Members ({members.length}/6)
              </label>
              {members.length < 6 && (
                <button
                  type="button"
                  onClick={addMember}
                  className="inline-flex cursor-pointer items-center gap-1 border border-[#1E3A8A] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A] hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  Add Member
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {members.map((member, index) => (
                <div key={member.id} className="space-y-2 border border-[#E5DEC9] bg-white p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#57534E]">
                      Member {String(index + 1).padStart(2, '0')}
                    </span>
                    {members.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove member ${index + 1}`}
                        onClick={() => removeMember(member.id)}
                        className="cursor-pointer text-[#7C2D12] hover:opacity-75"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={member.name}
                    onChange={(e) => updateMember(member.id, 'name', e.target.value)}
                    placeholder="Full Name"
                    className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={member.rollNo}
                    onChange={(e) => updateMember(member.id, 'rollNo', e.target.value)}
                    placeholder="Roll No / BS IT Semester"
                    className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 text-xs text-[#57534E] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="pf-supervisor"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#57534E]"
            >
              Supervisor Name (Optional)
            </label>
            <input
              id="pf-supervisor"
              type="text"
              value={supervisorLine}
              onChange={(e) => setSupervisorLine(e.target.value)}
              placeholder="e.g. Supervised by: Sir / Ma'am ..."
              className="w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pf-dept"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#57534E]"
            >
              Department & Campus Line
            </label>
            <input
              id="pf-dept"
              type="text"
              value={departmentLine}
              onChange={(e) => setDepartmentLine(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          <div className="space-y-3 border-t border-[#E5DEC9] pt-4">
            <div>
              <label
                htmlFor="pf-tag"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#57534E]"
              >
                Exhibition Header Tag
              </label>
              <input
                id="pf-tag"
                type="text"
                value={exhibitionTag}
                onChange={(e) => setExhibitionTag(e.target.value)}
                className="w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pf-title"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#57534E]"
              >
                Project Title
              </label>
              <input
                id="pf-title"
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pf-tagline"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#57534E]"
              >
                Subtitle / Tagline
              </label>
              <textarea
                id="pf-tagline"
                rows={2}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pf-url"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#57534E]"
              >
                Live Website URL (for QR Code)
              </label>
              <input
                id="pf-url"
                type="url"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                className="w-full border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-xs text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>
        </aside>

        {/* Right Live 2:4 (1:2) Aspect Ratio Standee Preview */}
        <div className="flex flex-col items-center">
          <div className="panaflex-no-print mb-3 flex w-full max-w-[540px] items-center justify-between bg-[#1C1917]/85 px-4 py-2 font-mono text-xs text-[#FBF9F5]">
            <span>WIDTH: 2 FT (24 IN)</span>
            <span>ASPECT 2:4 · 2400×4800 PX</span>
            <span>HEIGHT: 4 FT (48 IN)</span>
          </div>

          <div
            className="panaflex-print-sheet relative flex w-full max-w-[540px] aspect-[2/4] flex-col justify-between overflow-hidden border-2 shadow-2xl"
            style={{
              backgroundColor: theme.bodyBg,
              borderColor: theme.border,
              color: theme.ink,
            }}
          >
            {/* 1. Header Band */}
            <div
              className="relative border-b-4 px-4 py-3"
              style={{ backgroundColor: theme.headerBg, borderBottomColor: theme.gold }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center border-2 bg-white p-1"
                  style={{ borderColor: theme.gold }}
                >
                  <img
                    src="/assets/aistudio/image_880278d4.png"
                    alt="University of the Punjab Crest"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[8px] font-semibold uppercase tracking-[0.16em] text-[#FDE68A]">
                    University of the Punjab
                  </p>
                  <p className="font-serif text-sm font-bold leading-tight text-white">
                    Pothohar Campus · Gujar Khan
                  </p>
                  <div
                    className="mt-1 inline-block border px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white"
                    style={{
                      borderColor: theme.gold,
                      backgroundColor: 'rgba(255,255,255,0.12)',
                    }}
                  >
                    {exhibitionTag || 'PROJECT EXHIBITION · 2026'}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Hero Title + Highlights */}
            <div className="px-4 pt-2 text-center">
              <p
                className="font-mono text-[8px] font-bold uppercase tracking-[0.18em]"
                style={{ color: theme.accent }}
              >
                Campus Events · Passes · Notices
              </p>
              <h2 className="mt-0.5 font-serif text-3xl font-bold tracking-tight">
                {projectTitle || 'Campus Connect'}
              </h2>
              <p className="mx-auto mt-0.5 max-w-[92%] text-[10.5px] font-medium leading-snug text-[#57534E]">
                {tagline}
              </p>
              <div
                className="mx-auto my-1.5 h-0.5 w-16"
                style={{ backgroundColor: theme.accent }}
              />
              <div className="grid grid-cols-3 gap-1.5">
                {['Live Seats', 'Digital Pass', 'Notice Board'].map((item) => (
                  <div
                    key={item}
                    className="border bg-white py-1 text-[9px] font-bold"
                    style={{ borderColor: theme.border, color: theme.headerBg }}
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Framed Campus Photo */}
            <div className="px-4 py-1.5">
              <div className="border bg-white p-1" style={{ borderColor: theme.border }}>
                <div className="aspect-[18/6] w-full overflow-hidden bg-[#E5DEC9]">
                  <img
                    src="/assets/aistudio/image_f282cf78.png"
                    alt="PU Pothohar Campus"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="mt-1 flex items-center justify-between px-1 text-[8px] font-semibold">
                  <span className="text-[#1C1917]">PU Pothohar Campus, Gujar Khan</span>
                  <span className="font-mono uppercase" style={{ color: theme.accent }}>
                    Live System
                  </span>
                </div>
              </div>
            </div>

            {/* 4. 4 System Feature Cards */}
            <div className="px-4 py-1">
              <p
                className="mb-1 font-mono text-[8px] font-bold uppercase tracking-[0.15em]"
                style={{ color: theme.accent }}
              >
                System Highlights & Capabilities
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <div
                  className="border bg-white p-2"
                  style={{
                    borderColor: theme.border,
                    borderTopWidth: '3px',
                    borderTopColor: theme.headerBg,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold" style={{ color: theme.accent }}>
                      01
                    </span>
                    <CalendarCheck className="h-3 w-3 text-[#1E3A8A]" />
                  </div>
                  <p className="mt-0.5 font-serif text-[11px] font-bold leading-tight">
                    Campus Event Passes
                  </p>
                  <p className="mt-0.5 text-[8.5px] leading-snug text-[#57534E]">
                    Live seat counts & instant digital registration passes.
                  </p>
                </div>

                <div
                  className="border bg-white p-2"
                  style={{
                    borderColor: theme.border,
                    borderTopWidth: '3px',
                    borderTopColor: theme.accent,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold" style={{ color: theme.accent }}>
                      02
                    </span>
                    <FileText className="h-3 w-3 text-[#7C2D12]" />
                  </div>
                  <p className="mt-0.5 font-serif text-[11px] font-bold leading-tight">
                    Official Notice Board
                  </p>
                  <p className="mt-0.5 text-[8.5px] leading-snug text-[#57534E]">
                    Pinned circulars, schedules & department notices.
                  </p>
                </div>

                <div
                  className="border bg-white p-2"
                  style={{
                    borderColor: theme.border,
                    borderTopWidth: '3px',
                    borderTopColor: theme.headerBg,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold" style={{ color: theme.accent }}>
                      03
                    </span>
                    <ShieldCheck className="h-3 w-3 text-[#1E3A8A]" />
                  </div>
                  <p className="mt-0.5 font-serif text-[11px] font-bold leading-tight">
                    Secure Multi-Sign-In
                  </p>
                  <p className="mt-0.5 text-[8.5px] leading-snug text-[#57534E]">
                    Google, Email/Password & Phone OTP verification.
                  </p>
                </div>

                <div
                  className="border bg-white p-2"
                  style={{
                    borderColor: theme.border,
                    borderTopWidth: '3px',
                    borderTopColor: theme.accent,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold" style={{ color: theme.accent }}>
                      04
                    </span>
                    <Users className="h-3 w-3 text-[#7C2D12]" />
                  </div>
                  <p className="mt-0.5 font-serif text-[11px] font-bold leading-tight">
                    Admin Console
                  </p>
                  <p className="mt-0.5 text-[8.5px] leading-snug text-[#57534E]">
                    Event publishing, approvals & student feedback analytics.
                  </p>
                </div>
              </div>
            </div>

            {/* 5. QR Code Live Portal Card */}
            <div className="px-4 py-1">
              <div
                className="flex items-center gap-3 border-2 p-2.5 text-white"
                style={{ backgroundColor: theme.headerBg, borderColor: theme.gold }}
              >
                <div className="flex h-20 w-20 shrink-0 items-center justify-center bg-white p-1">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR code for ${cleanUrl}`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <QrCode className="h-12 w-12 text-[#1C1917]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[7.5px] font-bold uppercase tracking-[0.16em] text-[#FDE68A]">
                    Try Live Platform
                  </p>
                  <h3 className="mt-0.5 font-serif text-base font-bold leading-tight text-white">
                    Scan to Explore Live
                  </h3>
                  <p className="mt-0.5 text-[8.5px] leading-snug text-white/85">
                    Open on your phone to browse events and claim passes.
                  </p>
                  <div
                    className="mt-1 truncate bg-white px-2 py-0.5 font-mono text-[9px] font-bold"
                    style={{ color: theme.headerBg }}
                  >
                    {displayHost}
                  </div>
                </div>
              </div>
            </div>

            {/* 6. Group Members Section */}
            <div className="px-4 pb-1.5">
              <div
                className="border bg-[#F3EFE6] px-3 py-2"
                style={{
                  borderColor: theme.border,
                  borderTopWidth: '3px',
                  borderTopColor: theme.headerBg,
                }}
              >
                <div className="text-center">
                  <p
                    className="font-mono text-[8px] font-bold uppercase tracking-[0.16em]"
                    style={{ color: theme.accent }}
                  >
                    Project Group Members
                  </p>
                  {supervisorLine.trim() && (
                    <p className="mt-0.5 text-[8.5px] font-semibold text-[#57534E]">
                      {supervisorLine}
                    </p>
                  )}
                </div>

                <div
                  className={`mt-1.5 grid gap-1.5 ${
                    activeMembers.length <= 1 ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  {(activeMembers.length > 0
                    ? activeMembers
                    : [{ id: 'empty', name: 'Add member names on left', rollNo: 'BS IT' }]
                  ).map((member, idx) => (
                    <div
                      key={member.id}
                      className="border bg-white px-2 py-1"
                      style={{
                        borderColor: theme.border,
                        borderLeftWidth: '3px',
                        borderLeftColor: idx % 2 === 0 ? theme.headerBg : theme.accent,
                      }}
                    >
                      <div className="flex items-baseline justify-between gap-1.5">
                        <span className="truncate font-serif text-[10px] font-bold text-[#1C1917]">
                          {member.name || `Member ${idx + 1}`}
                        </span>
                        <span
                          className="shrink-0 font-mono text-[8px] font-bold"
                          style={{ color: theme.accent }}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                      {member.rollNo.trim() && (
                        <p className="truncate text-[8px] font-medium text-[#57534E]">
                          {member.rollNo}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <p
                  className="mt-1.5 text-center text-[8.5px] font-bold"
                  style={{ color: theme.headerBg }}
                >
                  {departmentLine}
                </p>
              </div>
            </div>

            <div
              className="h-2 border-t-2"
              style={{ backgroundColor: theme.headerBg, borderTopColor: theme.gold }}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
