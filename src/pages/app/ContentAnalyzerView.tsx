import React, { useState } from 'react';
import {
  Search,
  Layers,
  Lightbulb,
  FileCode,
  Compass,
  ArrowRight,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Bookmark,
  Sliders,
  Plus,
  Trash2,
  Film,
  ChevronDown,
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

  const readApiResponse = async (res: Response) => {
    const responseText = await res.text();
    try {
      return responseText ? JSON.parse(responseText) : {};
    } catch {
      throw new Error(
        res.status === 404
          ? 'The content analysis API route was not found. Please refresh the app and try again.'
          : 'The server returned an invalid response. Please try again shortly.'
      );
    }
  };

  // --- ACTIONS ---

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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze content.');
      }

      setAnalysisResult(data);
    } catch (err: any) {
      setAnalyzeError(err.message || 'An error occurred during analysis.');
    } finally {
      setAnalyzeLoading(false);
    }
  };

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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to find gaps.');
      }

      setGapResult(data);
    } catch (err: any) {
      setGapError(err.message || 'An error occurred while finding gaps.');
    } finally {
      setGapLoading(false);
    }
  };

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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate ideas.');
      }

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

  const handleSelectIdeaForScript = (idea: ContentIdeaItem) => {
    setSelectedIdeaForScript(idea);
    setScriptTitle(idea.title);
    setScriptAngle(idea.coreAngle);
    setScriptHook(idea.hook);
    setActiveTab('script');
    setScriptResult(null);
  };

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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to build script.');
      }

      setScriptResult(data);
    } catch (err: any) {
      setScriptError(err.message || 'An error occurred while building the script.');
    } finally {
      setScriptLoading(false);
    }
  };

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
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate strategy.');
      }

      setStrategyResult(data);
    } catch (err: any) {
      setStrategyError(err.message || 'An error occurred while generating strategy.');
    } finally {
      setStrategyLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
              AI content analyzer
            </h1>
            <span className="dg-badge dg-badge-neutral">Creator intelligence</span>
          </div>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1">
            Study what works, find content gaps, and create better content without copying competitors.
          </p>
        </div>

        {/* Global Creator Context Bar */}
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Sliders className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Niche (e.g. Finance, Tech)"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              className="dg-input pl-9 w-40 sm:w-48 text-[13px]"
            />
          </div>
          <div className="relative">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="dg-select w-40 text-[13px]"
            >
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="TikTok">TikTok</option>
              <option value="LinkedIn Video">LinkedIn Video</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] overflow-x-auto">
        <button
          onClick={() => setActiveTab('analyze')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
            activeTab === 'analyze'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs border border-[var(--border)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>Analyze</span>
        </button>

        <button
          onClick={() => setActiveTab('gaps')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
            activeTab === 'gaps'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs border border-[var(--border)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Content Gaps</span>
        </button>

        <button
          onClick={() => setActiveTab('ideas')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
            activeTab === 'ideas'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs border border-[var(--border)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Lightbulb className="w-4 h-4" />
          <span>Ideas</span>
        </button>

        <button
          onClick={() => setActiveTab('script')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
            activeTab === 'script'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs border border-[var(--border)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileCode className="w-4 h-4" />
          <span>Script</span>
          {selectedIdeaForScript && (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)]" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('strategy')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
            activeTab === 'strategy'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs border border-[var(--border)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Strategy</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: ANALYZE */}
      {/* ============================================================== */}
      {activeTab === 'analyze' && (
        <div className="space-y-6">
          <div className="dg-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Competitor content input</h2>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Paste the spoken transcript or caption. To maintain factual precision, we analyze the actual words rather than estimating video frames.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSingleContent(SAMPLE_COMPETITOR_TRANSCRIPT)}
                className="text-[13px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] underline underline-offset-4 self-start sm:self-auto cursor-pointer"
              >
                Load sample transcript
              </button>
            </div>

            <form onSubmit={handleAnalyzeContent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Competitor Name or Channel (Optional)"
                  value={competitorName}
                  onChange={(e) => setCompetitorName(e.target.value)}
                  className="dg-input"
                />
                <input
                  type="text"
                  placeholder="Target Audience (e.g. Indian college students, junior devs)"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="dg-input"
                />
              </div>

              <div>
                <textarea
                  rows={6}
                  placeholder="Paste competitor transcript, caption, or script here..."
                  value={singleContent}
                  onChange={(e) => setSingleContent(e.target.value)}
                  className="dg-textarea leading-relaxed"
                />
                <div className="flex justify-between items-center mt-1.5 text-[12px] text-[var(--text-muted)] tabular-nums">
                  <span>{singleContent.length} characters</span>
                  <span>Tip: paste 30–90 sec spoken transcript for best results</span>
                </div>
              </div>

              {analyzeError && (
                <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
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
                  className="dg-btn dg-btn-sm dg-btn-ghost"
                >
                  Clear
                </button>

                <button
                  type="submit"
                  disabled={analyzeLoading || !singleContent.trim()}
                  className="dg-btn dg-btn-primary"
                >
                  {analyzeLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Analyzing Transcript...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span>Analyze Content</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {analysisResult && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] flex items-center justify-between gap-3 text-[13px] text-[var(--text-primary)]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0" />
                  <span>
                    Analysis verified: Observations strictly grounded in transcript text; creative opportunities separated as AI suggestions.
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(JSON.stringify(analysisResult, null, 2), 'analysis-json')}
                  className="dg-btn dg-btn-sm dg-btn-secondary shrink-0"
                >
                  {copiedKey === 'analysis-json' ? <Check className="w-3.5 h-3.5 text-[var(--success-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>JSON</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="dg-card p-5 space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">1. Content summary</div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    {analysisResult.contentSummary}
                  </p>
                </div>

                <div className="dg-card p-5 space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">4. Core angle &amp; framing</div>
                  <div className="space-y-1.5 text-[13px]">
                    <div>
                      <span className="text-[var(--text-muted)]">Generic topic: </span>
                      <span className="text-[var(--text-secondary)] font-medium">{analysisResult.coreAngle.genericTopic}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Actual angle: </span>
                      <span className="text-[var(--text-primary)] font-semibold">{analysisResult.coreAngle.actualAngle}</span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-1 italic leading-relaxed">
                      {analysisResult.coreAngle.explanation}
                    </p>
                  </div>
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">2. Hook analysis</div>
                  <span className="dg-badge dg-badge-warning">
                    {analysisResult.hookAnalysis.hookType}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[14px] font-medium text-[var(--text-primary)]">
                  "{analysisResult.hookAnalysis.hookText}"
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <span className="text-[var(--text-muted)] text-[12px] block">Curiosity / desire triggered</span>
                    <span className="text-[var(--text-secondary)] mt-0.5 block">{analysisResult.hookAnalysis.curiosityProblemDesire}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] text-[12px] block">Psychological mechanism</span>
                    <span className="text-[var(--text-secondary)] mt-0.5 block">{analysisResult.hookAnalysis.explanation}</span>
                  </div>
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">3. Content structure</div>
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex gap-2.5 items-start">
                    <span className="dg-badge dg-badge-neutral shrink-0">Hook</span>
                    <span className="text-[var(--text-primary)]">{analysisResult.contentStructure.hook}</span>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <span className="dg-badge dg-badge-neutral shrink-0">Setup</span>
                    <span className="text-[var(--text-secondary)]">{analysisResult.contentStructure.setup}</span>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <span className="dg-badge dg-badge-neutral shrink-0">Main points</span>
                    <div className="space-y-1">
                      {analysisResult.contentStructure.mainPoints.map((pt, idx) => (
                        <div key={idx} className="text-[var(--text-secondary)]">· {pt}</div>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <span className="dg-badge dg-badge-neutral shrink-0">Pattern interrupts</span>
                    <span className="text-[var(--text-secondary)]">{analysisResult.contentStructure.patternInterrupts}</span>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <span className="dg-badge dg-badge-neutral shrink-0">Payoff</span>
                    <span className="text-[var(--text-secondary)]">{analysisResult.contentStructure.payoff}</span>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <span className="dg-badge dg-badge-neutral shrink-0">CTA</span>
                    <span className="text-[var(--text-secondary)]">{analysisResult.contentStructure.cta}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="dg-card p-5 space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">5. Audience intent</div>
                  <span className="dg-badge dg-badge-success">
                    {analysisResult.audienceIntent.primaryIntent}
                  </span>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mt-1">
                    {analysisResult.audienceIntent.evidence}
                  </p>
                </div>

                <div className="dg-card p-5 space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">6. Retention techniques</div>
                  {analysisResult.retentionTechniques.length === 0 ? (
                    <div className="text-[13px] text-[var(--text-muted)] italic">None verified in transcript.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {analysisResult.retentionTechniques.map((tech, idx) => (
                        <div key={idx} className="text-[13px]">
                          <span className="text-[var(--text-primary)] font-semibold">{tech.technique}:</span>
                          <span className="text-[var(--text-secondary)] ml-1.5">{tech.howUsed}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="dg-card p-5 space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">7. CTA analysis</div>
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="text-[var(--text-muted)]">Type:</span>
                    <span className="dg-badge dg-badge-neutral capitalize">{analysisResult.ctaAnalysis.type}</span>
                  </div>
                  <p className="text-[13px] text-[var(--text-primary)] font-medium">
                    "{analysisResult.ctaAnalysis.ctaText}"
                  </p>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Action: {analysisResult.ctaAnalysis.actionRequested} ({analysisResult.ctaAnalysis.placement})
                  </p>
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    8. Weaknesses &amp; creative opportunities
                  </div>
                  <span className="dg-badge dg-badge-neutral">AI interpretation</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {analysisResult.opportunities.map((opp, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1.5">
                      <div className="text-[13px] font-semibold text-[var(--warning-text)]">{opp.type}</div>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        <span className="text-[var(--text-muted)]">Observation: </span>
                        {opp.observation}
                      </div>
                      <div className="text-[13px] text-[var(--success-text)] pt-1.5 border-t border-[var(--border)]">
                        <span className="text-[var(--text-secondary)] font-medium">Your opportunity: </span>
                        {opp.creativeOpportunity}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl bg-[var(--success-bg)]/50 border border-[var(--success-border)] space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--success-text)] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>What to learn from it (inspiration)</span>
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)] pl-4 list-disc">
                    {analysisResult.copyableVsNot.whatToLearn.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 rounded-xl bg-[var(--danger-bg)]/50 border border-[var(--danger-border)] space-y-2">
                  <div className="text-[14px] font-semibold text-[var(--danger-text)] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    <span>What NOT to copy (anti-cloning rules)</span>
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)] pl-4 list-disc">
                    {analysisResult.copyableVsNot.whatNotToCopy.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="dg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[15px] font-semibold text-[var(--text-primary)]">Turn this research into original ideas</div>
                  <div className="text-[13px] text-[var(--text-secondary)]">Generate non-plagiarized angles based on this competitor analysis.</div>
                </div>
                <button
                  onClick={() => {
                    setUseCompetitorDataForIdeas(true);
                    setActiveTab('ideas');
                  }}
                  className="dg-btn dg-btn-primary shrink-0 self-start sm:self-auto"
                >
                  <span>Generate Ideas</span>
                  <ArrowRight className="w-4 h-4" />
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
          <div className="dg-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Compare multiple competitors for content gaps</h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                Input 2 to 10 competitor transcripts or post summaries. The AI will isolate overused angles and reveal opportunities underrepresented in your provided sample.
              </p>
            </div>

            <div className="space-y-3">
              {gapInputs.map((val, idx) => (
                <div key={idx} className="flex gap-2.5 items-start">
                  <span className="w-7 py-2.5 text-center text-[12px] font-semibold text-[var(--text-muted)] tabular-nums shrink-0">#{idx + 1}</span>
                  <textarea
                    rows={2}
                    value={val}
                    onChange={(e) => {
                      const updated = [...gapInputs];
                      updated[idx] = e.target.value;
                      setGapInputs(updated);
                    }}
                    placeholder={`Competitor post or transcript #${idx + 1}...`}
                    className="dg-textarea flex-1"
                  />
                  {gapInputs.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setGapInputs(gapInputs.filter((_, i) => i !== idx))}
                      className="p-2 text-[var(--text-muted)] hover:text-[var(--danger-text)] transition-colors"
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
                  className="dg-btn dg-btn-sm dg-btn-secondary"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another Competitor Post</span>
                </button>

                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {gapInputs.length}/10 pieces added
                </span>
              </div>
            </div>

            {gapError && (
              <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{gapError}</span>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleFindGaps}
                disabled={gapLoading}
                className="dg-btn dg-btn-primary"
              >
                {gapLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Detecting Gaps...</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-4 h-4" />
                    <span>Analyze Content Gaps</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {gapResult && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[13px] text-[var(--warning-text)] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {gapResult.datasetContextNote || `Based strictly on the ${gapResult.analyzedPiecesCount} pieces analyzed in this sample.`}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="dg-card p-5 space-y-3">
                  <div className="text-[15px] font-semibold text-[var(--danger-text)]">
                    Overused topics in sample
                  </div>
                  <div className="space-y-2.5">
                    {gapResult.overusedTopics.map((item, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                        <div className="text-[14px] font-medium text-[var(--text-primary)]">{item.topic}</div>
                        <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">{item.frequencyNote}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="dg-card p-5 space-y-3">
                  <div className="text-[15px] font-semibold text-[var(--success-text)]">
                    Missing angles (underrepresented)
                  </div>
                  <div className="space-y-2.5">
                    {gapResult.missingAngles.map((item, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                        <div className="text-[14px] font-medium text-[var(--success-text)]">{item.angle}</div>
                        <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">{item.creativePotential}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Audience questions left unanswered
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {gapResult.unaddressedAudienceQuestions.map((q, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
                      <div className="text-[14px] font-medium text-[var(--text-primary)]">"{q.impliedQuestion}"</div>
                      <div className="text-[12px] text-[var(--text-secondary)]">{q.whyUnanswered}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Opportunity clusters
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {gapResult.opportunityClusters.map((cluster, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)]">{cluster.clusterName}</div>
                      <div className="text-[12px] text-[var(--text-secondary)] leading-relaxed">{cluster.description}</div>
                      <div className="pt-2 border-t border-[var(--border)] space-y-1">
                        {cluster.sampleAngles.map((ang, i) => (
                          <div key={i} className="text-[12px] text-[var(--text-primary)] flex items-start gap-1.5">
                            <span className="text-[var(--text-muted)]">·</span>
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
          <div className="dg-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Trend-aware original idea generator</h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                Generates 8–10 specific, differentiated ideas. Actively compares against your competitor notes to avoid clone angles.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="dg-label mb-1.5">Niche</label>
                <input
                  type="text"
                  placeholder="e.g. Creator Economy / Personal Finance"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="dg-input"
                />
              </div>

              <div>
                <label className="dg-label mb-1.5">Target audience</label>
                <input
                  type="text"
                  placeholder="e.g. Beginners earning first $10k"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="dg-input"
                />
              </div>

              <div>
                <label className="dg-label mb-1.5">Content goal</label>
                <div className="relative">
                  <select
                    value={contentGoal}
                    onChange={(e) => setContentGoal(e.target.value)}
                    className="dg-select"
                  >
                    <option value="Build authority & trust">Build authority & trust</option>
                    <option value="Grow followers & top-of-funnel reach">Grow followers & top-of-funnel reach</option>
                    <option value="Educate & high-retention tutorial">Educate & high-retention tutorial</option>
                    <option value="Generate leads & brand inquiries">Generate leads & brand inquiries</option>
                    <option value="Contrarian perspective & discussion">Contrarian perspective & discussion</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {(analysisResult || gapResult) && (
              <label className="flex items-center gap-2.5 text-[13px] text-[var(--text-secondary)] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={useCompetitorDataForIdeas}
                  onChange={(e) => setUseCompetitorDataForIdeas(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--accent)]"
                />
                <span>Include my analyzed competitor content &amp; gaps to enforce anti-cloning filters</span>
              </label>
            )}

            {ideasError && (
              <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{ideasError}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleGenerateIdeas}
                disabled={ideasLoading}
                className="dg-btn dg-btn-primary"
              >
                {ideasLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Synthesizing Ideas...</span>
                  </>
                ) : (
                  <>
                    <Lightbulb className="w-4 h-4" />
                    <span>Generate Ideas</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {generatedIdeas.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[13px] text-[var(--text-secondary)] tabular-nums">
                <span>{generatedIdeas.length} original ideas generated</span>
                <span className="dg-badge dg-badge-neutral">Filtered for original angles</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {generatedIdeas.map((idea, idx) => {
                  const isSaved = Boolean(savedIdeaIds[idea.id || `idea-${idx}`]);
                  return (
                    <div
                      key={idea.id || idx}
                      className="dg-card-interactive p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">{idea.title}</h3>
                          <button
                            onClick={() => toggleSaveIdea(idea.id || `idea-${idx}`)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isSaved
                                ? 'text-[var(--warning-text)] bg-[var(--warning-bg)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                            title={isSaved ? 'Saved' : 'Save Idea'}
                          >
                            <Bookmark className="w-4 h-4 fill-current" />
                          </button>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px] text-[var(--text-primary)]">
                          <span className="text-[var(--text-muted)] text-[12px] font-medium block mb-0.5">Opening hook</span>
                          "{idea.hook}"
                        </div>

                        <div className="space-y-1.5 text-[13px]">
                          <div>
                            <span className="text-[var(--text-muted)]">Angle: </span>
                            <span className="text-[var(--text-primary)]">{idea.coreAngle}</span>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">Why it works: </span>
                            <span className="text-[var(--text-secondary)]">{idea.whyThisAngleIsInteresting}</span>
                          </div>
                          {idea.trendConnection && (
                            <div className="text-[12px] text-[var(--text-muted)]">
                              <span>Pattern: </span>
                              <span className="text-[var(--text-secondary)] font-medium">{idea.trendConnection}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                        <span className="dg-badge dg-badge-neutral truncate max-w-[160px]">
                          {idea.suggestedFormat}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopy(`${idea.title}\n\nHook: ${idea.hook}\nAngle: ${idea.coreAngle}`, `copy-idea-${idx}`)}
                            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
                            title="Copy idea details"
                          >
                            {copiedKey === `copy-idea-${idx}` ? <Check className="w-4 h-4 text-[var(--success-text)]" /> : <Copy className="w-4 h-4" />}
                          </button>

                          <button
                            onClick={() => handleSelectIdeaForScript(idea)}
                            className="dg-btn dg-btn-sm dg-btn-secondary"
                          >
                            <FileCode className="w-3.5 h-3.5 text-[var(--accent)]" />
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
          <div className="dg-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Short-form script builder</h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                Generate production-ready video scripts calibrated for authentic spoken cadence and retention pattern interrupts.
              </p>
            </div>

            <form onSubmit={handleBuildScript} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="dg-label mb-1.5">Idea title</label>
                  <input
                    type="text"
                    placeholder="e.g. Why you should stop charging by the hour"
                    value={scriptTitle}
                    onChange={(e) => setScriptTitle(e.target.value)}
                    className="dg-input"
                  />
                </div>

                <div>
                  <label className="dg-label mb-1.5">Core angle / thesis</label>
                  <input
                    type="text"
                    placeholder="e.g. Hourly billing incentivizes slow work instead of value"
                    value={scriptAngle}
                    onChange={(e) => setScriptAngle(e.target.value)}
                    className="dg-input"
                  />
                </div>
              </div>

              <div>
                <label className="dg-label mb-1.5">Opening hook (optional)</label>
                <input
                  type="text"
                  placeholder="Leave blank to generate an optimized hook, or specify your own"
                  value={scriptHook}
                  onChange={(e) => setScriptHook(e.target.value)}
                  className="dg-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="dg-label mb-1.5">Target duration</label>
                  <div className="relative">
                    <select
                      value={scriptDuration}
                      onChange={(e) => setScriptDuration(e.target.value)}
                      className="dg-select"
                    >
                      <option value="15 sec">15 seconds (~40 words)</option>
                      <option value="30 sec">30 seconds (~75 words)</option>
                      <option value="45 sec">45 seconds (~110 words)</option>
                      <option value="60 sec">60 seconds (~150 words)</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="dg-label mb-1.5">Tone</label>
                  <div className="relative">
                    <select
                      value={scriptTone}
                      onChange={(e) => setScriptTone(e.target.value)}
                      className="dg-select"
                    >
                      <option value="Direct & Educational">Direct & Educational</option>
                      <option value="Contrarian & Sharp">Contrarian & Sharp</option>
                      <option value="Casual & Authentic">Casual & Authentic</option>
                      <option value="Storytelling & Breakdown">Storytelling & Breakdown</option>
                      <option value="Authority & Expert">Authority & Expert</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="dg-label mb-1.5">Platform</label>
                  <div className="relative">
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="dg-select"
                    >
                      <option value="Instagram Reels">Instagram Reels</option>
                      <option value="YouTube Shorts">YouTube Shorts</option>
                      <option value="TikTok">TikTok</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {scriptError && (
                <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{scriptError}</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={scriptLoading || !scriptTitle.trim()}
                  className="dg-btn dg-btn-primary"
                >
                  {scriptLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Writing Script...</span>
                    </>
                  ) : (
                    <>
                      <FileCode className="w-4 h-4" />
                      <span>Build Script</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {scriptResult && (
            <div className="space-y-4">
              <div className="dg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[16px] font-semibold text-[var(--text-primary)]">{scriptResult.title}</div>
                  <div className="text-[13px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
                    {scriptResult.platform} · {scriptResult.targetDuration} · ~{scriptResult.estimatedWordCount} words
                  </div>
                </div>

                <button
                  onClick={() => {
                    const fullText = `[HOOK (${scriptResult.hook.timing})]\n${scriptResult.hook.scriptText}\nText on screen: ${scriptResult.hook.screenText}\n\n[SETUP (${scriptResult.setup.timing})]\n${scriptResult.setup.scriptText}\n\n[BODY]\n${scriptResult.mainContent.map((b) => `${b.scriptText}`).join('\n\n')}\n\n[PAYOFF (${scriptResult.payoff.timing})]\n${scriptResult.payoff.scriptText}\n\n[CTA (${scriptResult.cta.timing})]\n${scriptResult.cta.scriptText}`;
                    handleCopy(fullText, 'script-full');
                  }}
                  className="dg-btn dg-btn-sm dg-btn-secondary shrink-0 self-start sm:self-auto"
                >
                  {copiedKey === 'script-full' ? <Check className="w-3.5 h-3.5 text-[var(--success-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Full Script</span>
                </button>
              </div>

              <div className="space-y-3">
                {/* Hook */}
                <div className="dg-card border-[var(--warning-border)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-[var(--warning-text)] tabular-nums">
                    <span>1. Hook ({scriptResult.hook.timing})</span>
                    <span className="text-[12px] font-normal text-[var(--text-muted)]">First 1–3 seconds</span>
                  </div>
                  <div className="text-[14px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[var(--border)]">
                    "{scriptResult.hook.scriptText}"
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] pt-1 text-[var(--text-secondary)]">
                    <div>
                      <span className="text-[var(--text-muted)] font-medium">Screen text: </span>
                      <span>{scriptResult.hook.screenText}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] font-medium">Visual: </span>
                      <span>{scriptResult.hook.visualNote}</span>
                    </div>
                  </div>
                </div>

                {/* Setup */}
                <div className="dg-card p-5 space-y-2.5">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">2. Setup ({scriptResult.setup.timing})</div>
                  <div className="text-[13px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[var(--border)]">
                    {scriptResult.setup.scriptText}
                  </div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)] font-medium">Visual note: </span>
                    {scriptResult.setup.visualNote}
                  </div>
                </div>

                {/* Main Content Beats */}
                <div className="space-y-2.5">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)] px-1">3. Core content beats</div>
                  {scriptResult.mainContent.map((beat, idx) => (
                    <div key={idx} className="dg-card p-5 space-y-2.5">
                      <div className="flex items-center justify-between text-[13px] font-semibold text-[var(--text-primary)]">
                        <span>Beat {idx + 1}: {beat.beat}</span>
                        {beat.patternInterrupt && (
                          <span className="dg-badge dg-badge-warning">
                            Interrupt: {beat.patternInterrupt}
                          </span>
                        )}
                      </div>
                      <div className="text-[13px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[var(--border)]">
                        {beat.scriptText}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] text-[var(--text-secondary)]">
                        <div>
                          <span className="text-[var(--text-muted)] font-medium">Screen text: </span>
                          <span>{beat.screenText}</span>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] font-medium">B-roll / action: </span>
                          <span>{beat.visualNote}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Payoff */}
                <div className="dg-card p-5 space-y-2.5">
                  <div className="text-[14px] font-semibold text-[var(--success-text)] tabular-nums">4. Payoff ({scriptResult.payoff.timing})</div>
                  <div className="text-[13px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[var(--border)]">
                    {scriptResult.payoff.scriptText}
                  </div>
                </div>

                {/* CTA */}
                <div className="dg-card p-5 space-y-2.5">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">5. Call to action ({scriptResult.cta.timing})</div>
                  <div className="text-[13px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[var(--border)]">
                    {scriptResult.cta.scriptText}
                  </div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)] font-medium">CTA overlay: </span>
                    {scriptResult.cta.screenText}
                  </div>
                </div>

                {/* Production Notes & B-Roll */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="dg-card p-5 space-y-2">
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">B-roll &amp; visual suggestions</div>
                    <ul className="text-[13px] text-[var(--text-secondary)] space-y-1 list-disc pl-4">
                      {scriptResult.bRollSuggestions.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="dg-card p-5 space-y-2">
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">Editing &amp; pacing notes</div>
                    <ul className="text-[13px] text-[var(--text-secondary)] space-y-1 list-disc pl-4">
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
          <div className="dg-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Full-spectrum content strategy &amp; next 10 posts</h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                Generates actionable content pillars, a customized mix formula, repeatable series concepts, and your next 10 distinct post blueprints.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="dg-label mb-1.5">Your growth &amp; business goals</label>
                <textarea
                  rows={3}
                  value={strategyGoals}
                  onChange={(e) => setStrategyGoals(e.target.value)}
                  placeholder="e.g. Build authority in B2B SaaS, sign 5 client deals a month, establish brand partnership pipeline..."
                  className="dg-textarea"
                />
              </div>

              {strategyError && (
                <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{strategyError}</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleGenerateStrategy}
                  disabled={strategyLoading}
                  className="dg-btn dg-btn-primary"
                >
                  {strategyLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Architecting Strategy...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-4 h-4" />
                      <span>Generate Content Strategy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {strategyResult && (
            <div className="space-y-4">
              <div className="dg-card p-5 space-y-2">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Strategic positioning
                </div>
                <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                  {strategyResult.summary}
                </p>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Content pillars
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {strategyResult.contentPillars.map((pillar, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)]">{pillar.pillar}</div>
                      <div className="text-[13px] text-[var(--text-secondary)]">{pillar.description}</div>
                      <div className="text-[12px] text-[var(--success-text)] font-medium pt-2 border-t border-[var(--border)]">
                        Target: {pillar.targetOutcome}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Recommended content mix
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {strategyResult.contentMix.map((mix, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text-primary)]">{mix.category}</span>
                        <span className="dg-badge dg-badge-accent tabular-nums">{mix.percentage}%</span>
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)] leading-relaxed">{mix.strategicReason}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Repeatable series formats
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {strategyResult.seriesOpportunities.map((series, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <Film className="w-4 h-4 text-[var(--accent)]" />
                        <span>"{series.seriesTitle}"</span>
                      </div>
                      <div className="text-[13px] text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border)] p-2.5 rounded-lg">
                        Pattern: {series.recurringHookPattern}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)]">
                        {series.whyItWorksForAudience}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dg-card p-5 space-y-3">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Your next 10 posts blueprint
                </div>
                <div className="space-y-2.5">
                  {strategyResult.next10Posts.map((post) => (
                    <div
                      key={post.postNumber}
                      className="p-4 rounded-xl bg-[var(--bg-surface-raised)] hover:border-[var(--border-strong)] border border-[var(--border)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-[var(--accent)] tabular-nums">#{post.postNumber}</span>
                          <span className="text-[14px] font-semibold text-[var(--text-primary)]">{post.topic}</span>
                        </div>
                        <div className="text-[13px] text-[var(--text-secondary)]">
                          <span className="text-[var(--text-muted)]">Angle: </span>
                          <span>{post.angle}</span>
                        </div>
                        <div className="text-[13px] text-[var(--text-primary)]">
                          <span className="text-[var(--text-muted)]">Hook: </span>
                          "{post.hook}"
                        </div>
                      </div>

                      <div className="shrink-0 flex sm:flex-col items-start sm:items-end justify-between gap-1.5">
                        <span className="dg-badge dg-badge-neutral">{post.format}</span>
                        <span className="text-[12px] text-[var(--text-muted)]">{post.goal}</span>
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
