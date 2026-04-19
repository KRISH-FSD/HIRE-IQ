import os

filepath = 'e:/MINI PROJECT/HIREIQ/FRONTEND/src/pages/MockInterview/InterviewRoom.jsx'

with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Body Language Metrics Safest logic
content = content.replace(
    '{currentFeedback.facial.confidence_score}%',
    '{currentFeedback.fast_analysis?.facial?.confidence_score || 0}%'
)
content = content.replace(
    '{currentFeedback.facial.eye_contact_score}%',
    '{currentFeedback.fast_analysis?.facial?.eye_contact_score || 0}%'
)
content = content.replace(
    '{currentFeedback.facial.posture_score}%',
    '{currentFeedback.fast_analysis?.facial?.posture_score || 0}%'
)

# Also ensure currentFeedback check is solid if any other parts reference .facial
# I will do a bulk safety check for .facial.
content = content.replace('currentFeedback.facial.', 'currentFeedback.fast_analysis?.facial?.')

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)
