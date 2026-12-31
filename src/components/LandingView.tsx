import { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Search } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { GRANT_CATEGORIES, type GrantCategory, type GrantProgram } from '../types';
import { HERO_IMAGE_URL, IMPACT_STORIES } from '../data/grants';
import { formatCurrency } from '../lib/validation';
import { GrantArtwork } from './GrantArtwork';
import { EligibilityChecker } from './EligibilityChecker';

interface LandingViewProps {
  user: FirebaseUser | null;
  grants: GrantProgram[];
  savedGrantIds: Set<string>;
  onToggleSave: (grant: GrantProgram) => void;
  onInspectGrant: (grant: GrantProgram) => void;
  onApplyGrant: (grant: GrantProgram) => void;
  onOpenAuth: () => void;
  onOpenPortal: () => void;
}

type SortOption = 'deadline' | 'award' | 'match';

export function LandingView({
  user,
  grants,
  savedGrantIds,
  onToggleSave,
  onInspectGrant,
  onApplyGrant,
  onOpenAuth,
  onOpenPortal,
}: LandingViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | GrantCategory>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('deadline');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredGrants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = grants.filter((grant) => {
      if (selectedCategory !== 'All' && grant.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        grant.title.toLowerCase().includes(q) ||
        grant.summary.toLowerCase().includes(q) ||
        grant.sponsor.toLowerCase().includes(q) ||
        grant.category.toLowerCase().includes(q) ||
        grant.code.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'award') return b.fundingMax - a.fundingMax;
      if (sortBy === 'match') return a.costSharePercent - b.costSharePercent;
      return a.deadline.localeCompare(b.deadline);
    });
  }, [grants, selectedCategory, searchTerm, sortBy]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-10 sm:pt-12 sm:pb-14 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-1 sm:py-2 min-w-0">
            <p className="text-xs font-medium text-forest mb-3 sm:mb-4">
              2027 Agricultural Funding Cycle
            </p>
            <h1
              className="font-display font-semibold text-ink tracking-tight leading-[1.08]"
              style={{ fontSize: 'clamp(2rem, 4.1vw, 3.65rem)' }}
            >
              Direct grants for working farms and ranches.
            </h1>
            <p className="text-sm sm:text-base text-muted leading-relaxed mt-4 sm:mt-5 max-w-[52ch]">
              Browse verified federal, state, and private agricultural programs. Build your grower
              profile once, draft proposals at your own pace, and apply online with live status
              tracking from review to award.
            </p>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5 mt-7 sm:mt-8">
              <button
                type="button"
                onClick={() => scrollToSection('grants')}
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer w-full min-[420px]:w-auto"
              >
                Browse Open Grants
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={user ? onOpenPortal : onOpenAuth}
                className="text-sm font-medium text-ink underline underline-offset-4 hover:text-forest transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? 'Open Applicant Portal' : 'Create Free Account'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 relative h-[220px] sm:h-[340px] lg:h-full lg:min-h-[440px] rounded-xl overflow-hidden bg-subtle">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE_URL}
                alt="Terraced green farmland and modern timber agricultural barn bathed in golden sunrise light"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-forest-soft via-subtle to-canvas flex items-end p-8">
                <p className="font-display text-2xl text-forest font-semibold">
                  FarmFundNow · 2027 Grant Pool
                </p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-ink/65 via-ink/25 to-transparent flex items-end justify-between px-6 pb-5 text-white/95">
              <p className="text-xs font-medium">
                Federal, State &amp; Conservation Trust Programs
              </p>
              <p className="font-mono text-xs tabular-nums hidden sm:block">
                Awards $4,000 – $250,000
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column key program facts row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 mt-12 pt-8 border-t border-line">
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-medium text-ink tabular-nums">
              $42.8M
            </p>
            <p className="text-xs text-muted mt-1">Active 2027 grant allocation</p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-medium text-ink tabular-nums">
              {grants.length} Programs
            </p>
            <p className="text-xs text-muted mt-1">Currently accepting online filings</p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-medium text-ink tabular-nums">
              100% Online
            </p>
            <p className="text-xs text-muted mt-1">Save drafts &amp; submit digitally</p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-medium text-ink tabular-nums">
              14 Days
            </p>
            <p className="text-xs text-muted mt-1">Typical initial eligibility review</p>
          </div>
        </div>
      </section>

      {/* Grant Programs Catalog */}
      <section id="grants" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-line">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-10">
          <div>
            <p className="text-xs font-medium text-forest mb-2">Funding Directory</p>
            <h2 className="text-2xl sm:text-4xl font-display font-semibold text-ink tracking-tight">
              Open Agricultural Grants
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search
                className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search programs or sponsors"
                aria-label="Search agricultural grants"
                className="w-full sm:w-64 pl-9 pr-3.5 py-2.5 sm:py-2 text-sm bg-surface border border-line rounded-lg text-ink placeholder:text-muted/80"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort grant programs"
              className="px-3.5 py-2.5 sm:py-2 text-sm bg-surface border border-line rounded-lg text-ink"
            >
              <option value="deadline">Deadline Soonest</option>
              <option value="award">Highest Max Award</option>
              <option value="match">Lowest Cost-Share</option>
            </select>
          </div>
        </div>

        {/* Interactive category filter controls */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-2 mb-8"
          role="tablist"
          aria-label="Filter grants by category"
        >
          {(['All', ...GRANT_CATEGORIES] as const).map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-ink text-white'
                    : 'bg-subtle text-muted hover:text-ink hover:bg-line/70'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {filteredGrants.length === 0 ? (
          <div className="py-16 text-center bg-surface border border-line rounded-xl">
            <p className="text-base font-medium text-ink">No grant programs match your search.</p>
            <p className="text-sm text-muted mt-1.5">
              Clear the search query or select All categories to view all open programs.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchTerm('');
              }}
              className="mt-5 px-4 py-2 text-sm font-medium text-forest border border-forest/30 rounded-lg hover:bg-forest-soft transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 lg:gap-6">
            {filteredGrants.map((grant) => {
              const isSaved = savedGrantIds.has(grant.id);
              return (
                <article
                  key={grant.id}
                  className="group bg-surface border border-line rounded-xl overflow-hidden flex flex-col min-w-0 transition-colors hover:border-forest/40"
                >
                  <button
                    type="button"
                    onClick={() => onInspectGrant(grant)}
                    className="block w-full text-left cursor-pointer focus-visible:outline-offset-[-2px]"
                  >
                    <GrantArtwork grant={grant} className="aspect-[4/3]" />
                  </button>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col min-w-0">
                    <p className="text-xs text-muted flex items-center gap-1.5 mb-2 min-w-0">
                      <span className="truncate">{grant.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{grant.sponsorType}</span>
                    </p>

                    <button
                      type="button"
                      onClick={() => onInspectGrant(grant)}
                      className="text-left font-display text-lg font-semibold text-ink leading-snug hover:text-forest transition-colors cursor-pointer"
                    >
                      {grant.title}
                    </button>

                    <p className="text-sm text-muted leading-relaxed mt-2 line-clamp-2 flex-1">
                      {grant.summary}
                    </p>

                    <div className="mt-5 pt-4 border-t border-line space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                        <span className="text-muted">Award</span>
                        <span className="font-mono font-medium text-ink tabular-nums">
                          {formatCurrency(grant.fundingMin)} – {formatCurrency(grant.fundingMax)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                        <span className="text-muted">Deadline</span>
                        <span
                          className={`font-mono tabular-nums ${
                            grant.closingSoon ? 'text-harvest font-medium' : 'text-ink'
                          }`}
                        >
                          {grant.deadlineLabel}
                          {grant.closingSoon ? ' (Soon)' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onApplyGrant(grant)}
                        className="flex-1 px-4 py-2 text-xs font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Apply Online
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSave(grant)}
                        aria-label={isSaved ? `Remove ${grant.title} from saved grants` : `Save ${grant.title}`}
                        className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                          isSaved
                            ? 'border-forest bg-forest-soft text-forest'
                            : 'border-line text-muted hover:text-ink hover:bg-subtle'
                        }`}
                      >
                        <Bookmark
                          className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-line">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-xs font-medium text-forest mb-2">Application Process</p>
          <h2 className="text-2xl sm:text-4xl font-display font-semibold text-ink tracking-tight">
            From farm profile to funding decision in three clear steps
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-10 lg:gap-14">
          <div className="pt-6 border-t border-ink/20">
            <p className="font-mono text-xs text-forest mb-3">01</p>
            <h3 className="font-display text-xl font-semibold text-ink mb-2.5">
              Create your grower profile
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Sign in securely with Google to register your farm name, county, acreage, and legal
              structure once. Those details auto-fill every application you open.
            </p>
          </div>
          <div className="pt-6 border-t border-ink/20">
            <p className="font-mono text-xs text-forest mb-3">02</p>
            <h3 className="font-display text-xl font-semibold text-ink mb-2.5">
              Draft and submit online
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Complete the four-part guided proposal form—request amount, farm financials, project
              narrative, and cost breakdown. Save drafts anytime before attesting and filing.
            </p>
          </div>
          <div className="pt-6 border-t border-ink/20">
            <p className="font-mono text-xs text-forest mb-3">03</p>
            <h3 className="font-display text-xl font-semibold text-ink mb-2.5">
              Track review and feedback
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Follow every filing inside your private portal using your unique reference code. If a
              specialist requests clarification, revise and resubmit in minutes.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Eligibility Checker */}
      <EligibilityChecker
        grants={grants}
        onApplyGrant={onApplyGrant}
        onInspectGrant={onInspectGrant}
      />

      {/* Grower Stories / Proof of Impact */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-line">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-xs font-medium text-forest mb-2">Funded Operations</p>
          <h2 className="text-2xl sm:text-4xl font-display font-semibold text-ink tracking-tight">
            Measured outcomes from previous cycles
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-12">
          {IMPACT_STORIES.map((story) => (
            <figure
              key={story.id}
              className="bg-surface border border-line rounded-xl p-6 sm:p-8 flex flex-col justify-between min-w-0"
            >
              <div>
                <p className="text-xs text-muted mb-4">
                  {story.program}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono text-forest">{story.metric}</span>
                </p>
                <blockquote className="font-display text-lg sm:text-xl text-ink leading-snug">
                  “{story.quote}”
                </blockquote>
              </div>

              <figcaption className="mt-8 pt-5 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{story.author}</p>
                  <p className="text-xs text-muted">
                    {story.role} · {story.location}
                  </p>
                </div>
                <p className="font-mono text-xs font-medium text-forest">{story.outcome}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Frequently Asked Questions (matches FAQPage JSON-LD) */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-line">
        <div className="mb-8 sm:mb-10">
          <p className="text-xs font-medium text-forest mb-2">Applicant FAQ</p>
          <h2 className="text-2xl sm:text-4xl font-display font-semibold text-ink tracking-tight">
            Frequently asked questions
          </h2>
        </div>

        <div className="divide-y divide-line border-y border-line">
          <details className="group py-5">
            <summary className="flex items-center justify-between gap-4 font-display text-lg font-medium text-ink cursor-pointer list-none">
              <span>Who can apply for agricultural grants on FarmFundNow?</span>
              <span className="font-mono text-sm text-muted shrink-0 group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
            </summary>
            <p className="text-sm text-muted leading-relaxed mt-3 pr-8">
              Family farms, sole proprietorships, LLCs, partnerships, cooperatives, nonprofit farms,
              and tribal enterprises operating in row crops, specialty produce, orchards, livestock,
              dairy, or greenhouse growing can apply.
            </p>
          </details>

          <details className="group py-5">
            <summary className="flex items-center justify-between gap-4 font-display text-lg font-medium text-ink cursor-pointer list-none">
              <span>How much grant funding is available?</span>
              <span className="font-mono text-sm text-muted shrink-0 group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
            </summary>
            <p className="text-sm text-muted leading-relaxed mt-3 pr-8">
              Open programs on FarmFundNow range from $4,000 for watershed and pollinator buffer
              projects up to $250,000 for on-farm renewable energy and efficiency upgrades.
            </p>
          </details>

          <details className="group py-5">
            <summary className="flex items-center justify-between gap-4 font-display text-lg font-medium text-ink cursor-pointer list-none">
              <span>Are there grants for beginning farmers with no cost-share match?</span>
              <span className="font-mono text-sm text-muted shrink-0 group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
            </summary>
            <p className="text-sm text-muted leading-relaxed mt-3 pr-8">
              Yes. The First-Decade Producer Launch Grant offers $7,500 to $50,000 with 0% required
              matching funds for operators with 10 years or fewer in commercial agriculture.
            </p>
          </details>

          <details className="group py-5">
            <summary className="flex items-center justify-between gap-4 font-display text-lg font-medium text-ink cursor-pointer list-none">
              <span>Does it cost anything to create an account and apply online?</span>
              <span className="font-mono text-sm text-muted shrink-0 group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
            </summary>
            <p className="text-sm text-muted leading-relaxed mt-3 pr-8">
              No. Creating a grower profile, saving grant bookmarks, drafting proposals, and
              submitting applications through FarmFundNow is completely free.
            </p>
          </details>
        </div>
      </section>

      {/* Closing Call to Action & Quiet Footer */}
      <footer className="bg-ink text-white mt-8 sm:mt-12 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 border-b border-white/15 flex flex-col md:flex-row md:items-end justify-between gap-6 sm:gap-8">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-white">
              Ready to fund your next season’s project?
            </h2>
            <p className="text-sm text-white/75 mt-3 leading-relaxed">
              Sign in to start a saved draft in under two minutes and keep every agricultural grant
              application organized in one secure portal.
            </p>
          </div>
          <button
            type="button"
            onClick={user ? onOpenPortal : onOpenAuth}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-ink bg-white rounded-lg hover:bg-forest-soft transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto w-full min-[420px]:w-auto"
          >
            {user ? 'Go to My Applications' : 'Create Free Account'}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-6 text-xs text-white/70">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="font-display text-base font-semibold text-white">FarmFundNow</span>
            <button type="button" onClick={() => scrollToSection('grants')} className="hover:text-white transition-colors cursor-pointer">
              Grants
            </button>
            <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-white transition-colors cursor-pointer">
              How It Works
            </button>
            <button type="button" onClick={() => scrollToSection('eligibility')} className="hover:text-white transition-colors cursor-pointer">
              Eligibility
            </button>
            <button type="button" onClick={user ? onOpenPortal : onOpenAuth} className="hover:text-white transition-colors cursor-pointer">
              Applicant Portal
            </button>
          </div>
          <p>© {new Date().getFullYear()} FarmFundNow. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}
