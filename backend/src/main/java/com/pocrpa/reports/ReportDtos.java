package com.pocrpa.reports;

import java.util.List;

public final class ReportDtos {
    private ReportDtos() { }

    public record Kpi(String label, String value) { }

    /** Optional simple bar chart shown above the table (label -> number). */
    public record Chart(String title, List<String> labels, List<Double> values) { }

    /**
     * Every report is just a table with a title, a few headline numbers and (optionally) one chart.
     * Keeping one shape means the screen, the Excel export and the PDF export all work for every report.
     */
    public record ReportData(String type, String title, String subtitle, List<Kpi> kpis, Chart chart,
                             List<String> columns, List<List<String>> rows) { }

    public record ReportInfo(String type, String title, String description, boolean usesDates) { }
}
