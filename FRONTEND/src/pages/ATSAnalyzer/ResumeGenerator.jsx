/**
 * ResumeGenerator.jsx
 * 5 templates (Classic, Modern, Minimal, Executive, Academic Pro)
 * 8-step wizard (added Experience / Internship step)
 */

import { useState, useCallback, useRef, lazy, Suspense, Fragment } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User, Briefcase, GraduationCap, Award,
  Plus, X, Layout, Sparkles, Download,
  ChevronRight, ChevronLeft, CheckCircle2,
  FileText, Code2, Phone, Mail, MapPin,
  Linkedin, Globe, BookOpen, Star,
  LayoutTemplate, Loader2, ArrowRight, Building2,
  AlertCircle
} from 'lucide-react';

const ResumePDFDownloader = lazy(() => import('./ResumePDFDownloader'));

// ─── 5 Templates ─────────────────────────────────────────────────────────────
const TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic Professional',
    atsScore: 98,
    desc: 'Clean ATS-optimised single column. Best for corporate & traditional industries.',
    accent: '#1e40af', accentLight: '#eff6ff', accentBorder: '#bfdbfe',
    previewBg: '#f8fafc', layout: 'single',
  },
  {
    id: 'modern',
    name: 'Modern Tech',
    atsScore: 96,
    desc: 'Two-column sidebar layout with skills highlight. Perfect for software engineers.',
    accent: '#7c3aed', accentLight: '#f5f3ff', accentBorder: '#ddd6fe',
    previewBg: '#faf5ff', layout: 'sidebar',
  },
  {
    id: 'minimal',
    name: 'Minimal Clean',
    atsScore: 99,
    desc: 'Ultra-minimal high-whitespace design. Maximum ATS parse-ability guaranteed.',
    accent: '#0f172a', accentLight: '#f1f5f9', accentBorder: '#cbd5e1',
    previewBg: '#f8fafc', layout: 'minimal',
  },
  {
    id: 'executive',
    name: 'Executive Bold',
    atsScore: 95,
    desc: 'Bold dark header accent bar. Ideal for senior roles and leadership positions.',
    accent: '#0369a1', accentLight: '#f0f9ff', accentBorder: '#bae6fd',
    previewBg: '#f0f9ff', layout: 'executive',
  },
  {
    id: 'academic',
    name: 'Academic Pro',
    atsScore: 97,
    desc: 'Traditional academic format. Centered header, bold section titles with underlines — ideal for campus placements.',
    accent: '#1e293b', accentLight: '#f8fafc', accentBorder: '#e2e8f0',
    previewBg: '#ffffff', layout: 'academic',
  },
];

// ─── 8 Wizard Steps ───────────────────────────────────────────────────────────
const STEPS = [
  { id: 'personal',       label: 'Personal Info',        icon: User },
  { id: 'objective',      label: 'Career Objective',     icon: Briefcase },
  { id: 'skills',         label: 'Skills',               icon: Code2 },
  { id: 'education',      label: 'Education',            icon: GraduationCap },
  { id: 'projects',       label: 'Projects',             icon: Layout },
  { id: 'experience',     label: 'Experience',           icon: Building2 },
  { id: 'certifications', label: 'Certifications',       icon: Award },
  { id: 'review',         label: 'Review & Export',      icon: Download },
];

// ─── Default Form Data ─────────────────────────────────────────────────────────
const defaultData = () => ({
  personal: {
    name: 'Krishnakanth S',
    subtitle: 'Aspiring Full Stack Developer | BCA Student',
    email: 'krishnakant.demo@gmail.com',
    phone: '+91 90036 57036',
    location: 'Kumbakonam, Tamil Nadu',
    linkedin: 'linkedin.com/in/krishnakanth-s',
    portfolio: 'github.com/krishnakanth-demo',
  },
  objective: 'Motivated BCA student with hands-on experience in React, Flask, MySQL, and AI-powered web applications. Passionate about building user-friendly software, solving real-world problems, and contributing as a full stack developer in a growth-focused tech team.',
  skills: {
    technical: [
      { label: 'Languages', value: 'JavaScript | Python | Java | SQL' },
      { label: 'Frontend', value: 'React | HTML | CSS | Tailwind CSS' },
      { label: 'Backend', value: 'Flask | REST APIs | Node.js (Basics)' },
      { label: 'Database & Tools', value: 'MySQL | Git | GitHub | VS Code' },
    ],
    soft: 'Problem Solving | Teamwork | Communication | Time Management | Adaptability',
  },
  education: [
    {
      degree: 'Bachelor of Computer Applications (BCA)',
      school: 'Government Arts College, Kumbakonam',
      year: '2023 - 2026',
      grade: 'CGPA: 8.2 / 10',
    },
    {
      degree: 'Higher Secondary Education',
      school: 'Town Higher Secondary School, Kumbakonam',
      year: '2021 - 2023',
      grade: 'Percentage: 87%',
    },
  ],
  projects: [
    {
      name: 'HireIQ - AI Career Assistant Platform',
      links: 'github.com/krishnakanth-demo/hireiq',
      tech: 'React, Flask, MySQL, Socket.IO, Gemini API',
      description: 'Built an AI-powered platform featuring ATS resume analysis, mock interviews, roadmap generation, and fake job detection.',
    },
    {
      name: 'Agro AI - Crop Monitoring Dashboard',
      links: 'github.com/krishnakanth-demo/agro-ai',
      tech: 'HTML, CSS, JavaScript, Python, Flask, Chart.js',
      description: 'Developed a crop monitoring and analytics dashboard to visualize farm data and support better yield decisions.',
    },
  ],
  experience: [
    {
      title: 'Web Development Intern',
      company: 'LearnFlu Technologies',
      period: 'Jun 2024 - Aug 2024',
      description: 'Worked on frontend components, integrated backend APIs, and supported testing for a student-focused learning platform.',
      achievements: 'Delivered responsive UI improvements and helped reduce page load issues in core student workflows.',
    },
  ],
  certifications: [
    'Python Programming Certification - Infosys Springboard',
    'Frontend Development Workshop - GUVI',
    'Project Presentation Winner - College Technical Symposium',
  ],
  isReady: false,
});

// ─── Shared Field Components ───────────────────────────────────────────────────
const FieldLabel = ({ children, required }) => (
  <label className="rg-field-label">
    {children}{required && <span className="rg-required">*</span>}
  </label>
);

const Input = ({ icon: Icon, value, onChange, placeholder, type = 'text' }) => (
  <div className="rg-input-wrap">
    {Icon && <Icon size={15} className="rg-input-icon" />}
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`rg-input ${Icon ? 'rg-input--icon' : ''}`}
    />
  </div>
);

const Textarea = ({ value, onChange, placeholder, rows = 5 }) => (
  <textarea
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    rows={rows}
    className="rg-textarea"
  />
);

const AddBtn = ({ onClick, label }) => (
  <button type="button" onClick={onClick} className="rg-add-btn">
    <Plus size={13} /> {label}
  </button>
);

const DelBtn = ({ onClick }) => (
  <button type="button" onClick={onClick} className="rg-del-btn">
    <X size={13} />
  </button>
);

// ─── Step Components ──────────────────────────────────────────────────────────

const StepPersonal = ({ data, setData }) => {
  const upd = (k, v) => setData(p => ({ ...p, personal: { ...p.personal, [k]: v } }));
  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Let's start with your basics</h3>
        <p className="rg-step-hint">Fields marked <span className="rg-required">*</span> are required for a complete resume.</p>
      </div>
      <div className="rg-grid-2">
        {[['name','Full Name','e.g. KRISHNAKANTH S',User,true],
          ['subtitle','Job Title / Designation','e.g. BCA Student | Tech Enthusiast',Briefcase,true],
          ['email','Email Address','krishna@gmail.com',Mail,true],
          ['phone','Phone Number','+91 90036 57036',Phone,true],
          ['location','City / Location','KUMBAKONAM',MapPin,false],
          ['linkedin','LinkedIn / GitHub','LinkedIn | GitHub',Linkedin,false]].map(([k,lbl,ph,Icon,req]) => (
          <div key={k} className="rg-field">
            <FieldLabel required={req}>{lbl}</FieldLabel>
            <Input icon={Icon} value={data.personal[k]||''} onChange={e=>upd(k,e.target.value)} placeholder={ph} />
          </div>
        ))}
        <div className="rg-field rg-field--full">
          <FieldLabel>Portfolio / GitHub URL</FieldLabel>
          <Input icon={Globe} value={data.personal.portfolio||''} onChange={e=>upd('portfolio',e.target.value)} placeholder="github.com/yourusername" />
        </div>
      </div>
    </div>
  );
};

const StepObjective = ({ data, setData }) => (
  <div className="rg-step-body">
    <div className="rg-step-intro">
      <h3 className="rg-step-title">Write your career objective</h3>
      <p className="rg-step-hint">A strong 2–3 sentence summary highlighting your expertise and career goals.</p>
    </div>
    <div className="rg-field">
      <FieldLabel required>Career Objective / Professional Summary</FieldLabel>
      <Textarea
        value={data.objective}
        onChange={e => setData(p => ({ ...p, objective: e.target.value }))}
        placeholder="Aspiring AI and data-focused BCA student with fundamentals in Python, Flask backend development, and MySQL. Experienced in building data-driven applications and analytics dashboards, seeking to apply analytical and problem-solving skills in AI or data-oriented roles."
        rows={6}
      />
    </div>
    <div className="rg-tip-card">
      <Star size={13} />
      <span><strong>Pro Tip:</strong> Keep under 60 words. Use action verbs and include 2–3 key skills relevant to your target role.</span>
    </div>
  </div>
);

const StepSkills = ({ data, setData }) => {
  const updTech = (i, field, val) => {
    const ns = [...data.skills.technical];
    ns[i] = { ...ns[i], [field]: val };
    setData(p => ({ ...p, skills: { ...p.skills, technical: ns } }));
  };
  const addRow = () => setData(p => ({ ...p, skills: { ...p.skills, technical: [...p.skills.technical, { label: '', value: '' }] } }));
  const delRow = i => setData(p => ({ ...p, skills: { ...p.skills, technical: p.skills.technical.filter((_, j) => j !== i) } }));
  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Add your technical skills</h3>
        <p className="rg-step-hint">Group by category. Use <code>|</code> as a separator between skills.</p>
      </div>
      <div className="rg-section-block">
        <div className="rg-section-block-header">
          <span className="rg-section-block-title"><Code2 size={14}/> Technical Skills (Category → Skills)</span>
          <AddBtn onClick={addRow} label="Add Category" />
        </div>
        {data.skills.technical.map((sk, i) => (
          <div key={i} className="rg-skill-row">
            <input value={sk.label} onChange={e => updTech(i,'label',e.target.value)} placeholder="e.g. Languages" className="rg-input rg-skill-cat" />
            <input value={sk.value} onChange={e => updTech(i,'value',e.target.value)} placeholder="e.g. Java | Python | JavaScript" className="rg-input rg-skill-val" />
            <DelBtn onClick={() => delRow(i)} />
          </div>
        ))}
      </div>
      <div className="rg-field" style={{ marginTop: 20 }}>
        <FieldLabel>Soft Skills</FieldLabel>
        <Input value={data.skills.soft} onChange={e => setData(p => ({ ...p, skills: { ...p.skills, soft: e.target.value } }))} placeholder="Teamwork | Analytical Thinking | Problem Solving | Communication" />
      </div>
    </div>
  );
};

const StepEducation = ({ data, setData }) => {
  const upd = (i, k, v) => { const l=[...data.education]; l[i]={...l[i],[k]:v}; setData(p=>({...p,education:l})); };
  const add = () => setData(p => ({ ...p, education: [...p.education, { degree:'',school:'',year:'',grade:'' }] }));
  const del = i => setData(p => ({ ...p, education: p.education.filter((_,j)=>j!==i) }));
  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Add your educational background</h3>
        <p className="rg-step-hint">List most recent qualification first.</p>
      </div>
      <div style={{ display:'flex',justifyContent:'flex-end',marginBottom:16 }}>
        <AddBtn onClick={add} label="Add Education" />
      </div>
      {data.education.map((edu, i) => (
        <div key={i} className="rg-card-entry">
          <div className="rg-card-entry-header">
            <div className="rg-card-entry-num"><GraduationCap size={13}/> Education #{i+1}</div>
            <DelBtn onClick={() => del(i)} />
          </div>
          <div className="rg-grid-2">
            {[['degree','Degree / Qualification','Bachelor of Computer Applications (BCA)',true],
              ['school','School / University','SASTRA University, Kumbakonam',true],
              ['year','Year Range','2023 – Present',false],
              ['grade','CGPA / Percentage','CGPA: 7.6 / 10',false]].map(([k,lbl,ph,req]) => (
              <div key={k} className="rg-field">
                <FieldLabel required={req}>{lbl}</FieldLabel>
                <input className="rg-input" value={edu[k]} onChange={e=>upd(i,k,e.target.value)} placeholder={ph} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const StepProjects = ({ data, setData }) => {
  const upd = (i, k, v) => { const l=[...data.projects]; l[i]={...l[i],[k]:v}; setData(p=>({...p,projects:l})); };
  const add = () => setData(p => ({ ...p, projects: [...p.projects, { name:'',links:'',tech:'',description:'' }] }));
  const del = i => setData(p => ({ ...p, projects: p.projects.filter((_,j)=>j!==i) }));
  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Showcase your projects</h3>
        <p className="rg-step-hint">Add 2–4 best projects. Include tech stack and a clear one-line description of impact.</p>
      </div>
      <div style={{ display:'flex',justifyContent:'flex-end',marginBottom:16 }}>
        <AddBtn onClick={add} label="Add Project" />
      </div>
      {data.projects.map((proj, i) => (
        <div key={i} className="rg-card-entry">
          <div className="rg-card-entry-header">
            <div className="rg-card-entry-num"><Layout size={13}/> Project #{i+1}</div>
            <DelBtn onClick={() => del(i)} />
          </div>
          <div className="rg-grid-2">
            <div className="rg-field">
              <FieldLabel required>Project Name</FieldLabel>
              <input className="rg-input" value={proj.name} onChange={e=>upd(i,'name',e.target.value)} placeholder="AGRO AI – Crop Monitoring & Yield Analytics" />
            </div>
            <div className="rg-field">
              <FieldLabel>GitHub / Live Link</FieldLabel>
              <Input icon={Globe} value={proj.links} onChange={e=>upd(i,'links',e.target.value)} placeholder="github.com/username/project" />
            </div>
            <div className="rg-field">
              <FieldLabel>Tech Stack</FieldLabel>
              <input className="rg-input" value={proj.tech} onChange={e=>upd(i,'tech',e.target.value)} placeholder="HTML, CSS, JavaScript, Python, Flask, MySQL" />
            </div>
            <div className="rg-field">
              <FieldLabel>One-line Description</FieldLabel>
              <input className="rg-input" value={proj.description||''} onChange={e=>upd(i,'description',e.target.value)} placeholder="Full-stack web app to analyse crop data with interactive chart.js visualizations" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const StepExperience = ({ data, setData }) => {
  const upd = (i, k, v) => { const l=[...data.experience]; l[i]={...l[i],[k]:v}; setData(p=>({...p,experience:l})); };
  const add = () => setData(p => ({ ...p, experience: [...p.experience, { title:'',company:'',period:'',description:'',achievements:'' }] }));
  const del = i => setData(p => ({ ...p, experience: p.experience.filter((_,j)=>j!==i) }));
  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Add internships & work experience</h3>
        <p className="rg-step-hint">Include internships, part-time roles, freelance work, or any professional experience. Skip if not applicable.</p>
      </div>
      <div style={{ display:'flex',justifyContent:'flex-end',marginBottom:16 }}>
        <AddBtn onClick={add} label="Add Experience" />
      </div>
      {data.experience.map((exp, i) => (
        <div key={i} className="rg-card-entry">
          <div className="rg-card-entry-header">
            <div className="rg-card-entry-num"><Building2 size={13}/> Experience #{i+1}</div>
            <DelBtn onClick={() => del(i)} />
          </div>
          <div className="rg-grid-2">
            <div className="rg-field">
              <FieldLabel required>Role / Internship Title</FieldLabel>
              <input className="rg-input" value={exp.title} onChange={e=>upd(i,'title',e.target.value)} placeholder="Web Development Intern" />
            </div>
            <div className="rg-field">
              <FieldLabel required>Company / Organisation</FieldLabel>
              <Input icon={Building2} value={exp.company} onChange={e=>upd(i,'company',e.target.value)} placeholder="Learn Flu EdTech" />
            </div>
            <div className="rg-field">
              <FieldLabel>Duration / Period</FieldLabel>
              <input className="rg-input" value={exp.period} onChange={e=>upd(i,'period',e.target.value)} placeholder="June 2024 – Aug 2024" />
            </div>
          </div>
          <div className="rg-field" style={{ marginTop:12 }}>
            <FieldLabel>Work Description (what you did)</FieldLabel>
            <Textarea value={exp.description} onChange={e=>upd(i,'description',e.target.value)}
              placeholder="Contributed to a live web development project involving frontend implementation and basic backend integration." rows={3} />
          </div>
          <div className="rg-field" style={{ marginTop:10 }}>
            <FieldLabel>Achievements / Awards</FieldLabel>
            <Textarea value={exp.achievements} onChange={e=>upd(i,'achievements',e.target.value)}
              placeholder="First Prize – AGRO IQ AI: Crop Monitoring & Disease Detection Project (Technical Competition)." rows={2} />
          </div>
        </div>
      ))}
      <div className="rg-tip-card" style={{ marginTop:14 }}>
        <BookOpen size={13}/>
        <span>Even if you don't have formal experience, add hackathons, open-source contributions, or volunteering here.</span>
      </div>
    </div>
  );
};

const StepCertifications = ({ data, setData }) => {
  const upd = (i, v) => { const l=[...data.certifications]; l[i]=v; setData(p=>({...p,certifications:l})); };
  const add = () => setData(p => ({ ...p, certifications: [...p.certifications,''] }));
  const del = i => setData(p => ({ ...p, certifications: p.certifications.filter((_,j)=>j!==i) }));
  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Add your certifications & achievements</h3>
        <p className="rg-step-hint">Include online courses, workshops, hackathon wins, and academic achievements.</p>
      </div>
      <div style={{ display:'flex',justifyContent:'flex-end',marginBottom:16 }}>
        <AddBtn onClick={add} label="Add Certification" />
      </div>
      {data.certifications.map((cert, i) => (
        <div key={i} className="rg-cert-row">
          <Award size={15} className="rg-cert-icon" />
          <input className="rg-input" value={cert} onChange={e=>upd(i,e.target.value)} placeholder="Python Programming Workshop – IIT Madras (Mechanica 2024)" />
          <DelBtn onClick={() => del(i)} />
        </div>
      ))}
    </div>
  );
};

const StepReview = ({ data, template, setData, allTemplates, onTemplateChange }) => {
  const { personal: p, objective, skills, education, projects, experience, certifications } = data;
  const validCerts = certifications.filter(c => c.trim());
  const validExp   = experience.filter(e => e.title || e.company);

  const switchTemplate = (t) => {
    // Reset isReady so the downloader re-initialises with new template
    setData(p => ({ ...p, isReady: false }));
    onTemplateChange(t);
  };

  return (
    <div className="rg-step-body">
      <div className="rg-step-intro">
        <h3 className="rg-step-title">Review your resume data</h3>
        <p className="rg-step-hint">Everything looks good? Pick a template and download your PDF below.</p>
      </div>

      <div className="rg-review-grid">
        <div className="rg-review-panel">
          <div className="rg-review-panel-title"><User size={13}/> Personal</div>
          {[['Name',p.name],['Title',p.subtitle],['Email',p.email],['Phone',p.phone],['Location',p.location],['LinkedIn',p.linkedin]].map(([lbl,val]) => val ? (
            <div key={lbl} className="rg-review-row"><span>{lbl}</span><strong>{val}</strong></div>
          ):null)}
        </div>
        <div className="rg-review-panel">
          <div className="rg-review-panel-title"><GraduationCap size={13}/> Education</div>
          {education.map((e,i)=>(
            <div key={i} className="rg-review-edu-block">
              <strong>{e.degree||'—'}</strong>
              <span>{e.school}{e.year?` · ${e.year}`:''}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rg-review-panel" style={{ marginTop:12 }}>
        <div className="rg-review-panel-title"><Code2 size={13}/> Technical Skills</div>
        {skills.technical.map((sk,i)=>sk.label?(
          <div key={i} className="rg-review-row"><span>{sk.label}</span><strong>{sk.value||'—'}</strong></div>
        ):null)}
        {skills.soft&&<div className="rg-review-row"><span>Soft Skills</span><strong>{skills.soft}</strong></div>}
      </div>

      <div className="rg-review-grid" style={{ marginTop:12 }}>
        <div className="rg-review-panel">
          <div className="rg-review-panel-title"><Layout size={13}/> Projects ({projects.length})</div>
          {projects.map((proj,i)=>(
            <div key={i} className="rg-review-edu-block"><strong>{proj.name||'—'}</strong><span>{proj.tech}</span></div>
          ))}
        </div>
        {validExp.length>0&&(
          <div className="rg-review-panel">
            <div className="rg-review-panel-title"><Building2 size={13}/> Experience ({validExp.length})</div>
            {validExp.map((exp,i)=>(
              <div key={i} className="rg-review-edu-block"><strong>{exp.title||'—'}</strong><span>{exp.company}{exp.period?` · ${exp.period}`:''}</span></div>
            ))}
          </div>
        )}
      </div>

      {validCerts.length>0&&(
        <div className="rg-review-panel" style={{ marginTop:12 }}>
          <div className="rg-review-panel-title"><Award size={13}/> Certifications ({validCerts.length})</div>
          {validCerts.map((c,i)=><div key={i} className="rg-review-cert">· {c}</div>)}
        </div>
      )}

      {/* ── Template Switcher — Visual Icon Cards ── */}
      <div className="rg-template-switcher">
        <div className="rg-template-switcher-label">
          <LayoutTemplate size={13}/> Change Template — your data stays intact
        </div>
        <div className="rg-tpl-icon-grid">
          {allTemplates.map(t => {
            const isActive = t.id === template.id;
            return (
              <motion.button
                key={t.id}
                className={`rg-tpl-icon-card ${isActive ? 'active' : ''}`}
                style={{ '--chip-accent': t.accent }}
                onClick={() => switchTemplate(t)}
                whileHover={{ y: -3, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                title={t.desc}
              >
                {/* Layout-specific visual thumbnail */}
                <div className="rg-tpl-icon-thumb" style={{ background: t.accentLight }}>

                  {/* SIDEBAR — two-column */}
                  {t.layout === 'sidebar' && (
                    <div style={{ display:'flex', height:'100%' }}>
                      <div style={{ width:'32%', background:`${t.accent}28`, flexShrink:0 }} />
                      <div style={{ flex:1, padding:'7px 6px', display:'flex', flexDirection:'column', gap:3 }}>
                        {[90,65,80,55,70].map((w,i)=>(
                          <div key={i} style={{ height:2.5, width:`${w}%`, borderRadius:2, background:`${t.accent}${i===0?'90':'30'}` }}/>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* EXECUTIVE — dark header bar */}
                  {t.layout === 'executive' && (
                    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
                      <div style={{ height:'32%', background:t.accent, flexShrink:0, display:'flex', alignItems:'center', padding:'0 8px' }}>
                        <div style={{ width:'60%', height:4, borderRadius:2, background:'rgba(255,255,255,0.6)' }}/>
                      </div>
                      <div style={{ flex:1, padding:'6px 8px', display:'flex', flexDirection:'column', gap:3 }}>
                        {[100,72,88,55].map((w,i)=>(
                          <div key={i} style={{ height:2.5, width:`${w}%`, borderRadius:2, background:`${t.accent}30` }}/>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ACADEMIC — centered name + full-width rules */}
                  {t.layout === 'academic' && (
                    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', height:'100%', padding:'7px 8px', gap:3 }}>
                      <div style={{ width:'65%', height:5, borderRadius:2, background:t.accent, marginBottom:2 }}/>
                      <div style={{ width:'50%', height:3, borderRadius:2, background:`${t.accent}70`, marginBottom:4 }}/>
                      <div style={{ width:'100%', height:1.5, background:t.accent, borderRadius:1, marginBottom:2 }}/>
                      {[100,80,90,65,75].map((w,i)=>(
                        <div key={i} style={{ height:2.5, width:`${w}%`, borderRadius:2, background:`${t.accent}25` }}/>
                      ))}
                    </div>
                  )}

                  {/* CLASSIC — accent header band */}
                  {t.layout === 'single' && (
                    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
                      <div style={{ height:'26%', background:`${t.accent}18`, borderBottom:`2px solid ${t.accent}60`, flexShrink:0, display:'flex', alignItems:'center', padding:'0 8px' }}>
                        <div style={{ width:'55%', height:4, borderRadius:2, background:`${t.accent}80` }}/>
                      </div>
                      <div style={{ flex:1, padding:'5px 8px', display:'flex', flexDirection:'column', gap:3 }}>
                        {[100,70,85,55,78].map((w,i)=>(
                          <div key={i} style={{ height:2.5, width:`${w}%`, borderRadius:2, background:`${t.accent}25` }}/>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* MINIMAL — ultra-clean lines */}
                  {t.layout === 'minimal' && (
                    <div style={{ display:'flex', flexDirection:'column', height:'100%', padding:'8px 8px', gap:3 }}>
                      <div style={{ width:'70%', height:5, borderRadius:2, background:t.accent, marginBottom:4 }}/>
                      {[100,60,0,90,72,0,85,55,70].map((w,i)=>(
                        w===0
                          ? <div key={i} style={{ height:1, background:'#e2e8f0', marginVertical:2 }}/>
                          : <div key={i} style={{ height:2.5, width:`${w}%`, borderRadius:2, background:`${t.accent}20` }}/>
                      ))}
                    </div>
                  )}
                </div>

                {/* Name + ATS % */}
                <div className="rg-tpl-icon-info">
                  <span className="rg-tpl-icon-name">{t.name}</span>
                  <span className="rg-tpl-icon-score" style={{ color: t.accent }}>{t.atsScore}%</span>
                </div>

                {/* Active checkmark */}
                {isActive && (
                  <div className="rg-tpl-icon-badge" style={{ background: t.accent }}>
                    <CheckCircle2 size={11} color="#fff"/>
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Download Zone */}
      <div className="rg-download-zone">
        <div className="rg-download-zone-left">
          <div className="rg-download-template-tag" style={{ background:template.accentLight,color:template.accent,borderColor:template.accentBorder }}>
            <LayoutTemplate size={13}/> {template.name}
          </div>
          <div className="rg-download-meta">ATS Score: <strong>{template.atsScore}%</strong> · PDF Format</div>
        </div>
        {!data.isReady ? (
          <button className="rg-generate-btn" style={{ background:`linear-gradient(135deg, ${template.accent}, ${template.accent}dd)` }}
            onClick={() => setData(p => ({ ...p, isReady: true }))}>
            <CheckCircle2 size={17}/> Generate Resume PDF
          </button>
        ) : (
          <Suspense fallback={<div className="rg-pdf-loading"><Loader2 size={16} className="rg-spin"/> Building PDF…</div>}>
            <ResumePDFDownloader data={data} templateId={template.id} onCancel={() => setData(p => ({ ...p, isReady: false }))} />
          </Suspense>
        )}
      </div>
    </div>
  );
};

// ─── Template SVG Previews ────────────────────────────────────────────────────
const TemplatePreviewCard = ({ template, onSelect }) => {
  const { accent, accentLight, accentBorder } = template;

  const PreviewSVG = () => {
    if (template.layout === 'academic') return (
      <svg viewBox="0 0 220 290" className="rg-template-svg" xmlns="http://www.w3.org/2000/svg">
        <rect width="220" height="290" fill="#fff" rx="4"/>
        {/* Centered name block */}
        <rect x="60" y="12" width="100" height="9" rx="2" fill="#1e293b"/>
        <rect x="70" y="25" width="80" height="5" rx="2" fill="#475569" opacity="0.7"/>
        <rect x="50" y="33" width="120" height="4" rx="2" fill="#94a3b8" opacity="0.5"/>
        {/* Full-width rule */}
        <rect x="14" y="44" width="192" height="2" fill="#1e293b"/>
        {/* CAREER OBJECTIVE */}
        <rect x="14" y="52" width="80" height="5" rx="1" fill="#1e293b"/>
        <rect x="14" y="59" width="192" height="0.75" fill="#e2e8f0"/>
        <rect x="14" y="63" width="192" height="3.5" rx="1" fill="#e2e8f0"/>
        <rect x="14" y="69" width="172" height="3.5" rx="1" fill="#e2e8f0"/>
        {/* SKILLS */}
        <rect x="14" y="80" width="42" height="5" rx="1" fill="#1e293b"/>
        <rect x="14" y="87" width="192" height="0.75" fill="#e2e8f0"/>
        {[0,1,2,3].map(i=><rect key={i} x="20" y={92+i*7} width={160-i*5} height="3.5" rx="1" fill="#e2e8f0"/>)}
        {/* EDUCATION */}
        <rect x="14" y="124" width="58" height="5" rx="1" fill="#1e293b"/>
        <rect x="14" y="131" width="192" height="0.75" fill="#e2e8f0"/>
        <rect x="14" y="136" width="120" height="4.5" rx="1" fill="#334155" opacity="0.8"/>
        <rect x="14" y="143" width="100" height="3.5" rx="1" fill="#e2e8f0"/>
        <rect x="14" y="150" width="110" height="4.5" rx="1" fill="#334155" opacity="0.8"/>
        <rect x="14" y="157" width="90" height="3.5" rx="1" fill="#e2e8f0"/>
        {/* PROJECTS */}
        <rect x="14" y="168" width="52" height="5" rx="1" fill="#1e293b"/>
        <rect x="14" y="175" width="192" height="0.75" fill="#e2e8f0"/>
        {[0,1].map(i=>(<g key={i}>
          <rect x="14" y={180+i*24} width="120" height="4.5" rx="1" fill="#334155" opacity="0.8"/>
          <rect x="14" y={187+i*24} width="100" height="3.5" rx="1" fill="#e2e8f0"/>
          <rect x="18" y={193+i*24} width="140" height="3" rx="1" fill="#e2e8f0" opacity="0.7"/>
        </g>))}
        {/* CERTIFICATES */}
        <rect x="14" y="234" width="72" height="5" rx="1" fill="#1e293b"/>
        <rect x="14" y="241" width="192" height="0.75" fill="#e2e8f0"/>
        {[0,1,2].map(i=><rect key={i} x="20" y={246+i*7} width={145-i*12} height="3.5" rx="1" fill="#e2e8f0"/>)}
      </svg>
    );

    if (template.layout === 'sidebar') return (
      <svg viewBox="0 0 220 290" className="rg-template-svg" xmlns="http://www.w3.org/2000/svg">
        <rect width="220" height="290" fill="#fff" rx="4"/>
        <rect x="0" y="0" width="68" height="290" fill={accentLight} rx="4"/>
        <rect x="10" y="18" width="48" height="8" rx="3" fill={accent} opacity="0.7"/>
        <rect x="10" y="30" width="36" height="5" rx="2" fill={accent} opacity="0.4"/>
        <rect x="10" y="50" width="48" height="1" rx="1" fill={accent} opacity="0.2"/>
        {[0,1,2,3].map(i=><rect key={i} x="10" y={58+i*9} width={28+Math.sin(i)*10} height="5" rx="2" fill="#94a3b8" opacity="0.5"/>)}
        <rect x="10" y="110" width="48" height="1" rx="1" fill={accent} opacity="0.2"/>
        {[0,1,2].map(i=><rect key={i} x="10" y={118+i*9} width={32} height="5" rx="2" fill="#94a3b8" opacity="0.45"/>)}
        <rect x="80" y="18" width="120" height="10" rx="3" fill={accent}/>
        <rect x="80" y="32" width="80" height="6" rx="2" fill="#94a3b8" opacity="0.5"/>
        <rect x="80" y="55" width="40" height="5" rx="2" fill={accent} opacity="0.6"/>
        {[0,1,2].map(i=><rect key={i} x="80" y={65+i*8} width={100} height="4" rx="2" fill="#e2e8f0"/>)}
        <rect x="80" y="110" width="40" height="5" rx="2" fill={accent} opacity="0.6"/>
        {[0,1,2].map(i=><rect key={i} x="80" y={120+i*8} width={100} height="4" rx="2" fill="#e2e8f0"/>)}
        <rect x="80" y="165" width="40" height="5" rx="2" fill={accent} opacity="0.6"/>
        {[0,1,2,3].map(i=><rect key={i} x="80" y={175+i*8} width={90+i%2*10} height="4" rx="2" fill="#e2e8f0"/>)}
      </svg>
    );
    if (template.layout === 'executive') return (
      <svg viewBox="0 0 220 290" className="rg-template-svg" xmlns="http://www.w3.org/2000/svg">
        <rect width="220" height="290" fill="#fff" rx="4"/>
        <rect x="0" y="0" width="220" height="52" fill={accent} rx="4"/>
        <rect x="0" y="44" width="220" height="8" fill={accent} opacity="0.7"/>
        <rect x="14" y="12" width="90" height="11" rx="3" fill="#fff" opacity="0.95"/>
        <rect x="14" y="27" width="66" height="6" rx="2" fill="#fff" opacity="0.6"/>
        <rect x="14" y="70" width="36" height="5" rx="2" fill={accent} opacity="0.8"/>
        {[0,1,2].map(i=><rect key={i} x="14" y={78+i*8} width={160} height="4" rx="2" fill="#e2e8f0"/>)}
        <rect x="14" y="120" width="36" height="5" rx="2" fill={accent} opacity="0.8"/>
        {[0,1].map(i=>(<g key={i}><rect x="14" y={128+i*30} width="100" height="5" rx="2" fill="#475569" opacity="0.6"/><rect x="14" y={136+i*30} width="80" height="4" rx="2" fill="#e2e8f0"/></g>))}
        <rect x="14" y="195" width="36" height="5" rx="2" fill={accent} opacity="0.8"/>
        {[0,1,2].map(i=><rect key={i} x="14" y={202+i*8} width={140+i%2*20} height="4" rx="2" fill="#e2e8f0"/>)}
      </svg>
    );
    if (template.layout === 'minimal') return (
      <svg viewBox="0 0 220 290" className="rg-template-svg" xmlns="http://www.w3.org/2000/svg">
        <rect width="220" height="290" fill="#fff" rx="4"/>
        <rect x="20" y="22" width="120" height="10" rx="2" fill="#1e293b"/>
        <rect x="20" y="36" width="80" height="5" rx="2" fill="#94a3b8"/>
        <rect x="20" y="46" width="160" height="1" rx="1" fill="#e2e8f0"/>
        <rect x="20" y="54" width="60" height="4" rx="2" fill="#94a3b8" opacity="0.6"/>
        <rect x="20" y="60" width="140" height="4" rx="2" fill="#e2e8f0"/>
        <rect x="20" y="82" width="160" height="1" rx="1" fill="#e2e8f0"/>
        <rect x="20" y="90" width="60" height="4" rx="2" fill="#94a3b8" opacity="0.6"/>
        {[0,1,2].map(i=><rect key={i} x="20" y={98+i*8} width={140-i*10} height="4" rx="2" fill="#e2e8f0"/>)}
        <rect x="20" y="128" width="160" height="1" rx="1" fill="#e2e8f0"/>
        <rect x="20" y="136" width="60" height="4" rx="2" fill="#94a3b8" opacity="0.6"/>
        {[0,1].map(i=>(<g key={i}><rect x="20" y={144+i*28} width="120" height="5" rx="2" fill="#334155"/><rect x="20" y={152+i*28} width="90" height="4" rx="2" fill="#e2e8f0"/></g>))}
        <rect x="20" y="204" width="160" height="1" rx="1" fill="#e2e8f0"/>
        {[0,1,2,3].map(i=><rect key={i} x="20" y={212+i*7} width={130+i%2*10} height="4" rx="2" fill="#e2e8f0"/>)}
      </svg>
    );
    // Classic (default)
    return (
      <svg viewBox="0 0 220 290" className="rg-template-svg" xmlns="http://www.w3.org/2000/svg">
        <rect width="220" height="290" fill="#fff" rx="4"/>
        <rect x="0" y="0" width="220" height="62" fill={accentLight} rx="4"/>
        <rect x="14" y="14" width="110" height="11" rx="3" fill={accent}/>
        <rect x="14" y="30" width="80" height="6" rx="2" fill={accent} opacity="0.5"/>
        <rect x="14" y="41" width="120" height="4" rx="2" fill="#94a3b8" opacity="0.6"/>
        <rect x="14" y="75" width="50" height="1" rx="1" fill={accent}/>
        <rect x="14" y="80" width="192" height="1" fill="#e2e8f0"/>
        {[0,1,2].map(i=><rect key={i} x="14" y={86+i*8} width={160-i*15} height="4" rx="2" fill="#e2e8f0"/>)}
        <rect x="14" y="118" width="50" height="5" rx="2" fill={accent} opacity="0.8"/>
        <rect x="14" y="116" width="192" height="1" fill="#e2e8f0"/>
        {[0,1].map(i=>(<g key={i}><rect x="14" y={126+i*28} width="135" height="5" rx="2" fill="#334155" opacity="0.8"/><rect x="14" y={134+i*28} width="100" height="4" rx="2" fill="#94a3b8" opacity="0.5"/><rect x="14" y={140+i*28} width="160" height="4" rx="2" fill="#e2e8f0"/></g>))}
        <rect x="14" y="190" width="50" height="5" rx="2" fill={accent} opacity="0.8"/>
        <rect x="14" y="188" width="192" height="1" fill="#e2e8f0"/>
        {[0,1,2,3].map(i=><rect key={i} x="14" y={198+i*8} width={155-i*10} height="4" rx="2" fill="#e2e8f0"/>)}
      </svg>
    );
  };

  return (
    <motion.button
      className="rg-template-card"
      onClick={() => onSelect(template)}
      whileHover={{ y: -6, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type:'spring', stiffness:300, damping:22 }}
      style={{ '--accent': accent }}
    >
      <div className="rg-template-preview" style={{ background: template.previewBg }}>
        <PreviewSVG />
        <div className="rg-ats-badge" style={{ background:accentLight, color:accent, borderColor:accentBorder }}>
          <Star size={10}/> ATS {template.atsScore}%
        </div>
      </div>
      <div className="rg-template-info">
        <h4 className="rg-template-name">{template.name}</h4>
        <p className="rg-template-desc">{template.desc}</p>
        <div className="rg-template-cta">Use Template <ArrowRight size={13}/></div>
      </div>
    </motion.button>
  );
};

// ─── Step Validation ─────────────────────────────────────────────────────
const validateStep = (stepIdx, data) => {
  const errs = [];
  switch (stepIdx) {
    case 0: { // Personal Info
      const n = data.personal.name?.trim();
      const e = data.personal.email?.trim();
      const p = data.personal.phone?.trim();
      if (!n) errs.push('Full name is required.');
      else if (n.length < 2) errs.push('Name must be at least 2 characters.');
      if (!e) errs.push('Email address is required.');
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) errs.push('Enter a valid email (e.g. you@gmail.com).');
      if (p && !/^[\+\d][\d\s\-\(\)]{5,14}$/.test(p)) errs.push('Phone number appears invalid — use 7–15 digits.');
      break;
    }
    case 1: { // Objective
      const words = (data.objective || '').trim().split(/\s+/).filter(Boolean);
      if (!data.objective?.trim()) errs.push('Career objective / summary is required.');
      else if (words.length < 10)
        errs.push(`Objective too short — ${words.length}/10 words minimum for a strong impression.`);
      break;
    }
    case 2: { // Skills
      const filled = data.skills.technical.filter(s => s.label?.trim() && s.value?.trim());
      if (filled.length === 0)
        errs.push('Add at least one skill category with values (e.g. Languages: Java | Python).');
      break;
    }
    case 3: { // Education
      data.education.forEach((edu, i) => {
        if (!edu.degree?.trim()) errs.push(`Education #${i + 1}: Degree / qualification is required.`);
        if (!edu.school?.trim()) errs.push(`Education #${i + 1}: School / university name is required.`);
      });
      break;
    }
    case 4: { // Projects
      data.projects.forEach((proj, i) => {
        if (!proj.name?.trim()) errs.push(`Project #${i + 1}: Project name is required.`);
      });
      break;
    }
    case 5: { // Experience
      data.experience.forEach((exp, i) => {
        const hasData = exp.title?.trim() || exp.company?.trim() || exp.period?.trim() || exp.description?.trim();
        if (hasData) {
          if (!exp.title?.trim()) errs.push(`Experience #${i + 1}: Job title is required.`);
          if (!exp.company?.trim()) errs.push(`Experience #${i + 1}: Company name is required.`);
        }
      });
      break;
    }
    default: break; // Step 6 (Certs) is optional
  }
  return { isValid: errs.length === 0, errs };
};

// ─── Wizard Modal ─────────────────────────────────────────────────────────────
const ResumeWizard = ({ template, onClose }) => {
  const [step, setStep]           = useState(0);
  const [data, setData]           = useState(defaultData());
  const [animDir, setDir]         = useState(1);
  const [key, setKey]             = useState(0);
  const [activeTemplate, setActiveTemplate] = useState(template);
  // Validation
  const [stepErrors, setStepErrors] = useState([]);
  const [showErrors, setShowErrors] = useState(false);
  const shakeRef   = useRef(null);

  const total = STEPS.length;
  const pct   = Math.round(((step + 1) / total) * 100);
  const Icon  = STEPS[step].icon;

  const goTo = useCallback((next) => {
    // Only validate when moving FORWARD
    if (next > step) {
      const { isValid, errs } = validateStep(step, data);
      if (!isValid) {
        setStepErrors(errs);
        setShowErrors(true);
        // Trigger shake on the Continue button
        if (shakeRef.current) {
          shakeRef.current.classList.remove('rg-shake');
          void shakeRef.current.offsetWidth; // reflow to re-trigger animation
          shakeRef.current.classList.add('rg-shake');
        }
        return;
      }
    }
    // Clear errors and navigate
    setShowErrors(false);
    setStepErrors([]);
    setDir(next > step ? 1 : -1);
    setKey(k => k + 1);
    setStep(next);
  }, [step, data]);

  const stepVariants = {
    initial: (d) => ({ opacity:0, x: d>0 ? 40 : -40 }),
    animate: { opacity:1, x:0, transition:{ duration:0.25, ease:'easeOut' } },
    exit:    (d) => ({ opacity:0, x: d>0 ? -40 : 40, transition:{ duration:0.2 } }),
  };

  const renderStep = () => {
    switch (step) {
      case 0: return <StepPersonal       data={data} setData={setData}/>;
      case 1: return <StepObjective      data={data} setData={setData}/>;
      case 2: return <StepSkills         data={data} setData={setData}/>;
      case 3: return <StepEducation      data={data} setData={setData}/>;
      case 4: return <StepProjects       data={data} setData={setData}/>;
      case 5: return <StepExperience     data={data} setData={setData}/>;
      case 6: return <StepCertifications data={data} setData={setData}/>;
      case 7: return <StepReview data={data} setData={setData} template={activeTemplate} allTemplates={TEMPLATES} onTemplateChange={setActiveTemplate}/>;
      default: return null;
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="rg-overlay"
        initial={{ opacity:0 }}
        animate={{ opacity:1 }}
        exit={{ opacity:0 }}
        onClick={e => e.target===e.currentTarget && onClose()}
      >
        <motion.div
          className="rg-wizard"
          initial={{ opacity:0, y:30, scale:0.94 }}
          animate={{ opacity:1, y:0, scale:1 }}
          exit={{ opacity:0, y:20 }}
          transition={{ type:'spring', stiffness:280, damping:26 }}
        >
          {/* Header */}
          <div className="rg-wizard-header">
            <div className="rg-wizard-header-left">
              <div className="rg-wizard-icon" style={{ background:activeTemplate.accentLight, color:activeTemplate.accent }}>
                <Icon size={17}/>
              </div>
              <div>
                <div className="rg-wizard-title">{STEPS[step].label}</div>
                <div className="rg-wizard-sub">Step {step+1} of {total} · {activeTemplate.name}</div>
              </div>
            </div>
            <button className="rg-wizard-close" onClick={onClose}><X size={17}/></button>
          </div>

          {/* Progress — Advanced Step Track */}
          <div className="rg-wizard-progress">
            <div className="rg-step-track">
              {STEPS.map((s, i) => {
                const SIcon  = s.icon;
                const done   = i < step;
                const active = i === step;
                return (
                  // Fragment with key fixes laggy React reconciliation
                  <Fragment key={i}>
                    <button
                      className={`rg-step-node ${done ? 'done' : ''} ${active ? 'active' : ''}`}
                      onClick={() => goTo(i)}
                    >
                      <span className="rg-step-node-circle">
                        {done ? <CheckCircle2 size={14}/> : <SIcon size={13}/>}
                      </span>
                      <span className="rg-step-node-label">{s.label}</span>
                    </button>
                    {i < STEPS.length - 1 && (
                      <div className={`rg-step-connector ${done ? 'filled' : ''}`} />
                    )}
                  </Fragment>
                );
              })}
            </div>
            <div className="rg-progress-track">
              <motion.div className="rg-progress-fill"
                style={{ background:`linear-gradient(90deg, ${activeTemplate.accent}, ${activeTemplate.accent}cc)` }}
                animate={{ width:`${pct}%` }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />
            </div>
            <div className="rg-progress-pct">{pct}% complete</div>
          </div>

          {/* Step Content */}
          <div className="rg-wizard-body">
            <AnimatePresence mode="wait" custom={animDir}>
              <motion.div key={key} custom={animDir} variants={stepVariants} initial="initial" animate="animate" exit="exit">
                {renderStep()}
              </motion.div>
            </AnimatePresence>

            {/* Inline validation error panel */}
            {showErrors && stepErrors.length > 0 && (
              <div className="rg-validation-panel">
                <AlertCircle size={15} className="rg-validation-icon" />
                <ul className="rg-validation-list">
                  {stepErrors.map((err, i) => <li key={i}>{err}</li>)}
                </ul>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="rg-wizard-footer">
            <button className="rg-btn-back" onClick={step === 0 ? onClose : () => goTo(step - 1)}>
              {step === 0 ? <><X size={14}/> Close</> : <><ChevronLeft size={15}/> Back</>}
            </button>
            <div className="rg-step-counter">{step + 1} / {total}</div>
            {step < total - 1 ? (
              <button
                ref={shakeRef}
                className="rg-btn-next"
                style={{ background: `linear-gradient(135deg, ${activeTemplate.accent}, ${activeTemplate.accent}dd)` }}
                onClick={() => goTo(step + 1)}
              >
                Continue <ChevronRight size={15}/>
              </button>
            ) : <span/>}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

// ─── Landing Page ─────────────────────────────────────────────────────────────
const TemplateSelector = ({ onSelect }) => (
  <div className="rg-landing">
    <div className="rg-landing-hero">
      <motion.div className="rg-landing-badge" initial={{ opacity:0,y:-10 }} animate={{ opacity:1,y:0 }}>
        <Sparkles size={13}/> ATS Resume Builder
      </motion.div>
      <motion.h2 className="rg-landing-h2" initial={{ opacity:0,y:20 }} animate={{ opacity:1,y:0 }} transition={{ delay:0.1 }}>
        Build Your <span className="rg-gradient-text">Perfect Resume</span>
      </motion.h2>
      <motion.p className="rg-landing-p" initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.2 }}>
        Choose one of 5 professionally-designed templates. Complete 8 quick steps.<br/>
        We handle the formatting — you get the job.
      </motion.p>
    </div>

    <motion.div className="rg-how-pills" initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.25 }}>
      {['Pick a template','Fill 8 steps','Review data','Download PDF'].map((l,i)=>(
        <div key={i} className="rg-how-pill">
          <div className="rg-how-pill-num">{i+1}</div>
          <span>{l}</span>
        </div>
      ))}
    </motion.div>

    <div className="rg-templates-grid">
      {TEMPLATES.map((t,i)=>(
        <motion.div key={t.id} initial={{ opacity:0,y:24 }} animate={{ opacity:1,y:0 }} transition={{ delay:0.1+i*0.07 }}>
          <TemplatePreviewCard template={t} onSelect={onSelect}/>
        </motion.div>
      ))}
    </div>
  </div>
);

// ─── Main Export ──────────────────────────────────────────────────────────────
const ResumeGenerator = () => {
  const [selected, setSelected] = useState(null);
  const [open, setOpen]         = useState(false);
  const pick  = (t) => { setSelected(t); setOpen(true); };
  const close = ()  => { setOpen(false); setSelected(null); };
  return (
    <>
      <TemplateSelector onSelect={pick} />
      {open && selected && <ResumeWizard template={selected} onClose={close} />}
    </>
  );
};

export default ResumeGenerator;
