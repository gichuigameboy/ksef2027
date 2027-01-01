/**
 * DawamuOS — Learning Hub
 *
 * Central educational resource workspace uniting:
 * - Class Notes (student documents & VFS schoolwork)
 * - Revision Materials & 8-4-4 Coursebooks (KLB Form 3/4 + KCSE Set Books)
 * - Past Papers & Practice (KCSE curriculum question sets & self-check)
 * - Learning Resources (curated offline encyclopedia articles)
 *
 * Features subject-based organisation, instant unified search, and inline reading.
 */

import { stateStore } from '../os/state.js';
import { BOOKS_844_CATALOG, BOOKS_844 } from './books844.js';
import { OFFLINE_ARTICLES } from './offlineContent.js';
import { LOCAL_QUESTION_BANK } from '../services/eduguardClient.js';

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

const SUBJECT_LIST = [
  { id: 'All',              label: 'All Subjects',     icon: 'fa-layer-group' },
  { id: 'Mathematics',      label: 'Mathematics',      icon: 'fa-square-root-variable' },
  { id: 'Biology',          label: 'Biology',          icon: 'fa-dna' },
  { id: 'Chemistry',        label: 'Chemistry',        icon: 'fa-flask' },
  { id: 'Physics',          label: 'Physics',          icon: 'fa-bolt' },
  { id: 'English',          label: 'English & Lit',    icon: 'fa-feather-pointed' },
  { id: 'Kiswahili',        label: 'Kiswahili',        icon: 'fa-book-open' },
  { id: 'History',          label: 'History',          icon: 'fa-landmark' },
  { id: 'Geography',        label: 'Geography',        icon: 'fa-earth-africa' },
  { id: 'Business Studies', label: 'Business Studies', icon: 'fa-briefcase' },
  { id: 'Computer Studies', label: 'Computer Studies', icon: 'fa-microchip' }
];

function normalizeSubject(raw = '') {
  const s = String(raw || '').toLowerCase();
  if (s.includes('math')) return 'Mathematics';
  if (s.includes('bio')) return 'Biology';
  if (s.includes('chem')) return 'Chemistry';
  if (s.includes('phys')) return 'Physics';
  if (s.includes('eng') || s.includes('lit')) return 'English';
  if (s.includes('kisw') || s.includes('fasihi')) return 'Kiswahili';
  if (s.includes('hist')) return 'History';
  if (s.includes('geog')) return 'Geography';
  if (s.includes('bus') || s.includes('econ')) return 'Business Studies';
  if (s.includes('comp') || s.includes('cs') || s.includes('ict')) return 'Computer Studies';
  return raw || 'General';
}

function mapSubjectToEduGuardId(subj) {
  const s = String(subj || '').toLowerCase();
  if (s.includes('bio')) return 'biology';
  if (s.includes('chem')) return 'chemistry';
  if (s.includes('phys')) return 'physics';
  if (s.includes('comp')) return 'computer_science';
  return 'mathematics';
}

// Structured KCSE Past Paper Practice Sets backed by real LOCAL_QUESTION_BANK items
const PAST_PAPER_SETS = [
  {
    id: 'pp-math-p1',
    title: 'KCSE Mathematics Paper 1 — Algebra & Quadratics Drill',
    subject: 'Mathematics',
    year: '2025 Revision Set',
    duration: '30 mins',
    questionIds: ['q_alg_1', 'q_alg_2', 'q_fact_1', 'q_fact_2', 'q_fact_3', 'q_quad_1', 'q_quad_2', 'q_quad_3', 'q_quad_4', 'q_quad_transfer_1']
  },
  {
    id: 'pp-bio-p1',
    title: 'KCSE Biology Paper 1 — Cell Biology & Division',
    subject: 'Biology',
    year: '2025 Revision Set',
    duration: '15 mins',
    questionIds: ['q_bio_1']
  },
  {
    id: 'pp-chem-p2',
    title: 'KCSE Chemistry Paper 2 — Stoichiometry & Mole Ratios',
    subject: 'Chemistry',
    year: '2025 Revision Set',
    duration: '15 mins',
    questionIds: ['q_chem_1']
  },
  {
    id: 'pp-phy-p1',
    title: 'KCSE Physics Paper 1 — Vectors & Motion',
    subject: 'Physics',
    year: '2025 Revision Set',
    duration: '15 mins',
    questionIds: ['q_vec_1']
  },
  {
    id: 'pp-cs-p1',
    title: 'KCSE Computer Studies Paper 1 — Boolean Logic & Gates',
    subject: 'Computer Studies',
    year: '2025 Revision Set',
    duration: '15 mins',
    questionIds: ['q_cs_1']
  }
];

export function createLearningHubApp(options = {}) {
  const root = document.createElement('div');
  root.className = 'dm-app-shell select-none';

  let activeCategory = options.category || 'all'; // 'all' | 'notes' | 'revision' | 'papers' | 'resources'
  let activeSubject = options.subject ? normalizeSubject(options.subject) : 'All';
  let searchQuery = options.query || '';
  let readerView = null; // { kind: 'book' | 'article' | 'paper', title, subtitle, subject, html?, paper? }
  let paperRevealed = {};

  function collectAllItems() {
    const state = stateStore.getState();

    // 1. Class Notes (student documents + VFS documents & schoolwork)
    const notes = [];
    (state.documents || []).forEach((doc) => {
      notes.push({
        id: `doc-${doc.id}`,
        category: 'notes',
        title: doc.title || 'Untitled Note',
        subject: normalizeSubject(doc.title),
        meta: 'Study Notes',
        summary: String(doc.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Saved study note.',
        docRef: doc
      });
    });

    const vfsDocs = [
      ...(stateStore.getFolderFiles ? stateStore.getFolderFiles('documents') : []),
      ...(stateStore.getFolderFiles ? stateStore.getFolderFiles('schoolwork') : [])
    ];
    vfsDocs.forEach((f, idx) => {
      if (f.type === 'folder') return;
      notes.push({
        id: `vfs-${f.id || idx}-${f.name}`,
        category: 'notes',
        title: f.name,
        subject: normalizeSubject(f.name),
        meta: `${f.size || 'File'} · ${f.date || 'Saved'}`,
        summary: f.content ? String(f.content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) : 'Saved class file in your DawamuOS storage.',
        vfsFile: f
      });
    });

    // 2. Revision Materials & 8-4-4 Coursebooks
    const revision = BOOKS_844_CATALOG.map((book) => ({
      id: `book-${book.id}`,
      category: 'revision',
      title: book.title,
      subject: normalizeSubject(book.subject),
      meta: `${book.form} · ${book.chaptersCount} chapters`,
      summary: book.summary,
      bookRef: book
    }));

    // 3. Past Papers & Practice Sets
    const papers = PAST_PAPER_SETS.map((pp) => ({
      id: pp.id,
      category: 'papers',
      title: pp.title,
      subject: normalizeSubject(pp.subject),
      meta: `${pp.year} · ${pp.questionIds.length} question${pp.questionIds.length === 1 ? '' : 's'} · ${pp.duration}`,
      summary: `Structured KCSE self-assessment set with worked marking-scheme explanations.`,
      paperRef: pp
    }));

    // 4. Curated Offline Learning Resources
    const resources = Object.entries(OFFLINE_ARTICLES).map(([url, art], idx) => ({
      id: `art-${idx}`,
      category: 'resources',
      title: art.title,
      subject: normalizeSubject(art.category),
      meta: `${art.domain || 'Reference'} · Offline Ready`,
      summary: art.summary || 'Curated offline educational reference article.',
      articleUrl: url,
      articleRef: art
    }));

    return { notes, revision, papers, resources, all: [...revision, ...notes, ...papers, ...resources] };
  }

  function openBookReader(book) {
    const entry = BOOKS_844[book.url];
    const html = entry && typeof entry.render === 'function'
      ? entry.render()
      : `<div class="p-6 text-slate-800"><h1>${esc(book.title)}</h1><p>${esc(book.summary)}</p></div>`;
    readerView = {
      kind: 'book',
      title: book.title,
      subtitle: `${book.form} · ${book.author}`,
      subject: normalizeSubject(book.subject),
      html,
      bookRef: book
    };
    render();
  }

  function openArticleReader(art) {
    const html = typeof art.render === 'function'
      ? art.render()
      : `<div class="p-6 text-slate-800"><h1>${esc(art.title)}</h1><p>${esc(art.summary)}</p></div>`;
    readerView = {
      kind: 'article',
      title: art.title,
      subtitle: `${art.category} · ${art.domain || 'Offline Reference'}`,
      subject: normalizeSubject(art.category),
      html
    };
    render();
  }

  function openPaperReader(paper) {
    const questions = paper.questionIds
      .map((qid) => LOCAL_QUESTION_BANK.find((q) => q.id === qid))
      .filter(Boolean);
    paperRevealed = {};
    readerView = {
      kind: 'paper',
      title: paper.title,
      subtitle: `${paper.subject} · ${paper.year} · ${paper.duration}`,
      subject: normalizeSubject(paper.subject),
      paper,
      questions
    };
    render();
  }

  function renderReader() {
    if (!readerView) return '';
    return `
      <div class="flex flex-col h-full">
        <!-- Reader Toolbar -->
        <div class="dm-app-header py-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="hub-reader-back" class="dm-btn-secondary py-1.5 px-3 text-xs shrink-0">
              <i class="fas fa-arrow-left text-[11px]"></i> Back to Hub
            </button>
            <div class="min-w-0">
              <div class="text-sm font-semibold text-white truncate">${esc(readerView.title)}</div>
              <div class="text-[11px] truncate" style="color: var(--dm-text-secondary);">${esc(readerView.subtitle)}</div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="hub-ask-ai-btn" class="dm-btn-primary py-1.5 px-3 text-xs">
              <i class="fas fa-wand-magic-sparkles text-[11px]"></i> Ask Dawamu AI
            </button>
            ${readerView.bookRef ? `
              <button type="button" id="hub-save-note-btn" class="dm-btn-secondary py-1.5 px-3 text-xs">
                <i class="fas fa-bookmark text-[11px]" style="color: var(--dm-accent);"></i> Save to Notes
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Reader Body -->
        <div class="flex-1 overflow-y-auto p-6" style="background: var(--dm-bg);">
          ${readerView.kind === 'paper' ? `
            <div class="max-w-3xl mx-auto space-y-4">
              <div class="dm-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div class="text-xs uppercase tracking-wider font-semibold" style="color: var(--dm-accent);">KCSE Practice Set</div>
                  <h2 class="text-base font-semibold text-white mt-0.5">${esc(readerView.title)}</h2>
                  <p class="text-xs mt-1" style="color: var(--dm-text-secondary);">Work through each question independently, then reveal the official marking scheme explanation.</p>
                </div>
                <button type="button" id="hub-launch-diag-btn" class="dm-btn-secondary shrink-0">
                  <i class="fas fa-stethoscope" style="color: var(--dm-accent);"></i> Timed Diagnostic
                </button>
              </div>

              ${readerView.questions.map((q, idx) => {
                const isRev = Boolean(paperRevealed[q.id]);
                return `
                  <div class="dm-card p-5 space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <span class="dm-pill dm-pill-gold">Question ${idx + 1}</span>
                      <span class="dm-pill capitalize">${esc(q.difficulty || 'standard')}</span>
                    </div>
                    <div class="text-sm font-medium text-white leading-relaxed selectable-text">${esc(q.question_text)}</div>
                    <div class="space-y-1.5">
                      ${(q.options || []).map((opt, oi) => `
                        <div class="px-3.5 py-2.5 rounded-xl text-xs border ${isRev && opt.is_correct ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200 font-medium' : 'border-white/5 bg-[#1C1C1C] text-slate-300'}">
                          <span class="font-mono mr-2" style="color: var(--dm-text-secondary);">${String.fromCharCode(65 + oi)}.</span>${esc(opt.text)}
                        </div>
                      `).join('')}
                    </div>
                    <div class="flex items-center justify-between pt-1">
                      <button type="button" class="hub-reveal-answer-btn dm-btn-secondary py-1.5 px-3 text-xs" data-qid="${esc(q.id)}">
                        <i class="fas ${isRev ? 'fa-eye-slash' : 'fa-eye'} text-[11px]" style="color: var(--dm-accent);"></i>
                        <span>${isRev ? 'Hide Marking Scheme' : 'Reveal Marking Scheme'}</span>
                      </button>
                      ${q.hint && !isRev ? `<span class="text-[11px]" style="color: var(--dm-text-secondary);">Hint: ${esc(q.hint)}</span>` : ''}
                    </div>
                    ${isRev ? `
                      <div class="p-3.5 rounded-xl text-xs leading-relaxed selectable-text" style="background: #1C1C1C; border-left: 2px solid var(--dm-accent); color: #E4E4E7;">
                        <div class="text-[10px] font-semibold uppercase tracking-wider mb-1" style="color: var(--dm-accent);">Worked Solution</div>
                        ${esc(q.explanation)}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="max-w-4xl mx-auto selectable-text">
              ${readerView.html}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function render() {
    if (readerView) {
      root.innerHTML = renderReader();
      attachReaderEvents();
      return;
    }

    const pools = collectAllItems();
    const baseList = activeCategory === 'all' ? pools.all : (pools[activeCategory] || []);

    const q = searchQuery.trim().toLowerCase();
    const filtered = baseList.filter((item) => {
      const matchSubj = activeSubject === 'All' || item.subject === activeSubject;
      const matchQuery = !q ||
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q) ||
        (item.meta || '').toLowerCase().includes(q);
      return matchSubj && matchQuery;
    });

    const categories = [
      { id: 'all',       label: 'All',                count: pools.all.length,       icon: 'fa-grid-2' },
      { id: 'notes',     label: 'Class Notes',        count: pools.notes.length,     icon: 'fa-note-sticky' },
      { id: 'revision',  label: 'Revision & Books',   count: pools.revision.length,  icon: 'fa-book-open' },
      { id: 'papers',    label: 'Past Papers',        count: pools.papers.length,    icon: 'fa-file-pen' },
      { id: 'resources', label: 'Resources',          count: pools.resources.length, icon: 'fa-compass' }
    ];

    root.innerHTML = `
      <!-- Top Header -->
      <header class="dm-app-header">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
            <i class="fas fa-book-open text-sm"></i>
          </div>
          <div>
            <h1 class="text-sm font-semibold text-white tracking-tight">Learning Hub</h1>
            <p class="text-[11px]" style="color: var(--dm-text-secondary);">Class notes, KLB revision books, KCSE past papers &amp; curated references</p>
          </div>
        </div>

        <div class="flex items-center gap-2.5">
          <div class="relative w-56 sm:w-72">
            <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-[11px]" style="color: var(--dm-text-muted);"></i>
            <input type="text" id="hub-search-input" class="dm-input dm-input-icon pr-8 py-1.5 text-xs" placeholder="Search notes, subjects, books…" value="${esc(searchQuery)}">
            ${searchQuery ? `<button type="button" id="hub-search-clear" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs" style="color: var(--dm-text-secondary);"><i class="fas fa-times-circle"></i></button>` : ''}
          </div>
          <button type="button" id="hub-new-note-btn" class="dm-btn-primary py-1.5 px-3 text-xs shrink-0">
            <i class="fas fa-plus text-[10px]"></i> New Note
          </button>
        </div>
      </header>

      <!-- Main Split Layout: Subject Sidebar + Resource Workspace -->
      <div class="flex-1 flex overflow-hidden">
        <!-- Subject Sidebar -->
        <aside class="w-52 shrink-0 overflow-y-auto p-3 space-y-1" style="background: var(--dm-bg-deep); border-right: 1px solid var(--dm-border);">
          <div class="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider" style="color: var(--dm-text-muted);">Subjects</div>
          ${SUBJECT_LIST.map((subj) => {
            const count = subj.id === 'All'
              ? baseList.length
              : baseList.filter((i) => i.subject === subj.id).length;
            const isActive = activeSubject === subj.id;
            return `
              <button type="button" class="hub-subject-btn w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${isActive ? 'text-white font-medium' : 'text-slate-400 hover:text-white hover:bg-white/5'}" style="${isActive ? 'background: var(--dm-surface); border: 1px solid var(--dm-accent-border);' : 'border: 1px solid transparent;'}" data-subject="${esc(subj.id)}">
                <span class="flex items-center gap-2.5 truncate">
                  <i class="fas ${subj.icon} w-3.5 text-center text-[11px]" style="color: ${isActive ? 'var(--dm-accent)' : 'var(--dm-text-muted)'};"></i>
                  <span class="truncate">${esc(subj.label)}</span>
                </span>
                <span class="text-[10px] font-mono" style="color: ${isActive ? 'var(--dm-accent)' : 'var(--dm-text-muted)'};">${count}</span>
              </button>
            `;
          }).join('')}
        </aside>

        <!-- Content Area -->
        <main class="flex-1 flex flex-col overflow-hidden" style="background: var(--dm-bg);">
          <!-- Category Tabs -->
          <div class="px-6 py-3 flex items-center justify-between gap-3 flex-wrap shrink-0" style="border-bottom: 1px solid var(--dm-border);">
            <div class="flex items-center gap-1.5 overflow-x-auto">
              ${categories.map((c) => `
                <button type="button" class="hub-cat-btn dm-tab-btn shrink-0 ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
                  <span>${c.label}</span>
                  <span class="text-[10px] font-mono" style="color: ${activeCategory === c.id ? 'var(--dm-accent)' : 'var(--dm-text-muted)'};">${c.count}</span>
                </button>
              `).join('')}
            </div>
            <div class="text-[11px]" style="color: var(--dm-text-secondary);">
              Showing <span class="text-white font-medium">${filtered.length}</span> resource${filtered.length === 1 ? '' : 's'}
            </div>
          </div>

          <!-- Resource Cards Grid -->
          <div class="flex-1 overflow-y-auto p-6">
            ${filtered.length === 0 ? `
              <div class="dm-empty-state max-w-md mx-auto mt-8 space-y-3">
                <i class="fas fa-book-open text-2xl" style="color: var(--dm-text-muted);"></i>
                <div class="text-sm font-semibold text-white">No learning materials found</div>
                <p class="text-xs leading-relaxed" style="color: var(--dm-text-secondary);">
                  Try clearing your search or switching subjects to explore all notes, coursebooks, and past papers.
                </p>
                <button type="button" id="hub-reset-filters-btn" class="dm-btn-secondary mt-2">
                  Reset Filters
                </button>
              </div>
            ` : `
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                ${filtered.map((item) => {
                  const typeLabel = item.category === 'notes' ? 'Class Note'
                    : item.category === 'revision' ? 'Coursebook'
                    : item.category === 'papers' ? 'Past Paper'
                    : 'Reference';
                  const typeIcon = item.category === 'notes' ? 'fa-note-sticky'
                    : item.category === 'revision' ? 'fa-book-open'
                    : item.category === 'papers' ? 'fa-file-pen'
                    : 'fa-compass';
                  return `
                    <article class="hub-resource-card dm-card dm-card-interactive p-4 flex flex-col justify-between gap-3" data-item-id="${esc(item.id)}">
                      <div class="space-y-2">
                        <div class="flex items-center justify-between gap-2">
                          <span class="dm-pill dm-pill-gold text-[10px]">
                            <i class="fas ${typeIcon} text-[9px]"></i> ${typeLabel}
                          </span>
                          <span class="text-[10px] font-medium" style="color: var(--dm-text-secondary);">${esc(item.subject)}</span>
                        </div>
                        <h3 class="text-sm font-semibold text-white leading-snug">${esc(item.title)}</h3>
                        <p class="text-xs leading-relaxed line-clamp-2" style="color: var(--dm-text-secondary);">${esc(item.summary)}</p>
                      </div>
                      <div class="flex items-center justify-between pt-2 text-[11px]" style="border-top: 1px solid var(--dm-border); color: var(--dm-text-muted);">
                        <span class="truncate">${esc(item.meta)}</span>
                        <span class="font-medium shrink-0 ml-2" style="color: var(--dm-accent);">Open <i class="fas fa-arrow-right text-[9px] ml-0.5"></i></span>
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </main>
      </div>
    `;

    attachBrowseEvents(filtered);
  }

  function attachBrowseEvents(filteredItems) {
    const searchInput = root.querySelector('#hub-search-input');
    searchInput?.addEventListener('input', (e) => {
      const pos = e.target.selectionStart || e.target.value.length;
      searchQuery = e.target.value;
      render();
      const el = root.querySelector('#hub-search-input');
      if (el) {
        el.focus();
        try { el.setSelectionRange(pos, pos); } catch (_) {}
      }
    });

    root.querySelector('#hub-search-clear')?.addEventListener('click', () => {
      searchQuery = '';
      render();
    });

    root.querySelector('#hub-reset-filters-btn')?.addEventListener('click', () => {
      searchQuery = '';
      activeSubject = 'All';
      activeCategory = 'all';
      render();
    });

    root.querySelector('#hub-new-note-btn')?.addEventListener('click', () => {
      if (window.dawamuOS?.openApp) {
        window.dawamuOS.openApp('docs');
      }
    });

    root.querySelectorAll('.hub-subject-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSubject = btn.getAttribute('data-subject') || 'All';
        render();
      });
    });

    root.querySelectorAll('.hub-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat') || 'all';
        render();
      });
    });

    root.querySelectorAll('.hub-resource-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-item-id');
        const item = filteredItems.find((x) => x.id === id);
        if (!item) return;

        if (item.category === 'revision' && item.bookRef) {
          openBookReader(item.bookRef);
        } else if (item.category === 'resources' && item.articleRef) {
          openArticleReader(item.articleRef);
        } else if (item.category === 'papers' && item.paperRef) {
          openPaperReader(item.paperRef);
        } else if (item.category === 'notes') {
          if (item.docRef && window.dawamuOS?.openApp) {
            window.dawamuOS.openApp('docs');
          } else if (item.vfsFile && window.dawamuOS?.openFile) {
            window.dawamuOS.openFile(item.vfsFile);
          }
        }
      });
    });
  }

  function attachReaderEvents() {
    root.querySelector('#hub-reader-back')?.addEventListener('click', () => {
      readerView = null;
      render();
    });

    root.querySelector('#hub-ask-ai-btn')?.addEventListener('click', () => {
      const subjId = mapSubjectToEduGuardId(readerView?.subject);
      if (window.dawamuOS?.openApp) {
        window.dawamuOS.openApp('eduguard', { initialTab: 'tutor', subjectId: subjId });
      }
    });

    root.querySelector('#hub-launch-diag-btn')?.addEventListener('click', () => {
      const subjId = mapSubjectToEduGuardId(readerView?.subject);
      if (window.dawamuOS?.openApp) {
        window.dawamuOS.openApp('eduguard', { initialTab: 'diagnostic', subjectId: subjId });
      }
    });

    root.querySelector('#hub-save-note-btn')?.addEventListener('click', () => {
      if (!readerView?.bookRef) return;
      stateStore.saveDocument(
        null,
        `${readerView.bookRef.title} — Study Summary`,
        `<h2>${esc(readerView.bookRef.title)}</h2><p>${esc(readerView.bookRef.summary)}</p>`
      );
      if (window.dawamuDialogs?.toast) {
        window.dawamuDialogs.toast('Saved summary to your Class Notes', 'success');
      }
    });

    root.querySelectorAll('.hub-reveal-answer-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        paperRevealed[qid] = !paperRevealed[qid];
        render();
      });
    });
  }

  const unsubscribe = stateStore.subscribe(() => {
    if (!readerView) render();
  });

  root.__dawamuAppController = {
    loadFromOptions(opts = {}) {
      if (opts.category) activeCategory = opts.category;
      if (opts.subject) activeSubject = normalizeSubject(opts.subject);
      if (opts.query !== undefined) searchQuery = opts.query;
      if (opts.bookId) {
        const book = BOOKS_844_CATALOG.find((b) => b.id === opts.bookId);
        if (book) {
          openBookReader(book);
          return;
        }
      }
      readerView = null;
      render();
    },
    onDestroy() {
      unsubscribe();
    }
  };

  if (options.bookId) {
    const book = BOOKS_844_CATALOG.find((b) => b.id === options.bookId);
    if (book) {
      openBookReader(book);
      return root;
    }
  }

  render();
  return root;
}
