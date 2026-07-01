import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabase';

const SUBJECTS = ['English Language','Mathematics','Integrated Science','Social & Env. Studies','French','Arabic','Home Economics','Agriculture','Physical Education'];
const GRADES = ['Grade 7','Grade 8','Grade 9'];
const SECTIONS = ['Section A','Section B','Section C'];
const TERMS = ['Term 1','Term 2','Term 3'];

function gradeLetter(total) {
  if (total >= 80) return 'A';
  if (total >= 65) return 'B';
  if (total >= 50) return 'C';
  return 'D';
}
function remarkFor(letter) {
  return { A:'Excellent', B:'Very Good', C:'Good', D:'Needs Improvement' }[letter] || '';
}
function gradeColor(letter) {
  return { A:'#1d7a4f', B:'#1d6fa4', C:'#b45309', D:'#dc2626' }[letter] || '#666';
}

function useSchoolData() {
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [results, setResults] = useState([]);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [s, t, r, a] = await Promise.all([
      supabase.from('students').select('*'),
      supabase.from('teachers').select('*'),
      supabase.from('results').select('*'),
      supabase.from('admin_account').select('*').single(),
    ]);
    setStudents(s.data || []);
    setTeachers(t.data || []);
    setResults(r.data || []);
    setAdmin(a.data || null);
    setLoading(false);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  return { students, teachers, results, admin, loading, reload: loadAll };
}

function Toast({ msg, type, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3200); return () => clearTimeout(t); }, [onDone]);
  const bg = type === 'error' ? '#7f1d1d' : type === 'success' ? '#0c3823' : '#1c3328';
  return (
    <div style={{ background:bg, color:'#fff', padding:'13px 18px', borderRadius:10, fontSize:13.5, fontWeight:500, boxShadow:'0 12px 40px rgba(0,0,0,0.3)', marginBottom:8, minWidth:260 }}>
      {msg}
    </div>
  );
}
function Badge({ letter }) {
  const c = gradeColor(letter);
  return <span style={{ background:c+'18', color:c, fontWeight:700, fontSize:12, padding:'3px 9px', borderRadius:6, fontFamily:'monospace' }}>{letter}</span>;
}

export default function App() {
  const { students, teachers, results, admin, loading, reload } = useSchoolData();
  const [view, setView] = useState('landing');
  const [session, setSession] = useState(null);
  const [toasts, setToasts] = useState([]);

  const pushToast = (msg, type='') => setToasts(t => [...t, { id: Date.now()+Math.random(), msg, type }]);
  const popToast = (id) => setToasts(t => t.filter(x => x.id !== id));

  if (loading) {
    return (
      <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#0c3823', color:'#fff' }}>
        Loading school data…
      </div>
    );
  }

  return (
    <div style={{ fontFamily:"system-ui, sans-serif", minHeight:'100vh', background:'#f7fbf9' }}>
      <div style={{ position:'fixed', bottom:20, right:20, zIndex:9999, display:'flex', flexDirection:'column-reverse' }}>
        {toasts.map(t => <Toast key={t.id} msg={t.msg} type={t.type} onDone={() => popToast(t.id)} />)}
      </div>

      {view === 'landing' && <Landing onEnter={() => setView('login')} />}
      {view === 'login' && (
        <Login students={students} teachers={teachers} admin={admin} onBack={() => setView('landing')}
          onLogin={(role, payload) => { setSession({ role, ...payload }); setView(role); pushToast(`Welcome, ${payload.name || payload.username}!`, 'success'); }} />
      )}
      {view === 'student' && session && (
        <StudentDashboard student={session} results={results} onLogout={() => { setSession(null); setView('landing'); }} />
      )}
      {view === 'teacher' && session && (
        <TeacherDashboard teacher={session} students={students} results={results} reload={reload} onLogout={() => { setSession(null); setView('landing'); }} toast={pushToast} />
      )}
      {view === 'admin' && session && (
        <AdminDashboard students={students} teachers={teachers} results={results} reload={reload} onLogout={() => { setSession(null); setView('landing'); }} toast={pushToast} />
      )}
    </div>
  );
}

function Landing({ onEnter }) {
  return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(150deg,#0c3823,#155234)', display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
      <div style={{ textAlign:'center', maxWidth:520 }}>
        <div style={{ width:90, height:90, borderRadius:'50%', background:'linear-gradient(135deg,#d4a017,#f0c040)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 24px', fontSize:34, fontWeight:900, color:'#0c3823' }}>B</div>
        <h1 style={{ fontSize:34, fontWeight:900, color:'#fff', marginBottom:10 }}>Brimawa Upper Basic School</h1>
        <p style={{ color:'rgba(255,255,255,0.55)', fontSize:14, marginBottom:36 }}>Full Portal System — Students · Teachers · Administration</p>
        <button onClick={onEnter} style={{ background:'linear-gradient(135deg,#d4a017,#f0c040)', color:'#0c3823', fontWeight:700, fontSize:15, padding:'15px 36px', borderRadius:12, border:'none', cursor:'pointer' }}>
          Sign In →
        </button>
      </div>
    </div>
  );
}

function Login({ students, teachers, admin, onLogin, onBack }) {
  const [role, setRole] = useState('student');
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');

  const submit = () => {
    setErr('');
    const username = u.trim();
    const password = p.trim();
    if (!username || !password) { setErr('Please fill in both fields.'); return; }
    if (role === 'student') {
      const s = students.find(s => s.admission.toUpperCase() === username.toUpperCase() && s.password === password);
      if (!s) { setErr('Invalid admission number or password.'); return; }
      onLogin('student', s);
    } else if (role === 'teacher') {
      const t = teachers.find(t => t.username.toLowerCase() === username.toLowerCase() && t.password === password);
      if (!t) { setErr('Invalid teacher username or password.'); return; }
      onLogin('teacher', t);
    } else {
      if (admin && username.toLowerCase() === admin.username.toLowerCase() && password === admin.password) {
        onLogin('admin', { username });
      } else { setErr('Invalid admin credentials.'); }
    }
  };

  const placeholders = {
    student: { u: 'Admission No. e.g. BUBS/2024/001', demo: 'Demo: BUBS/2024/001 / student123' },
    teacher: { u: 'Teacher Username', demo: 'Demo: mrjarju / teach123' },
    admin:   { u: 'Admin Username', demo: 'Demo: principal / admin2026' },
  };

  return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(150deg,#0c3823,#155234)', display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
      <div style={{ background:'#fff', borderRadius:24, width:'100%', maxWidth:420, overflow:'hidden' }}>
        <div style={{ background:'linear-gradient(145deg,#155234,#0c3823)', padding:'32px 32px 24px', textAlign:'center' }}>
          <div style={{ width:60, height:60, borderRadius:'50%', background:'linear-gradient(135deg,#d4a017,#f0c040)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 14px', fontSize:24, fontWeight:900, color:'#0c3823' }}>B</div>
          <h2 style={{ color:'#fff', fontSize:19, fontWeight:700 }}>Portal Sign In</h2>
        </div>
        <div style={{ padding:28 }}>
          <div style={{ display:'flex', gap:6, background:'#edf4f0', padding:5, borderRadius:10, marginBottom:22 }}>
            {['student','teacher','admin'].map(r => (
              <button key={r} onClick={() => { setRole(r); setErr(''); setU(''); setP(''); }}
                style={{ flex:1, padding:'9px 0', borderRadius:7, border:'none', fontSize:12.5, fontWeight:600, textTransform:'capitalize', cursor:'pointer',
                  background: role===r ? '#0c3823' : 'transparent', color: role===r ? '#fff' : '#4a6355' }}>
                {r}
              </button>
            ))}
          </div>
          {err && <div style={{ background:'#fef2f2', color:'#dc2626', border:'1px solid #fecaca', padding:'10px 14px', borderRadius:8, fontSize:13, marginBottom:16 }}>⚠️ {err}</div>}
          <label style={{ display:'block', fontSize:11, fontWeight:700, color:'#4a6355', marginBottom:7 }}>{role === 'student' ? 'Admission Number' : 'Username'}</label>
          <input value={u} onChange={e=>setU(e.target.value)} placeholder={placeholders[role].u}
            style={{ width:'100%', padding:'12px 14px', border:'1.5px solid #c8dbd2', borderRadius:9, fontSize:14, marginBottom:16, outline:'none', boxSizing:'border-box' }} />
          <label style={{ display:'block', fontSize:11, fontWeight:700, color:'#4a6355', marginBottom:7 }}>Password</label>
          <input type="password" value={p} onChange={e=>setP(e.target.value)} onKeyDown={e=>e.key==='Enter'&&submit()} placeholder="Enter your password"
            style={{ width:'100%', padding:'12px 14px', border:'1.5px solid #c8dbd2', borderRadius:9, fontSize:14, marginBottom:20, outline:'none', boxSizing:'border-box' }} />
          <button onClick={submit} style={{ width:'100%', background:'linear-gradient(135deg,#0c3823,#155234)', color:'#fff', fontWeight:700, fontSize:14.5, padding:14, borderRadius:9, border:'none', cursor:'pointer' }}>
            Sign In →
          </button>
          <div style={{ background:'#edf4f0', borderRadius:8, padding:'12px 14px', fontSize:12, color:'#4a6355', marginTop:18 }}>{placeholders[role].demo}</div>
          <div onClick={onBack} style={{ textAlign:'center', marginTop:16, fontSize:13, color:'#8aaa98', cursor:'pointer' }}>← Back</div>
        </div>
      </div>
    </div>
  );
}

function StudentDashboard({ student, results, onLogout }) {
  const [term, setTerm] = useState('Term 3');
  const rows = results
    .filter(r => r.admission === student.admission && r.term === term)
    .map(r => {
      const total = r.ca + r.exam;
      return { subject: r.subject, ca: r.ca, ex: r.exam, total, grade: gradeLetter(total) };
    });
  const avg = rows.length ? (rows.reduce((a,r)=>a+r.total,0) / rows.length).toFixed(1) : null;

  return (
    <div style={{ minHeight:'100vh' }}>
      <TopBar title="Student Portal" subtitle={student.name} onLogout={onLogout} />
      <div style={{ maxWidth:900, margin:'0 auto', padding:'32px 24px' }}>
        <div style={{ display:'flex', gap:8, marginBottom:24 }}>
          {TERMS.map(t => (
            <button key={t} onClick={() => setTerm(t)} style={{
              padding:'10px 22px', borderRadius:9, border:'none', fontWeight:600, fontSize:13.5, cursor:'pointer',
              background: term===t ? '#0c3823' : '#edf4f0', color: term===t ? '#fff' : '#4a6355'
            }}>{t}</button>
          ))}
        </div>
        <div style={{ background:'#fff', borderRadius:16, border:'1px solid #c8dbd2', overflow:'hidden' }}>
          <div style={{ background:'#0c3823', padding:'20px 28px', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:12 }}>
            <div>
              <h3 style={{ color:'#fff', fontSize:17, marginBottom:2 }}>{term} Report Card</h3>
              <p style={{ fontSize:12.5, color:'rgba(255,255,255,0.5)' }}>{student.grade} · {student.section} · {student.admission}</p>
            </div>
            <div style={{ textAlign:'right' }}>
              <div style={{ fontSize:28, fontWeight:900, color:'#f0c040' }}>{avg ? avg+'%' : '—'}</div>
              <div style={{ fontSize:10.5, color:'rgba(255,255,255,0.4)' }}>Average</div>
            </div>
          </div>
          {rows.length === 0 ? (
            <div style={{ padding:'48px 28px', textAlign:'center', color:'#8aaa98' }}>No results published for {term} yet.</div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr style={{ background:'#edf4f0' }}>
                {['Subject','CA (40)','Exam (60)','Total','Grade','Remarks'].map(h=>(
                  <th key={h} style={{ padding:'12px 20px', textAlign: h==='Subject'?'left':'center', fontSize:11, fontWeight:700, color:'#8aaa98' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.subject}>
                    <td style={{ padding:'13px 20px', borderBottom:'1px solid #edf4f0', fontWeight:600 }}>{r.subject}</td>
                    <td style={{ padding:'13px 20px', borderBottom:'1px solid #edf4f0', textAlign:'center' }}>{r.ca}</td>
                    <td style={{ padding:'13px 20px', borderBottom:'1px solid #edf4f0', textAlign:'center' }}>{r.ex}</td>
                    <td style={{ padding:'13px 20px', borderBottom:'1px solid #edf4f0', textAlign:'center', fontWeight:700 }}>{r.total}</td>
                    <td style={{ padding:'13px 20px', borderBottom:'1px solid #edf4f0', textAlign:'center' }}><Badge letter={r.grade} /></td>
                    <td style={{ padding:'13px 20px', borderBottom:'1px solid #edf4f0', textAlign:'center', fontSize:12.5, color:'#8aaa98' }}>{remarkFor(r.grade)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function TeacherDashboard({ teacher, students, results, reload, onLogout, toast }) {
  const [term, setTerm] = useState('Term 1');
  const [subject, setSubject] = useState(teacher.subjects[0]);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const next = {};
    students.forEach(s => {
      const existing = results.find(r => r.admission === s.admission && r.term === term && r.subject === subject);
      next[s.admission] = existing ? { ca: existing.ca, ex: existing.exam } : { ca:'', ex:'' };
    });
    setDraft(next);
  }, [term, subject, students, results]);

  const setVal = (admission, field, val) => {
    const num = val === '' ? '' : Math.max(0, Math.min(field==='ca'?40:60, Number(val)||0));
    setDraft(d => ({ ...d, [admission]: { ...d[admission], [field]: num } }));
  };

  const saveAll = async () => {
    setSaving(true);
    let count = 0;
    for (const [admission, sc] of Object.entries(draft)) {
      if (sc.ca === '' && sc.ex === '') continue;
      const { error } = await supabase.from('results').upsert({
        admission, term, subject,
        ca: Number(sc.ca)||0, exam: Number(sc.ex)||0
      }, { onConflict: 'admission,term,subject' });
      if (!error) count++;
    }
    await reload();
    setSaving(false);
    toast(`Saved ${count} scores for ${subject} — ${term}`, 'success');
  };

  return (
    <div style={{ minHeight:'100vh' }}>
      <TopBar title="Teacher Portal" subtitle={teacher.name} onLogout={onLogout} />
      <div style={{ maxWidth:900, margin:'0 auto', padding:'32px 24px' }}>
        <div style={{ display:'flex', gap:16, marginBottom:24, flexWrap:'wrap' }}>
          <div>
            <label style={lbl}>Subject</label>
            <select value={subject} onChange={e=>setSubject(e.target.value)} style={sel}>
              {teacher.subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Term</label>
            <select value={term} onChange={e=>setTerm(e.target.value)} style={sel}>
              {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div style={{ background:'#fff', borderRadius:16, border:'1px solid #c8dbd2', overflow:'hidden' }}>
          <div style={{ background:'#0c3823', padding:'16px 24px', color:'#fff', fontWeight:600, fontSize:14 }}>
            Enter scores: {subject} · {term}
          </div>
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <thead><tr style={{ background:'#edf4f0' }}>
              <th style={th}>Student</th><th style={th}>Admission No.</th><th style={{...th,textAlign:'center'}}>CA (max 40)</th><th style={{...th,textAlign:'center'}}>Exam (max 60)</th><th style={{...th,textAlign:'center'}}>Total</th>
            </tr></thead>
            <tbody>
              {students.map(s => {
                const v = draft[s.admission] || { ca:'', ex:'' };
                const total = (Number(v.ca)||0) + (Number(v.ex)||0);
                return (
                  <tr key={s.admission}>
                    <td style={td}>{s.name}</td>
                    <td style={{...td, fontFamily:'monospace', fontSize:12.5, color:'#8aaa98'}}>{s.admission}</td>
                    <td style={{...td, textAlign:'center'}}><input type="number" value={v.ca} onChange={e=>setVal(s.admission,'ca',e.target.value)} style={inp} /></td>
                    <td style={{...td, textAlign:'center'}}><input type="number" value={v.ex} onChange={e=>setVal(s.admission,'ex',e.target.value)} style={inp} /></td>
                    <td style={{...td, textAlign:'center', fontWeight:700}}>{v.ca!==''||v.ex!==''? total : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ padding:'18px 24px', background:'#f7fbf9', borderTop:'1px solid #edf4f0', display:'flex', justifyContent:'flex-end' }}>
            <button onClick={saveAll} disabled={saving} style={{ background:'#0c3823', color:'#fff', fontWeight:700, padding:'12px 28px', borderRadius:9, border:'none', cursor:'pointer', opacity: saving?0.6:1 }}>
              {saving ? 'Saving…' : '💾 Save All Scores'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const lbl = { display:'block', fontSize:11, fontWeight:700, color:'#4a6355', marginBottom:6 };
const sel = { padding:'10px 14px', borderRadius:8, border:'1.5px solid #c8dbd2', fontSize:13.5, minWidth:200 };
const th = { padding:'12px 20px', textAlign:'left', fontSize:11, fontWeight:700, color:'#8aaa98' };
const td = { padding:'10px 20px', borderBottom:'1px solid #edf4f0', fontSize:13.5 };
const inp = { width:64, padding:'7px 8px', borderRadius:6, border:'1.5px solid #c8dbd2', textAlign:'center', fontSize:13.5 };

function AdminDashboard({ students, teachers, results, reload, onLogout, toast }) {
  const [tab, setTab] = useState('students');
  const [newStudent, setNewStudent] = useState({ name:'', grade:'Grade 7', section:'Section A' });
  const [newTeacher, setNewTeacher] = useState({ name:'', subjects:[] });

  const addStudent = async () => {
    if (!newStudent.name.trim()) { toast('Enter a student name','error'); return; }
    const nextNum = (students.length + 1).toString().padStart(3,'0');
    const admission = `BUBS/2024/${nextNum}`;
    const password = 'student' + Math.floor(100+Math.random()*900);
    const { error } = await supabase.from('students').insert({
      id: 'BUBS-'+nextNum, admission, name: newStudent.name.trim(), password, grade: newStudent.grade, section: newStudent.section
    });
    if (!error) {
      await reload();
      toast(`Added ${newStudent.name} — login: ${admission} / ${password}`, 'success');
      setNewStudent({ name:'', grade:'Grade 7', section:'Section A' });
    } else {
      toast('Error adding student: ' + error.message, 'error');
    }
  };

  const removeStudent = async (admission) => {
    const { error } = await supabase.from('students').delete().eq('admission', admission);
    if (!error) { await reload(); toast('Student removed', 'success'); }
  };

  const toggleSubject = (subj) => {
    setNewTeacher(t => ({ ...t, subjects: t.subjects.includes(subj) ? t.subjects.filter(s=>s!==subj) : [...t.subjects, subj] }));
  };

  const addTeacher = async () => {
    if (!newTeacher.name.trim() || newTeacher.subjects.length===0) { toast('Enter name and at least one subject','error'); return; }
    const username = newTeacher.name.trim().toLowerCase().replace(/[^a-z]/g,'').slice(0,10) || 'teacher'+teachers.length;
    const password = 'teach' + Math.floor(100+Math.random()*900);
    const { error } = await supabase.from('teachers').insert({
      id: 'T-'+(teachers.length+1).toString().padStart(3,'0'), username, password, name: newTeacher.name.trim(), subjects: newTeacher.subjects
    });
    if (!error) {
      await reload();
      toast(`Added ${newTeacher.name} — login: ${username} / ${password}`, 'success');
      setNewTeacher({ name:'', subjects:[] });
    } else {
      toast('Error adding teacher: ' + error.message, 'error');
    }
  };

  const removeTeacher = async (username) => {
    const { error } = await supabase.from('teachers').delete().eq('username', username);
    if (!error) { await reload(); toast('Teacher removed', 'success'); }
  };

  return (
    <div style={{ minHeight:'100vh' }}>
      <TopBar title="Admin Portal" subtitle="Principal's Office" onLogout={onLogout} />
      <div style={{ maxWidth:1000, margin:'0 auto', padding:'32px 24px' }}>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16, marginBottom:28 }}>
          <Stat label="Total Students" value={students.length} />
          <Stat label="Total Teachers" value={teachers.length} />
          <Stat label="Result Records" value={results.length} />
        </div>
        <div style={{ display:'flex', gap:8, marginBottom:24 }}>
          {['students','teachers','results'].map(t => (
            <button key={t} onClick={()=>setTab(t)} style={{
              padding:'10px 20px', borderRadius:9, border:'none', fontWeight:600, fontSize:13, cursor:'pointer', textTransform:'capitalize',
              background: tab===t?'#0c3823':'#edf4f0', color: tab===t?'#fff':'#4a6355'
            }}>{t}</button>
          ))}
        </div>
        {tab === 'students' && (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:20 }}>
            <Panel title="All Students">
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead><tr style={{background:'#edf4f0'}}><th style={th}>Name</th><th style={th}>Admission</th><th style={th}>Grade</th><th style={th}>Password</th><th style={th}></th></tr></thead>
                <tbody>
                  {students.map(s => (
                    <tr key={s.admission}>
                      <td style={td}>{s.name}</td>
                      <td style={{...td, fontFamily:'monospace', fontSize:12}}>{s.admission}</td>
                      <td style={td}>{s.grade}, {s.section}</td>
                      <td style={{...td, fontFamily:'monospace', fontSize:12, color:'#8aaa98'}}>{s.password}</td>
                      <td style={td}><button onClick={()=>removeStudent(s.admission)} style={delBtn}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="+ Add Student">
              <label style={lbl}>Full Name</label>
              <input value={newStudent.name} onChange={e=>setNewStudent(s=>({...s,name:e.target.value}))} style={{...sel,width:'100%',marginBottom:14,boxSizing:'border-box'}} placeholder="e.g. Omar Bah" />
              <label style={lbl}>Grade</label>
              <select value={newStudent.grade} onChange={e=>setNewStudent(s=>({...s,grade:e.target.value}))} style={{...sel,width:'100%',marginBottom:14,boxSizing:'border-box'}}>
                {GRADES.map(g=><option key={g}>{g}</option>)}
              </select>
              <label style={lbl}>Section</label>
              <select value={newStudent.section} onChange={e=>setNewStudent(s=>({...s,section:e.target.value}))} style={{...sel,width:'100%',marginBottom:18,boxSizing:'border-box'}}>
                {SECTIONS.map(s=><option key={s}>{s}</option>)}
              </select>
              <button onClick={addStudent} style={primaryBtn}>Add Student</button>
            </Panel>
          </div>
        )}
        {tab === 'teachers' && (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:20 }}>
            <Panel title="All Teachers">
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead><tr style={{background:'#edf4f0'}}><th style={th}>Name</th><th style={th}>Username</th><th style={th}>Subjects</th><th style={th}>Password</th><th style={th}></th></tr></thead>
                <tbody>
                  {teachers.map(t => (
                    <tr key={t.username}>
                      <td style={td}>{t.name}</td>
                      <td style={{...td, fontFamily:'monospace', fontSize:12}}>{t.username}</td>
                      <td style={{...td, fontSize:12.5}}>{(t.subjects||[]).join(', ')}</td>
                      <td style={{...td, fontFamily:'monospace', fontSize:12, color:'#8aaa98'}}>{t.password}</td>
                      <td style={td}><button onClick={()=>removeTeacher(t.username)} style={delBtn}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="+ Add Teacher">
              <label style={lbl}>Full Name</label>
              <input value={newTeacher.name} onChange={e=>setNewTeacher(t=>({...t,name:e.target.value}))} style={{...sel,width:'100%',marginBottom:14,boxSizing:'border-box'}} placeholder="e.g. Mr. Touray" />
              <label style={lbl}>Subjects taught</label>
              <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:18 }}>
                {SUBJECTS.map(s => (
                  <button key={s} onClick={()=>toggleSubject(s)} style={{
                    fontSize:11.5, padding:'6px 10px', borderRadius:6, border:'1px solid #c8dbd2', cursor:'pointer',
                    background: newTeacher.subjects.includes(s) ? '#0c3823':'#fff', color: newTeacher.subjects.includes(s)?'#fff':'#4a6355'
                  }}>{s}</button>
                ))}
              </div>
              <button onClick={addTeacher} style={primaryBtn}>Add Teacher</button>
            </Panel>
          </div>
        )}
        {tab === 'results' && (
          <Panel title="All Result Records">
            {results.length === 0 ? (
              <p style={{color:'#8aaa98', padding:'12px 0'}}>No results entered yet.</p>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {students.map(s => {
                  const studentResults = results.filter(r => r.admission === s.admission);
                  if (studentResults.length === 0) return null;
                  const byTerm = {};
                  studentResults.forEach(r => {
                    if (!byTerm[r.term]) byTerm[r.term] = [];
                    byTerm[r.term].push(r);
                  });
                  return Object.entries(byTerm).map(([term, recs]) => (
                    <div key={s.admission+term} style={{ border:'1px solid #edf4f0', borderRadius:10, padding:'12px 16px' }}>
                      <div style={{ fontWeight:700, fontSize:13.5, marginBottom:6 }}>{s.name} — {term}</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                        {recs.map(r => (
                          <span key={r.subject} style={{ fontSize:12, background:'#edf4f0', padding:'4px 10px', borderRadius:6 }}>{r.subject}: {r.ca+r.exam}/100</span>
                        ))}
                      </div>
                    </div>
                  ));
                })}
              </div>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}

const delBtn = { background:'#fef2f2', color:'#dc2626', border:'1px solid #fecaca', fontSize:11.5, padding:'5px 10px', borderRadius:6, cursor:'pointer' };
const primaryBtn = { width:'100%', background:'#0c3823', color:'#fff', fontWeight:700, padding:13, borderRadius:9, border:'none', cursor:'pointer', fontSize:13.5 };

function Stat({ label, value }) {
  return (
    <div style={{ background:'#fff', border:'1px solid #c8dbd2', borderRadius:12, padding:'18px 20px' }}>
      <div style={{ fontSize:26, fontWeight:900, color:'#0c3823' }}>{value}</div>
      <div style={{ fontSize:11.5, color:'#8aaa98' }}>{label}</div>
    </div>
  );
}
function Panel({ title, children }) {
  return (
    <div style={{ background:'#fff', border:'1px solid #c8dbd2', borderRadius:14, overflow:'hidden' }}>
      <div style={{ padding:'14px 20px', borderBottom:'1px solid #edf4f0', fontWeight:700, fontSize:13.5, color:'#0c3823' }}>{title}</div>
      <div style={{ padding: title.includes('Add') ? '20px' : 0 }}>{children}</div>
    </div>
  );
}
function TopBar({ title, subtitle, onLogout }) {
  return (
    <div style={{ background:'#0c3823', height:64, display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 24px' }}>
      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
        <div style={{ width:36, height:36, borderRadius:'50%', background:'linear-gradient(135deg,#d4a017,#f0c040)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900, color:'#0c3823' }}>B</div>
        <div>
          <div style={{ color:'#fff', fontWeight:700, fontSize:14 }}>{title}</div>
          <div style={{ color:'#4fd68e', fontSize:11.5 }}>{subtitle}</div>
        </div>
      </div>
      <button onClick={onLogout} style={{ background:'transparent', border:'1px solid rgba(255,255,255,0.2)', color:'rgba(255,255,255,0.6)', padding:'8px 16px', borderRadius:8, fontSize:12.5, cursor:'pointer' }}>
        Sign Out
      </button>
    </div>
  );
}