/**
 * ResumeGenerator.jsx
 *
 * ARCHITECTURE: "Code-as-Template"
 * ─────────────────────────────────
 * Instead of modifying flat PDF files (which is unreliable),
 * each ATS template is fully recreated in code using @react-pdf/renderer.
 * This guarantees pixel-perfect, searchable, ATS-compliant output every time.
 *
 * Flow: Template Select → Fill Form → Finalize → Download PDF
 * No LLM. No AI. Pure form-to-PDF generation.
 */

import { useState, lazy, Suspense } from 'react';
import {
  User, Briefcase, GraduationCap, Trophy,
  Plus, X, Layout, Sparkles, Download,
  ChevronRight, CheckCircle2, FileText
} from 'lucide-react';

// ✅ PDF engine (~600KB) lazy-loaded — only downloads when user clicks Finalize
const ResumePDFDownloader = lazy(() => import('./ResumePDFDownloader'));

// ─── Template Definitions ───────────────────────────────────────────────────
const TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic Professional',
    tag: 'ATS Score: 98%',
    desc: 'Clean single-column layout. Best for traditional industries & corporate roles.',
    accent: '#1e40af',
    preview: '📄',
  },
  {
    id: 'modern',
    name: 'Modern Tech',
    tag: 'ATS Score: 96%',
    desc: 'Sidebar layout with skills section. Ideal for software engineering & IT roles.',
    accent: '#7c3aed',
    preview: '💻',
  },
  {
    id: 'minimal',
    name: 'Minimal Clean',
    tag: 'ATS Score: 99%',
    desc: 'Ultra-clean one-pager. Maximum whitespace — perfect ATS compatibility.',
    accent: '#0f172a',
    preview: '✨',
  },
];

// ─── Default Form Data ───────────────────────────────────────────────────────
const defaultData = () => ({
  personal: {
    name: '',
    subtitle: '',
    email: '',
    phone: '',
    location: '',
  },
  objective: '',
  skills: {
    technical: [{ label: 'Languages', value: '' }],
    soft: '',
  },
  education: [{ degree: '', school: '', year: '', grade: '' }],
  projects: [{ name: '', links: '', tech: '' }],
  certifications: [''],
  isReady: false,
});

// ─── Reusable Input Styles ───────────────────────────────────────────────────
const inputStyle = {
  width: '100%',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: '10px',
  padding: '11px 14px',
  color: 'white',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
  transition: 'border-color 0.2s',
};

// Sub-components
const Label = ({ icon, text }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
    <span style={{ color: '#818cf8' }}>{icon}</span>
    <span style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{text}</span>
  </div>
);

const AddBtn = ({ onClick, label }) => (
  <button onClick={onClick} style={{
    background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)',
    color: '#818cf8', borderRadius: 8, padding: '5px 14px', fontSize: '11px',
    fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
  }}>
    <Plus size={12} /> {label}
  </button>
);

const DelBtn = ({ onClick }) => (
  <button onClick={onClick} style={{
    background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)',
    color: '#f87171', borderRadius: 8, width: 32, height: 32,
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  }}>
    <X size={14} />
  </button>
);

const FieldLabel = ({ children }) => (
  <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>
    {children}
  </label>
);

// ─── Step 1: Template Selection ──────────────────────────────────────────────
const TemplateSelector = ({ onSelect }) => (
  <div style={{ maxWidth: 860, margin: '0 auto', padding: '20px 20px 60px' }}>
    <div style={{ textAlign: 'center', marginBottom: 40 }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 100, padding: '6px 18px', marginBottom: 20 }}>
        <Sparkles size={14} style={{ color: '#a78bfa' }} />
        <span style={{ color: '#a78bfa', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>ATS Resume Builder</span>
      </div>
      <h2 style={{ color: 'white', fontSize: 28, fontWeight: 800, margin: '0 0 10px', letterSpacing: '-0.03em' }}>
        Choose Your Template
      </h2>
      <p style={{ color: '#64748b', fontSize: 14 }}>
        All templates are optimized for Applicant Tracking Systems. Pick your style — your data does the rest.
      </p>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
      {TEMPLATES.map(t => (
        <button
          key={t.id}
          onClick={() => onSelect(t)}
          style={{
            background: 'rgba(15,23,42,0.8)',
            border: `1px solid rgba(255,255,255,0.08)`,
            borderRadius: 20,
            padding: '28px 24px',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'all 0.2s ease',
            fontFamily: 'inherit',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = t.accent;
            e.currentTarget.style.background = 'rgba(15,23,42,0.95)';
            e.currentTarget.style.transform = 'translateY(-4px)';
            e.currentTarget.style.boxShadow = `0 16px 40px ${t.accent}33`;
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
            e.currentTarget.style.background = 'rgba(15,23,42,0.8)';
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div style={{ fontSize: 36, marginBottom: 16 }}>{t.preview}</div>
          <div style={{ display: 'inline-block', background: `${t.accent}22`, color: t.accent, fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 100, marginBottom: 10, border: `1px solid ${t.accent}44` }}>
            {t.tag}
          </div>
          <h3 style={{ color: 'white', fontSize: 16, fontWeight: 700, margin: '0 0 8px' }}>{t.name}</h3>
          <p style={{ color: '#64748b', fontSize: 12, lineHeight: 1.6, margin: 0 }}>{t.desc}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 18, color: '#818cf8', fontSize: 12, fontWeight: 600 }}>
            Use This Template <ChevronRight size={14} />
          </div>
        </button>
      ))}
    </div>
  </div>
);

// ─── Step 2: Form Builder ────────────────────────────────────────────────────
const FormBuilder = ({ data, setData, template, onBack }) => {
  const updField = (section, field, value) =>
    setData(p => ({ ...p, [section]: { ...p[section], [field]: value } }));

  const updList = (key, idx, field, value) =>
    setData(p => {
      const list = [...p[key]];
      if (field === '__string__') list[idx] = value;
      else list[idx] = { ...list[idx], [field]: value };
      return { ...p, [key]: list };
    });

  const addItem = (key, tpl) => setData(p => ({ ...p, [key]: [...p[key], tpl] }));
  const delItem = (key, idx) => setData(p => ({ ...p, [key]: p[key].filter((_, i) => i !== idx) }));

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '0 20px 60px' }}>
      {/* Header */}
      <div style={{
        background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 28, overflow: 'hidden', boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
      }}>
        <div style={{
          padding: '24px 32px', borderBottom: '1px solid rgba(255,255,255,0.07)',
          background: 'linear-gradient(135deg, rgba(124,58,237,0.1), rgba(79,70,229,0.06))',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a78bfa', fontSize: 22 }}>
              {template.preview}
            </div>
            <div>
              <h2 style={{ color: 'white', fontSize: 18, fontWeight: 700, margin: 0 }}>{template.name}</h2>
              <p style={{ color: '#475569', fontSize: 12, margin: '2px 0 0' }}>Fill in your details — we do the formatting</p>
            </div>
          </div>
          <button onClick={onBack} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', borderRadius: 10, padding: '8px 16px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
            ← Change Template
          </button>
        </div>

        <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: 32 }}>

          {/* PERSONAL */}
          <section>
            <Label icon={<User size={14} />} text="Personal Information" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[['name','Full Name','e.g. KRISHNAKANTH S'],['subtitle','Job Title','e.g. Full Stack Developer'],['email','Email','email@example.com'],['phone','Phone','+91 00000 00000'],['location','City/Location','e.g. Chennai, India']].map(([k, lbl, ph]) => (
                <div key={k} style={k === 'location' ? { gridColumn: '1 / -1' } : {}}>
                  <FieldLabel>{lbl}</FieldLabel>
                  <input value={data.personal[k] || ''} placeholder={ph} onChange={e => updField('personal', k, e.target.value)} style={inputStyle} />
                </div>
              ))}
            </div>
          </section>

          {/* OBJECTIVE */}
          <section>
            <Label icon={<Briefcase size={14} />} text="Career Objective" />
            <textarea value={data.objective} onChange={e => setData(p => ({ ...p, objective: e.target.value }))} placeholder="Write 2–3 lines about your goals and strengths..." style={{ ...inputStyle, height: 100, resize: 'vertical' }} />
          </section>

          {/* SKILLS */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Label icon={<Layout size={14} />} text="Technical Skills" />
              <AddBtn onClick={() => addItem('skills', null)} label="Add Row" />  
            </div>
            {data.skills.technical.map((s, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 32px', gap: 10, marginBottom: 10, alignItems: 'center' }}>
                <input value={s.label} placeholder="Category (e.g. Languages)" onChange={e => {
                  const ns = [...data.skills.technical]; ns[i] = { ...ns[i], label: e.target.value };
                  setData(p => ({ ...p, skills: { ...p.skills, technical: ns } }));
                }} style={inputStyle} />
                <input value={s.value} placeholder="Skills (e.g. Python | Java | C++)" onChange={e => {
                  const ns = [...data.skills.technical]; ns[i] = { ...ns[i], value: e.target.value };
                  setData(p => ({ ...p, skills: { ...p.skills, technical: ns } }));
                }} style={inputStyle} />
                <DelBtn onClick={() => { const ns = data.skills.technical.filter((_,j) => j !== i); setData(p => ({ ...p, skills: { ...p.skills, technical: ns } })); }} />
              </div>
            ))}
            <FieldLabel>Soft Skills</FieldLabel>
            <input value={data.skills.soft} placeholder="e.g. Teamwork | Communication | Leadership" onChange={e => setData(p => ({ ...p, skills: { ...p.skills, soft: e.target.value } }))} style={inputStyle} />
          </section>

          {/* EDUCATION */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Label icon={<GraduationCap size={14} />} text="Education" />
              <AddBtn onClick={() => addItem('education', { degree: '', school: '', year: '', grade: '' })} label="Add" />
            </div>
            {data.education.map((edu, i) => (
              <div key={i} style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 14, padding: 18, marginBottom: 12, position: 'relative' }}>
                <DelBtn onClick={() => delItem('education', i)} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[['degree','Degree / Qualification'],['school','School / University'],['year','Year (e.g. 2021 – 2024)'],['grade','Grade / CGPA']].map(([k, lbl]) => (
                    <div key={k}>
                      <FieldLabel>{lbl}</FieldLabel>
                      <input value={edu[k]} placeholder={lbl} onChange={e => updList('education', i, k, e.target.value)} style={inputStyle} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>

          {/* PROJECTS */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Label icon={<Layout size={14} />} text="Projects" />
              <AddBtn onClick={() => addItem('projects', { name: '', links: '', tech: '' })} label="Add" />
            </div>
            {data.projects.map((proj, i) => (
              <div key={i} style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 14, padding: 18, marginBottom: 12, position: 'relative' }}>
                <DelBtn onClick={() => delItem('projects', i)} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <FieldLabel>Project Name</FieldLabel>
                    <input value={proj.name} placeholder="e.g. AGRO AI" onChange={e => updList('projects', i, 'name', e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <FieldLabel>Links (GitHub / Live)</FieldLabel>
                    <input value={proj.links} placeholder="github.com/..." onChange={e => updList('projects', i, 'links', e.target.value)} style={inputStyle} />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <FieldLabel>Tech Stack</FieldLabel>
                    <input value={proj.tech} placeholder="e.g. React, Flask, MySQL" onChange={e => updList('projects', i, 'tech', e.target.value)} style={inputStyle} />
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* CERTIFICATIONS */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Label icon={<Trophy size={14} />} text="Certifications" />
              <AddBtn onClick={() => addItem('certifications', '')} label="Add" />
            </div>
            {data.certifications.map((cert, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'center' }}>
                <input value={cert} placeholder="e.g. Python Workshop – IIT Madras" onChange={e => updList('certifications', i, '__string__', e.target.value)} style={inputStyle} />
                <DelBtn onClick={() => delItem('certifications', i)} />
              </div>
            ))}
          </section>

          {/* DOWNLOAD SECTION */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(79,70,229,0.1), rgba(124,58,237,0.07))',
            border: '1px solid rgba(124,58,237,0.2)', borderRadius: 24, padding: 36, textAlign: 'center',
          }}>
            <div style={{ width: 56, height: 56, background: 'rgba(124,58,237,0.15)', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: '#a78bfa' }}>
              <FileText size={26} />
            </div>
            <h3 style={{ color: 'white', fontSize: 18, fontWeight: 700, margin: '0 0 6px' }}>Ready to Download?</h3>
            <p style={{ color: '#64748b', fontSize: 13, margin: '0 0 24px' }}>
              The PDF engine loads only when you click — keeping the editor fast while you type.
            </p>

            {!data.isReady ? (
              <button
                onClick={() => setData(p => ({ ...p, isReady: true }))}
                style={{
                  background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                  color: 'white', border: 'none', padding: '15px 44px',
                  borderRadius: 14, fontSize: 15, fontWeight: 700,
                  cursor: 'pointer', display: 'inline-flex', alignItems: 'center',
                  gap: 10, boxShadow: '0 10px 30px rgba(124,58,237,0.3)', fontFamily: 'inherit',
                }}
              >
                <CheckCircle2 size={18} /> Prepare My ATS Resume
              </button>
            ) : (
              <Suspense fallback={
                <div style={{ color: '#a78bfa', padding: 20, fontSize: 14 }}>⏳ Loading PDF engine...</div>
              }>
                <ResumePDFDownloader
                  data={data}
                  templateId={template.id}
                  onCancel={() => setData(p => ({ ...p, isReady: false }))}
                />
              </Suspense>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

// ─── Main Export ─────────────────────────────────────────────────────────────
const ResumeGenerator = () => {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [formData, setFormData] = useState(defaultData());

  const handleSelectTemplate = (template) => {
    setFormData(defaultData()); // Fresh form for each template
    setSelectedTemplate(template);
  };

  const handleBack = () => {
    setSelectedTemplate(null);
  };

  if (!selectedTemplate) {
    return <TemplateSelector onSelect={handleSelectTemplate} />;
  }

  return (
    <FormBuilder
      data={formData}
      setData={setFormData}
      template={selectedTemplate}
      onBack={handleBack}
    />
  );
};

export default ResumeGenerator;
