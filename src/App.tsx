import { useState, useEffect } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  SlidersHorizontal,
  Globe,
  Check,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  FALLBACK_CMS,
  OUTCOME_STORIES,
  PILLARS,
  VALUE_METRICS,
  getUiText,
} from './data/content';
import type { CmsData, Lang } from './types/app';
import { ResilientImage } from './components/ResilientImage';
import { MathTutorWorkspace } from './components/MathTutorWorkspace';
import { BookingWidget } from './components/BookingWidget';
import { CmsDrawer } from './components/CmsDrawer';
import { StudioCompanionDock } from './components/StudioCompanionDock';

export default function App() {
  const [lang, setLang] = useState<Lang>('vi');
  const [cms, setCms] = useState<CmsData>(FALLBACK_CMS);
  const [cmsOpen, setCmsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(FALLBACK_CMS.faqs[0]?.id ?? null);

  // Synced booking context from Curriculum Grid or AI Roadmap
  const [selectedPackageId, setSelectedPackageId] = useState<string>('secondary-mastery');
  const [prefilledGrade, setPrefilledGrade] = useState<string>('Lớp 8');
  const [prefilledNote, setPrefilledNote] = useState<string>('');

  useEffect(() => {
    let active = true;
    fetch('/api/cms')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CmsData | null) => {
        if (active && data && Array.isArray(data.courses)) {
          setCms(data);
        }
      })
      .catch(() => {
        // Keep zero-latency FALLBACK_CMS if initial fetch is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const ui = getUiText(lang);

  function scrollToSection(id: string) {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleSelectCourse(courseId: string) {
    setSelectedPackageId(courseId);
    scrollToSection('dang-ky');
  }

  function handleApplyAiRoadmap(packageId: string, grade: string, summaryNote: string) {
    const validId = cms.courses.some((c) => c.id === packageId) ? packageId : 'secondary-mastery';
    setSelectedPackageId(validId);
    setPrefilledGrade(grade);
    setPrefilledNote(summaryNote);
    scrollToSection('dang-ky');
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0B192C] flex flex-col">
      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0"
          >
            Toán Học Khai Sáng
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label={lang === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#phuong-phap"
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              {ui.nav.method}
            </a>
            <a
              href="#gia-su-ai"
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              {ui.nav.tutor}
            </a>
            <a
              href="#chuong-trinh"
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              {ui.nav.programs}
            </a>
            <a
              href="#hoi-dap"
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              {ui.nav.faq}
            </a>
            <a
              href="#dang-ky"
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              {ui.nav.booking}
            </a>
          </nav>

          {/* Zone 3: 1 primary action CTA (plus mobile menu button on <md) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('dang-ky')}
              className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ui.nav.cta}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={lang === 'vi' ? 'Mở menu' : 'Toggle menu'}
              className="md:hidden w-11 h-11 rounded-lg border border-slate-200 flex items-center justify-center text-[#0B192C] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2">
            {[
              { id: 'phuong-phap', label: ui.nav.method },
              { id: 'gia-su-ai', label: ui.nav.tutor },
              { id: 'chuong-trinh', label: ui.nav.programs },
              { id: 'hoi-dap', label: ui.nav.faq },
              { id: 'dang-ky', label: ui.nav.booking },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0B192C] hover:bg-slate-100 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => scrollToSection('dang-ky')}
              className="w-full min-h-[44px] mt-2 px-4 rounded-lg bg-[#C8102E] text-white text-sm font-semibold cursor-pointer"
            >
              {ui.nav.cta}
            </button>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* HERO SECTION — Asymmetric 2-Column Split (items-stretch) */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-20">
            {/* Quiet Editorial Notice Line (unboxed text, zero pills) */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-8 mb-8 lg:mb-12 border-b border-slate-200 text-xs text-slate-600">
              <p className="font-medium text-[#0B192C]">
                {lang === 'vi' ? cms.announcementVi : cms.announcementEn}
              </p>

              {/* Workspace Utility Controls (Multilingual Toggle + Live CMS Editor) */}
              <div className="flex items-center gap-4 shrink-0">
                <div className="inline-flex items-center gap-1.5" role="group" aria-label={ui.hero.langLabel}>
                  <Globe className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setLang('vi')}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      lang === 'vi'
                        ? 'bg-[#0B192C] text-white'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    VI
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[#0B192C] text-white'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    EN
                  </button>
                </div>

                <span aria-hidden="true" className="text-slate-300">
                  /
                </span>

                <button
                  type="button"
                  onClick={() => setCmsOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#C8102E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{ui.hero.cmsBtn}</span>
                </button>
              </div>
            </div>

            {/* Hero Split Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Narrative Column (6 cols) */}
              <div className="lg:col-span-6 flex flex-col justify-between py-1">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-4">{ui.hero.kicker}</p>
                  <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#0B192C] leading-[1.12]">
                    {lang === 'vi' ? cms.heroHeadlineVi : cms.heroHeadlineEn}
                  </h1>
                  <p className="mt-6 text-base text-slate-600 leading-[1.7] max-w-[60ch]">
                    {lang === 'vi' ? cms.heroSubheadVi : cms.heroSubheadEn}
                  </p>
                </div>

                <div className="mt-9 pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center gap-4">
                  <button
                    type="button"
                    onClick={() => scrollToSection('dang-ky')}
                    className="min-h-[48px] px-6 py-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{ui.hero.primaryCta}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('gia-su-ai')}
                    className="min-h-[48px] px-5 py-3 rounded-lg border border-slate-300 hover:border-[#0B192C] text-[#0B192C] text-sm font-semibold transition-colors inline-flex items-center justify-center whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ui.hero.secondaryCta}
                  </button>
                </div>
              </div>

              {/* Right Focal Editorial Visual (6 cols, stretched full height) */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[300px] sm:min-h-[380px] lg:min-h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-[#0B192C]">
                  <ResilientImage
                    src={ASSET_IMAGES.hero}
                    alt={
                      lang === 'vi'
                        ? 'Bàn học Toán học Khai Sáng với vở vẽ hình học, compa đồng và ánh nắng tự nhiên'
                        : 'Toán Học Khai Sáng minimalist study desk with geometric compass constructions'
                    }
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                  {/* Measured Contrast Scrim for Media Overlay */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B192C]/90 via-[#0B192C]/45 to-transparent p-6 pt-16 text-white">
                    <p className="text-sm sm:text-base font-semibold leading-snug">
                      {ui.hero.imageCaptionTitle}
                    </p>
                    <p className="text-xs text-slate-200 mt-1">{ui.hero.imageCaptionMeta}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* FULL-WIDTH 4-COLUMN VALUE PROPOSITION METRICS STRIP BELOW HERO SPLIT */}
          <div className="border-t border-slate-200 bg-[#F8FAFC]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                {VALUE_METRICS.map((m) => (
                  <div key={m.value} className="py-6 sm:px-6 first:pl-0 last:pr-0">
                    <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0B192C] tabular-nums tracking-tight">
                      {m.value}
                    </p>
                    <p className="text-sm font-semibold text-[#0B192C] mt-1.5">
                      {lang === 'vi' ? m.labelVi : m.labelEn}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {lang === 'vi' ? m.contextVi : m.contextEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: PEDAGOGICAL METHOD (Triết lý Khai sáng Tư duy) */}
        <section id="phuong-phap" className="py-16 lg:py-24 bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left Narrative + Numbered Pillars */}
              <div className="lg:col-span-6 space-y-8">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-3">{ui.method.kicker}</p>
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B192C] leading-tight">
                    {ui.method.heading}
                  </h2>
                  <p className="mt-4 text-slate-600 text-base leading-relaxed">{ui.method.subhead}</p>
                </div>

                <div className="divide-y divide-slate-200 border-y border-slate-200">
                  {PILLARS.map((pillar) => (
                    <div key={pillar.number} className="py-5 flex items-start gap-4">
                      <span className="font-mono text-sm font-semibold text-[#C8102E] tabular-nums shrink-0 mt-0.5">
                        {pillar.number}.
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-[#0B192C]">
                          {lang === 'vi' ? pillar.titleVi : pillar.titleEn}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                          {lang === 'vi' ? pillar.descVi : pillar.descEn}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Editorial Visual Pair */}
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
                <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <ResilientImage
                      src={ASSET_IMAGES.mentoring}
                      alt={ui.method.mentoringCaption}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="px-5 py-3.5 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0B192C]">{ui.method.mentoringCaption}</span>
                    <span className="font-mono text-slate-400">01 / 02</span>
                  </figcaption>
                </figure>

                <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#0B192C]">
                    <ResilientImage
                      src={ASSET_IMAGES.geometry}
                      alt={ui.method.geometryCaption}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="px-5 py-3.5 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0B192C]">{ui.method.geometryCaption}</span>
                    <span className="font-mono text-slate-400">02 / 02</span>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: INTERACTIVE 24/7 AI MATH TUTOR & AUTOMATED STUDY ROADMAP */}
        <MathTutorWorkspace lang={lang} onApplyRecommendedPackage={handleApplyAiRoadmap} />

        {/* SECTION 4: SERVICES & CURRICULUM PACKAGES GRID (Asymmetric Editorial Grid) */}
        <section id="chuong-trinh" className="py-16 lg:py-24 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-slate-500 mb-3">{ui.programs.kicker}</p>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B192C] leading-tight">
                  {ui.programs.heading}
                </h2>
                <p className="mt-4 text-slate-600 text-base leading-relaxed">{ui.programs.subhead}</p>
              </div>

              <button
                type="button"
                onClick={() => setCmsOpen(true)}
                className="self-start lg:self-auto min-h-[40px] px-4 rounded-lg border border-slate-300 hover:border-[#0B192C] text-xs font-semibold text-[#0B192C] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{ui.hero.cmsBtn}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {cms.courses.map((course) => {
                const isSelected = selectedPackageId === course.id;
                const outcomes = lang === 'vi' ? course.outcomesVi : course.outcomesEn;
                return (
                  <article
                    key={course.id}
                    className={`flex flex-col justify-between rounded-xl border p-6 sm:p-8 transition-colors ${
                      course.featured
                        ? 'bg-[#0B192C] text-white border-[#0B192C]'
                        : 'bg-[#F8FAFC] text-[#0B192C] border-slate-200'
                    }`}
                  >
                    <div>
                      {/* Clean unboxed inline metadata separated by · */}
                      <div
                        className={`flex flex-wrap items-center gap-2 text-xs font-mono ${
                          course.featured ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span className={course.featured ? 'text-[#FF6B81]' : 'text-[#C8102E]'}>
                          {course.index}.
                        </span>
                        <span>{course.gradeRange}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.classSize}</span>
                        {course.featured && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-white font-sans font-medium">
                              {ui.programs.recommendedLabel}
                            </span>
                          </>
                        )}
                      </div>

                      <h3
                        className={`mt-3 text-xl font-bold tracking-tight ${
                          course.featured ? 'text-white' : 'text-[#0B192C]'
                        }`}
                      >
                        {lang === 'vi' ? course.titleVi : course.titleEn}
                      </h3>

                      <p
                        className={`mt-3 text-sm leading-relaxed ${
                          course.featured ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {lang === 'vi' ? course.summaryVi : course.summaryEn}
                      </p>

                      {/* Tabular Pricing */}
                      <div
                        className={`mt-6 pt-5 border-t flex items-baseline gap-2 ${
                          course.featured ? 'border-white/15' : 'border-slate-200'
                        }`}
                      >
                        <span className="font-mono text-2xl font-semibold tabular-nums">
                          {course.tuitionVnd}
                        </span>
                        <span
                          className={`text-xs ${course.featured ? 'text-slate-300' : 'text-slate-500'}`}
                        >
                          {lang === 'vi' ? course.billingUnitVi : course.billingUnitEn}
                        </span>
                      </div>

                      {/* Concrete Outcomes */}
                      <ul className="mt-5 space-y-2.5">
                        {outcomes.map((item, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-sm">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                course.featured ? 'text-[#FF6B81]' : 'text-[#C8102E]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className={course.featured ? 'text-slate-200' : 'text-slate-700'}>
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8 pt-5 border-t border-current/10">
                      <button
                        type="button"
                        onClick={() => handleSelectCourse(course.id)}
                        className={`w-full min-h-[44px] px-5 rounded-lg text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
                          course.featured
                            ? 'bg-[#C8102E] hover:bg-[#A30D25] text-white'
                            : isSelected
                            ? 'bg-[#0B192C] text-white'
                            : 'bg-white border border-slate-300 hover:border-[#0B192C] text-[#0B192C]'
                        }`}
                      >
                        <span>{ui.programs.selectBtn}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 5: ATTRIBUTABLE STUDENT & PARENT OUTCOMES (Claim-to-Proof Adjacency) */}
        <section className="py-16 lg:py-24 bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-slate-500 mb-3">{ui.proof.kicker}</p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B192C] leading-tight">
                {ui.proof.heading}
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Editorial Student Photo (5 cols) */}
              <div className="lg:col-span-5 flex">
                <figure className="w-full bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="flex-1 min-h-[280px] overflow-hidden bg-slate-100">
                    <ResilientImage
                      src={ASSET_IMAGES.studentFocus}
                      alt={ui.proof.photoCaption}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="p-5 text-xs text-slate-600 border-t border-slate-200">
                    <p className="font-semibold text-[#0B192C]">{ui.proof.photoCaption}</p>
                    <p className="mt-1 text-slate-500">
                      {lang === 'vi'
                        ? 'Khảo sát nội bộ học kỳ gần nhất trên 180 học sinh đang theo học.'
                        : 'Internal semester review across 180 active enrolled students.'}
                    </p>
                  </figcaption>
                </figure>
              </div>

              {/* 3 Attributable Outcome Cards (7 cols) */}
              <div className="lg:col-span-7 divide-y divide-slate-200 bg-white border border-slate-200 rounded-xl px-6 sm:px-8">
                {OUTCOME_STORIES.map((story) => (
                  <article key={story.id} className="py-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-sm font-bold text-[#0B192C]">{story.student}</h3>
                        <p className="text-xs text-slate-500">
                          {lang === 'vi' ? story.contextVi : story.contextEn}
                        </p>
                      </div>
                      <p className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                        {lang === 'vi' ? story.metricVi : story.metricEn}
                      </p>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      “{lang === 'vi' ? story.quoteVi : story.quoteEn}”
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: INTERACTIVE BOOKING / INQUIRY WIDGET */}
        <BookingWidget
          lang={lang}
          courses={cms.courses}
          selectedPackageId={selectedPackageId}
          prefilledGrade={prefilledGrade}
          prefilledNote={prefilledNote}
          onSelectPackage={setSelectedPackageId}
        />

        {/* SECTION 7: FAQ ACCORDION */}
        <section
          id="hoi-dap"
          className="py-16 lg:py-24 bg-white border-t border-slate-200"
          aria-labelledby="faq-heading"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-10">
              <p className="text-xs font-medium text-slate-500 mb-3">{ui.faq.kicker}</p>
              <h2
                id="faq-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C]"
              >
                {ui.faq.heading}
              </h2>
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {cms.faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-base font-semibold text-[#0B192C]">
                        {lang === 'vi' ? faq.questionVi : faq.questionEn}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#C8102E]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 pr-8 text-sm text-slate-600 leading-relaxed">
                        {lang === 'vi' ? faq.answerVi : faq.answerEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="bg-[#0B192C] text-slate-300 border-t border-white/10 pb-20 sm:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="md:col-span-5 space-y-3">
              <p className="font-display text-lg font-bold text-white">Toán Học Khai Sáng</p>
              <p className="text-sm text-slate-300 leading-relaxed max-w-md">{ui.footer.mission}</p>
              <p className="text-xs text-slate-400">
                {ui.footer.subdomainLabel}{' '}
                <span className="font-mono text-slate-200">demoweb-0262645.duyvo.win</span>
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm">
              <p className="text-xs font-semibold text-white">
                {lang === 'vi' ? 'Danh mục nhanh' : 'Navigation'}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <a href="#phuong-phap" className="hover:text-white transition-colors">
                  {ui.nav.method}
                </a>
                <a href="#gia-su-ai" className="hover:text-white transition-colors">
                  {ui.nav.tutor}
                </a>
                <a href="#chuong-trinh" className="hover:text-white transition-colors">
                  {ui.nav.programs}
                </a>
                <a href="#dang-ky" className="hover:text-white transition-colors">
                  {ui.nav.booking}
                </a>
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-xs font-semibold text-white">
                {lang === 'vi' ? 'Tiện ích & Ngôn ngữ' : 'Tools & Language'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
                  className="px-3 py-1.5 rounded-md border border-white/15 hover:border-white/40 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  {lang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
                </button>
                <button
                  type="button"
                  onClick={() => setCmsOpen(true)}
                  className="px-3 py-1.5 rounded-md border border-white/15 hover:border-white/40 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  {ui.footer.cmsLink}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} Toán Học Khai Sáng.</p>
            <p>{ui.footer.privacy}</p>
          </div>
        </div>
      </footer>

      {/* LIVE CMS EDITOR DRAWER */}
      <CmsDrawer
        open={cmsOpen}
        lang={lang}
        cms={cms}
        onClose={() => setCmsOpen(false)}
        onUpdated={(next) => setCms(next)}
      />

      {/* COLLAPSIBLE STUDIO COMPANION DOCK + ZALO / MESSENGER QUICK CONNECT */}
      <StudioCompanionDock lang={lang} onOpenCms={() => setCmsOpen(true)} />
    </div>
  );
}
