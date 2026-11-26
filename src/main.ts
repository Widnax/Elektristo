import './style.css'
import './quiz-note.css'
import { quizzes, type Question, type Quiz } from './quizzes'

type Profile = { points: number; bestStreak: number; answered: number; correct: number }
const STORAGE_KEY = 'elektristo-profile-v1'
const defaults: Profile = { points: 0, bestStreak: 0, answered: 0, correct: 0 }
let profile: Profile
try { profile = { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } }
catch { profile = { ...defaults } }
let activeQuiz: Quiz | null = null
let questionIndex = 0
let streak = 0
let selected = new Set<number>()
let soundEnabled = localStorage.getItem('elektristo-sound') !== 'off'
let answered = false
let lastCorrect = false
let sessionPoints = 0
let searchTerm = ''
let category = 'Tous'
let audio: AudioContext | null = null

const app = document.querySelector<HTMLDivElement>('#app')!
const categories = ['Tous', 'Prioritaire', 'CAP général', 'Bonus']
const levelName = (points: number) => points >= 800 ? 'Maître du tableau' : points >= 350 ? 'Électricien confirmé' : points >= 100 ? 'Apprenti autonome' : 'Apprenti électricien'
const levelProgress = (points: number) => {
  const next = points < 100 ? 100 : points < 350 ? 350 : points < 800 ? 800 : 1200
  const previous = points < 100 ? 0 : points < 350 ? 100 : points < 800 ? 350 : 800
  return { next, percent: Math.min(100, ((points - previous) / (next - previous)) * 100) }
}
const persist = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)) }
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
const sound = (good: boolean) => {
  if (!soundEnabled) return
  try {
    audio ??= new AudioContext()
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = 'sine'; oscillator.frequency.value = good ? 660 : 190
    gain.gain.setValueAtTime(0.06, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18)
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.18)
  } catch { /* Audio indisponible : l'application reste utilisable. */ }
}
const icon = (name: string) => {
  const paths: Record<string, string> = {
    bolt: '<path d="m13 2-3 8h7l-6 12 2-9H6l7-11Z"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5v15a2 2 0 0 1 2-2h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="m5 12 4 4L19 6"/>',
    sound: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8v4H8zM8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
    flame: '<path d="M8.5 14.5A4.5 4.5 0 0 0 13 19a4.5 4.5 0 0 0 4.5-4.5c0-3-2-4.5-2-7.5-2 1-3 3-3 4.5-1.5-1-2-3-2-5.5-3 2-5 5-5 8a7.5 7.5 0 0 0 15 0"/>',
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.bolt}</svg>`
}

function renderHome() {
  activeQuiz = null
  const progress = levelProgress(profile.points)
  const filtered = quizzes.filter(quiz => {
    const matchesText = `${quiz.title} ${quiz.subtitle} ${quiz.tags.join(' ')}`.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesText && (category === 'Tous' || (category === 'Prioritaire' ? quiz.priority : quiz.category === category))
  })
  app.innerHTML = `
    <header class="topbar"><a class="brand" href="#" aria-label="Elektristo, accueil">${icon('bolt')}<span>elektristo<span class="brand-dot">.</span></span></a><nav class="top-links"><a href="#quiz-list">Les quiz</a><a href="#sources">Sources</a></nav><button class="sound-toggle ${soundEnabled ? '' : 'muted'}" id="sound-toggle" aria-label="${soundEnabled ? 'Désactiver' : 'Activer'} le son">${icon('sound')}<span>${soundEnabled ? 'Son activé' : 'Son coupé'}</span></button></header>
    <main class="page-wrap">
      <section class="welcome"><div class="welcome-copy"><div class="eyebrow"><span class="pulse-dot"></span> TON ATELIER DE RÉVISION</div><h1>Le CAP en poche,<br><em>ça se prépare.</em></h1><p>Des quiz courts, des notions solides et un peu de pratique chaque jour. À toi de jouer.</p><a class="primary-button" href="#quiz-list">Choisir un quiz ${icon('arrow')}</a></div><div class="welcome-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="bulb">${icon('bolt')}</div><span class="art-label label-one">230 V</span><span class="art-label label-two">⚡ prêt à réviser</span><span class="art-spark spark-one">✳</span><span class="art-spark spark-two">·</span></div></section>
      <section class="stats-row" aria-label="Ta progression"><article class="stat-card score-stat"><div class="stat-icon">${icon('bolt')}</div><div><span class="stat-label">Mon score</span><strong>${profile.points}<small> pts</small></strong></div><span class="stat-decoration">✳</span></article><article class="stat-card"><div class="stat-icon streak-icon">${icon('flame')}</div><div><span class="stat-label">Meilleure série</span><strong>${profile.bestStreak}<small> réponses</small></strong></div></article><article class="level-card"><div class="level-head"><div><span class="stat-label">Mon niveau</span><strong>${levelName(profile.points)}</strong></div><span class="level-mark">${icon('bolt')}</span></div><div class="progress-track"><span style="width:${progress.percent}%"></span></div><div class="progress-caption"><span>${profile.points} pts</span><span>Prochain niveau · ${progress.next} pts</span></div></article></section>
      <section class="quiz-section" id="quiz-list"><div class="section-heading"><div><span class="eyebrow">FAIS TON CHOIX</span><h2>Quel sujet on révise ?</h2></div><span class="quiz-count">${filtered.length} quiz</span></div><label class="search-box">${icon('search')}<input id="quiz-search" type="search" placeholder="Ex. NF C 15-100, EPI, symboles…" value="${escapeHtml(searchTerm)}" aria-label="Rechercher parmi les quiz"><kbd>Ctrl K</kbd></label><div class="filter-row">${categories.map(item => `<button class="filter-chip ${category === item ? 'active' : ''}" data-category="${item}">${item === 'Prioritaire' ? '✦ ' : ''}${item}</button>`).join('')}</div><div class="quiz-grid">${filtered.length ? filtered.map(quizCard).join('') : '<p class="empty-state">Aucun quiz trouvé. Essaie un autre mot-clé.</p>'}</div></section>
      <section class="sources-section" id="sources"><div class="sources-copy"><span class="eyebrow">POUR ALLER PLUS LOIN</span><h2>Les bonnes sources,<br>toujours à portée de main.</h2><p>Les quiz aident à réviser, mais les textes officiels restent la référence. Vérifie leur édition en vigueur.</p></div><div class="source-links"><a href="https://www.boutique.afnor.org/" target="_blank" rel="noreferrer"><span class="source-icon">A</span><span><strong>Catalogue AFNOR</strong><small>Normes NF C 15-100, 14-100, 16-600</small></span>${icon('arrow')}</a><a href="https://eduscol.education.fr/" target="_blank" rel="noreferrer"><span class="source-icon school-icon">CAP</span><span><strong>Éducation nationale</strong><small>Référentiels et programmes de CAP</small></span>${icon('arrow')}</a><a href="https://www.inrs.fr/" target="_blank" rel="noreferrer"><span class="source-icon safety-icon">✚</span><span><strong>INRS</strong><small>Prévention et équipements de protection</small></span>${icon('arrow')}</a></div></section>
      <footer><a class="brand footer-brand" href="#">${icon('bolt')}<span>elektristo<span class="brand-dot">.</span></span></a><span>Réviser mieux, intervenir en sécurité.</span><span class="footer-note">Contenu pédagogique · Vérifie toujours les textes officiels</span></footer>
    </main>`
  document.querySelector('#sound-toggle')?.addEventListener('click', () => { soundEnabled = !soundEnabled; localStorage.setItem('elektristo-sound', soundEnabled ? 'on' : 'off'); renderHome() })
  document.querySelector<HTMLInputElement>('#quiz-search')?.addEventListener('input', event => { searchTerm = (event.target as HTMLInputElement).value; renderHome(); const input = document.querySelector<HTMLInputElement>('#quiz-search'); input?.focus(); input?.setSelectionRange(searchTerm.length, searchTerm.length) })
  document.querySelectorAll<HTMLButtonElement>('[data-category]').forEach(button => button.addEventListener('click', () => { category = button.dataset.category || 'Tous'; renderHome() }))
  document.querySelectorAll<HTMLButtonElement>('[data-quiz]').forEach(button => button.addEventListener('click', () => startQuiz(button.dataset.quiz!)))
  document.querySelectorAll<HTMLAnchorElement>('a[href="#"]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }))
  document.onkeydown = event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.querySelector<HTMLInputElement>('#quiz-search')?.focus() } }
}

function quizCard(quiz: Quiz) {
  const count = quiz.id === 'mixte' ? 8 : quiz.questions.length
  return `<article class="quiz-card ${quiz.tone}"><div class="card-top"><span class="quiz-icon">${icon(quiz.icon)}</span>${quiz.priority ? '<span class="priority-tag">À maîtriser</span>' : `<span class="question-total">${count} questions</span>`}</div><div class="card-copy"><span class="card-category">${quiz.category.toUpperCase()}</span><h3>${escapeHtml(quiz.title)}</h3><p>${escapeHtml(quiz.subtitle)}</p></div><div class="card-bottom"><span>${quiz.duration} min · ${count} questions</span><button data-quiz="${quiz.id}" aria-label="Lancer ${escapeHtml(quiz.title)}">${icon('arrow')}</button></div></article>`
}

function startQuiz(id: string) {
  if (id === 'mixte') {
    const pool = quizzes.filter(item => item.id !== 'mixte').flatMap(item => item.questions.map(question => ({ ...question, id: `${item.id}-${question.id}` })))
    activeQuiz = { ...quizzes.find(item => item.id === 'mixte')!, questions: pool.sort(() => Math.random() - 0.5).slice(0, 8) }
  } else activeQuiz = quizzes.find(item => item.id === id) || null
  if (!activeQuiz) return
  questionIndex = 0; streak = 0; selected = new Set(); answered = false; sessionPoints = 0
  renderQuestion()
}

function renderQuestion() {
  if (!activeQuiz) return renderHome()
  const question = activeQuiz.questions[questionIndex]
  const pct = Math.round((questionIndex / activeQuiz.questions.length) * 100)
  const multi = question.type === 'multi'
  const referenceNote = activeQuiz.reference ? `<div class="standard-note">Référence éditoriale : <a href="${escapeHtml(activeQuiz.reference.url)}" target="_blank" rel="noreferrer">${escapeHtml(activeQuiz.reference.edition)} · consultée le ${escapeHtml(activeQuiz.reference.checkedOn)}</a><br>Le texte officiel et les consignes de sécurité prévalent.</div>` : ''
  app.innerHTML = `<header class="quiz-topbar"><button class="back-button" id="quit-quiz" aria-label="Quitter le quiz">← <span>Quitter</span></button><a class="brand" href="#">${icon('bolt')}<span>elektristo<span class="brand-dot">.</span></span></a><span class="quiz-top-score">${icon('bolt')} ${profile.points} pts</span></header><main class="question-wrap"><div class="quiz-progress-line"><span style="width:${pct}%"></span></div><div class="question-meta"><span>${escapeHtml(activeQuiz.title)}</span><span>QUESTION ${questionIndex + 1} <i>/ ${activeQuiz.questions.length}</i></span></div><div class="question-card"><span class="question-type">${multi ? '☷  PLUSIEURS RÉPONSES' : question.type === 'numeric' ? '⌗  RÉPONSE NUMÉRIQUE' : '◉  UNE SEULE RÉPONSE'}</span><h1>${escapeHtml(question.prompt)}</h1>${question.image ? `<figure class="question-illustration"><img src="${escapeHtml(question.image.src)}" alt="${escapeHtml(question.image.alt)}">${question.image.caption ? `<figcaption>${escapeHtml(question.image.caption)}</figcaption>` : ''}</figure>` : ''}${question.type === 'numeric' ? renderNumeric(question) : `<div class="answer-list">${question.options!.map((option, index) => `<button class="answer-option ${selected.has(index) ? 'selected' : ''} ${answered && lastCorrect && question.correct.includes(index) ? 'correct' : ''} ${answered && selected.has(index) && !question.correct.includes(index) ? 'incorrect' : ''}" data-option="${index}" ${answered ? 'disabled' : ''}><span class="answer-letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(option)}</span><span class="answer-check">${answered && lastCorrect && question.correct.includes(index) ? '✓' : ''}</span></button>`).join('')}</div>`}${answered ? `<div class="explanation ${lastCorrect ? 'good' : 'try-again'}"><strong>${lastCorrect ? 'Bien joué !' : 'À retenir'}</strong><p>${escapeHtml(question.explanation)}</p></div>` : `<div class="question-hint">${multi ? 'Sélectionne toutes les réponses justes.' : question.type === 'numeric' ? 'Entre ta valeur, puis valide.' : 'Choisis la réponse qui te semble juste.'}</div>`}<div class="question-actions">${question.type === 'numeric' && !answered ? `<button class="text-action" id="open-calc">${icon('calculator')} Calculatrice</button>` : '<span></span>'}<button class="primary-button ${answered ? 'continue-button' : 'validate-button'}" id="question-action" ${!answered && selected.size === 0 ? 'disabled' : ''}>${answered ? questionIndex === activeQuiz.questions.length - 1 ? 'Voir mon résultat' : 'Continuer' : 'Valider ma réponse'} ${icon('arrow')}</button></div></div><div class="streak-note">${icon('flame')} ${streak > 1 ? `${streak} bonnes réponses d’affilée — multiplicateur ×${Math.min(streak, 5)}` : 'Enchaîne les bonnes réponses pour booster ton score'}</div>${referenceNote}</main>${!answered && question.type === 'numeric' ? '<div class="calc-modal hidden" id="calc-modal"><div class="calc-panel"><div class="calc-heading"><div><span class="eyebrow">OUTIL DE RÉVISION</span><h2>Calculatrice</h2></div><button class="calc-close" id="close-calc" aria-label="Fermer">×</button></div><input id="calc-display" value="" aria-label="Affichage calculatrice" readonly><div class="calc-keys">' + ['7','8','9','÷','4','5','6','×','1','2','3','−','C','0','.','+','⌫','=','(',')','√','%'].map(key => `<button data-key="${key}">${key}</button>`).join('') + '</div><button class="primary-button calc-use" id="use-calc">Utiliser le résultat</button></div></div>' : ''}`
  document.querySelector('#quit-quiz')?.addEventListener('click', renderHome)
  document.querySelectorAll<HTMLButtonElement>('[data-option]').forEach(button => button.addEventListener('click', () => { const index = Number(button.dataset.option); if (multi) selected.has(index) ? selected.delete(index) : selected.add(index); else selected = new Set([index]); renderQuestion() }))
  document.querySelector<HTMLInputElement>('#numeric-answer')?.addEventListener('input', event => { const input = event.target as HTMLInputElement; selected = input.value.trim() ? new Set([0]) : new Set(); document.querySelector<HTMLButtonElement>('#question-action')!.disabled = !input.value.trim() })
  document.querySelector('#question-action')?.addEventListener('click', () => { if (!answered) { submitAnswer(question); return } if (questionIndex === activeQuiz!.questions.length - 1) renderResults(); else { questionIndex++; selected = new Set(); answered = false; renderQuestion() } })
  document.querySelector('#open-calc')?.addEventListener('click', () => document.querySelector('#calc-modal')?.classList.remove('hidden'))
  document.querySelector('#close-calc')?.addEventListener('click', () => document.querySelector('#calc-modal')?.classList.add('hidden'))
  setupCalculator()
}

function renderNumeric(question: Question) { return `<div class="numeric-answer"><input id="numeric-answer" type="text" inputmode="decimal" placeholder="Ta réponse" ${answered ? 'disabled' : ''}><span>${escapeHtml(question.unit || '')}</span></div>` }
function isCorrect(question: Question) {
  if (question.type === 'numeric') { const input = document.querySelector<HTMLInputElement>('#numeric-answer'); return !!input && Math.abs(Number(input.value.replace(',', '.')) - (question.value ?? 0)) <= (question.tolerance ?? 0) }
  return selected.size === question.correct.length && question.correct.every(index => selected.has(index))
}
function submitAnswer(question: Question) {
  lastCorrect = isCorrect(question); answered = true; profile.answered++
  if (lastCorrect) { streak++; const multiplier = Math.min(streak, 5); const earned = 10 * multiplier; profile.points += earned; sessionPoints += earned; profile.correct++; profile.bestStreak = Math.max(profile.bestStreak, streak) }
  else streak = 0
  persist(); sound(lastCorrect); renderQuestion()
}

function setupCalculator() {
  const display = document.querySelector<HTMLInputElement>('#calc-display')
  if (!display) return
  document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.key!
    if (key === 'C') display.value = ''
    else if (key === '⌫') display.value = display.value.slice(0, -1)
    else if (key === '=') { try { display.value = calculate(display.value).toString() } catch { display.value = 'Erreur' } }
    else if (key === '√') { try { display.value = Math.sqrt(Number(display.value)).toString() } catch { display.value = 'Erreur' } }
    else display.value += ({ '×': '*', '÷': '/', '−': '-' } as Record<string, string>)[key] || key
  }))
  document.querySelector('#use-calc')?.addEventListener('click', () => { try { const input = document.querySelector<HTMLInputElement>('#numeric-answer')!; input.value = String(calculate(display.value)); input.dispatchEvent(new Event('input')); document.querySelector('#calc-modal')?.classList.add('hidden') } catch { display.value = 'Erreur' } })
}
function calculate(expression: string): number {
  let position = 0
  const skipSpaces = () => { while (/\s/.test(expression[position] || '') && position < expression.length) position++ }
  const parseFactor = (): number => {
    skipSpaces()
    if (expression[position] === '+') { position++; return parseFactor() }
    if (expression[position] === '-') { position++; return -parseFactor() }
    if (expression[position] === '(') {
      position++
      const value = parseExpression()
      skipSpaces()
      if (expression[position++] !== ')') throw new Error('Parenthèse manquante')
      return value
    }
    const start = position
    while (/[\d.]/.test(expression[position] || '') && position < expression.length) position++
    const number = Number(expression.slice(start, position))
    if (start === position || !Number.isFinite(number)) throw new Error('Nombre invalide')
    return number
  }
  const parseTerm = (): number => {
    let value = parseFactor()
    while (true) {
      skipSpaces()
      const operator = expression[position]
      if (!['*', '/', '%'].includes(operator)) return value
      position++
      const right = parseFactor()
      value = operator === '*' ? value * right : operator === '/' ? value / right : value % right
    }
  }
  const parseExpression = (): number => {
    let value = parseTerm()
    while (true) {
      skipSpaces()
      const operator = expression[position]
      if (operator !== '+' && operator !== '-') return value
      position++
      const right = parseTerm()
      value = operator === '+' ? value + right : value - right
    }
  }
  if (!expression.trim()) throw new Error('Expression invalide')
  const value = parseExpression()
  skipSpaces()
  if (position !== expression.length) throw new Error('Expression invalide')
  if (!Number.isFinite(value)) throw new Error('Calcul invalide')
  return Math.round(value * 100000) / 100000
}

function renderResults() {
  const quiz = activeQuiz!
  const accuracy = profile.answered ? Math.round((profile.correct / profile.answered) * 100) : 0
  app.innerHTML = `<header class="quiz-topbar"><a class="brand" href="#">${icon('bolt')}<span>elektristo<span class="brand-dot">.</span></span></a><span class="quiz-top-score">${icon('bolt')} ${profile.points} pts</span></header><main class="result-wrap"><div class="result-confetti">✳</div><span class="eyebrow">SESSION TERMINÉE</span><h1>Bien joué,<br><em>ça avance !</em></h1><p class="result-subtitle">Tu viens de réviser <strong>${escapeHtml(quiz.title)}</strong>. Chaque question te rapproche de l’examen.</p><div class="result-stats"><div><span>Score total</span><strong>${profile.points} <small>pts</small></strong></div><div><span>Réponses justes</span><strong>${profile.correct} <small>au total</small></strong></div><div><span>Meilleure série</span><strong>${profile.bestStreak} <small>🔥</small></strong></div></div><div class="result-actions"><button class="primary-button" id="again">Refaire ce quiz ${icon('arrow')}</button><button class="secondary-button" id="home">Retour à l’accueil</button></div><p class="result-footnote">Précision globale depuis le début : ${accuracy}% · Score gagné pendant cette session : ${sessionPoints} pts</p></main>`
  document.querySelector('#again')?.addEventListener('click', () => startQuiz(quiz.id))
  document.querySelector('#home')?.addEventListener('click', renderHome)
  document.querySelectorAll<HTMLAnchorElement>('a[href="#"]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); renderHome() }))
}

renderHome()
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
