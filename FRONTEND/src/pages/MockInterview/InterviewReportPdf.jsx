import React from "react";
import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";

const styles = StyleSheet.create({
    page: {
        padding: 32,
        fontSize: 10,
        color: "#334155",
        fontFamily: "Helvetica",
        backgroundColor: "#ffffff",
    },
    header: {
        marginBottom: 18,
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: "#E2E8F0",
    },
    brand: {
        fontSize: 11,
        color: "#6D28D9",
        fontFamily: "Helvetica-Bold",
        marginBottom: 8,
    },
    title: {
        fontSize: 24,
        color: "#0F172A",
        fontFamily: "Helvetica-Bold",
        marginBottom: 6,
    },
    subtitle: {
        fontSize: 10,
        color: "#64748B",
        lineHeight: 1.5,
    },
    metricGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
        marginBottom: 18,
    },
    metricCard: {
        width: "48%",
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 12,
        padding: 12,
        backgroundColor: "#F8FAFC",
    },
    metricLabel: {
        fontSize: 8,
        color: "#64748B",
        textTransform: "uppercase",
        marginBottom: 4,
        letterSpacing: 0.6,
    },
    metricValue: {
        fontSize: 18,
        color: "#6D28D9",
        fontFamily: "Helvetica-Bold",
    },
    section: {
        marginBottom: 18,
    },
    sectionTitle: {
        fontSize: 13,
        color: "#0F172A",
        fontFamily: "Helvetica-Bold",
        marginBottom: 10,
    },
    rowTable: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 12,
        overflow: "hidden",
    },
    row: {
        flexDirection: "row",
        borderBottomWidth: 1,
        borderBottomColor: "#E2E8F0",
        backgroundColor: "#FFFFFF",
    },
    rowAlt: {
        backgroundColor: "#F8FAFC",
    },
    cellLabel: {
        width: "35%",
        padding: 9,
        color: "#475569",
        fontFamily: "Helvetica-Bold",
        borderRightWidth: 1,
        borderRightColor: "#E2E8F0",
    },
    cellValue: {
        width: "65%",
        padding: 9,
        color: "#0F172A",
    },
    chipsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    chip: {
        paddingVertical: 7,
        paddingHorizontal: 10,
        borderRadius: 999,
        backgroundColor: "#F3E8FF",
        color: "#6D28D9",
        fontSize: 9,
        fontFamily: "Helvetica-Bold",
    },
    questionCard: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 14,
        padding: 14,
        marginBottom: 12,
        backgroundColor: "#FFFFFF",
    },
    questionTitle: {
        fontSize: 11,
        color: "#0F172A",
        fontFamily: "Helvetica-Bold",
        marginBottom: 6,
        lineHeight: 1.45,
    },
    scoreRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: 8,
    },
    scoreBadge: {
        paddingVertical: 5,
        paddingHorizontal: 8,
        borderRadius: 999,
        backgroundColor: "#EEF2FF",
        color: "#4338CA",
        fontSize: 8.5,
        fontFamily: "Helvetica-Bold",
    },
    bodyText: {
        fontSize: 9.5,
        color: "#334155",
        lineHeight: 1.55,
        marginBottom: 6,
    },
    smallHeading: {
        fontSize: 9,
        color: "#64748B",
        fontFamily: "Helvetica-Bold",
        textTransform: "uppercase",
        marginBottom: 4,
        marginTop: 2,
        letterSpacing: 0.4,
    },
    bullet: {
        fontSize: 9.5,
        color: "#334155",
        lineHeight: 1.5,
        marginBottom: 3,
    },
    footer: {
        position: "absolute",
        left: 32,
        right: 32,
        bottom: 18,
        borderTopWidth: 1,
        borderTopColor: "#E2E8F0",
        paddingTop: 6,
        flexDirection: "row",
        justifyContent: "space-between",
        fontSize: 8,
        color: "#94A3B8",
    },
});

const safe = (value, fallback = "—") => {
    if (value === null || value === undefined) return fallback;
    const text = String(value).trim();
    return text || fallback;
};

const pct = (value) => `${Math.round(Number(value) || 0)}%`;

const InterviewReportPdfDocument = ({ report }) => {
    const { session, questions } = report;
    const roadmap = session.improvement_roadmap || {};
    const pillars = session.pillars || {};
    const createdAt = session.created_at
        ? new Date(session.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
        : "—";

    const roadmapRows = [
        ...(roadmap.strengths || []).slice(0, 4).map((item) => ({ label: "Strength", value: item })),
        ...(roadmap.areas_to_improve || []).slice(0, 4).map((item) => ({ label: "Improve", value: item })),
        ...(roadmap.action_items || []).slice(0, 4).map((item) => ({ label: "Action", value: item })),
    ];

    return (
        <Document title={`HireIQ Report ${session.id}`}>
            <Page size="A4" style={styles.page}>
                <View style={styles.header}>
                    <Text style={styles.brand}>HireIQ</Text>
                    <Text style={styles.title}>Interview Performance Report</Text>
                    <Text style={styles.subtitle}>
                        {safe(session.job_role)} · {safe(session.difficulty)} difficulty · {createdAt}
                    </Text>
                </View>

                <View style={styles.metricGrid}>
                    <View style={styles.metricCard}>
                        <Text style={styles.metricLabel}>Overall Score</Text>
                        <Text style={styles.metricValue}>{pct(session.total_score)}</Text>
                    </View>
                    <View style={styles.metricCard}>
                        <Text style={styles.metricLabel}>Letter Grade</Text>
                        <Text style={styles.metricValue}>{safe(session.letter_grade)}</Text>
                    </View>
                    <View style={styles.metricCard}>
                        <Text style={styles.metricLabel}>Questions</Text>
                        <Text style={styles.metricValue}>{questions.length}</Text>
                    </View>
                    <View style={styles.metricCard}>
                        <Text style={styles.metricLabel}>Verdict</Text>
                        <Text style={styles.metricValue}>{safe(roadmap.overall_verdict, "Pending")}</Text>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Session Overview</Text>
                    <View style={styles.rowTable}>
                        {[
                            ["Role", safe(session.job_role)],
                            ["Difficulty", safe(session.difficulty)],
                            ["Status", safe(session.status).replaceAll("_", " ")],
                            ["Feedback Style", safe(session.feedback_style)],
                            ["Questions Requested", safe(session.num_questions)],
                            ["Report Date", createdAt],
                        ].map(([label, value], idx, arr) => (
                            <View
                                key={label}
                                style={[
                                    styles.row,
                                    idx % 2 === 1 ? styles.rowAlt : null,
                                    idx === arr.length - 1 ? { borderBottomWidth: 0 } : null,
                                ]}
                            >
                                <Text style={styles.cellLabel}>{label}</Text>
                                <Text style={styles.cellValue}>{value}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>5-Pillar Performance</Text>
                    <View style={styles.chipsWrap}>
                        {[
                            ["Content", pillars.content_quality],
                            ["Communication", pillars.communication],
                            ["Presence", pillars.presence],
                            ["Consistency", pillars.consistency],
                            ["Growth", pillars.improvement_trend],
                        ].map(([label, value]) => (
                            <Text key={label} style={styles.chip}>{label}: {pct(value)}</Text>
                        ))}
                    </View>
                </View>

                {roadmapRows.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Improvement Roadmap</Text>
                        <View style={styles.rowTable}>
                            {roadmapRows.map((item, idx) => (
                                <View
                                    key={`${item.label}-${idx}`}
                                    style={[
                                        styles.row,
                                        idx % 2 === 1 ? styles.rowAlt : null,
                                        idx === roadmapRows.length - 1 ? { borderBottomWidth: 0 } : null,
                                    ]}
                                >
                                    <Text style={styles.cellLabel}>{item.label}</Text>
                                    <Text style={styles.cellValue}>{safe(item.value)}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                <View style={styles.footer} fixed>
                    <Text>HireIQ Interview Report</Text>
                    <Text>Page 1</Text>
                </View>
            </Page>

            <Page size="A4" style={styles.page}>
                <Text style={styles.sectionTitle}>Question Analysis</Text>
                {questions.slice(0, 6).map((q, idx) => {
                    const answer = q.answer || {};
                    const voice = q.voice || {};
                    const tips = answer.improvement_tips || [];

                    return (
                        <View key={q.question_id || idx} style={styles.questionCard} wrap={false}>
                            <Text style={styles.questionTitle}>
                                Q{q.order || idx + 1}. {safe(q.question_text)}
                            </Text>

                            <View style={styles.scoreRow}>
                                <Text style={styles.scoreBadge}>Overall {pct(answer.overall_score)}</Text>
                                <Text style={styles.scoreBadge}>Relevance {pct(answer.relevance_score)}</Text>
                                <Text style={styles.scoreBadge}>Depth {pct(answer.depth_score)}</Text>
                                <Text style={styles.scoreBadge}>Communication {pct(answer.communication_score)}</Text>
                            </View>

                            <Text style={styles.smallHeading}>AI Feedback</Text>
                            <Text style={styles.bodyText}>{safe(answer.ai_feedback)}</Text>

                            {voice.transcript && (
                                <>
                                    <Text style={styles.smallHeading}>Transcript Preview</Text>
                                    <Text style={styles.bodyText}>
                                        {safe(voice.transcript).slice(0, 320)}
                                        {safe(voice.transcript).length > 320 ? "..." : ""}
                                    </Text>
                                </>
                            )}

                            {tips.length > 0 && (
                                <>
                                    <Text style={styles.smallHeading}>Improvement Tips</Text>
                                    {tips.slice(0, 3).map((tip, tipIdx) => (
                                        <Text key={tipIdx} style={styles.bullet}>• {safe(tip)}</Text>
                                    ))}
                                </>
                            )}

                            {answer.ideal_answer_hint && (
                                <>
                                    <Text style={styles.smallHeading}>Ideal Answer Hint</Text>
                                    <Text style={styles.bodyText}>{safe(answer.ideal_answer_hint)}</Text>
                                </>
                            )}
                        </View>
                    );
                })}

                <View style={styles.footer} fixed>
                    <Text>HireIQ Interview Report</Text>
                    <Text>Page 2</Text>
                </View>
            </Page>
        </Document>
    );
};

export const buildInterviewReportPdf = async (report) => {
    const instance = pdf(<InterviewReportPdfDocument report={report} />);
    return await instance.toBlob();
};

