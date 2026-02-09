import pdfplumber
import docx

def extract_resume_text(file):
    if file.filename.endswith(".pdf"):
        with pdfplumber.open(file) as pdf:
            text=""
            for page in pdf.pages:
                text=text+page.extract_text() or ""
            return text
    
    if file.filename.endswith(".docx"):
        doc=docx.Document(file)
        return " ".join(p.text for p in doc.paragraphs)
    
    return ""