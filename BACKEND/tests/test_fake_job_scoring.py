from services.fake_job_service import FakeJobService, SEVERITY_SCORES, WEIGHTS


FAKE_DATA_ENTRY_JD = """Position: Data Entry Executive (Work From Home)
Company: Bright Future Solutions Pvt. Ltd.

Job Description:
We are hiring candidates for simple data entry work. No experience required.
Work only 2-3 hours per day from home using mobile or laptop.

Salary & Benefits:
₹30,000 - ₹60,000 per month
Weekly payments guaranteed
Joining bonus ₹5,000
Free training provided
No targets, no pressure

Eligibility:
10th pass or above
Basic typing skills
Freshers welcome

Additional Info:
Limited vacancies-apply fast!
Registration fee ₹999 (refundable after first salary)
Contact HR directly on WhatsApp: +91 XXXXX XXXXX
No interview required
"""


def test_fee_whatsapp_no_interview_job_is_high_risk():
    svc = FakeJobService()
    nlp_flags = svc._nlp_scan(FAKE_DATA_ENTRY_JD)
    flags = [
        *nlp_flags,
        *svc._check_salary(FAKE_DATA_ENTRY_JD),
        *svc._check_contact(FAKE_DATA_ENTRY_JD),
    ]

    dims = {k: 0 for k in WEIGHTS}
    dims["language"] = min(100, sum(SEVERITY_SCORES.get(f["severity"], 0) for f in nlp_flags))
    dims["urgency"] = 82 if any(f["category"] == "Psychological Pressure" for f in flags) else 5
    dims["contact"] = 80 if any(f["category"] == "Contact Legitimacy" for f in flags) else 0
    dims["requirements"] = 74 if any(f["category"] == "Hiring Process Red Flag" for f in flags) else 5
    dims["salary"] = 90 if any(f["category"] == "Salary Anomaly" for f in flags) else 0

    assert any(f["category"] == "Financial Fraud" for f in flags)
    assert any(f["category"] == "Contact Legitimacy" for f in flags)
    assert any(f["category"] == "Hiring Process Red Flag" for f in flags)
    assert svc._compute_score(dims, flags) >= 88
