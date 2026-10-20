package com.pocrpa.reports;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import com.pocrpa.reports.ReportDtos.Kpi;
import com.pocrpa.reports.ReportDtos.ReportData;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/** Turns a ReportData table into an Excel (.xlsx) or PDF file. Look and feel (colours, fonts) is set here. */
@Service
public class ExportService {

    private static final Color NAVY = new Color(0x12, 0x26, 0x3F);
    private static final Color ZEBRA = new Color(0xF3, 0xF6, 0xF9);

    // ---------------- Excel ----------------

    public byte[] toExcel(ReportData d) throws IOException {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet(safeSheetName(d.title()));

            org.apache.poi.ss.usermodel.Font titleFont = wb.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 16);
            CellStyle titleStyle = wb.createCellStyle();
            titleStyle.setFont(titleFont);

            org.apache.poi.ss.usermodel.Font headFont = wb.createFont();
            headFont.setBold(true);
            headFont.setColor(IndexedColors.WHITE.getIndex());
            CellStyle headStyle = wb.createCellStyle();
            headStyle.setFont(headFont);
            headStyle.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            headStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headStyle.setWrapText(true);

            CellStyle subStyle = wb.createCellStyle();
            org.apache.poi.ss.usermodel.Font subFont = wb.createFont();
            subFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());
            subStyle.setFont(subFont);

            int r = 0;
            Row t = sheet.createRow(r++);
            Cell tc = t.createCell(0);
            tc.setCellValue(d.title());
            tc.setCellStyle(titleStyle);
            Row s = sheet.createRow(r++);
            Cell sc = s.createCell(0);
            sc.setCellValue(d.subtitle() == null ? "" : d.subtitle());
            sc.setCellStyle(subStyle);
            for (Kpi k : d.kpis()) {
                Row kr = sheet.createRow(r++);
                kr.createCell(0).setCellValue(k.label());
                kr.createCell(1).setCellValue(k.value());
            }
            r++;
            int headerRow = r;
            Row head = sheet.createRow(r++);
            for (int c = 0; c < d.columns().size(); c++) {
                Cell cell = head.createCell(c);
                cell.setCellValue(d.columns().get(c));
                cell.setCellStyle(headStyle);
            }
            for (List<String> row : d.rows()) {
                Row xr = sheet.createRow(r++);
                for (int c = 0; c < row.size(); c++) writeCell(xr.createCell(c), row.get(c));
            }
            sheet.createFreezePane(0, headerRow + 1);
            if (!d.rows().isEmpty()) sheet.setAutoFilter(new CellRangeAddress(headerRow, r - 1, 0, d.columns().size() - 1));
            for (int c = 0; c < d.columns().size(); c++) {
                try {
                    sheet.autoSizeColumn(c);
                    sheet.setColumnWidth(c, Math.min(Math.max(sheet.getColumnWidth(c) + 600, 2800), 14000));
                } catch (Throwable ignored) {   // no fonts on a headless server: keep the default width
                    sheet.setColumnWidth(c, 5000);
                }
            }
            wb.write(out);
            return out.toByteArray();
        }
    }

    /** Numbers are stored as numbers (so Excel can sum them); everything else as text. */
    private static void writeCell(Cell cell, String v) {
        if (v != null && v.matches("-?\\d+(\\.\\d+)?")) cell.setCellValue(Double.parseDouble(v));
        else cell.setCellValue(v == null ? "" : v);
    }

    private static String safeSheetName(String s) {
        String n = s.replaceAll("[\\\\/?*\\[\\]:]", " ");
        return n.length() > 30 ? n.substring(0, 30) : n;
    }

    // ---------------- PDF ----------------

    public byte[] toPdf(ReportData d) {
        try {
            return buildPdf(d);
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Could not create the PDF", e);
        }
    }

    private byte[] buildPdf(ReportData d) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4.rotate(), 28, 28, 30, 36);
        PdfWriter writer = PdfWriter.getInstance(doc, out);
        writer.setPageEvent(new Footer(d.title()));
        doc.open();

        Font title = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, NAVY);
        Font sub = FontFactory.getFont(FontFactory.HELVETICA, 10, Color.GRAY);
        Font kpiLabel = FontFactory.getFont(FontFactory.HELVETICA, 8, Color.GRAY);
        Font kpiValue = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14, NAVY);

        doc.add(new Paragraph(d.title(), title));
        if (d.subtitle() != null) doc.add(new Paragraph(d.subtitle(), sub));
        doc.add(new Paragraph(" "));

        if (!d.kpis().isEmpty()) {
            PdfPTable k = new PdfPTable(d.kpis().size());
            k.setWidthPercentage(100);
            for (Kpi kpi : d.kpis()) {
                PdfPCell c = new PdfPCell();
                c.setBorderColor(new Color(0xDD, 0xE3, 0xEA));
                c.setPadding(8);
                c.addElement(new Paragraph(kpi.label().toUpperCase(Locale.ENGLISH), kpiLabel));
                c.addElement(new Paragraph(kpi.value(), kpiValue));
                k.addCell(c);
            }
            doc.add(k);
            doc.add(new Paragraph(" "));
        }

        int cols = d.columns().size();
        PdfPTable table = new PdfPTable(cols);
        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        float fontSize = cols > 14 ? 6f : cols > 9 ? 7f : 8.5f;
        Font head = FontFactory.getFont(FontFactory.HELVETICA_BOLD, fontSize, Color.WHITE);
        Font body = FontFactory.getFont(FontFactory.HELVETICA, fontSize, Color.BLACK);
        for (String c : d.columns()) {
            PdfPCell cell = new PdfPCell(new Phrase(c, head));
            cell.setBackgroundColor(NAVY);
            cell.setPadding(4);
            table.addCell(cell);
        }
        int n = 0;
        for (List<String> row : d.rows()) {
            for (String v : row) {
                PdfPCell cell = new PdfPCell(new Phrase(v == null ? "" : v, body));
                cell.setPadding(3.5f);
                cell.setBorderColor(new Color(0xE5, 0xE7, 0xEB));
                if (n % 2 == 1) cell.setBackgroundColor(ZEBRA);
                table.addCell(cell);
            }
            n++;
        }
        if (d.rows().isEmpty()) {
            PdfPCell empty = new PdfPCell(new Phrase("No data for this report.", body));
            empty.setColspan(cols);
            empty.setPadding(12);
            table.addCell(empty);
        }
        doc.add(table);
        doc.close();
        return out.toByteArray();
    }

    /** "POCRPA - <report> - page X" on every page, plus the generation time. */
    private static class Footer extends PdfPageEventHelper {
        private final String title;

        Footer(String title) { this.title = title; }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            PdfContentByte cb = writer.getDirectContent();
            Font f = FontFactory.getFont(FontFactory.HELVETICA, 8, Color.GRAY);
            String when = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm", Locale.ENGLISH));
            ColumnText.showTextAligned(cb, Element.ALIGN_LEFT, new Phrase("POCRPA  |  " + title + "  |  generated " + when, f), document.left(), 18, 0);
            ColumnText.showTextAligned(cb, Element.ALIGN_RIGHT, new Phrase("Page " + writer.getPageNumber(), f), document.right(), 18, 0);
        }
    }
}
