// ---------------- Supabase ----------------
const SUPABASE_URL = 'https://kcoxoyxsmhttdcskvgmx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_f1ZJexdYYq7Bibi-X5D1MQ_hmCnCicm';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let authMode = 'login';
let currentUser = null;
let currentProject = null;
let editingCardId = null;
let projects = [];
let studyQueue = [];
let studyTotal = 0;
let studyFlipped = false;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('auth-form').addEventListener('submit', handleAuthSubmit);
  document.getElementById('close-auth-button').addEventListener('click', closeAuthScreen);
  document.getElementById('open-login-button').addEventListener('click', () => openAuthScreen('login'));
  document.getElementById('open-signup-button').addEventListener('click', () => openAuthScreen('signup'));
  document.getElementById('hero-start-button').addEventListener('click', () => openAuthScreen('signup'));
  document.getElementById('preview-project-button').addEventListener('click', () => openAuthScreen('login'));
  document.getElementById('auth-screen').addEventListener('click', (event) => {
    if (event.target.id === 'auth-screen') closeAuthScreen();
  });
  document.getElementById('auth-switch-button').addEventListener('click', toggleAuthMode);
  document.getElementById('logout-button').addEventListener('click', handleLogout);
  document.getElementById('home-button').addEventListener('click', showProjectsView);
  document.getElementById('create-project-button').addEventListener('click', () => {
    if (!currentUser) { openAuthScreen('login'); return; }
    openProjectModal();
  });
  document.getElementById('project-form').addEventListener('submit', createProject);
  document.getElementById('close-project-modal').addEventListener('click', closeProjectModal);
  document.getElementById('cancel-project-modal').addEventListener('click', closeProjectModal);
  document.getElementById('project-modal').addEventListener('click', (event) => {
    if (event.target.id === 'project-modal') closeProjectModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeProjectModal();
      closeAuthScreen();
    }
  });
  document.getElementById('back-to-projects').addEventListener('click', showProjectsView);
  document.getElementById('flashcard-form').addEventListener('submit', saveFlashcard);
  // Enter saves the vocabulary; Shift+Enter inserts a new line.
  document.getElementById('word-input').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    const form = document.getElementById('flashcard-form');
    if (form.requestSubmit) form.requestSubmit();
    else document.getElementById('save-card-button').click();
  });
  document.getElementById('vocabulary-image-input').addEventListener('change', handleScanImageSelected);
  document.getElementById('scan-image-button').addEventListener('click', scanVocabularyImage);
  document.getElementById('save-scanned-words-button').addEventListener('click', saveScannedVocabulary);
  document.getElementById('vocabulary-pdf-input').addEventListener('change', handlePdfSelected);
  document.getElementById('scan-pdf-button').addEventListener('click', scanVocabularyPdf);
  document.getElementById('cancel-edit-button').addEventListener('click', resetFlashcardForm);
  document.getElementById('delete-project-button').addEventListener('click', deleteCurrentProject);
  document.getElementById('start-study-button').addEventListener('click', startFlashcardStudy);
  document.getElementById('study-card').addEventListener('click', flipStudyCard);
  document.getElementById('study-wrong-button').addEventListener('click', () => answerStudyCard(false));
  document.getElementById('study-right-button').addEventListener('click', () => answerStudyCard(true));
  document.getElementById('exit-study-button').addEventListener('click', exitFlashcardStudy);

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      currentUser = session.user;
      showAuthenticatedApp(session.user);
      setTimeout(loadProjects, 0);
    } else {
      currentUser = null;
      currentProject = null;
      showAuthScreen();
    }
  });

  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      showAuthScreen();
      showAuthMessage('ไม่สามารถตรวจสอบสถานะ Login ได้ กรุณาลองใหม่', 'error');
      return;
    }
    if (data.session?.user) {
      currentUser = data.session.user;
      showAuthenticatedApp(data.session.user);
      loadProjects();
    } else {
      showAuthScreen();
    }
  });
});

// ---------------- Authentication ----------------
function showAuthenticatedApp(user) {
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('public-landing').hidden = true;
  document.getElementById('app-container').style.display = 'flex';
  document.body.classList.remove('auth-open');
  document.getElementById('user-email').textContent = user.email || 'ผู้ใช้';
}

function showAuthScreen() {
  document.getElementById('app-container').style.display = 'none';
  document.getElementById('public-landing').hidden = false;
  // Show the login modal automatically for signed-out visitors.
  // They can close it to view the public landing page.
  openAuthScreen('login');
}

function openAuthScreen(mode = 'login') {
  authMode = mode;
  updateAuthModeUI();
  document.getElementById('auth-screen').hidden = false;
  document.body.classList.add('auth-open');
  showAuthMessage('');
  setTimeout(() => document.getElementById('auth-email').focus(), 40);
}

function closeAuthScreen() {
  document.getElementById('auth-screen').hidden = true;
  document.body.classList.remove('auth-open');
}

function updateAuthModeUI() {
  const isSignup = authMode === 'signup';
  document.getElementById('auth-title').textContent = isSignup ? 'สร้างบัญชีใหม่' : 'ยินดีต้อนรับ';
  document.getElementById('auth-description').textContent = isSignup
    ? 'สมัครสมาชิกเพื่อสร้างคลังแฟลชการ์ดของคุณ'
    : 'เข้าสู่ระบบเพื่อเปิดโปรเจกต์แฟลชการ์ดของคุณ';
  document.getElementById('auth-submit').textContent = isSignup ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  document.getElementById('auth-password').autocomplete = isSignup ? 'new-password' : 'current-password';
  document.getElementById('auth-switch').firstChild.textContent = isSignup ? 'มีบัญชีอยู่แล้วใช่ไหม? ' : 'ยังไม่มีบัญชีใช่ไหม? ';
  document.getElementById('auth-switch-button').textContent = isSignup ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก';
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'signup' : 'login';
  updateAuthModeUI();
  showAuthMessage('');
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const button = document.getElementById('auth-submit');
  button.disabled = true;
  button.textContent = authMode === 'signup' ? 'กำลังสมัครสมาชิก...' : 'กำลังเข้าสู่ระบบ...';
  showAuthMessage('');

  try {
    if (authMode === 'signup') {
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session?.user) {
        showAuthMessage('สมัครสมาชิกแล้ว แต่ยังไม่มีเซสชัน กรุณาตรวจสอบว่าได้ปิด Confirm email ใน Supabase แล้ว', 'error');
      } else {
        showAuthMessage('สมัครสมาชิกสำเร็จ', 'success');
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      showAuthMessage('เข้าสู่ระบบสำเร็จ', 'success');
    }
  } catch (error) {
    showAuthMessage(getFriendlyAuthError(error), 'error');
  } finally {
    button.disabled = false;
    button.textContent = authMode === 'signup' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  }
}

async function handleLogout() {
  const { error } = await supabaseClient.auth.signOut();
  if (error) alert('ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง');
}

function showAuthMessage(message, type = '') {
  const element = document.getElementById('auth-message');
  element.textContent = message;
  element.className = 'auth-message' + (type ? ' ' + type : '');
}

function getFriendlyAuthError(error) {
  const message = (error?.message || '').toLowerCase();
  if (message.includes('invalid login credentials')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (message.includes('email not confirmed')) return 'บัญชีนี้ยังต้องยืนยันอีเมล กรุณาตรวจสอบ Confirm email ใน Supabase';
  if (message.includes('user already registered')) return 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ';
  if (message.includes('password')) return 'รหัสผ่านไม่ผ่านเงื่อนไข กรุณาตรวจสอบอีกครั้ง';
  if (message.includes('rate limit')) return 'ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
  return error?.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
}

// ---------------- Projects ----------------
async function loadProjects() {
  if (!currentUser) return;
  setMessage('projects-message', 'กำลังโหลดโปรเจกต์...');
  const { data, error } = await supabaseClient
    .from('flashcard_projects')
    .select('id, title, description, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    renderProjects([]);
    setMessage('projects-message', 'โหลดโปรเจกต์ไม่สำเร็จ: ' + explainDatabaseError(error), 'error');
    return;
  }

  projects = data || [];
  setMessage('projects-message', '');
  renderProjects(projects);
}

function renderProjects(items) {
  const list = document.getElementById('projects-list');
  const empty = document.getElementById('projects-empty');
  list.replaceChildren();
  empty.hidden = items.length > 0;

  items.forEach(project => {
    const card = document.createElement('article');
    card.className = 'project-card';

    const icon = document.createElement('div');
    icon.className = 'project-card-icon';
    icon.textContent = '▤';

    const title = document.createElement('h3');
    title.textContent = project.title;

    const description = document.createElement('p');
    description.textContent = project.description || 'ยังไม่มีคำอธิบาย';

    const openButton = document.createElement('button');
    openButton.type = 'button';
    openButton.className = 'project-open-button';
    openButton.textContent = 'เปิดโปรเจกต์ →';
    openButton.addEventListener('click', () => openProject(project));

    card.append(icon, title, description, openButton);
    list.appendChild(card);
  });
}

function openProjectModal() {
  const modal = document.getElementById('project-modal');
  modal.hidden = false;
  document.body.classList.add('modal-open');
  document.getElementById('project-form').reset();
  setProjectModalMessage('');
  setTimeout(() => document.getElementById('project-name-input').focus(), 30);
}

function closeProjectModal() {
  const modal = document.getElementById('project-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  document.getElementById('create-project-button').focus();
}

function setProjectModalMessage(message, type = '') {
  const element = document.getElementById('project-modal-message');
  element.textContent = message;
  element.className = 'modal-message' + (type ? ' ' + type : '');
}

async function createProject(event) {
  event.preventDefault();
  if (!currentUser) return;

  const titleInput = document.getElementById('project-name-input');
  const descriptionInput = document.getElementById('project-description-input');
  const cleanTitle = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  const button = document.getElementById('submit-project-button');

  if (!cleanTitle) {
    setProjectModalMessage('กรุณากรอกชื่อโปรเจกต์', 'error');
    titleInput.focus();
    return;
  }

  button.disabled = true;
  button.textContent = 'กำลังสร้าง...';
  setProjectModalMessage('');

  const { error } = await supabaseClient.from('flashcard_projects').insert({
    user_id: currentUser.id,
    title: cleanTitle,
    description: description.slice(0, 250)
  });

  if (error) {
    setProjectModalMessage('สร้างโปรเจกต์ไม่สำเร็จ: ' + explainDatabaseError(error), 'error');
    button.disabled = false;
    button.textContent = 'สร้างโปรเจกต์';
    return;
  }

  closeProjectModal();
  setMessage('projects-message', 'สร้างโปรเจกต์เรียบร้อยแล้ว', 'success');
  await loadProjects();
  button.disabled = false;
  button.textContent = 'สร้างโปรเจกต์';
}

async function openProject(project) {
  currentProject = project;
  editingCardId = null;
  document.getElementById('project-detail-view').classList.remove('study-mode');
  document.getElementById('study-panel').hidden = true;
  document.getElementById('project-vocabulary-area').hidden = false;
  document.getElementById('study-launch-panel').hidden = false;
  document.getElementById('projects-view').hidden = true;
  document.getElementById('project-detail-view').hidden = false;
  document.getElementById('current-project-title').textContent = project.title;
  document.getElementById('current-project-description').textContent = project.description || 'พื้นที่เก็บคำศัพท์ของคุณ';
  resetFlashcardForm();
  await loadFlashcards();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showProjectsView() {
  currentProject = null;
  resetFlashcardForm();
  document.getElementById('project-detail-view').hidden = true;
  document.getElementById('projects-view').hidden = false;
  loadProjects();
}

async function deleteCurrentProject() {
  if (!currentProject) return;
  const confirmed = confirm('ต้องการลบโปรเจกต์ "' + currentProject.title + '" และคำศัพท์ทั้งหมดในโปรเจกต์นี้หรือไม่? การลบไม่สามารถย้อนกลับได้');
  if (!confirmed) return;

  const { error } = await supabaseClient
    .from('flashcard_projects')
    .delete()
    .eq('id', currentProject.id);

  if (error) {
    alert('ลบโปรเจกต์ไม่สำเร็จ: ' + explainDatabaseError(error));
    return;
  }
  currentProject = null;
  document.getElementById('project-detail-view').hidden = true;
  document.getElementById('projects-view').hidden = false;
  await loadProjects();
}

// ---------------- Flashcards ----------------
async function loadFlashcards() {
  if (!currentProject) return;
  setMessage('flashcard-message', 'กำลังโหลดคำศัพท์...');
  const { data, error } = await supabaseClient
    .from('flashcards')
    .select('id, word, translation, created_at')
    .eq('project_id', currentProject.id)
    .order('created_at', { ascending: false });

  if (error) {
    renderFlashcards([]);
    setMessage('flashcard-message', 'โหลดคำศัพท์ไม่สำเร็จ: ' + explainDatabaseError(error), 'error');
    return;
  }

  renderFlashcards(data || []);
  setMessage('flashcard-message', '');
}

function renderFlashcards(cards) {
  const list = document.getElementById('flashcards-list');
  const empty = document.getElementById('flashcards-empty');
  list.replaceChildren();
  empty.hidden = cards.length > 0;
  document.getElementById('vocabulary-count').textContent = cards.length + ' คำ';

  cards.forEach(cardData => {
    const card = document.createElement('article');
    card.className = 'vocabulary-card';

    const content = document.createElement('div');
    content.className = 'vocabulary-content';
    const word = document.createElement('h4');
    word.textContent = cardData.word;
    const translation = document.createElement('p');
    translation.textContent = cardData.translation || 'ยังไม่ได้ใส่คำแปล';
    content.append(word, translation);

    const actions = document.createElement('div');
    actions.className = 'vocabulary-actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'small-action-button';
    editButton.textContent = 'แก้ไข';
    editButton.addEventListener('click', () => startEditCard(cardData));
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'small-action-button delete-action';
    deleteButton.textContent = 'ลบ';
    deleteButton.addEventListener('click', () => deleteFlashcard(cardData));
    actions.append(editButton, deleteButton);

    card.append(content, actions);
    list.appendChild(card);
  });
}

async function saveFlashcard(event) {
  event.preventDefault();
  if (!currentProject || !currentUser) return;

  const rawWords = document.getElementById('word-input').value.trim();
  const translation = document.getElementById('translation-input').value.trim();
  if (!rawWords) {
    setMessage('flashcard-message', 'กรุณากรอกคำศัพท์ภาษาอังกฤษ', 'error');
    return;
  }

  // Extract English vocabulary tokens. Whitespace, commas, and new lines
  // naturally separate words; apostrophes and hyphens inside words are kept.
  const words = rawWords.match(/[A-Za-z]+(?:['’\\-][A-Za-z]+)*/g) || [];
  if (!words.length) {
    setMessage('flashcard-message', 'ไม่พบคำศัพท์ภาษาอังกฤษ กรุณาตรวจสอบข้อความอีกครั้ง', 'error');
    return;
  }

  const wasEditing = Boolean(editingCardId);
  if (wasEditing && words.length > 1) {
    setMessage('flashcard-message', 'การแก้ไขรองรับครั้งละ 1 คำ กรุณาใส่คำเดียว', 'error');
    return;
  }
  if (!wasEditing && words.length > 1 && translation) {
    setMessage('flashcard-message', 'หากเพิ่มหลายคำ กรุณาเว้นช่องคำแปลไว้ ระบบจะแปลแยกให้แต่ละคำ', 'error');
    return;
  }

  const button = document.getElementById('save-card-button');
  button.disabled = true;
  button.textContent = words.length > 1 ? 'กำลังแปลและเพิ่มคำศัพท์...' : (wasEditing ? 'กำลังบันทึก...' : 'กำลังเพิ่ม...');

  try {
    if (wasEditing) {
      let finalTranslation = translation;
      if (!finalTranslation) {
        setMessage('flashcard-message', 'กำลังแปลคำศัพท์เป็นภาษาไทย...');
        finalTranslation = await translateEnglishToThai(words[0]);
      }
      const result = await supabaseClient.from('flashcards')
        .update({ word: words[0], translation: finalTranslation })
        .eq('id', editingCardId)
        .eq('project_id', currentProject.id);
      if (result.error) throw result.error;
    } else {
      // Save each vocabulary word as its own database row / flashcard.
      // This gives every word an independent card ID and study entry.
      for (let index = 0; index < words.length; index++) {
        const word = words[index];
        let wordTranslation = translation;
        if (words.length > 1 || !wordTranslation) {
          setMessage('flashcard-message', words.length > 1
            ? 'กำลังแปลคำที่ ' + (index + 1) + ' จาก ' + words.length + ': ' + word
            : 'กำลังแปลคำศัพท์เป็นภาษาไทย...');
          wordTranslation = await translateEnglishToThai(word);
        }

        const { error } = await supabaseClient.from('flashcards').insert({
          user_id: currentUser.id,
          project_id: currentProject.id,
          word,
          translation: wordTranslation
        });
        if (error) throw error;
      }
    }

    resetFlashcardForm();
    setMessage('flashcard-message', wasEditing
      ? 'แก้ไขคำศัพท์แล้ว'
      : 'บันทึก Flashcard ' + words.length + ' ใบเรียบร้อยแล้ว', 'success');
    await loadFlashcards();
  } catch (error) {
    setMessage('flashcard-message', 'บันทึกไม่สำเร็จ: ' + explainDatabaseError(error), 'error');
  } finally {
    button.disabled = false;
    button.textContent = editingCardId ? 'บันทึกการแก้ไข' : 'บันทึกคำศัพท์';
  }
}
function startEditCard(cardData) {
  editingCardId = cardData.id;
  document.getElementById('word-input').value = cardData.word;
  document.getElementById('translation-input').value = cardData.translation || '';
  document.getElementById('save-card-button').textContent = 'บันทึกการแก้ไข';
  document.getElementById('cancel-edit-button').hidden = false;
  document.getElementById('word-input').focus();
  document.querySelector('.add-card-panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetFlashcardForm() {
  editingCardId = null;
  const form = document.getElementById('flashcard-form');
  if (!form) return;
  form.reset();
  document.getElementById('save-card-button').textContent = 'บันทึกคำศัพท์';
  document.getElementById('cancel-edit-button').hidden = true;
}

async function deleteFlashcard(cardData) {
  if (!confirm('ต้องการลบคำศัพท์ "' + cardData.word + '" หรือไม่?')) return;
  const { error } = await supabaseClient.from('flashcards')
    .delete()
    .eq('id', cardData.id)
    .eq('project_id', currentProject.id);
  if (error) {
    setMessage('flashcard-message', 'ลบคำศัพท์ไม่สำเร็จ: ' + explainDatabaseError(error), 'error');
    return;
  }
  if (editingCardId === cardData.id) resetFlashcardForm();
  await loadFlashcards();
  setMessage('flashcard-message', 'ลบคำศัพท์แล้ว', 'success');
}

// ---------------- Image OCR vocabulary import ----------------
let selectedVocabularyImage = null;
let scanImageObjectUrl = null;

function handleScanImageSelected(event) {
  const file = event.target.files?.[0];
  const scanButton = document.getElementById('scan-image-button');
  const preview = document.getElementById('scan-image-preview');
  const review = document.getElementById('scan-review-area');
  document.getElementById('scan-status').textContent = '';
  review.hidden = true;
  if (!file) {
    selectedVocabularyImage = null;
    scanButton.disabled = true;
    preview.hidden = true;
    return;
  }
  if (!file.type.startsWith('image/')) {
    setScanStatus('กรุณาเลือกไฟล์รูปภาพ', true);
    event.target.value = '';
    return;
  }
  if (file.size > 12 * 1024 * 1024) {
    setScanStatus('รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกไฟล์ไม่เกิน 12 MB', true);
    event.target.value = '';
    return;
  }
  selectedVocabularyImage = file;
  if (scanImageObjectUrl) URL.revokeObjectURL(scanImageObjectUrl);
  scanImageObjectUrl = URL.createObjectURL(file);
  preview.src = scanImageObjectUrl;
  preview.hidden = false;
  scanButton.disabled = false;
  setScanStatus('เลือกรูปภาพแล้ว พร้อมสแกน');
}

async function scanVocabularyImage() {
  if (!selectedVocabularyImage) return;
  const button = document.getElementById('scan-image-button');
  const review = document.getElementById('scan-review-area');
  button.disabled = true;
  review.hidden = true;
  try {
    if (!window.Tesseract) throw new Error('โหลดระบบอ่านข้อความไม่สำเร็จ กรุณารีเฟรชหน้าเว็บแล้วลองใหม่');
    setScanStatus('กำลังเตรียมระบบอ่านภาษาอังกฤษและภาษาไทย...');
    const result = await Tesseract.recognize(selectedVocabularyImage, 'eng+tha', {
      logger: info => {
        if (info.status === 'recognizing text') {
          setScanStatus('กำลังอ่านภาษาอังกฤษและภาษาไทย ' + Math.round((info.progress || 0) * 100) + '%');
        } else if (info.status) {
          setScanStatus('กำลัง' + info.status + '...');
        }
      }
    });
    const parsed = extractEnglishVocabulary(result.data.text || '');
    if (!parsed.words.length) throw new Error('ไม่พบคำศัพท์ภาษาอังกฤษในรูป ลองใช้รูปที่ชัดขึ้น');
    document.getElementById('scanned-words-input').value = parsed.words.join('\n');
    review.hidden = false;
    setScanStatus('พบคำศัพท์ภาษาอังกฤษ ' + parsed.words.length + ' คำ · ข้ามข้อความภาษาไทย ตัวเลข และสัญลักษณ์แล้ว กรุณาตรวจสอบก่อนบันทึก');
    review.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    setScanStatus(error.message || 'สแกนรูปภาพไม่สำเร็จ', true);
  } finally {
    button.disabled = !selectedVocabularyImage;
  }
}
async function saveScannedVocabulary() {
  if (!currentProject || !currentUser) return;
  const input = document.getElementById('scanned-words-input');
  const words = extractEnglishVocabulary(input.value).words;
  if (!words.length) {
    setScanStatus('ไม่พบคำศัพท์ภาษาอังกฤษ กรุณาใส่คำศัพท์ภาษาอังกฤษอย่างน้อย 1 คำ', true);
    return;
  }
  const button = document.getElementById('save-scanned-words-button');
  button.disabled = true;
  let saved = 0;
  const failed = [];
  try {
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      setScanStatus('กำลังแปลและบันทึก ' + (i + 1) + ' / ' + words.length + ': ' + word);
      try {
        const translation = await translateEnglishToThai(word);
        const { error } = await supabaseClient.from('flashcards').insert({
          user_id: currentUser.id,
          project_id: currentProject.id,
          word,
          translation
        });
        if (error) throw error;
        saved++;
      } catch (error) {
        failed.push(word + ' (' + (error.message || 'บันทึกไม่สำเร็จ') + ')');
      }
    }
    await loadFlashcards();
    if (failed.length) {
      setScanStatus('บันทึกสำเร็จ ' + saved + ' คำ แต่ไม่สำเร็จ ' + failed.length + ' คำ: ' + failed.join(', '), true);
    } else {
      setScanStatus('บันทึกคำศัพท์สำเร็จ ' + saved + ' คำ · ระบบข้ามภาษาไทย ตัวเลข และสัญลักษณ์แล้ว');
      input.value = '';
      document.getElementById('scan-review-area').hidden = true;
      document.getElementById('vocabulary-image-input').value = '';
      selectedVocabularyImage = null;
      document.getElementById('scan-image-preview').hidden = true;
    }
  } finally {
    button.disabled = false;
  }
}
function setScanStatus(message, isError = false) {
  const status = document.getElementById('scan-status');
  status.textContent = message;
  status.classList.toggle('error', isError);
}

// Extract separate English vocabulary tokens only; ignore Thai text, numbers and symbols.
function extractEnglishVocabulary(rawText) {
  const matches = String(rawText || '').match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || [];
  const words = [];
  const seen = new Set();
  for (const match of matches) {
    const word = match.replace(/[’]/g, "'").replace(/^'+|'+$/g, '');
    if (word.length < 2 || !/^[A-Za-z]+(?:'[A-Za-z]+)*$/.test(word)) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
  }
  return { words };
}

// ---------------- GoodNotes PDF vocabulary import ----------------
let selectedVocabularyPdf = null;

function handlePdfSelected(event) {
  const file = event.target.files?.[0] || null;
  const button = document.getElementById('scan-pdf-button');
  const info = document.getElementById('pdf-file-info');
  const status = document.getElementById('pdf-scan-status');
  status.textContent = '';
  status.classList.remove('error');
  if (!file) {
    selectedVocabularyPdf = null;
    button.disabled = true;
    info.hidden = true;
    return;
  }
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    setPdfScanStatus('กรุณาเลือกไฟล์ PDF เท่านั้น', true);
    event.target.value = '';
    button.disabled = true;
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    setPdfScanStatus('ไฟล์มีขนาดใหญ่เกิน 25 MB กรุณาลดขนาดไฟล์ก่อน', true);
    event.target.value = '';
    button.disabled = true;
    return;
  }
  selectedVocabularyPdf = file;
  info.textContent = 'ไฟล์ที่เลือก: ' + file.name + ' (' + (file.size / 1024 / 1024).toFixed(1) + ' MB)';
  info.hidden = false;
  button.disabled = false;
  setPdfScanStatus('เลือกไฟล์แล้ว พร้อมอ่านคำศัพท์');
}

async function scanVocabularyPdf() {
  if (!selectedVocabularyPdf) return;
  const button = document.getElementById('scan-pdf-button');
  const review = document.getElementById('scan-review-area');
  button.disabled = true;
  review.hidden = true;
  try {
    if (!window.pdfjsLib) throw new Error('โหลดระบบอ่าน PDF ไม่สำเร็จ กรุณารีเฟรชหน้าเว็บ');
    if (!window.Tesseract) throw new Error('โหลดระบบอ่านข้อความไม่สำเร็จ กรุณารีเฟรชหน้าเว็บ');
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    setPdfScanStatus('กำลังเปิดไฟล์ PDF...');
    const buffer = await selectedVocabularyPdf.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
    if (pdf.numPages > 15) {
      throw new Error('ไฟล์นี้มี ' + pdf.numPages + ' หน้า ระบบรองรับครั้งละไม่เกิน 15 หน้า กรุณาแบ่งไฟล์ก่อน');
    }
    setPdfScanStatus('กำลังเตรียมระบบอ่านภาษาอังกฤษและภาษาไทย...');
    const worker = await Tesseract.createWorker('eng+tha', 1, {
      logger: info => {
        if (info.status === 'recognizing text') {
          setPdfScanStatus('กำลังอ่านภาษาอังกฤษและภาษาไทย ' + Math.round((info.progress || 0) * 100) + '%');
        }
      }
    });
    const allText = [];
    try {
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        setPdfScanStatus('กำลังอ่านหน้า ' + pageNumber + ' / ' + pdf.numPages + '...');
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 2.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d', { willReadFrequently: true });
        await page.render({ canvasContext: context, viewport }).promise;
        const result = await worker.recognize(canvas);
        if (result.data.text?.trim()) allText.push(result.data.text);
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
    } finally {
      await worker.terminate();
    }
    const parsed = extractEnglishVocabulary(allText.join('\n'));
    if (!parsed.words.length) throw new Error('ไม่พบคำศัพท์ภาษาอังกฤษใน PDF ลองใช้ไฟล์ที่คมชัดขึ้น');
    document.getElementById('scanned-words-input').value = parsed.words.join('\n');
    review.hidden = false;
    setPdfScanStatus('อ่านครบ ' + pdf.numPages + ' หน้า · พบคำศัพท์ภาษาอังกฤษ ' + parsed.words.length + ' คำ · ข้ามข้อความภาษาไทย ตัวเลข และสัญลักษณ์แล้ว กรุณาตรวจสอบก่อนบันทึก');
    review.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    setPdfScanStatus(error.message || 'อ่านไฟล์ PDF ไม่สำเร็จ', true);
  } finally {
    button.disabled = !selectedVocabularyPdf;
  }
}
function setPdfScanStatus(message, isError = false) {
  const status = document.getElementById('pdf-scan-status');
  status.textContent = message;
  status.classList.toggle('error', isError);
}

// ---------------- Translation ----------------
async function translateEnglishToThai(word) {
  const cleanWord = word.trim();
  if (!cleanWord) throw new Error('ไม่มีคำศัพท์ให้แปล');

  // ลอง MyMemory ก่อน แล้วใช้ Google Translate endpoint เป็นตัวสำรอง
  const providers = [
    async () => {
      const url = 'https://api.mymemory.translated.net/get?q=' +
        encodeURIComponent(cleanWord) + '&langpair=en|th';
      const response = await fetch(url);
      if (!response.ok) throw new Error('MyMemory unavailable');
      const data = await response.json();
      const translated = data?.responseData?.translatedText?.trim();
      if (data.responseStatus !== 200 || !translated ||
          translated.toLowerCase() === cleanWord.toLowerCase()) {
        throw new Error('MyMemory could not translate this word');
      }
      return translated;
    },
    async () => {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q=' +
        encodeURIComponent(cleanWord);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Google Translate unavailable');
      const data = await response.json();
      const translated = Array.isArray(data?.[0])
        ? data[0].map(part => part?.[0] || '').join('').trim()
        : '';
      if (!translated || translated.toLowerCase() === cleanWord.toLowerCase()) {
        throw new Error('Google Translate could not translate this word');
      }
      return translated;
    }
  ];

  let lastError;
  for (const provider of providers) {
    try {
      return await provider();
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error('แปลคำว่า "' + cleanWord + '" ไม่สำเร็จในขณะนี้ กรุณากรอกคำแปลเองแล้วลองอีกครั้ง');
}

// ---------------- Flashcard Study ----------------
function shuffleCards(cards) {
  const shuffled = [...cards];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

async function startFlashcardStudy() {
  const button = document.getElementById('start-study-button');
  const status = document.getElementById('study-status');
  if (!currentProject) {
    status.textContent = 'ไม่พบโปรเจกต์ กรุณากลับไปเลือกโปรเจกต์อีกครั้ง';
    status.classList.add('error');
    return;
  }

  button.disabled = true;
  button.textContent = 'กำลังเตรียม Flash card...';
  status.textContent = 'กำลังโหลดคำศัพท์ในโปรเจกต์';
  status.classList.remove('error');

  try {
    const { data, error } = await supabaseClient
      .from('flashcards')
      .select('id, word, translation')
      .eq('project_id', currentProject.id);

    if (error) throw error;
    if (!data?.length) {
      status.textContent = 'โปรเจกต์นี้ยังไม่มีคำศัพท์ กรุณาเพิ่มคำศัพท์ก่อน';
      status.classList.add('error');
      return;
    }

    // เติมคำแปลให้อัตโนมัติสำหรับคำศัพท์เก่าที่เคยบันทึกไว้โดยไม่มีคำแปล
    const missingTranslations = data.filter(card => !card.translation?.trim());
    for (let i = 0; i < missingTranslations.length; i++) {
      const card = missingTranslations[i];
      status.textContent = 'กำลังแปลคำศัพท์ที่ยังไม่มีคำแปล ' + (i + 1) + ' / ' + missingTranslations.length;
      const translation = await translateEnglishToThai(card.word);
      const { error: updateError } = await supabaseClient
        .from('flashcards')
        .update({ translation })
        .eq('id', card.id)
        .eq('project_id', currentProject.id);
      if (updateError) throw updateError;
      card.translation = translation;
    }

    studyQueue = shuffleCards(data);
    studyTotal = data.length;
    studyFlipped = false;
    const restartButton = document.getElementById('study-restart-button');
    if (restartButton) restartButton.hidden = true;
    document.getElementById('study-card').disabled = false;
    document.getElementById('study-launch-panel').hidden = true;
    document.getElementById('project-vocabulary-area').hidden = true;
    document.getElementById('project-detail-view').classList.add('study-mode');
    document.getElementById('study-panel').hidden = false;
    status.textContent = '';
    renderStudyCard();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (error) {
    status.textContent = 'เริ่มเล่นไม่สำเร็จ: ' + explainDatabaseError(error);
    status.classList.add('error');
  } finally {
    button.disabled = false;
    button.textContent = '▶ เริ่มเล่น Flash card';
  }
}

function renderStudyCard() {
  const cardElement = document.getElementById('study-card');
  const actions = document.getElementById('study-actions');
  if (!studyQueue.length) {
    showStudyCompletion();
    return;
  }
  studyFlipped = false;
  const card = studyQueue[0];
  document.getElementById('study-card-label').textContent = 'WORD';
  document.getElementById('study-card-word').textContent = card.word;
  document.getElementById('study-card-hint').textContent = 'แตะการ์ดเพื่อดูคำแปล';
  document.getElementById('study-progress').textContent = (studyTotal - studyQueue.length + 1) + ' / ' + studyTotal;
  document.getElementById('study-remaining').textContent = 'เหลืออีก ' + studyQueue.length + ' คำในรอบนี้';
  document.getElementById('study-progress-fill').style.width =
    ((studyTotal - studyQueue.length) / studyTotal * 100) + '%';
  actions.hidden = true;
  cardElement.classList.remove('is-flipped');
}

function flipStudyCard() {
  if (!studyQueue.length) return;
  const card = studyQueue[0];
  studyFlipped = !studyFlipped;
  document.getElementById('study-card-label').textContent = studyFlipped ? 'MEANING' : 'WORD';
  document.getElementById('study-card-word').textContent = studyFlipped ? card.translation : card.word;
  document.getElementById('study-card-hint').textContent = studyFlipped ? 'เลือกว่าคุณจำคำนี้ได้หรือไม่' : 'แตะการ์ดเพื่อดูคำแปล';
  document.getElementById('study-actions').hidden = !studyFlipped;
  document.getElementById('study-card').classList.toggle('is-flipped', studyFlipped);
}

function answerStudyCard(knewIt) {
  if (!studyFlipped || !studyQueue.length) return;
  const current = studyQueue.shift();
  if (!knewIt) studyQueue.push(current);
  renderStudyCard();
}

function showStudyCompletion() {
  document.getElementById('study-card-label').textContent = 'COMPLETED';
  document.getElementById('study-card-word').textContent = 'เก่งมาก!';
  document.getElementById('study-card-hint').textContent = 'ทบทวนครบทุกคำแล้ว';
  document.getElementById('study-progress').textContent = studyTotal + ' / ' + studyTotal;
  document.getElementById('study-remaining').textContent = 'คุณจำคำศัพท์ในโปรเจกต์นี้ได้ครบแล้ว';
  document.getElementById('study-progress-fill').style.width = '100%';
  document.getElementById('study-actions').hidden = true;
  const card = document.getElementById('study-card');
  card.disabled = true;
  const oldButton = document.getElementById('study-restart-button');
  if (!oldButton) {
    const restart = document.createElement('button');
    restart.type = 'button';
    restart.id = 'study-restart-button';
    restart.className = 'primary-button study-restart-button';
    restart.textContent = '↻ ทบทวนอีกครั้ง';
    restart.addEventListener('click', () => {
      card.disabled = false;
      startFlashcardStudy();
    });
    document.getElementById('study-panel').appendChild(restart);
  }
  document.getElementById('study-restart-button').hidden = false;
}

function exitFlashcardStudy() {
  studyQueue = [];
  document.getElementById('study-panel').hidden = true;
  document.getElementById('project-vocabulary-area').hidden = false;
  document.getElementById('study-launch-panel').hidden = false;
  document.getElementById('study-card').disabled = false;
  const restart = document.getElementById('study-restart-button');
  if (restart) restart.hidden = true;
}

// ---------------- Helpers ----------------
function setMessage(id, message, type = '') {
  const element = document.getElementById(id);
  if (!element) return;
  element.textContent = message;
  element.className = 'inline-message' + (type ? ' ' + type : '');
}

function explainDatabaseError(error) {
  const message = error?.message || '';
  if (message.includes('does not exist') || message.includes('schema cache')) {
    return 'ยังไม่ได้สร้างตารางฐานข้อมูล กรุณารัน SQL ที่ให้ไว้ในขั้นตอนตั้งค่า Supabase';
  }
  if (message.toLowerCase().includes('row-level security')) {
    return 'ระบบความปลอดภัยของฐานข้อมูลปฏิเสธรายการนี้ กรุณาตรวจสอบ SQL และ RLS policies';
  }
  return message || 'เกิดข้อผิดพลาด กรุณาลองใหม่';
}
