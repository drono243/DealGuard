import React, { useState } from 'react';
import {
  Sparkles,
  Search,
  Layers,
  Lightbulb,
  FileCode,
  Compass,
  ArrowRight,
  Copy,
  Check,
  RotateCcw,
  AlertCircle,
  HelpCircle,
  Eye,
  CheckCircle2,
  Bookmark,
  ChevronRight,
  Sliders,
  Send,
  Plus,
  Trash2,
  Share2,
  Clock,
  Film
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type {
  CompetitorAnalysisResult,
  ContentGapResult,
  ContentIdeaItem,
  ScriptBuilderResult,
  ContentStrategyResult,
} from '../../server/contentAnalyzer';

type TabKey = 'analyze' | 'gaps' | 'ideas' | 'script' | 'strategy';

async function readApiResponse(res: Response): Promise<any> {
  const responseText = await res.text();
  let data: any;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    if (!res.ok) {
      throw new Error(
        `Content Analyzer API returned HTTP ${res.status}. The API route may not be deployed on Vercel yet.`
      );
    }

    throw new Error('Content Analyzer received an unexpected non-JSON response. Please check the Vercel deployment.');
  }

  if (!res.ok) {
    throw new Error(data?.error || `Content Analyzer request failed (HTTP ${res.status}).`);
  }

  return data;
}

const SAMPLE_COMPETITOR_TRANSCRIPT = `Stop making this massive mistake if you want to grow on Instagram in 2026.
Most creators post 3 times a day hoping the algorithm picks them up. But here's the reality: volume without a retention hook is just shouting into an empty room.
I analyzed 50 reels that generated over 100k views each last month. None of them had fancy 3D animations. What they all had was an immediate problem in the first 2 seconds that made the viewer feel understood.
Here are the 3 rules:
Rule 1: Hook the problem, not your solution.
Rule 2: Change visual framing every 4 seconds so the brain doesn't habituate.
Rule 3: End with a question that forces comments instead of just saying 'follow me'.
Comment 'HOOK' below and I'll DM you my exact 5-point retention checklist.`;

export const ContentAnalyzerView: React.FC = () => {
  const { session } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('analyze');

  // Shared creator context
  const [niche, setNiche] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [platform, setPlatform] = useState('Instagram Reels');

  // Tab 1: Analyze state
  const [competitorName, setCompetitorName] = useState('');
  const [singleContent, setSingleContent] = useState('');
  const [analyzeLoading, setAnalyzeLoading] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<CompetitorAnalysisResult | null>(null);

  // Tab 2: Content Gaps state
  const [gapInputs, setGapInputs] = useState<string[]>([
    'Competitor A reel: Focuses on quick productivity hacks using Notion templates. Promises 10x output in 15 minutes a day.',
    'Competitor B short: Tells viewers to stop waking up at 5am. Argues sleep optimization matters more than early hours.',
  ]);
  const [gapLoading, setGapLoading] = useState(false);
  const [gapError, setGapError] = useState<string | null>(null);
  const [gapResult, setGapResult] = useState<ContentGapResult | null>(null);

  // Tab 3: Ideas state
  const [contentGoal, setContentGoal] = useState('Build authority & trust');
  const [useCompetitorDataForIdeas, setUseCompetitorDataForIdeas] = useState(true);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState<string | null>(null);
  const [generatedIdeas, setGeneratedIdeas] = useState<ContentIdeaItem[]>([]);
  const [savedIdeaIds, setSavedIdeaIds] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem('dealguard_saved_content_ideas');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Tab 4: Script Builder state
  const [selectedIdeaForScript, setSelectedIdeaForScript] = useState<ContentIdeaItem | null>(null);
  const [scriptTitle, setScriptTitle] = useState('');
  const [scriptAngle, setScriptAngle] = useState('');
  const [scriptHook, setScriptHook] = useState('');
  const [scriptDuration, setScriptDuration] = useState('30 sec');
  const [scriptTone, setScriptTone] = useState('Direct & Educational');
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [scriptResult, setScriptResult] = useState<ScriptBuilderResult | null>(null);

  // Tab 5: Content Strategy state
  const [strategyGoals, setStrategyGoals] = useState('Position as the go-to expert and generate qualified inbound brand sponsorships');
  const [strategyLoading, setStrategyLoading] = useState(false);
  const [strategyError, setStrategyError] = useState<string | null>(null);
  const [strategyResult, setStrategyResult] = useState<ContentStrategyResult | null>(null);

  // Helper copy states
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getAuthHeaders = (): Record<string, string> => {
    const token = session?.access_token;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  // --- ACTIONS ---

  // 1. Analyze single content
  const handleAnalyzeContent = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!singleContent.trim()) {
      setAnalyzeError('Paste the competitor transcript or caption to analyze.');
      return;
    }

    setAnalyzeLoading(true);
    setAnalyzeError(null);

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          mode: 'analyze',
          content: singleContent,
          niche: niche || undefined,
          audience: targetAudience || undefined,
          platform: platform || undefined,
          competitorName: competitorName || undefined,
        }),
      });

      const data = await readApiResponse(res);

      setAnalysisResult(data);
    } catch (err: any) {
      setAnalyzeError(err.message || 'An error occurred during analysis.');
    } finally {
      setAnalyzeLoading(false);
    }
  };

  // 2. Find content gaps
  const handleFindGaps = async () => {
    const validInputs = gapInputs.filter((item) => item.trim().length > 15);
    if (validInputs.length < 2) {
      setGapError('Please enter at least 2 distinct competitor posts or transcripts (each at least a few sentences).');
      return;
    }

    setGapLoading(true);
    setGapError(null);

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          mode: 'gaps',
          contents: validInputs,
          niche: niche || undefined,
          audience: targetAudience || undefined,
          platform: platform || undefined,
        }),
      });

      const data = await readApiResponse(res);

      setGapResult(data);
    } catch (err: any) {
      setGapError(err.message || 'An error occurred while finding gaps.');
    } finally {
      setGapLoading(false);
    }
  };

  // 3. Generate ideas
  const handleGenerateIdeas = async () => {
    setIdeasLoading(true);
    setIdeasError(null);

    let competitorContext = '';
    if (useCompetitorDataForIdeas) {
      if (analysisResult) {
        competitorContext += `Competitor Angle Analyzed: ${analysisResult.coreAngle.actualAngle}. Summary: ${analysisResult.contentSummary}. Weaknesses observed: ${analysisResult.opportunities.map((o) => o.observation).join('; ')}. `;
      }
      if (gapResult) {
        competitorContext += `Overused topics detected: ${gapResult.overusedTopics.map((t) => t.topic).join(', ')}. Underrepresented missing angles: ${gapResult.missingAngles.map((m) => m.angle).join(', ')}. `;
      }
    }

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          mode: 'ideas',
          niche: niche || 'Content Creator',
          audience: targetAudience || 'Target Audience',
          platform: platform || 'Instagram Reels',
          goal: contentGoal,
          competitorContext: competitorContext || undefined,
        }),
      });

      const data = await readApiResponse(res);

      setGeneratedIdeas(data.ideas || []);
    } catch (err: any) {
      setIdeasError(err.message || 'An error occurred while generating ideas.');
    } finally {
      setIdeasLoading(false);
    }
  };

  const toggleSaveIdea = (ideaId: string) => {
    const updated = { ...savedIdeaIds, [ideaId]: !savedIdeaIds[ideaId] };
    setSavedIdeaIds(updated);
    try {
      localStorage.setItem('dealguard_saved_content_ideas', JSON.stringify(updated));
    } catch {}
  };

  // Transition idea to Script Builder tab
  const handleSelectIdeaForScript = (idea: ContentIdeaItem) => {
    setSelectedIdeaForScript(idea);
    setScriptTitle(idea.title);
    setScriptAngle(idea.coreAngle);
    setScriptHook(idea.hook);
    setActiveTab('script');
    setScriptResult(null);
  };

  // 4. Build Script
  const handleBuildScript = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!scriptTitle.trim() || !scriptAngle.trim()) {
      setScriptError('Idea title and core angle are required to build a script.');
      return;
    }

    setScriptLoading(true);
    setScriptError(null);

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          mode: 'script',
          ideaTitle: scriptTitle,
          coreAngle: scriptAngle,
          hook: scriptHook || undefined,
          platform: platform,
          duration: scriptDuration,
          tone: scriptTone,
          niche: niche || undefined,
          audience: targetAudience || undefined,
        }),
      });

      const data = await readApiResponse(res);

      setScriptResult(data);
    } catch (err: any) {
      setScriptError(err.message || 'An error occurred while building the script.');
    } finally {
      setScriptLoading(false);
    }
  };

  // 5. Generate Strategy
  const handleGenerateStrategy = async () => {
    setStrategyLoading(true);
    setStrategyError(null);

    let competitorInsights = '';
    if (analysisResult) {
      competitorInsights += `Observed Competitor Structure: ${analysisResult.coreAngle.actualAngle}. Intent: ${analysisResult.audienceIntent.primaryIntent}. `;
    }
    if (gapResult) {
      competitorInsights += `Missing angles in competitor sample: ${gapResult.missingAngles.map((m) => m.angle).join(', ')}. `;
    }

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          mode: 'strategy',
          niche: niche || 'Digital Creator',
          audience: targetAudience || 'Active social audience',
          goals: strategyGoals,
          platform: platform,
          competitorInsights: competitorInsights || undefined,
        }),
      });

      const data = await readApiResponse(res);

      setStrategyResult(data);
    } catch (err: any) {
      setStrategyError(err.message || 'An error occurred while generating strategy.');
    } finally {
      setStrategyLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-200 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
              <span>AI Content Analyzer</span>
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono tracking-wide bg-zinc-800 text-zinc-300 border border-white/[0.08]">
              Creator Intelligence
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Study what works, find content gaps, and create better content without copying competitors.
          </p>
        </div>

        {/* Global Creator Context Bar */}
        <div className="flex items-center gap-2 text-xs">
          <div className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] flex items-center gap-2 text-zinc-300">
            <Sliders className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              placeholder="Niche (e.g. Finance, Tech)"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              className="bg-transparent border-none focus:outline-hidden text-xs text-white placeholder-zinc-500 w-28 sm:w-36"
            />
          </div>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] text-xs text-zinc-300 focus:outline-hidden focus:border-zinc-500"
          >
            <option value="Instagram Reels">Instagram Reels</option>
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="LinkedIn Video">LinkedIn Video</option>
          </select>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/70 border border-white/[0.06] overflow-x-auto">
        <button
          onClick={() => setActiveTab('analyze')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 ${
            activeTab === 'analyze'
              ? 'bg-zinc-800 text-white shadow-xs'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Analyze</span>
        </button>

        <button
          onClick={() => setActiveTab('gaps')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 ${
            activeTab === 'gaps'
              ? 'bg-zinc-800 text-white shadow-xs'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Content Gaps</span>
        </button>

        <button
          onClick={() => setActiveTab('ideas')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 ${
            activeTab === 'ideas'
              ? 'bg-zinc-800 text-white shadow-xs'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>Ideas</span>
        </button>

        <button
          onClick={() => setActiveTab('script')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 ${
            activeTab === 'script'
              ? 'bg-zinc-800 text-white shadow-xs'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
          }`}
        >
          <FileCode className="w-3.5 h-3.5" />
          <span>Script</span>
          {selectedIdeaForScript && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('strategy')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 ${
            activeTab === 'strategy'
              ? 'bg-zinc-800 text-white shadow-xs'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Strategy</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: ANALYZE */}
      {/* ============================================================== */}
      {activeTab === 'analyze' && (
        <div className="space-y-6">
          {/* Input Panel */}
          <div className="p-5 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Competitor Content Input</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Paste the spoken transcript or caption. To maintain factual precision, we analyze the actual words rather than estimating video frames.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSingleContent(SAMPLE_COMPETITOR_TRANSCRIPT)}
                className="text-xs font-mono text-zinc-400 hover:text-zinc-200 underline decoration-zinc-600 underline-offset-4 self-start sm:self-auto"
              >
                Load sample transcript
              </button>
            </div>

            <form onSubmit={handleAnalyzeContent} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Competitor Name or Channel (Optional)"
                  value={competitorName}
                  onChange={(e) => setCompetitorName(e.target.value)}
                  className="px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                />
                <input
                  type="text"
                  placeholder="Target Audience (e.g. Indian college students, junior devs)"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                />
              </div>

              <div>
                <textarea
                  rows={6}
                  placeholder="Paste competitor transcript, caption, or script here..."
                  value={singleContent}
                  onChange={(e) => setSingleContent(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] text-xs text-zinc-200 placeholder-zinc-600 font-mono leading-relaxed focus:outline-hidden focus:border-zinc-500 transition-colors"
                />
                <div className="flex justify-between items-center mt-1 text-[11px] text-zinc-500 font-mono">
                  <span>{singleContent.length} characters</span>
                  <span>Tip: paste 30-90 sec spoken transcript for best results</span>
                </div>
              </div>

              {analyzeError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{analyzeError}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSingleContent('');
                    setAnalysisResult(null);
                    setAnalyzeError(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Clear
                </button>

                <button
                  type="submit"
                  disabled={analyzeLoading || !singleContent.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm disabled:opacity-50 active:scale-[0.99]"
                >
                  {analyzeLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                      <span>Analyzing Transcript...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Analyze Content</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Analysis Output */}
          {analysisResult && (
            <div className="space-y-4">
              {/* Fact vs AI Assumption Distinction Banner */}
              <div className="p-3 rounded-xl bg-zinc-900/60 border border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-400">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Analysis verified: Observations strictly grounded in transcript text; creative opportunities separated as AI suggestions.
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(JSON.stringify(analysisResult, null, 2), 'analysis-json')}
                  className="text-zinc-400 hover:text-white flex items-center gap-1 font-mono text-[10px]"
                >
                  {copiedKey === 'analysis-json' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>JSON</span>
                </button>
              </div>

              {/* 1. Summary & Core Angle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">1. Content Summary</div>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {analysisResult.contentSummary}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">4. Core Angle & Framing</div>
                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="text-zinc-500">Generic Topic: </span>
                      <span className="text-zinc-300 font-mono">{analysisResult.coreAngle.genericTopic}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500">Actual Angle: </span>
                      <span className="text-white font-medium">{analysisResult.coreAngle.actualAngle}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 italic leading-relaxed">
                      {analysisResult.coreAngle.explanation}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Hook Analysis */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">2. Hook Analysis</div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20">
                    {analysisResult.hookAnalysis.hookType}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-zinc-950/70 border border-white/[0.06] text-xs font-mono text-zinc-100">
                  "{analysisResult.hookAnalysis.hookText}"
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-zinc-500 text-[11px] block">Curiosity / Desire Triggered:</span>
                    <span className="text-zinc-300 mt-0.5 block">{analysisResult.hookAnalysis.curiosityProblemDesire}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 text-[11px] block">Psychological Mechanism:</span>
                    <span className="text-zinc-300 mt-0.5 block">{analysisResult.hookAnalysis.explanation}</span>
                  </div>
                </div>
              </div>

              {/* 3. Content Structure */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">3. Content Structure</div>
                <div className="space-y-2 text-xs">
                  <div className="flex gap-2 items-start">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">Hook</span>
                    <span className="text-zinc-300 font-mono text-[11px]">{analysisResult.contentStructure.hook}</span>
                  </div>
                  <div className="flex gap-2 items-start">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">Setup</span>
                    <span className="text-zinc-300">{analysisResult.contentStructure.setup}</span>
                  </div>
                  <div className="flex gap-2 items-start">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">Main Points</span>
                    <div className="space-y-1">
                      {analysisResult.contentStructure.mainPoints.map((pt, idx) => (
                        <div key={idx} className="text-zinc-300">• {pt}</div>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2 items-start">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">Pattern Interrupts</span>
                    <span className="text-zinc-400">{analysisResult.contentStructure.patternInterrupts}</span>
                  </div>
                  <div className="flex gap-2 items-start">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">Payoff</span>
                    <span className="text-zinc-300">{analysisResult.contentStructure.payoff}</span>
                  </div>
                  <div className="flex gap-2 items-start">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">CTA</span>
                    <span className="text-zinc-300">{analysisResult.contentStructure.cta}</span>
                  </div>
                </div>
              </div>

              {/* 5, 6, 7. Audience Intent, Retention Techniques, CTA */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 5. Audience Intent */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">5. Audience Intent</div>
                  <div className="inline-flex px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                    {analysisResult.audienceIntent.primaryIntent}
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed mt-1">
                    {analysisResult.audienceIntent.evidence}
                  </p>
                </div>

                {/* 6. Retention Techniques */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">6. Retention Techniques</div>
                  {analysisResult.retentionTechniques.length === 0 ? (
                    <div className="text-xs text-zinc-500 italic">None verified in transcript.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {analysisResult.retentionTechniques.map((tech, idx) => (
                        <div key={idx} className="text-xs">
                          <span className="text-zinc-200 font-medium font-mono text-[11px]">[{tech.technique}]</span>
                          <span className="text-zinc-400 ml-1.5">{tech.howUsed}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7. CTA Analysis */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">7. CTA Analysis</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-zinc-400">Type:</span>
                    <span className="text-xs font-medium text-white uppercase">{analysisResult.ctaAnalysis.type}</span>
                  </div>
                  <p className="text-xs text-zinc-300 font-mono">
                    "{analysisResult.ctaAnalysis.ctaText}"
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Action: {analysisResult.ctaAnalysis.actionRequested} ({analysisResult.ctaAnalysis.placement})
                  </p>
                </div>
              </div>

              {/* 8. Weaknesses & Creative Opportunities */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    8. Weaknesses & Creative Opportunities (AI Analysis)
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono">AI interpretation</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {analysisResult.opportunities.map((opp, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5">
                      <div className="text-xs font-medium text-amber-300">{opp.type}</div>
                      <div className="text-xs text-zinc-400">
                        <span className="text-zinc-500">Observation: </span>
                        {opp.observation}
                      </div>
                      <div className="text-xs text-emerald-300/90 pt-1 border-t border-white/[0.04]">
                        <span className="text-zinc-400 font-medium">Your Opportunity: </span>
                        {opp.creativeOpportunity}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 9. Copyable vs NOT Copyable */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/20 space-y-2">
                  <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>What to learn from it (Inspiration)</span>
                  </div>
                  <ul className="space-y-1 text-xs text-zinc-300 pl-4 list-disc marker:text-emerald-400">
                    {analysisResult.copyableVsNot.whatToLearn.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/20 space-y-2">
                  <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                    <span>What NOT to copy (Anti-Cloning Rules)</span>
                  </div>
                  <ul className="space-y-1 text-xs text-zinc-300 pl-4 list-disc marker:text-rose-400">
                    {analysisResult.copyableVsNot.whatNotToCopy.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Quick Action: Take to Ideas */}
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.06] flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">Turn this research into original ideas</div>
                  <div className="text-[11px] text-zinc-400">Generate non-plagiarized angles based on this competitor analysis.</div>
                </div>
                <button
                  onClick={() => {
                    setUseCompetitorDataForIdeas(true);
                    setActiveTab('ideas');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs flex items-center gap-1.5 transition-colors"
                >
                  <span>Generate Ideas</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: CONTENT GAPS */}
      {/* ============================================================== */}
      {activeTab === 'gaps' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Compare Multiple Competitors for Content Gaps</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Input 2 to 10 competitor transcripts or post summaries. The AI will isolate overused angles and reveal opportunities underrepresented in your provided sample.
              </p>
            </div>

            <div className="space-y-3">
              {gapInputs.map((val, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <span className="w-6 py-2 text-center text-xs font-mono text-zinc-500 shrink-0">#{idx + 1}</span>
                  <textarea
                    rows={2}
                    value={val}
                    onChange={(e) => {
                      const updated = [...gapInputs];
                      updated[idx] = e.target.value;
                      setGapInputs(updated);
                    }}
                    placeholder={`Competitor post or transcript #${idx + 1}...`}
                    className="flex-1 p-2.5 rounded-lg bg-zinc-950/70 border border-white/[0.08] text-xs text-zinc-200 placeholder-zinc-600 font-mono focus:outline-hidden focus:border-zinc-500"
                  />
                  {gapInputs.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setGapInputs(gapInputs.filter((_, i) => i !== idx))}
                      className="p-2 text-zinc-500 hover:text-rose-400 transition-colors"
                      title="Remove piece"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setGapInputs([...gapInputs, ''])}
                  disabled={gapInputs.length >= 10}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800/60 hover:bg-zinc-800 border border-white/[0.06] transition-colors disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another Competitor Post</span>
                </button>

                <span className="text-[11px] text-zinc-500 font-mono">
                  {gapInputs.length}/10 pieces added
                </span>
              </div>
            </div>

            {gapError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{gapError}</span>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleFindGaps}
                disabled={gapLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm disabled:opacity-50"
              >
                {gapLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                    <span>Detecting Gaps...</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-3.5 h-3.5" />
                    <span>Analyze Content Gaps</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Gap Output */}
          {gapResult && (
            <div className="space-y-4">
              {/* Context Note */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {gapResult.datasetContextNote || `Based strictly on the ${gapResult.analyzedPiecesCount} pieces analyzed in this sample.`}
                </span>
              </div>

              {/* Overused Topics vs Missing Angles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                  <div className="text-xs font-semibold text-rose-400 font-mono uppercase tracking-wider">
                    Overused Topics in Sample
                  </div>
                  <div className="space-y-2">
                    {gapResult.overusedTopics.map((item, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.04]">
                        <div className="text-xs font-medium text-white">{item.topic}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{item.frequencyNote}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                  <div className="text-xs font-semibold text-emerald-400 font-mono uppercase tracking-wider">
                    Missing Angles (Not Represented in Provided Content)
                  </div>
                  <div className="space-y-2">
                    {gapResult.missingAngles.map((item, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.04]">
                        <div className="text-xs font-medium text-emerald-300">{item.angle}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{item.creativePotential}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Unanswered Audience Questions */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-zinc-300 font-mono uppercase tracking-wider">
                  Audience Questions Left Unanswered
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {gapResult.unaddressedAudienceQuestions.map((q, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-zinc-900/40 border border-white/[0.04] space-y-1">
                      <div className="text-xs font-medium text-zinc-200">"{q.impliedQuestion}"</div>
                      <div className="text-[11px] text-zinc-400">{q.whyUnanswered}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Opportunity Clusters */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-zinc-300 font-mono uppercase tracking-wider">
                  Opportunity Clusters
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {gapResult.opportunityClusters.map((cluster, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] space-y-2">
                      <div className="text-xs font-semibold text-white">{cluster.clusterName}</div>
                      <div className="text-[11px] text-zinc-400 leading-relaxed">{cluster.description}</div>
                      <div className="pt-2 border-t border-white/[0.04] space-y-1">
                        {cluster.sampleAngles.map((ang, i) => (
                          <div key={i} className="text-[11px] text-zinc-300 flex items-start gap-1.5">
                            <span className="text-zinc-500">•</span>
                            <span>{ang}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: IDEAS */}
      {/* ============================================================== */}
      {activeTab === 'ideas' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Trend-Aware Original Idea Generator</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Generates 8-10 specific, differentiated ideas. Actively compares against your competitor notes to avoid clone angles.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Niche</label>
                <input
                  type="text"
                  placeholder="e.g. Creator Economy / Personal Finance"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Target Audience</label>
                <input
                  type="text"
                  placeholder="e.g. Beginners earning first $10k"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Content Goal</label>
                <select
                  value={contentGoal}
                  onChange={(e) => setContentGoal(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white focus:outline-hidden focus:border-zinc-500"
                >
                  <option value="Build authority & trust">Build authority & trust</option>
                  <option value="Grow followers & top-of-funnel reach">Grow followers & top-of-funnel reach</option>
                  <option value="Educate & high-retention tutorial">Educate & high-retention tutorial</option>
                  <option value="Generate leads & brand inquiries">Generate leads & brand inquiries</option>
                  <option value="Contrarian perspective & discussion">Contrarian perspective & discussion</option>
                </select>
              </div>
            </div>

            {(analysisResult || gapResult) && (
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={useCompetitorDataForIdeas}
                  onChange={(e) => setUseCompetitorDataForIdeas(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-900 text-white focus:ring-0"
                />
                <span>Include my analyzed competitor content & gaps to enforce anti-cloning filters</span>
              </label>
            )}

            {ideasError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{ideasError}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleGenerateIdeas}
                disabled={ideasLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm disabled:opacity-50"
              >
                {ideasLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                    <span>Synthesizing Ideas...</span>
                  </>
                ) : (
                  <>
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Generate Ideas</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Ideas Results */}
          {generatedIdeas.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>{generatedIdeas.length} original ideas generated</span>
                <span className="font-mono text-[11px] text-zinc-500">Filtered for original angles</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {generatedIdeas.map((idea, idx) => {
                  const isSaved = Boolean(savedIdeaIds[idea.id || `idea-${idx}`]);
                  return (
                    <div
                      key={idea.id || idx}
                      className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] hover:border-white/[0.15] transition-all flex flex-col justify-between space-y-3.5 shadow-sm"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white leading-snug">{idea.title}</h3>
                          <button
                            onClick={() => toggleSaveIdea(idea.id || `idea-${idx}`)}
                            className={`p-1 rounded transition-colors ${
                              isSaved ? 'text-amber-400 bg-amber-500/10' : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                            title={isSaved ? 'Saved' : 'Save Idea'}
                          >
                            <Bookmark className="w-4 h-4 fill-current" />
                          </button>
                        </div>

                        {/* Hook */}
                        <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-white/[0.05] text-xs font-mono text-zinc-200">
                          <span className="text-zinc-500 text-[10px] block mb-0.5">OPENING HOOK:</span>
                          "{idea.hook}"
                        </div>

                        {/* Angle & Why */}
                        <div className="space-y-1.5 text-xs">
                          <div>
                            <span className="text-zinc-500">Angle: </span>
                            <span className="text-zinc-300">{idea.coreAngle}</span>
                          </div>
                          <div>
                            <span className="text-zinc-500">Why It Works: </span>
                            <span className="text-zinc-400">{idea.whyThisAngleIsInteresting}</span>
                          </div>
                          {idea.trendConnection && (
                            <div className="text-[11px] text-zinc-500">
                              <span>Pattern: </span>
                              <span className="text-zinc-400 font-mono">{idea.trendConnection}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                        <span className="text-[10px] font-mono text-zinc-500 truncate max-w-[150px]">
                          {idea.suggestedFormat}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopy(`${idea.title}\n\nHook: ${idea.hook}\nAngle: ${idea.coreAngle}`, `copy-idea-${idx}`)}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors text-xs"
                            title="Copy idea details"
                          >
                            {copiedKey === `copy-idea-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>

                          <button
                            onClick={() => handleSelectIdeaForScript(idea)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-xs transition-colors"
                          >
                            <FileCode className="w-3 h-3 text-zinc-400" />
                            <span>Build Script</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: SCRIPT BUILDER */}
      {/* ============================================================== */}
      {activeTab === 'script' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Short-Form Script Builder</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Generate production-ready video scripts calibrated for authentic spoken cadence and retention pattern interrupts.
              </p>
            </div>

            <form onSubmit={handleBuildScript} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-mono text-zinc-400 block mb-1">Idea Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Why you should stop charging by the hour"
                    value={scriptTitle}
                    onChange={(e) => setScriptTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono text-zinc-400 block mb-1">Core Angle / Thesis</label>
                  <input
                    type="text"
                    placeholder="e.g. Hourly billing incentivizes slow work instead of value"
                    value={scriptAngle}
                    onChange={(e) => setScriptAngle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Opening Hook (Optional)</label>
                <input
                  type="text"
                  placeholder="Leave blank to generate an optimized hook, or specify your own"
                  value={scriptHook}
                  onChange={(e) => setScriptHook(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-mono text-zinc-400 block mb-1">Target Duration</label>
                  <select
                    value={scriptDuration}
                    onChange={(e) => setScriptDuration(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white focus:outline-hidden focus:border-zinc-500"
                  >
                    <option value="15 sec">15 seconds (~40 words)</option>
                    <option value="30 sec">30 seconds (~75 words)</option>
                    <option value="45 sec">45 seconds (~110 words)</option>
                    <option value="60 sec">60 seconds (~150 words)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-mono text-zinc-400 block mb-1">Tone</label>
                  <select
                    value={scriptTone}
                    onChange={(e) => setScriptTone(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white focus:outline-hidden focus:border-zinc-500"
                  >
                    <option value="Direct & Educational">Direct & Educational</option>
                    <option value="Contrarian & Sharp">Contrarian & Sharp</option>
                    <option value="Casual & Authentic">Casual & Authentic</option>
                    <option value="Storytelling & Breakdown">Storytelling & Breakdown</option>
                    <option value="Authority & Expert">Authority & Expert</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-mono text-zinc-400 block mb-1">Platform</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white focus:outline-hidden focus:border-zinc-500"
                  >
                    <option value="Instagram Reels">Instagram Reels</option>
                    <option value="YouTube Shorts">YouTube Shorts</option>
                    <option value="TikTok">TikTok</option>
                  </select>
                </div>
              </div>

              {scriptError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{scriptError}</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={scriptLoading || !scriptTitle.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm disabled:opacity-50"
                >
                  {scriptLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                      <span>Writing Script...</span>
                    </>
                  ) : (
                    <>
                      <FileCode className="w-3.5 h-3.5" />
                      <span>Build Script</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Script Output */}
          {scriptResult && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">{scriptResult.title}</div>
                  <div className="text-xs font-mono text-zinc-400 mt-0.5">
                    {scriptResult.platform} • {scriptResult.targetDuration} • ~{scriptResult.estimatedWordCount} words
                  </div>
                </div>

                <button
                  onClick={() => {
                    const fullText = `[HOOK (${scriptResult.hook.timing})]\n${scriptResult.hook.scriptText}\nText on screen: ${scriptResult.hook.screenText}\n\n[SETUP (${scriptResult.setup.timing})]\n${scriptResult.setup.scriptText}\n\n[BODY]\n${scriptResult.mainContent.map((b) => `${b.scriptText}`).join('\n\n')}\n\n[PAYOFF (${scriptResult.payoff.timing})]\n${scriptResult.payoff.scriptText}\n\n[CTA (${scriptResult.cta.timing})]\n${scriptResult.cta.scriptText}`;
                    handleCopy(fullText, 'script-full');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
                >
                  {copiedKey === 'script-full' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Full Script</span>
                </button>
              </div>

              {/* Script Timeline Breakdown */}
              <div className="space-y-3">
                {/* Hook */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-amber-500/20 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-amber-300">
                    <span>1. HOOK ({scriptResult.hook.timing})</span>
                    <span className="text-[10px] text-zinc-500">First 1-3 seconds</span>
                  </div>
                  <div className="text-sm text-white font-mono leading-relaxed bg-zinc-950/60 p-3 rounded-lg border border-white/[0.04]">
                    "{scriptResult.hook.scriptText}"
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 text-zinc-400">
                    <div>
                      <span className="text-zinc-500 font-mono text-[11px]">Screen Text: </span>
                      <span className="text-zinc-300">{scriptResult.hook.screenText}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 font-mono text-[11px]">Visual: </span>
                      <span className="text-zinc-300">{scriptResult.hook.visualNote}</span>
                    </div>
                  </div>
                </div>

                {/* Setup */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-xs font-mono text-zinc-400">2. SETUP ({scriptResult.setup.timing})</div>
                  <div className="text-xs text-zinc-200 leading-relaxed font-mono bg-zinc-950/40 p-3 rounded-lg border border-white/[0.04]">
                    {scriptResult.setup.scriptText}
                  </div>
                  <div className="text-xs text-zinc-400">
                    <span className="text-zinc-500 font-mono text-[11px]">Visual Note: </span>
                    {scriptResult.setup.visualNote}
                  </div>
                </div>

                {/* Main Content Beats */}
                <div className="space-y-2">
                  <div className="text-xs font-mono text-zinc-400 px-1">3. CORE CONTENT BEATS</div>
                  {scriptResult.mainContent.map((beat, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                        <span>Beat {idx + 1}: {beat.beat}</span>
                        {beat.patternInterrupt && (
                          <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] text-amber-300">
                            Interrupt: {beat.patternInterrupt}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-200 leading-relaxed font-mono bg-zinc-950/40 p-3 rounded-lg border border-white/[0.04]">
                        {beat.scriptText}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-400">
                        <div>
                          <span className="text-zinc-500 font-mono text-[11px]">Screen Text: </span>
                          <span className="text-zinc-300">{beat.screenText}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 font-mono text-[11px]">B-Roll / Action: </span>
                          <span className="text-zinc-300">{beat.visualNote}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Payoff */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-xs font-mono text-emerald-400">4. PAYOFF ({scriptResult.payoff.timing})</div>
                  <div className="text-xs text-zinc-200 leading-relaxed font-mono bg-zinc-950/40 p-3 rounded-lg border border-white/[0.04]">
                    {scriptResult.payoff.scriptText}
                  </div>
                </div>

                {/* CTA */}
                <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                  <div className="text-xs font-mono text-zinc-400">5. CALL TO ACTION ({scriptResult.cta.timing})</div>
                  <div className="text-xs text-zinc-200 leading-relaxed font-mono bg-zinc-950/40 p-3 rounded-lg border border-white/[0.04]">
                    {scriptResult.cta.scriptText}
                  </div>
                  <div className="text-xs text-zinc-400">
                    <span className="text-zinc-500 font-mono text-[11px]">CTA Overlay: </span>
                    {scriptResult.cta.screenText}
                  </div>
                </div>

                {/* Production Notes & B-Roll */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                    <div className="text-xs font-semibold text-zinc-300">B-Roll & Visual Suggestions</div>
                    <ul className="text-xs text-zinc-400 space-y-1 list-disc pl-4">
                      {scriptResult.bRollSuggestions.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                    <div className="text-xs font-semibold text-zinc-300">Editing & Pacing Notes</div>
                    <ul className="text-xs text-zinc-400 space-y-1 list-disc pl-4">
                      {scriptResult.editingNotes.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: STRATEGY */}
      {/* ============================================================== */}
      {activeTab === 'strategy' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Full-Spectrum Content Strategy & Next 10 Posts</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Generates actionable content pillars, a customized mix formula, repeatable series concepts, and your next 10 distinct post blueprints.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Your Growth & Business Goals</label>
                <textarea
                  rows={3}
                  value={strategyGoals}
                  onChange={(e) => setStrategyGoals(e.target.value)}
                  placeholder="e.g. Build authority in B2B SaaS, sign 5 client deals a month, establish brand partnership pipeline..."
                  className="w-full p-3 rounded-lg bg-zinc-900/70 border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-zinc-500"
                />
              </div>

              {strategyError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{strategyError}</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleGenerateStrategy}
                  disabled={strategyLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm disabled:opacity-50"
                >
                  {strategyLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                      <span>Architecting Strategy...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-3.5 h-3.5" />
                      <span>Generate Content Strategy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Strategy Output */}
          {strategyResult && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-2">
                <div className="text-xs font-semibold text-white font-mono uppercase tracking-wider">
                  Strategic Positioning
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {strategyResult.summary}
                </p>
              </div>

              {/* Content Pillars */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-zinc-300 font-mono uppercase tracking-wider">
                  Content Pillars
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {strategyResult.contentPillars.map((pillar, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-zinc-900/50 border border-white/[0.06] space-y-2">
                      <div className="text-xs font-semibold text-white">{pillar.pillar}</div>
                      <div className="text-[11px] text-zinc-400">{pillar.description}</div>
                      <div className="text-[11px] text-emerald-400/90 pt-1 border-t border-white/[0.04]">
                        Target: {pillar.targetOutcome}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Content Mix */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-zinc-300 font-mono uppercase tracking-wider">
                  Recommended Content Mix
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {strategyResult.contentMix.map((mix, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-zinc-900/40 border border-white/[0.04] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-white">{mix.category}</span>
                        <span className="text-xs font-mono font-bold text-amber-300">{mix.percentage}%</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 leading-relaxed">{mix.strategicReason}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Series Opportunities */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-zinc-300 font-mono uppercase tracking-wider">
                  Repeatable Series Formats
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {strategyResult.seriesOpportunities.map((series, idx) => (
                    <div key={idx} className="p-3.5 rounded-lg bg-zinc-900/50 border border-white/[0.06] space-y-1.5">
                      <div className="text-xs font-semibold text-white flex items-center gap-2">
                        <Film className="w-3.5 h-3.5 text-zinc-400" />
                        <span>"{series.seriesTitle}"</span>
                      </div>
                      <div className="text-xs text-zinc-400 font-mono bg-zinc-950/60 p-2 rounded">
                        Pattern: {series.recurringHookPattern}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {series.whyItWorksForAudience}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Next 10 Posts */}
              <div className="p-4 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-zinc-300 font-mono uppercase tracking-wider">
                  Your Next 10 Posts Blueprint
                </div>
                <div className="space-y-2">
                  {strategyResult.next10Posts.map((post) => (
                    <div
                      key={post.postNumber}
                      className="p-3.5 rounded-lg bg-zinc-900/40 hover:bg-zinc-900/80 border border-white/[0.04] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-zinc-500 font-bold">#{post.postNumber}</span>
                          <span className="font-semibold text-white">{post.topic}</span>
                        </div>
                        <div className="text-zinc-400">
                          <span className="text-zinc-500">Angle: </span>
                          <span>{post.angle}</span>
                        </div>
                        <div className="text-zinc-300 font-mono text-[11px]">
                          <span className="text-zinc-500">Hook: </span>
                          "{post.hook}"
                        </div>
                      </div>

                      <div className="shrink-0 flex sm:flex-col items-start sm:items-end justify-between gap-1 text-[11px] font-mono text-zinc-400">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">{post.format}</span>
                        <span className="text-zinc-500">{post.goal}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
