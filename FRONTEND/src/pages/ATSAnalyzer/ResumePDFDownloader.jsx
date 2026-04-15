import { 
  Document, Page, Text, View, StyleSheet, 
  PDFDownloadLink, Font 
} from '@react-pdf/renderer';
import { Download, X } from 'lucide-react';

// ─── Register Fonts ──────────────────────────────────────────────────────────
Font.register({
  family: 'Inter',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfMZhrib2Bg-4.ttf', fontWeight: 400 },
    { src: 'https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuI6fMZhrib2Bg-4.ttf', fontWeight: 600 },
    { src: 'https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuGpfMZhrib2Bg-4.ttf', fontWeight: 700 },
  ],
});

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: { 
    padding: 40, 
    fontFamily: 'Inter', 
    fontSize: 10, 
    color: '#1e293b',
    backgroundColor: '#fff'
  },
  
  // Classic Layout
  header: { marginBottom: 20, textAlign: 'center', borderBottom: '1pt solid #e2e8f0', paddingBottom: 15 },
  name: { fontSize: 24, fontWeight: 700, color: '#0f172a', marginBottom: 4 },
  subtitle: { fontSize: 12, color: '#64748b', fontWeight: 600, marginBottom: 8 },
  contactRow: { flexDirection: 'row', justifyContent: 'center', gap: 15, fontSize: 9, color: '#475569' },
  
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 11, fontWeight: 700, color: '#1e40af', textTransform: 'uppercase', borderBottom: '1pt solid #bfdbfe', paddingBottom: 3, marginBottom: 10 },
  
  text: { lineHeight: 1.5, marginBottom: 5 },
  bold: { fontWeight: 700 },
  
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  itemTitle: { fontWeight: 600, fontSize: 10.5, color: '#0f172a' },
  itemDate: { color: '#64748b', fontSize: 9 },
  itemSub: { fontSize: 9.5, color: '#475569', fontStyle: 'italic', marginBottom: 4 },

  // Modern Sidebar Styling
  modernContainer: { flexDirection: 'row', height: '100%', margin: -40 },
  sidebar: { width: '30%', backgroundColor: '#f8fafc', padding: 30, borderRight: '1pt solid #f1f5f9' },
  main: { width: '70%', padding: 30 },
  sideTitle: { fontSize: 10, fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase', marginBottom: 10, marginTop: 20 },
  sideText: { fontSize: 9, color: '#475569', marginBottom: 4 },
});

// ─── Resume Document Component ───────────────────────────────────────────────
const ResumeDocument = ({ data, templateId }) => {
  const { personal, objective, skills, education, projects, certifications } = data;

  const RenderSkills = () => (
    <View>
      {skills.technical.map((s, i) => (
        <Text key={i} style={{ marginBottom: 4 }}>
          <Text style={s.bold}>{s.label}: </Text>
          <Text>{s.value}</Text>
        </Text>
      ))}
      <Text style={{ marginTop: 5 }}>
        <Text style={s.bold}>Soft Skills: </Text>
        <Text>{skills.soft}</Text>
      </Text>
    </View>
  );

  return (
    <Document title={`${personal.name || 'Resume'} - HireIQ`}>
      <Page size="A4" style={s.page}>
        
        {/* Header Section */}
        <View style={s.header}>
          <Text style={s.name}>{personal.name || 'YOUR NAME'}</Text>
          <Text style={s.subtitle}>{personal.subtitle || 'Your Professional Title'}</Text>
          <View style={s.contactRow}>
            <Text>{personal.email}</Text>
            <Text>•</Text>
            <Text>{personal.phone}</Text>
            <Text>•</Text>
            <Text>{personal.location}</Text>
          </View>
        </View>

        {/* Objective */}
        {objective && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Summary</Text>
            <Text style={s.text}>{objective}</Text>
          </View>
        )}

        {/* Skills */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Technical Expertise</Text>
          <RenderSkills />
        </View>

        {/* Education */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Education</Text>
          {education.map((edu, i) => (
            <View key={i} style={{ marginBottom: 10 }}>
              <View style={s.itemHeader}>
                <Text style={s.itemTitle}>{edu.school}</Text>
                <Text style={s.itemDate}>{edu.year}</Text>
              </View>
              <Text style={s.itemSub}>{edu.degree} {edu.grade ? `| ${edu.grade}` : ''}</Text>
            </View>
          ))}
        </View>

        {/* Projects */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Key Projects</Text>
          {projects.map((proj, i) => (
            <View key={i} style={{ marginBottom: 10 }}>
              <View style={s.itemHeader}>
                <Text style={s.itemTitle}>{proj.name}</Text>
                <Text style={s.itemDate}>{proj.links}</Text>
              </View>
              <Text style={s.itemSub}>Tech Stack: {proj.tech}</Text>
            </View>
          ))}
        </View>

        {/* Certifications */}
        {certifications.length > 0 && certifications[0] !== '' && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Certifications & Awards</Text>
            {certifications.map((cert, i) => (
              <Text key={i} style={{ marginBottom: 4 }}>• {cert}</Text>
            ))}
          </View>
        )}

      </Page>
    </Document>
  );
};

// ─── Main Downloader Component ───────────────────────────────────────────────
const ResumePDFDownloader = ({ data, templateId, onCancel }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 15 }}>
      <PDFDownloadLink 
        document={<ResumeDocument data={data} templateId={templateId} />} 
        fileName={`${data.personal.name || 'Resume'}_HireIQ.pdf`}
        style={{
          background: 'linear-gradient(135deg, #10b981, #059669)',
          color: 'white',
          textDecoration: 'none',
          padding: '15px 44px',
          borderRadius: 14,
          fontSize: 15,
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          boxShadow: '0 10px 30px rgba(16, 185, 129, 0.3)',
        }}
      >
        {({ blob, url, loading, error }) => (
          <>
            <Download size={18} />
            {loading ? 'Generating PDF...' : 'Download My Resume'}
          </>
        )}
      </PDFDownloadLink>

      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          color: '#64748b',
          border: '1px solid #e2e8f0',
          padding: '10px 24px',
          borderRadius: 12,
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <X size={14} /> Reset & Edit
      </button>
    </div>
  );
};

export default ResumePDFDownloader;
