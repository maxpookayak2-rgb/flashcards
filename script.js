// ---------------- Supabase Authentication ----------------
const SUPABASE_URL = 'https://kcoxoyxsmhttdcskvgmx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_f1ZJexdYYq7Bibi-X5D1MQ_hmCnCicm';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let authMode = 'login';

document.addEventListener('DOMContentLoaded', () => {
  const authForm = document.getElementById('auth-form');
  const switchButton = document.getElementById('auth-switch-button');
  const logoutButton = document.getElementById('logout-button');

  authForm.addEventListener('submit', handleAuthSubmit);
  switchButton.addEventListener('click', toggleAuthMode);
  logoutButton.addEventListener('click', handleLogout);

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session?.user) showAuthenticatedApp(session.user);
    else showAuthScreen();
  });

  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      showAuthScreen();
      showAuthMessage('ไม่สามารถตรวจสอบสถานะการเข้าสู่ระบบได้ กรุณาลองใหม่', 'error');
      return;
    }
    if (data.session?.user) showAuthenticatedApp(data.session.user);
    else showAuthScreen();
  });
});

function showAuthenticatedApp(user) {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-container').style.display = 'flex';
  document.getElementById('user-email').textContent = user.email || 'ผู้ใช้';
}

function showAuthScreen() {
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('app-container').style.display = 'none';
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'signup' : 'login';
  const isSignup = authMode === 'signup';
  document.getElementById('auth-title').textContent = isSignup ? 'สร้างบัญชีใหม่' : 'ยินดีต้อนรับ';
  document.getElementById('auth-description').textContent = isSignup
    ? 'สมัครสมาชิกเพื่อสร้างคลังแฟลชการ์ดของคุณ'
    : 'เข้าสู่ระบบเพื่อเปิดโปรเจกต์แฟลชการ์ดของคุณ';
  document.getElementById('auth-submit').textContent = isSignup ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  document.getElementById('auth-password').autocomplete = isSignup ? 'new-password' : 'current-password';
  document.getElementById('auth-switch').firstChild.textContent = isSignup
    ? 'มีบัญชีอยู่แล้วใช่ไหม? '
    : 'ยังไม่มีบัญชีใช่ไหม? ';
  document.getElementById('auth-switch-button').textContent = isSignup ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก';
  showAuthMessage('');
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const submitButton = document.getElementById('auth-submit');

  submitButton.disabled = true;
  submitButton.textContent = authMode === 'signup' ? 'กำลังสมัครสมาชิก...' : 'กำลังเข้าสู่ระบบ...';
  showAuthMessage('');

  try {
    if (authMode === 'signup') {
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      if (error) throw error;

      if (data.session?.user) {
        showAuthMessage('สมัครสมาชิกสำเร็จ กำลังเข้าสู่ระบบ...', 'success');
      } else {
        showAuthMessage('สมัครสมาชิกแล้ว แต่ยังไม่มีเซสชัน กรุณาตรวจสอบการตั้งค่า Confirm email ใน Supabase', 'error');
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      showAuthMessage('เข้าสู่ระบบสำเร็จ', 'success');
    }
  } catch (error) {
    showAuthMessage(getFriendlyAuthError(error), 'error');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = authMode === 'signup' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  }
}

async function handleLogout() {
  const { error } = await supabaseClient.auth.signOut();
  if (error) alert('ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง');
}

function showAuthMessage(message, type = '') {
  const messageElement = document.getElementById('auth-message');
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.className = 'auth-message' + (type ? ' ' + type : '');
}

function getFriendlyAuthError(error) {
  const message = (error?.message || '').toLowerCase();
  if (message.includes('invalid login credentials')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (message.includes('email not confirmed')) return 'บัญชีนี้ยังต้องยืนยันอีเมล กรุณาตรวจสอบการตั้งค่าใน Supabase';
  if (message.includes('user already registered')) return 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ';
  if (message.includes('password')) return 'รหัสผ่านไม่ผ่านเงื่อนไข กรุณาตรวจสอบอีกครั้ง';
  if (message.includes('rate limit')) return 'ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
  return error?.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
}
