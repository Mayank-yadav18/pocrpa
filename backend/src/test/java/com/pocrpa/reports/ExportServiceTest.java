package com.pocrpa.reports;

import com.pocrpa.reports.ReportDtos.Chart;
import com.pocrpa.reports.ReportDtos.Kpi;
import com.pocrpa.reports.ReportDtos.ReportData;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** Proves the Excel and PDF files are real, readable files (no database or server needed). */
class ExportServiceTest {

    private final ExportService export = new ExportService();

    private static ReportData sample(boolean withRows) {
        return new ReportData("attendance", "Attendance and utilisation", "01 Oct 2026 to 07 Oct 2026",
                List.of(new Kpi("People", "2")), new Chart("Utilisation", List.of("A", "B"), List.of(70.0, 80.0)),
                List.of("Person", "Hours", "Utilisation"),
                withRows ? List.of(List.of("Isha Analyst", "40", "80%"), List.of("Rohan Developer", "36.5", "73%")) : List.of());
    }

    @Test
    void excelContainsHeaderAndNumbers() throws Exception {
        byte[] bytes = export.toExcel(sample(true));
        try (Workbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            Sheet s = wb.getSheetAt(0);
            boolean foundHeader = false, foundNumber = false;
            for (var row : s) {
                if (row.getCell(0) != null && "Person".equals(row.getCell(0).getStringCellValue())) foundHeader = true;
                if (row.getCell(1) != null && row.getCell(1).getCellType() == org.apache.poi.ss.usermodel.CellType.NUMERIC
                        && row.getCell(1).getNumericCellValue() == 40.0) foundNumber = true;
            }
            assertTrue(foundHeader, "header row present");
            assertTrue(foundNumber, "numbers are stored as numbers so Excel can sum them");
        }
    }

    @Test
    void pdfIsAValidPdf() {
        byte[] bytes = export.toPdf(sample(true));
        assertTrue(bytes.length > 500);
        assertEquals("%PDF", new String(bytes, 0, 4, StandardCharsets.US_ASCII));
    }

    @Test
    void emptyReportsStillExport() throws Exception {
        assertTrue(export.toExcel(sample(false)).length > 0);
        assertTrue(export.toPdf(sample(false)).length > 0);
    }
}
