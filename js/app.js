// ══════════════════════════════════════════════════════
//  CyberShield — منطق التطبيق الرئيسي
// ══════════════════════════════════════════════════════

// متغيرات الحالة
let empName = '', empDept = '', empCompanyCode = '', empCompanyName = '';
let currQ = 0, score = 0, answered = false, catResults = {};
let _adminData = null; // بيانات المدير الحالي

// ══════════════════════════════
//  أدوات مساعدة
// ══════════════════════════════
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showErr(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 5000);
}

function showSuccess(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
}

// توليد كود 6 أرقام عشوائي
function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ══════════════════════════════
//  تسجيل مدير جديد
// ══════════════════════════════
async function registerAdmin() {
  const { auth, db, createUserWithEmailAndPassword, doc, setDoc } = window._fb;

  const company = document.getElementById('reg-company').value.trim();
  const email   = document.getElementById('reg-email').value.trim();
  const pass    = document.getElementById('reg-pass').value;
  const pass2   = document.getElementById('reg-pass2').value;

  if (!company || !email || !pass) return showErr('reg-err', 'يرجى ملء جميع الحقول');
  if (pass.length < 8)            return showErr('reg-err', 'كلمة المرور 8 أحرف على الأقل');
  if (pass !== pass2)             return showErr('reg-err', 'كلمتا المرور غير متطابقتين');

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    const code = generateCode();

    // حفظ بيانات المدير في Firestore
    await setDoc(doc(db, 'users', cred.user.uid), {
      role: 'admin',
      company,
      email,
      code,
      createdAt: new Date().toISOString()
    });

    // إظهار الكود
    document.getElementById('reg-form').style.display = 'none';
    document.getElementById('gen-code').textContent = code;
    document.getElementById('code-reveal').style.display = 'block';
    showSuccess('reg-success', `✅ تم إنشاء حساب شركة "${company}" بنجاح`);

    _adminData = { uid: cred.user.uid, company, email, code, role: 'admin' };
    window._currentUser = _adminData;

  } catch (e) {
    const msgs = {
      'auth/email-already-in-use': 'البريد الإلكتروني مستخدم بالفعل',
      'auth/invalid-email': 'البريد الإلكتروني غير صحيح',
      'auth/weak-password': 'كلمة المرور ضعيفة جداً'
    };
    showErr('reg-err', msgs[e.code] || 'حدث خطأ، حاول مجدداً');
  }
}

function goToAdminDash() {
  document.getElementById('admin-company-name').textContent = _adminData.company;
  showScreen('admin-screen');
  renderAdmin();
}

// ══════════════════════════════
//  تسجيل دخول المدير
// ══════════════════════════════
async function loginAdmin() {
  const { auth, db, signInWithEmailAndPassword, doc, getDoc } = window._fb;

  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;

  if (!email || !pass) return showErr('login-err', 'يرجى ملء جميع الحقول');

  try {
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    const snap = await getDoc(doc(db, 'users', cred.user.uid));

    if (!snap.exists() || snap.data().role !== 'admin') {
      showErr('login-err', 'هذا الحساب غير مسجل كمدير');
      return;
    }

    _adminData = { uid: cred.user.uid, ...snap.data() };
    window._currentUser = _adminData;
    document.getElementById('admin-company-name').textContent = _adminData.company;
    showScreen('admin-screen');
    renderAdmin();

  } catch (e) {
    const msgs = {
      'auth/user-not-found': 'البريد الإلكتروني غير مسجل',
      'auth/wrong-password': 'كلمة المرور غير صحيحة',
      'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة'
    };
    showErr('login-err', msgs[e.code] || 'حدث خطأ، حاول مجدداً');
  }
}

// ══════════════════════════════
//  تسجيل دخول الموظف
// ══════════════════════════════
async function empLogin() {
  const { db, collection, query, where, getDocs } = window._fb;

  const name = document.getElementById('emp-name').value.trim();
  const dept = document.getElementById('emp-dept').value;
  const code = document.getElementById('emp-code').value.trim();

  if (!name)  return showErr('emp-err', 'يرجى إدخال اسمك الكامل');
  if (!dept)  return showErr('emp-err', 'يرجى اختيار القسم');
  if (!code || code.length !== 6) return showErr('emp-err', 'يرجى إدخال كود الشركة (6 أرقام)');

  try {
    // البحث عن الشركة بالكود
    const q = query(collection(db, 'users'), where('code', '==', code), where('role', '==', 'admin'));
    const snap = await getDocs(q);

    if (snap.empty) {
      return showErr('emp-err', 'كود الشركة غير صحيح. راجع مديرك للحصول على الكود الصحيح');
    }

    const adminDoc = snap.docs[0];
    empName = name;
    empDept = dept;
    empCompanyCode = code;
    empCompanyName = adminDoc.data().company;
    window._empAdminUid = adminDoc.id; // لحفظ النتيجة تحت مدير الشركة

    document.getElementById('intro-name-display').textContent = empName;
    document.getElementById('intro-company-display').textContent = empCompanyName;
    showScreen('intro-screen');

  } catch (e) {
    showErr('emp-err', 'حدث خطأ في التحقق. تأكد من اتصالك بالإنترنت');
  }
}

function empLogout() {
  empName = ''; empDept = ''; empCompanyCode = ''; empCompanyName = '';
  currQ = 0; score = 0;
  document.getElementById('emp-name').value = '';
  document.getElementById('emp-dept').value = '';
  document.getElementById('emp-code').value = '';
  showScreen('landing-screen');
}

async function adminLogout() {
  const { auth, signOut } = window._fb;
  await signOut(auth);
  _adminData = null;
  window._currentUser = null;
  showScreen('landing-screen');
}

// ══════════════════════════════
//  الاختبار
// ══════════════════════════════
function startQuiz() {
  currQ = 0; score = 0; answered = false; catResults = {};
  QS.forEach(q => { catResults[q.cat] = { r: 0, t: 0 }; });
  document.getElementById('quiz-name-display').textContent = empName;
  document.getElementById('q-total').textContent = QS.length;
  showScreen('quiz-screen');
  renderQ();
}

function renderQ() {
  const q = QS[currQ];
  const pct = Math.round((currQ / QS.length) * 100);
  document.getElementById('q-num').textContent = currQ + 1;
  document.getElementById('prog-fill').style.width = pct + '%';
  document.getElementById('live-score').textContent = score;

  const diffCls = q.diff === 'سهل' ? 'cat-easy' : q.diff === 'متوسط' ? 'cat-med' : 'cat-hard';

  document.getElementById('q-container').innerHTML = `
    <div class="q-card">
      <div class="cats-row">
        <span class="cat-chip cat-topic">${q.cat}</span>
        <span class="cat-chip ${diffCls}">${q.diff}</span>
      </div>
      <div style="height:.875rem"></div>
      <div class="scenario-label">السيناريو</div>
      <div class="scenario-box">${q.sc}</div>
      <div class="q-text">${q.q}</div>
      <div class="opts" id="opts">
        ${q.opts.map((o, i) => `
          <button class="opt-btn" onclick="doAnswer(${i})">
            <span class="opt-letter">${['أ','ب','ج','د'][i]})</span>
            <span>${o}</span>
          </button>`).join('')}
      </div>
      <div id="fb"></div>
      <div class="next-row" id="nrow" style="display:none">
        <button class="btn-next" onclick="nextQ()">
          ${currQ < QS.length - 1 ? 'السؤال التالي ←' : 'عرض النتيجة ←'}
        </button>
        <div class="score-live">الصحيح: <span>${score}</span> / ${currQ + 1}</div>
      </div>
    </div>`;
  answered = false;
}

function doAnswer(i) {
  if (answered) return;
  answered = true;
  const q = QS[currQ];
  const ok = i === q.c;
  if (ok) score++;
  catResults[q.cat].t++;
  if (ok) catResults[q.cat].r++;

  document.querySelectorAll('.opt-btn').forEach((b, idx) => {
    b.disabled = true;
    if (idx === i && ok)  b.classList.add('correct');
    else if (idx === i)   b.classList.add('wrong');
    else if (idx === q.c) b.classList.add('reveal');
  });

  document.getElementById('fb').innerHTML = `
    <div class="fb-box ${ok ? 'fb-good' : 'fb-bad'}">
      <div class="fb-title">${ok ? '// إجابة صحيحة ✓' : '// إجابة خاطئة ✗'}</div>
      ${ok ? q.good : q.bad}
    </div>`;
  document.getElementById('nrow').style.display = 'flex';
}

function nextQ() {
  currQ++;
  if (currQ >= QS.length) { showResult(); return; }
  renderQ();
}

// ══════════════════════════════
//  النتيجة + حفظ في Firebase
// ══════════════════════════════
async function showResult() {
  const pct = Math.round((score / QS.length) * 100);
  const ang = Math.round(pct * 3.6);
  let grade, gStyle, icon, msg;

  if (pct >= 87) {
    grade = 'خبير أمني'; icon = '🏆'; msg = 'أداء استثنائي! أنت خط الدفاع الأول في شركتك.';
    gStyle = 'background:rgba(0,255,136,0.15);color:#00ff88;border:1px solid rgba(0,255,136,0.3)';
  } else if (pct >= 67) {
    grade = 'موظف واعٍ'; icon = '👍'; msg = 'مستوى جيد. بعض الثغرات تحتاج تعزيزاً.';
    gStyle = 'background:rgba(0,212,255,0.15);color:#00d4ff;border:1px solid rgba(0,212,255,0.3)';
  } else if (pct >= 40) {
    grade = 'يحتاج تطوير'; icon = '⚠️'; msg = 'مستوى متوسط. ثغرات معرفية قد تُعرّض الشركة لمخاطر.';
    gStyle = 'background:rgba(255,170,0,0.15);color:#ffaa00;border:1px solid rgba(255,170,0,0.3)';
  } else {
    grade = 'خطر عالٍ'; icon = '🚨'; msg = 'مستوى منخفض. يُنصح بالتسجيل الفوري في برنامج التدريب.';
    gStyle = 'background:rgba(255,68,85,0.15);color:#ff4455;border:1px solid rgba(255,68,85,0.3)';
  }

  // توصيات
  const rec = [];
  Object.entries(catResults).forEach(([cat, v]) => {
    if (v.t > 0 && v.r < v.t) {
      const colorMap = {
        'التصيد الاحتيالي': '#ff4455',
        'الذكاء الاصطناعي': '#ff4455',
        'برامج الفدية': '#ffaa00',
        'الهندسة الاجتماعية': '#ffaa00',
        'كلمات المرور': '#00d4ff',
        'أمن الأجهزة': '#00d4ff',
        'أمن البيانات': '#00d4ff',
        'الاحتيال المالي': '#ff4455',
        'التحديثات والثغرات': '#ffaa00',
        'الاستجابة للحوادث': '#ffaa00',
        'أمن السحابة': '#ffaa00',
        'الخصوصية وسياسات العمل': '#00d4ff'
      };
      rec.push({ c: colorMap[cat] || '#ffaa00', t: `${cat}: راجع المفاهيم الأساسية وطبّق الإجراءات الصحيحة` });
    }
  });
  if (rec.length === 0) rec.push({ c: '#00ff88', t: 'أداء ممتاز في جميع المجالات! واصل الاطلاع على أحدث التهديدات' });

  // تفاصيل التصنيف
  const cats = Object.entries(catResults).filter(([, v]) => v.t > 0);
  const bkHTML = cats.map(([cat, v]) => {
    const p = Math.round((v.r / v.t) * 100);
    const col = p >= 75 ? '#00ff88' : p >= 50 ? '#00d4ff' : '#ff4455';
    return `<div class="bk">
      <div class="bk-label">${cat}</div>
      <div class="bk-val" style="color:${col}">${p}%</div>
      <div class="bk-bar"><div class="bk-fill" style="width:${p}%;background:${col}"></div></div>
    </div>`;
  }).join('');

  // ─── حفظ النتيجة في Firebase ───
  const entry = {
    name: empName,
    dept: empDept,
    score,
    pct,
    grade,
    companyCode: empCompanyCode,
    companyName: empCompanyName,
    adminUid: window._empAdminUid || '',
    date: new Date().toLocaleDateString('ar-SA'),
    timestamp: new Date().toISOString(),
    cats: JSON.parse(JSON.stringify(catResults))
  };

  document.getElementById('res-name-display').textContent = empName;
  document.getElementById('result-body').innerHTML = `
    <div id="save-indicator" class="saving-indicator">⏳ جار حفظ نتيجتك وإرسالها لمديرك...</div>
    <div class="result-top">
      <div class="result-ring" style="--ang:${ang}deg">
        <div class="result-pct">${pct}%</div>
      </div>
      <div class="result-grade" style="${gStyle}">${icon} ${grade}</div>
      <div class="result-msg">${msg}</div>
    </div>
    <div class="breakdown-grid">${bkHTML}</div>
    <div class="rec-list">
      <div class="rec-title">// توصيات مخصصة</div>
      ${rec.map(r => `<div class="rec-item">
        <div class="rec-dot" style="background:${r.c}"></div>
        <div>${r.t}</div>
      </div>`).join('')}
    </div>`;

  showScreen('result-screen');

  // حفظ في Firestore
  try {
    const { db, collection, addDoc } = window._fb;
    await addDoc(collection(db, 'results'), entry);
    const ind = document.getElementById('save-indicator');
    if (ind) ind.innerHTML = '✅ تم حفظ نتيجتك وإرسالها لمديرك بنجاح';
    if (ind) { ind.style.animation = 'none'; ind.style.color = 'var(--accent3)'; }
  } catch (e) {
    const ind = document.getElementById('save-indicator');
    if (ind) ind.innerHTML = '⚠️ تعذّر الحفظ التلقائي. سجّل نتيجتك يدوياً';
  }
}

// ══════════════════════════════
//  لوحة تحكم المدير
// ══════════════════════════════
async function renderAdmin() {
  const { db, collection, query, where, getDocs } = window._fb;
  if (!_adminData) return;

  document.getElementById('admin-body').innerHTML = '<div class="loading-state">⏳ جار تحميل النتائج...</div>';

  try {
    // جلب نتائج موظفي هذه الشركة فقط
    const q = query(
      collection(db, 'results'),
      where('companyCode', '==', _adminData.code)
    );
    const snap = await getDocs(q);
    const results = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    renderAdminUI(results);
    window._tableData = results;
    window._currentFilter = 'all';

  } catch (e) {
    document.getElementById('admin-body').innerHTML =
      '<div class="empty-state"><div class="empty-icon">⚠️</div><p>حدث خطأ في تحميل البيانات<br>تأكد من إعداد Firebase بشكل صحيح</p></div>';
  }
}

function renderAdminUI(results) {
  const total    = results.length;
  const avgPct   = total ? Math.round(results.reduce((a, e) => a + e.pct, 0) / total) : 0;
  const highRisk = results.filter(e => e.pct < 40).length;
  const experts  = results.filter(e => e.pct >= 87).length;

  // إحصاءات الأقسام
  const depts = {};
  results.forEach(e => {
    if (!depts[e.dept]) depts[e.dept] = { sum: 0, cnt: 0 };
    depts[e.dept].sum += e.pct;
    depts[e.dept].cnt++;
  });

  const deptBars = Object.entries(depts).map(([d, v]) => {
    const avg = Math.round(v.sum / v.cnt);
    return `<div class="dept-bar-wrap">
      <div class="dept-label">
        <span class="dept-label-name">${d}</span>
        <span class="dept-label-val">${avg}%</span>
      </div>
      <div class="dept-bar"><div class="dept-fill" style="width:${avg}%"></div></div>
    </div>`;
  }).join('');

  function scoreStyle(p) {
    return p >= 87 ? 'score-hi' : p >= 67 ? 'score-mid' : p >= 40 ? 'score-lo' : 'score-crit';
  }

  const rows = results.length === 0
    ? `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text2)">
        لا توجد نتائج بعد — شارك كود شركتك مع موظفيك للبدء
       </td></tr>`
    : results.map(e => `
      <tr>
        <td style="color:var(--text)">${e.name}</td>
        <td><span class="tag tag-dept">${e.dept}</span></td>
        <td><span class="score-badge ${scoreStyle(e.pct)}">${e.pct}%</span></td>
        <td><span style="font-size:12px;color:var(--text2)">${e.grade}</span></td>
        <td style="font-family:var(--mono);font-size:12px;color:var(--text2)">${e.score}/${QS.length}</td>
        <td style="font-size:12px;color:var(--text2)">${e.date}</td>
      </tr>`).join('');

  document.getElementById('admin-body').innerHTML = `
    <div class="admin-title-row">
      <div class="admin-title">📊 لوحة تحكم — ${_adminData.company}</div>
      <div class="admin-code-badge">كود الشركة: <span>${_adminData.code}</span></div>
    </div>
    <div class="admin-metrics">
      <div class="a-met accent">
        <div class="a-met-label">إجمالي الموظفين</div>
        <div class="a-met-val">${total}</div>
        <div class="a-met-sub">أكملوا الاختبار</div>
      </div>
      <div class="a-met">
        <div class="a-met-label">متوسط النتائج</div>
        <div class="a-met-val">${avgPct}%</div>
        <div class="a-met-sub">من 100%</div>
      </div>
      <div class="a-met warn">
        <div class="a-met-label">خطر عالٍ</div>
        <div class="a-met-val">${highRisk}</div>
        <div class="a-met-sub">يحتاجون تدريباً عاجلاً</div>
      </div>
      <div class="a-met green">
        <div class="a-met-label">خبراء أمنيون</div>
        <div class="a-met-val">${experts}</div>
        <div class="a-met-sub">نتيجة +87%</div>
      </div>
    </div>
    <div class="admin-grid">
      <div class="admin-card">
        <div class="admin-card-title">
          <span>// نتائج الموظفين</span>
          <div style="display:flex;gap:8px">
            <button class="export-btn" onclick="exportCSV()">⬇ تصدير CSV</button>
            <button class="export-btn" style="background:linear-gradient(135deg,var(--accent3),#00aa55)" onclick="renderAdmin()">↻ تحديث</button>
          </div>
        </div>
        <div class="filter-row">
          <input class="search-inp" id="search-inp" placeholder="بحث بالاسم أو القسم..." oninput="filterTable()">
          <button class="filter-btn on" onclick="filterBy('all',this)">الكل</button>
          <button class="filter-btn" onclick="filterBy('danger',this)">خطر</button>
          <button class="filter-btn" onclick="filterBy('good',this)">ممتاز</button>
        </div>
        <div style="overflow-x:auto">
          <table class="emp-table" id="emp-table">
            <thead>
              <tr>
                <th>الاسم</th><th>القسم</th><th>النتيجة</th>
                <th>التقييم</th><th>الدرجة</th><th>التاريخ</th>
              </tr>
            </thead>
            <tbody id="emp-tbody">${rows}</tbody>
          </table>
        </div>
      </div>
      <div class="admin-card">
        <div class="admin-card-title">// أداء الأقسام</div>
        ${deptBars || '<div style="color:var(--text2);font-size:13px;padding:1rem">لا توجد بيانات بعد</div>'}
      </div>
    </div>`;
}

function filterBy(type, btn) {
  window._currentFilter = type;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  renderTableRows();
}

function filterTable() { renderTableRows(); }

function renderTableRows() {
  const search = document.getElementById('search-inp')?.value.toLowerCase() || '';
  const data = window._tableData || [];
  const filtered = data.filter(e => {
    const matchSearch = e.name.includes(search) || e.dept.includes(search);
    const f = window._currentFilter;
    if (f === 'danger') return matchSearch && e.pct < 40;
    if (f === 'good')   return matchSearch && e.pct >= 87;
    return matchSearch;
  });

  function scoreStyle(p) {
    return p >= 87 ? 'score-hi' : p >= 67 ? 'score-mid' : p >= 40 ? 'score-lo' : 'score-crit';
  }

  document.getElementById('emp-tbody').innerHTML = filtered.length === 0
    ? `<tr><td colspan="6" style="text-align:center;padding:1.5rem;color:var(--text2)">لا توجد نتائج مطابقة</td></tr>`
    : filtered.map(e => `
      <tr>
        <td style="color:var(--text)">${e.name}</td>
        <td><span class="tag tag-dept">${e.dept}</span></td>
        <td><span class="score-badge ${scoreStyle(e.pct)}">${e.pct}%</span></td>
        <td><span style="font-size:12px;color:var(--text2)">${e.grade}</span></td>
        <td style="font-family:var(--mono);font-size:12px;color:var(--text2)">${e.score}/${QS.length}</td>
        <td style="font-size:12px;color:var(--text2)">${e.date}</td>
      </tr>`).join('');
}

function exportCSV() {
  const data = window._tableData || [];
  const rows = [
    ['الاسم', 'القسم', 'النتيجة %', 'التقييم', 'الدرجة', 'التاريخ'],
    ...data.map(e => [e.name, e.dept, e.pct, e.grade, `${e.score}/${QS.length}`, e.date])
  ];
  const csv = '\uFEFF' + rows.map(r => r.join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = `cybershield_results_${_adminData.company}_${new Date().toLocaleDateString('en')}.csv`;
  a.click();
}
